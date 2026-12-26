#!/usr/bin/env node
// Security check of a repository: every commit for keys and .env files, then packages, code, GitHub, Docker and the live site.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collect, scanHistory, scanFiles, scanStaged, listFiles, readText, git, cleanUrl, githubName } from './secure/history.mjs';
import { CHECKS, runChecks, score, grade } from './secure/checks.mjs';
import { print } from './secure/secrets.mjs';
import { html } from './secure/report.mjs';
import { pdf } from './visibility/report.mjs';

const HELP = `usage: node secure.mjs <command>

  audit [folder, owner/repo or address] [--site https://your-site] [--local]
        reads every commit (all branches, tags and pull requests) and rates the repository. Prints the folder it saved to, called <dir>
  report <dir>                checks review.json, then writes the report (HTML, PDF) and fix-prompts.md
  show <dir>                  the rating and what to fix, in a few lines
  mark <id> <revoked|not-a-secret> "<reason>"   the owner's word about one find; kept for the next check
  guard <on|off>              checks every commit on this computer before it is made
  staged                      what the guard runs: stops when the next commit holds a key or a .env file
  file <file...>              checks files, for example one you are about to send to someone`;

const stop = (m, code = 1) => { console.error(m); process.exit(code); };
const readJson = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const write = (f, s) => fs.writeFileSync(f, typeof s === 'string' ? s : `${JSON.stringify(s, null, 1)}\n`);
const top = (d) => { const r = git(d, ['rev-parse', '--show-toplevel']); return r.ok ? path.resolve(r.out) : null; };
const home = () => top(process.cwd()) ?? process.cwd();
const MARKS = () => path.join(home(), '.arcvance', 'security-marks.json');
const log = (m) => console.error(m);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function options(args) { const o = { _: [] }; for (let i = 0; i < args.length; i++) { if (!args[i].startsWith('--')) o._.push(args[i]); else if (args[i] === '--local') o.local = true; else if (args[i] === '--site' && args[i + 1]) o.site = args[++i]; else stop(`${args[i]} is not known here.\n\n${HELP}`); } return o; }

// What each find means now: the owner's word first, then the review, then the rule itself.
function settle(d, review) {
  const nowIds = new Set(d.now.map((x) => x.fp)); const seen = new Set();
  const all = [...d.secrets, ...d.now.filter((x) => !d.secrets.some((s) => s.fp === x.fp) && !seen.has(x.fp) && seen.add(x.fp)).map((x) => ({ ...x, places: [{ commit: 'not committed yet', date: d.date, file: x.file, line: x.line, text: x.text }], online: false }))];
  d.view = all.map((s) => {
    const mark = d.marks[s.fp]; const v = review?.secrets?.[s.fp]; const sure = s.sure && !s.test;
    const state = mark ? (mark.word === 'revoked' ? 'revoked' : 'fine') : v?.verdict === 'not-a-secret' && !sure ? 'fine' : sure || v?.verdict === 'real' ? (s.online || !d.remote ? 'open' : 'local') : 'check';
    return { ...s, state, now: nowIds.has(s.fp), why: mark?.why ?? v?.why ?? '' };
  }).sort((a, b) => ['open', 'local', 'check', 'revoked', 'fine'].indexOf(a.state) - ['open', 'local', 'check', 'revoked', 'fine'].indexOf(b.state));
  const at = { ...d.at }; const is = (...s) => d.view.filter((x) => s.includes(x.state)); const say = (l) => l.slice(0, 8).map((s) => `${s.label}, ${s.places[0].file}, id ${s.fp}`);
  const open = is('open').filter((s) => s.places[0].commit !== 'not committed yet'); const local = is('local'); const check = is('check');
  const cut = d.partial ? '. Not every commit could be read' : '';
  at.history = open.length ? { status: 'fail', found: `${plural(open.length, 'key or password', 'keys or passwords')} in ${plural(d.commits, 'commit')}`, bad: say(open) } : local.length ? { status: 'part', found: `${local.length} in commits that are not online yet: take them out before you push`, bad: say(local) } : check.length ? { status: 'part', found: `${check.length} to look at`, bad: say(check) } : { status: d.commits ? (d.partial ? 'part' : 'pass') : 'na', found: d.commits ? `None in ${plural(d.commits, 'commit')}${cut}` : 'There are no commits', bad: [] };
  const here = d.view.filter((s) => s.now && ['open', 'local', 'check'].includes(s.state)); const sureHere = here.filter((s) => s.state !== 'check');
  const spot = (s) => { const x = d.now.find((y) => y.fp === s.fp); return `${s.label}, ${x.file}:${x.line}, id ${s.fp}`; };
  at.now = sureHere.length ? { status: 'fail', found: plural(sureHere.length, 'key or password', 'keys or passwords'), bad: sureHere.map(spot) } : here.length ? { status: 'part', found: `${here.length} to look at`, bad: here.map(spot) } : { status: 'pass', found: 'None', bad: [] };
  const files = d.files.filter((f) => !d.marks[print(f.file)]); const heavy = files.filter((f) => !/\.env/.test(f.kind) || d.view.some((s) => ['open', 'local', 'check'].includes(s.state) && s.places.some((p) => p.file === f.file)));
  at.envfile = heavy.length ? { status: 'fail', found: plural(heavy.length, 'file'), bad: heavy.map((f) => `${f.file}, commit ${f.commit}, id ${print(f.file)}`) } : files.length ? { status: 'part', found: `${plural(files.length, '.env file')}, without a key in it that we know`, bad: files.map((f) => `${f.file}, commit ${f.commit}, id ${print(f.file)}`) } : { status: d.commits ? 'pass' : 'na', found: d.commits ? 'None' : 'There are no commits', bad: [] };
  const spots = d.spots.map((s) => ({ ...s, ...(review?.spots?.[s.id] ?? {}) })); const bad = [...spots.filter((s) => s.verdict === 'problem'), ...(review?.extra ?? [])]; const rest = Object.values(d.more).reduce((a, b) => a + b, 0);
  at.spots = !review ? (spots.length ? { status: 'na', found: `${plural(spots.length, 'place')} to read first`, bad: [] } : { status: 'pass', found: 'No risky place found', bad: [] }) : bad.length ? { status: bad.some((s) => s.level === 'high') ? 'fail' : 'part', found: `${bad.length} to fix`, bad: bad.map((s) => `${s.title ?? s.label}, ${s.file}:${s.line}`) } : { status: rest ? 'part' : 'pass', found: `${plural(spots.length, 'place')} read, all fine${rest ? `; ${rest} more of the same kinds were not read` : ''}`, bad: [] };
  const checks = CHECKS.map((k) => ({ ...k, ...at[k.id] })); const result = score(checks, open.length > 0 || at.exposed.status === 'fail');
  const w = checks.filter((k) => k.status !== 'na').reduce((a, k) => a + k.weight, 0) || 1; for (const k of checks) k.gain = k.status === 'fail' ? (100 * k.weight) / w : k.status === 'part' ? (50 * k.weight) / w : 0;
  return { ...d, checks, result, spots, secrets: d.view, review };
}

async function audit(o) {
  const target = o._[0] ?? '.'; let root = fs.existsSync(target) ? top(path.resolve(target)) : null; let url = null; let bare = false; let name;
  if (!root && fs.existsSync(target)) stop('This folder is not a git repository, so there are no commits to read. To check single files: file <file...>');
  if (!root) { if (!/^(?:https?:\/\/|ssh:\/\/|git@)|^[\w.-]+\/[\w.-]+$/.test(target)) stop(`${target} is not a folder, an owner/repo name or an address.`); url = /^[\w.-]+\/[\w.-]+$/.test(target) ? `https://github.com/${target}.git` : target; bare = true; }
  else if (!o.local) { const r = git(root, ['remote', 'get-url', 'origin']); url = r.ok && r.out ? r.out : null; }
  const repo = collect({ root, url, log });
  try {
    if (bare && !repo.remote) stop(`${repo.notes[0]}. For a private repository, open its folder on your computer and run this there.`);
    if (bare) { root = path.join(repo.tmp, 'files'); git(repo.tmp, ['clone', '--quiet', repo.all, root]); }
    name = githubName(url) ?? path.basename(root);
    const marks = readJson(MARKS(), {}); log('reading every commit');
    const h = await scanHistory(repo, { log }); log('checking files, packages, code and settings');
    const c = await runChecks({ root, name: githubName(url), address: o.site, bare }); const now = scanFiles(root, c.files);
    // An address with a token in it sits in .git/config, where every tool on this computer can read it.
    if (url && cleanUrl(url) !== url && /:\/\/[^/@]*:[^/@]+@|:\/\/(?:gh[pousr]_|github_pat_|glpat-)/.test(url)) repo.notes.push('The address of the repository (git remote) holds a password or token. Set it again without one: git remote set-url origin <address>');
    const date = new Date().toISOString().slice(0, 10); const base = path.join(home(), '.arcvance', 'security'); const parent = path.join(base, name.replace(/[^\w.-]+/g, '-')); fs.mkdirSync(parent, { recursive: true });
    write(path.join(base, '.gitignore'), '*\n');
    const old = fs.readdirSync(parent).map((n) => path.join(parent, n)).filter((p) => fs.existsSync(path.join(p, 'findings.json'))).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]; const last = old && readJson(path.join(old, 'findings.json'));
    let dir = path.join(parent, date); for (let i = 2; fs.existsSync(dir); i++) dir = path.join(parent, `${date}-${i}`); fs.mkdirSync(dir);
    const d = { name, date, commits: h.commits, online: h.online, remote: repo.remote, partial: repo.local === 'shallow' || (!!url && !repo.remote), public: c.public, bare, marks, secrets: h.secrets, files: h.files, now, at: c.at, spots: c.spots, more: c.more, notes: repo.notes, before: last ? { date: last.date, score: last.final } : null,
      read: [`${plural(h.commits, 'commit')}: ${repo.remote ? 'all branches, tags and pull requests online' : 'all branches on this computer'}${repo.remote && !bare ? ', and what is only on this computer' : ''}. Added lines, commit messages and file names`, `${plural(c.files.length, 'file')} as they are now`, ...repo.notes],
      unread: ['commits that were removed from every branch, but that GitHub may still keep', 'issues, wikis, releases, logs and gists', 'what is inside pictures, archives and other binary files', 'keys in a form no rule here knows', ...CHECKS.filter((k) => c.at[k.id]?.status === 'na').map((k) => `${k.label} (${c.at[k.id].found})`)] };
    const s = settle(d, null); d.final = s.result.score; write(path.join(dir, 'findings.json'), d); show(dir, s);
    const judge = s.secrets.filter((x) => x.state === 'check');
    if (judge.length) { console.log('\nTo judge, for review.json "secrets" (values are covered on purpose):'); for (const x of judge) console.log(`  ${x.fp} ${x.label}: ${x.places[0].file}:${x.places[0].line} ${x.places[0].commit}${x.test ? ' (test or document)' : ''}  ${x.places[0].text ?? ''}`); }
    if (d.spots.length) { console.log('\nTo read, for review.json "spots":'); for (const x of d.spots) console.log(`  ${x.id} ${x.label}: ${x.file}:${x.line}`); for (const [k, n] of Object.entries(d.more)) console.log(`  and ${n} more of the kind ${k}`); }
    if (bare) console.log('\nThe files of this repository are not on this computer: read a place with gh api or git show in your own copy.');
  } finally { repo.done(); }
}

const load = (dir) => { const d = dir && readJson(path.join(dir, 'findings.json')); if (!d) stop(dir ? `No check in ${dir}. Run audit first; it prints the folder.` : HELP); d.marks = readJson(MARKS(), d.marks); return d; };
function show(dir, s) {
  console.log(`dir: ${path.relative(process.cwd(), dir) || '.'}\nSecurity of ${s.name}: ${s.result.score}/100, ${grade(s.result.score)}${s.review ? '' : ' (before the review)'}\n${plural(s.commits, 'commit')} read${s.remote ? `, ${s.online} of them online` : ', from this computer only'}; ${s.result.tested} of ${s.result.all} tests possible`);
  for (const n of s.notes) console.log(`NOTE ${n}`);
  const open = s.secrets.filter((x) => x.state === 'open' || x.state === 'local'); if (open.length) { console.log('CANCEL FIRST:'); for (const x of open) console.log(`  ${x.fp} ${x.label} ${x.mask}: ${x.places.map((p) => `${p.file}:${p.line} (${p.commit}, ${p.date})`).slice(0, 3).join(', ')}${x.online ? ', online' : ', not online yet'}${x.now ? ', still in the files' : ''} -> ${x.revoke}`); }
  const todo = s.checks.filter((k) => k.gain > 0).sort((a, b) => b.gain - a.gain); console.log(todo.length ? 'To fix, biggest first:' : 'Every test passed.'); for (const k of todo) { console.log(`  [${k.id}] ${k.label}: ${k.found}`); for (const b of (k.bad ?? []).slice(0, 4)) if (!['history', 'now'].includes(k.id)) console.log(`      ${b}`); }
}

const LEVELS = ['high', 'medium', 'low'];
function checkReview(r, s, root) {
  const bad = []; const text = (x, min = 8) => typeof x === 'string' && x.trim().length >= min;
  if (!Array.isArray(r.summary) || r.summary.length < 1 || r.summary.length > 5 || !r.summary.every((x) => text(x))) bad.push('summary: 1 to 5 plain sentences');
  for (const x of s.secrets.filter((y) => y.state === 'check')) { const v = r.secrets?.[x.fp]; if (!['real', 'not-a-secret', 'unsure'].includes(v?.verdict) || !text(v?.why)) bad.push(`secrets.${x.fp}: verdict (real, not-a-secret or unsure) and why`); }
  for (const id of Object.keys(r.secrets ?? {})) { const x = s.secrets.find((y) => y.fp === id); if (!x) bad.push(`secrets.${id}: there is no such find`); else if (x.sure && !x.test && r.secrets[id].verdict === 'not-a-secret') bad.push(`secrets.${id}: its form is certain, so only the owner can say it is not a secret: mark ${id} not-a-secret "<reason>"`); }
  for (const x of s.spots) { const v = r.spots?.[x.id]; if (!['problem', 'safe'].includes(v?.verdict) || !text(v?.why)) bad.push(`spots.${x.id}: verdict (problem or safe) and why`); else if (v.verdict === 'problem' && (!LEVELS.includes(v.level) || !text(v.fix))) bad.push(`spots.${x.id}: a problem needs level (high, medium or low) and fix`); }
  (r.extra ?? []).forEach((x, i) => { if (!text(x.title, 4) || !text(x.why) || !text(x.fix) || !LEVELS.includes(x.level) || !x.file || !Number.isInteger(x.line)) bad.push(`extra ${i + 1}: title, file, line, level, why and fix`); else if (!s.bare) { const t = root && readText(root, x.file); if (!t) bad.push(`extra ${i + 1}: ${x.file} cannot be read`); else if (!text(x.quote, 6) || !t.includes(x.quote)) bad.push(`extra ${i + 1}: quote must be copied from ${x.file}`); } });
  return bad;
}

const PROMPTS = {
  history: (s) => `Keys or passwords are in our commits. Help me close this, in this order. Never print, repeat or ask me for a value.\n${s.secrets.filter((x) => ['open', 'local'].includes(x.state)).map((x) => `- ${x.label}, id ${x.fp}, ${x.places.map((p) => `${p.file}:${p.line}`).slice(0, 3).join(', ')}. ${x.online ? `Cancel it here: ${x.revoke}` : 'Not online yet'}`).join('\n')}\n1. I cancel each one that is online at its service and make a new one. Wait until I say it is done.\n2. Move every use in the code to an environment variable, and add only its name to .env.example.\n3. The new values go into the hosting's settings and my own .env, typed by me.\n4. Search the logs of that service with me for use we do not know.\n5. For each cancelled one run: secure.mjs mark <id> revoked "<date and who>".\nA key that is not online yet can simply be taken out of its commit before we push.\nThen ask me whether to rewrite the history as well. It changes every commit, everyone must clone again, and copies may stay elsewhere, so a cancelled key matters more. Do it only after my yes, with git filter-repo on a fresh clone and a backup.`,
  now: (s) => `Move these out of the code and into environment variables. Do not print the values.\n${s.checks.find((k) => k.id === 'now').bad.map((b) => `- ${b}`).join('\n')}\nRead each one from the environment, stop at start with a clear message when it is missing, and add its name without a value to .env.example. Any that was ever pushed must be cancelled too.`,
  envfile: (s) => `Stop tracking these files, without deleting them from my computer:\n${s.checks.find((k) => k.id === 'envfile').bad.map((b) => `- ${b}`).join('\n')}\nUse git rm --cached, add them to .gitignore, and add a .env.example with names only. Treat every value that was in them as known to others.`,
  ignore: () => 'Add these lines to .gitignore, and check with git check-ignore that they work: .env, .env.*, !.env.example. Tell me if a .env file is already tracked.',
  guard: () => 'Run "secure.mjs guard on" from the Arcvance skills, so that every commit on this computer is checked for keys. If the project already has a pre-commit hook, add the line it prints instead of replacing the hook.',
};
const promptFor = (k, s) => ({ id: k.id, label: k.label, text: PROMPTS[k.id]?.(s) ?? `${k.label}: not so yet in ${s.name}. ${k.found}.\n${(k.bad ?? []).slice(0, 20).map((b) => `- ${b}`).join('\n')}\nWhy it matters: ${k.why}${k.id === 'spots' ? `\n${[...s.spots.filter((x) => x.verdict === 'problem'), ...(s.review?.extra ?? [])].map((x) => `${x.file}:${x.line}: ${x.fix}`).join('\n')}\nFor each one first write a test that shows the hole, then fix it.` : ''}\nMake the smallest change that fixes it, show me the change, run the tests, and change nothing else. Ask before you change a setting on GitHub or anything that is live.${k.doc ? `\nGuide: ${k.doc}` : ''}` });

function report(o) {
  const [dir] = o._; const d = load(dir); const f = path.join(dir, 'review.json'); let review = null;
  if (fs.existsSync(f)) { try { review = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { stop(`review.json cannot be read: ${e.message}`); } const bad = checkReview(review, settle(d, null), d.bare ? null : home()); if (bad.length) stop(`review.json is not right yet:\n${bad.map((b) => `- ${b}`).join('\n')}`); }
  const s = settle(d, review); const prompts = s.checks.filter((k) => k.gain > 0).sort((a, b) => b.gain - a.gain).map((k) => promptFor(k, s)); const base = path.join(dir, `security-report-${d.name.replace(/[^\w.-]+/g, '-')}-${d.date}`);
  write(`${base}.html`, html({ ...s, prompts })); write(path.join(dir, 'fix-prompts.md'), `# Prompts that make ${d.name} safer\n\nPaste one at a time into Claude Code, in the project. The most important comes first. Never paste a key.\n\n${prompts.map((p, i) => `## ${i + 1}. ${p.label}\n\n\`\`\`text\n${p.text}\n\`\`\`\n`).join('\n')}`);
  d.final = s.result.score; write(path.join(dir, 'findings.json'), d); fs.rmSync(`${base}.pdf`, { force: true }); const problem = pdf(`${base}.html`, `${base}.pdf`);
  show(dir, s); console.log(`report: ${base}.html\n${problem ? `pdf: not made. ${problem}` : `pdf: ${base}.pdf`}\nprompts: ${path.join(dir, 'fix-prompts.md')} (${prompts.length})`);
}

function mark(o) {
  const [id, word, why] = o._; if (!/^[0-9a-f]{12}$/.test(id ?? '') || !['revoked', 'not-a-secret'].includes(word) || !why || why.trim().length < 5) stop('usage: mark <id> <revoked|not-a-secret> "<reason>". The id is shown next to the find.');
  const all = readJson(MARKS(), {}); all[id] = { word, why: why.trim(), date: new Date().toISOString().slice(0, 10) }; fs.mkdirSync(path.dirname(MARKS()), { recursive: true }); write(MARKS(), all); console.log(`${id} is marked as ${word}.`);
}

function staged() {
  const root = top(process.cwd()); if (!root) stop('This is not a git repository.');
  const marks = readJson(path.join(root, '.arcvance', 'security-marks.json'), {}); const r = scanStaged(root);
  const bad = r.secrets.filter((s) => !marks[s.fp]); const block = bad.filter((s) => !s.test || s.sure); const files = r.files.filter((f) => !marks[f.fp]);
  for (const s of bad.filter((x) => !block.includes(x))) console.error(`Please look: ${s.label} in ${s.file}:${s.line}`);
  if (!block.length && !files.length) return;
  console.error('\nThis commit was stopped: it holds something that must not be in a repository.\n'); for (const f of files) console.error(`  ${f.kind}: ${f.file}   id ${f.fp}\n    take it out: git rm --cached "${f.file}", then add it to .gitignore`); for (const s of block) console.error(`  ${s.label}: ${s.file}:${s.line}  ${s.mask}   id ${s.fp}`);
  console.error(`\nMove keys into .env, which git ignores. Not a secret? Say so once:\n  node "${process.argv[1]}" mark <id> not-a-secret "<reason>"\n`); process.exit(1);
}

const TAG = '# arcvance-guard';
function guard(o) {
  const root = top(process.cwd()); if (!root) stop('This is not a git repository.'); const file = path.resolve(root, git(root, ['rev-parse', '--git-path', 'hooks/pre-commit']).out); const now = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (o._[0] === 'off') { if (now === null) return console.log('There is no guard.'); if (!now.includes(TAG)) stop('The pre-commit hook here is not ours, so it was left alone.'); fs.rmSync(file); return console.log('The guard is off.'); }
  if (o._[0] !== 'on') stop(HELP);
  const me = path.relative(root, fs.realpathSync(process.argv[1])).split(path.sep).join('/'); const line = `node "${me.startsWith('..') ? fs.realpathSync(process.argv[1]).split(path.sep).join('/') : me}" staged || exit 1`;
  if (now?.includes(TAG)) return console.log('The guard is already on.');
  if (now !== null) stop(`This project already has a pre-commit hook, which was left alone. Add this line to ${path.relative(root, file)}:\n  ${line}`);
  if (git(root, ['config', 'core.hooksPath']).out) stop(`This project keeps its hooks in its own folder (${git(root, ['config', 'core.hooksPath']).out}). Add this line to its pre-commit file:\n  ${line}`);
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, `#!/bin/sh\n${TAG}: stops a commit that holds a key or a .env file. Remove with: secure.mjs guard off\n${line}\n`, { mode: 0o755 });
  console.log(`The guard is on: every commit on this computer is checked first (${path.relative(root, file)}). Each teammate turns it on once.`);
}

function file(o) {
  if (!o._.length) stop(HELP); let n = 0;
  for (const f of o._) { if (!fs.existsSync(f)) stop(`${f} does not exist.`); for (const s of scanFiles(path.dirname(path.resolve(f)), [path.basename(f)])) { n++; console.log(`${s.label}: ${f}:${s.line}  ${s.mask}`); } }
  if (n) stop(`${plural(n, 'key or password', 'keys or passwords')} found. Take ${n === 1 ? 'it' : 'them'} out before you share this.`); console.log('No key or password found.');
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Node uses a company proxy only when told to at the start.
  if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY && Number(process.versions.node.split('.')[0]) >= 22) process.exit(spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' } }).status ?? 1);
  const [cmd, ...rest] = process.argv.slice(2); const o = options(rest); const run = { audit, report, show: () => { const d = load(o._[0]); show(o._[0], settle(d, readJson(path.join(o._[0], 'review.json')))); }, mark, guard, staged, file }[cmd];
  if (!run) { console.log(HELP); process.exit(cmd && cmd !== '--help' ? 1 : 0); }
  try { await run(o); } catch (e) { stop(e.message); }
}
export { settle, listFiles };
