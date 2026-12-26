#!/usr/bin/env node
// Measures a site or a codebase and writes a report: audit, care, access and launch.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { git, readText } from './secure/history.mjs';
import { scanLine } from './secure/secrets.mjs';
import { launch } from './check/browser.mjs';
import { read, pick, short } from './check/web.mjs';
import { html, score, grade } from './check/report.mjs';
import { pdf } from './visibility/report.mjs';

const KINDS = ['audit', 'care', 'access', 'launch'];
const HELP = `usage: node check.mjs <command>

  audit [folder]                         a codebase: safety, tests, structure, packages
  care [address] [--code folder]         a running product: still up, fast, up to date, with a backup
  access <address> [--pages 6]           whether everyone can use the site
  launch <address>                       whether it is ready for real people
        each prints the folder it saved to, called <dir>
  report <dir>                           checks review.json, then writes the report (HTML, PDF) and fix-prompts.md
  show <dir>                             the rating and what to fix, in a few lines
  fact <name> <date> "<what was seen>"   the owner's word: secrets, journey, backup, undo, alarm, owner
  fact domain <date it runs out>
  fact cost <date> <amount> <currency>   one month's cost, to compare`;
const stop = (m, code = 1) => { console.error(m); process.exit(code); };
const json = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } }; const write = (f, s) => fs.writeFileSync(f, typeof s === 'string' ? s : `${JSON.stringify(s, null, 1)}\n`);
const top = (d) => { const r = git(d, ['rev-parse', '--show-toplevel']); return r.ok ? path.resolve(r.out) : null; }; const home = () => top(process.cwd()) ?? process.cwd(); const base = () => path.join(home(), '.arcvance', 'checks'); const FACTS = () => path.join(home(), '.arcvance', 'facts.json');
const today = () => new Date().toISOString().slice(0, 10); const log = (m) => console.error(m); const kindOf = (k) => import(`./check/${k}.mjs`);

function options(args) { const o = { _: [] }; for (let i = 0; i < args.length; i++) { const a = args[i]; if (!a.startsWith('--')) o._.push(a); else if (['--code', '--pages'].includes(a) && args[i + 1]) o[a.slice(2)] = args[++i]; else stop(`${a} is not known here.\n\n${HELP}`); } if (o.pages && !(Number(o.pages) >= 1 && Number(o.pages) <= 20)) stop('--pages takes a number from 1 to 20.'); return o; }

// The measured part, then what the agent judged on top of it.
export function settle(d, m, review) {
  const checks = m.CHECKS.map((k) => { const v = k.judge && review?.judged?.[k.id]; const no = !v && d.at[k.id] && review?.wrong?.[k.id]; const x = v ? { status: v.status, found: v.why, bad: v.places ?? [] } : no ? { status: 'na', found: `Measured wrongly: ${no}`, bad: [] } : d.at[k.id] ?? { status: 'na', found: 'Not read yet', bad: [] }; return { ...k, ...x }; });
  const serious = (review?.extra ?? []).filter((x) => x.level === 'high'); const result = score(checks, m.AREAS, d.capped ? 40 : serious.length ? 60 : 100); const w = checks.filter((k) => k.status !== 'na').reduce((a, k) => a + k.weight, 0) || 1; for (const k of checks) k.gain = k.status === 'fail' ? (100 * k.weight) / w : k.status === 'part' ? (50 * k.weight) / w : 0;
  return { ...d, checks, result, review, title: m.title, goal: m.goal, areas: m.AREAS, verdict: m.verdict?.(checks, serious) ?? null };
}
const toJudge = (s) => s.checks.filter((k) => k.judge && !s.at[k.id]);

async function run(kind, o) {
  const m = await kindOf(kind); const target = o._[0]; const site = kind !== 'audit' && target && (/^https?:\/\//.test(target) || (/^[\w-]+(?:\.[\w-]+)+(?::\d+)?(?:\/|$)/.test(target) && !fs.existsSync(target))) ? target : null;
  if (['access', 'launch'].includes(kind) && !site) stop('Give the address of the running site, for example https://example.com or http://localhost:3000.');
  if (target && !site && !fs.existsSync(target)) stop(`${target} is not a folder${kind === 'audit' ? '' : ' or an address'}.`); if (target && !site && !fs.statSync(target).isDirectory()) stop(`${target} is not a folder.`);
  const folder = kind === 'audit' ? path.resolve(target ?? home()) : kind === 'care' ? (o.code ? path.resolve(o.code) : site ? (top(process.cwd()) && fs.existsSync(path.join(home(), '.git')) ? home() : null) : path.resolve(target ?? home())) : null; if (o.code && !fs.existsSync(folder)) stop(`${o.code} is not a folder.`);
  const view = site ? await launch().catch((e) => { log(`The browser could not start: ${e.message}`); return null; }) : null;
  try {
    const s = site ? await read(site, { pages: kind === 'access' ? 20 : 25, log }) : null; const pages = s ? pick(s.pages.map((p) => p.url), Number(o.pages ?? 6)) : [];
    const r = await m.measure({ site: s, view, root: folder, facts: json(FACTS(), {}), pages, short, log });
    const name = s ? s.host : path.basename(folder); const parent = path.join(base(), kind, name.replace(/[^\w.-]+/g, '-')); fs.mkdirSync(parent, { recursive: true }); write(path.join(base(), '.gitignore'), '*\n');
    const old = fs.readdirSync(parent).map((n) => path.join(parent, n, 'findings.json')).filter((f) => fs.existsSync(f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]; const last = old && json(old); let dir = path.join(parent, today()); for (let i = 2; fs.existsSync(dir); i++) dir = path.join(parent, `${today()}-${i}`); fs.mkdirSync(dir);
    const d = { kind, name, date: today(), root: folder, ...r, before: last ? { date: last.date, score: last.final, nums: last.nums } : null, about: [s && s.origin, r.size && `${r.size.files} files, ${r.size.lines} lines`].filter(Boolean),
      read: [...(s ? [`${s.pages.length} ${s.pages.length === 1 ? 'page' : 'pages'} of ${s.origin}${s.more ? ', a part of a larger site' : ''}`] : []), ...(kind === 'access' ? [`Tried in a real browser: ${pages.map(short).join(', ')}`] : []), ...(folder ? ['The code in the project’s folder'] : [])] };
    d.unread = [...(r.unread ?? []), ...m.CHECKS.filter((k) => d.at[k.id]?.status === 'na').map((k) => `${k.label} (${d.at[k.id].found})`)];
    const t = settle(d, m, null); d.final = t.result.score; write(path.join(dir, 'findings.json'), d); show(dir, t); const j = toJudge(t); if (j.length || r.judge) { console.log(`\nTo judge, for review.json "judged": ${j.map((k) => k.id).join(', ') || 'nothing'}`); if (r.judge?.hint) console.log(r.judge.hint); }
    if (r.judge?.test) console.log(`Test command: ${r.judge.test}`); for (const h of r.judge?.hot ?? []) console.log(`  ${h.file} (${h.lines} lines, ${h.changes} changes)`); for (const x of r.judge?.spots ?? []) console.log(`  risky place: ${x.label}, ${x.file}:${x.line}`); for (const a of r.judge?.alts ?? []) console.log(`  picture ${a.src} on ${a.page}: “${a.alt}”`); for (const a of r.judge?.links ?? []) console.log(`  link “${a.text}” on ${a.page}`);
  } finally { await view?.close(); }
}

function show(dir, s) {
  console.log(`dir: ${path.relative(process.cwd(), dir) || '.'}\n${s.title} of ${s.name}: ${s.result.score}/100, ${s.verdict ? (s.verdict.ready ? 'ready' : 'NOT READY') : grade(s.result.score)}${s.review ? '' : ' (measured only)'}; ${s.result.tested} of ${s.result.all} checks possible${s.before ? `; ${s.before.score} on ${s.before.date}` : ''}`);
  if (s.verdict?.open.length) console.log(`Must be done before launch: ${s.verdict.open.map((k) => k.id).join(', ')}`); const todo = s.checks.filter((k) => k.gain > 0).sort((a, b) => b.gain - a.gain); console.log(todo.length ? 'To fix, biggest first:' : 'Nothing to fix was found.'); for (const k of todo) { console.log(`  [${k.id}] ${k.label}: ${k.found}`); for (const b of (k.bad ?? []).slice(0, 4)) console.log(`      ${b}`); }
  const na = s.checks.filter((k) => k.status === 'na' && !(k.judge && !s.at[k.id])); if (na.length) { console.log('Not checked:'); for (const k of na) console.log(`  [${k.id}] ${k.label}: ${k.found}`); }
}
function open(dir) { const d = dir && json(path.join(dir, 'findings.json')); if (!d || !KINDS.includes(d.kind)) stop(dir ? `No check in ${dir}. Run one first; it prints the folder.` : HELP); return d; }

export function checkReview(r, s) {
  const bad = []; const text = (x, min = 8) => typeof x === 'string' && x.trim().length >= min; const ids = s.checks.filter((k) => k.judge && !s.at[k.id]).map((k) => k.id);
  if (!Array.isArray(r.summary) || !r.summary.length || r.summary.length > 5 || !r.summary.every((x) => text(x))) bad.push('summary: 1 to 5 plain sentences');
  for (const id of ids) { const v = r.judged?.[id]; if (!['pass', 'part', 'fail', 'na'].includes(v?.status) || !text(v?.why)) bad.push(`judged.${id}: status (pass, part, fail or na) and why`); else if (['part', 'fail'].includes(v.status) && !(Array.isArray(v.places) && v.places.length && v.places.every((x) => text(x, 3)))) bad.push(`judged.${id}: places, a list of where`); }
  for (const id of Object.keys(r.judged ?? {})) if (!ids.includes(id)) bad.push(`judged.${id}: this is measured, or does not exist; put what you found into "extra"`);
  for (const [id, why] of Object.entries(r.wrong ?? {})) if (!['fail', 'part'].includes(s.at[id]?.status) || !text(why, 20)) bad.push(`wrong.${id}: only for a measured fault, with what you saw instead`);
  if (r.extra !== undefined && !Array.isArray(r.extra)) bad.push('extra: a list'); else (r.extra ?? []).forEach((x, i) => { const w = `extra ${i + 1}`; if (!text(x.title, 4) || !text(x.where, 2) || !text(x.why) || !text(x.fix) || !['high', 'medium', 'low'].includes(x.level)) bad.push(`${w}: title, where, level (high, medium or low), why and fix`); else if (s.kind === 'audit') { const f = x.where.replace(/:\d+$/, ''); const t = path.resolve(s.root, f).startsWith(path.resolve(s.root) + path.sep) ? readText(s.root, f) : null; if (!t) bad.push(`${w}: where must be file:line, and ${f} cannot be read`); else if (!text(x.quote, 6) || !t.includes(x.quote)) bad.push(`${w}: quote must be copied from ${f}`); } });
  const found = [...(r.summary ?? []), ...Object.values(r.judged ?? {}).map((v) => v?.why), ...Object.values(r.wrong ?? {}), ...(r.extra ?? []).flatMap((x) => [x.why, x.fix, x.quote])].filter((x) => typeof x === 'string').join('\n').split('\n').some((l) => scanLine(l, 'review.json').some((k) => k.sure)); if (found) bad.push('a key or password stands in the text: leave its value out');
  return bad;
}

const OWNER = { secrets: 1, journey: 1, backup: 1, undo: 1, alarm: 1, owner: 1, domain: 1, cost: 1, cert: 1 };
function promptFor(k, s) { const list = (k.bad ?? []).slice(0, 20).map((b) => `- ${b}`).join('\n'); if (OWNER[k.id]) return { id: k.id, label: k.label, text: `Help me get this true for ${s.name}: ${k.label}.\nNow: ${k.found}.\nWhy it matters: ${k.why}\nTell me in short steps what to do with the service we use. I do the steps that need my sign-in or cost money; never ask me for a password or key. Then we look together whether it worked. Save it only when we both saw it.` }; return { id: k.id, label: k.label, text: `${k.label}: not so yet in ${s.name}. Found: ${k.found}.${list ? `\n${list}` : ''}\nWhy it matters: ${k.why}\nFind the cause first, then make the smallest change that fixes it. ${s.kind === 'audit' ? 'Write a test that shows the problem before you change anything. ' : ''}Show me the change, run the tests, and check it again the same way. Change nothing else, and ask before anything goes live.${k.doc ? `\nGuide: ${k.doc}` : ''}` }; }
async function report(o) {
  const dir = o._[0]; const d = open(dir); const m = await kindOf(d.kind); const f = path.join(dir, 'review.json'); let review = null; if (fs.existsSync(f)) { try { review = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { stop(`review.json cannot be read: ${e.message}`); } const bad = checkReview(review, settle(d, m, null)); if (bad.length) stop(`review.json is not right yet:\n${bad.map((b) => `- ${b}`).join('\n')}`); }
  const s = settle(d, m, review); const extra = (review?.extra ?? []).map((x, i) => ({ id: `extra${i}`, label: x.title, text: `${x.title}, in ${x.where}.\nWhy it matters: ${x.why}\nFix: ${x.fix}\nMake the smallest change, prove it with a test or by trying it, show me the change, and change nothing else.`, high: x.level === 'high' })); const prompts = [...extra.filter((x) => x.high), ...s.checks.filter((k) => k.gain > 0).sort((a, b) => b.gain - a.gain).map((k) => promptFor(k, s)), ...extra.filter((x) => !x.high)]; const file = path.join(dir, `${d.kind}-report-${d.name.replace(/[^\w.-]+/g, '-')}-${d.date}`);
  write(`${file}.html`, html({ ...s, prompts })); write(path.join(dir, 'fix-prompts.md'), `# Prompts for ${d.name}\n\nPaste one at a time into Claude Code, in the project. The most important comes first.\n\n${prompts.map((p, i) => `## ${i + 1}. ${p.label}\n\n\`\`\`text\n${p.text}\n\`\`\`\n`).join('\n')}`);
  d.final = s.result.score; write(path.join(dir, 'findings.json'), d); fs.rmSync(`${file}.pdf`, { force: true }); const problem = pdf(`${file}.html`, `${file}.pdf`); show(dir, s); console.log(`report: ${file}.html\n${problem ? `pdf: not made. ${problem}` : `pdf: ${file}.pdf`}\nprompts: ${path.join(dir, 'fix-prompts.md')} (${prompts.length})`);
}

function fact(o) {
  const [name, date, ...rest] = o._; const all = json(FACTS(), {}); const day = /^\d{4}-\d\d-\d\d$/.test(date ?? '') && !Number.isNaN(Date.parse(date)); if (!['secrets', 'journey', 'backup', 'undo', 'alarm', 'owner', 'domain', 'cost'].includes(name) || !day) stop(HELP);
  if (name === 'domain') all.domain = { date }; else { if (date > new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)) stop('That date is in the future. Save a fact only after it was seen.'); if (name === 'cost') { const amount = Number(rest[0]); if (!(amount >= 0) || !/^[A-Z]{3}$/.test(rest[1] ?? '')) stop('usage: fact cost <date> <amount> <currency, such as INR>'); all.cost = [...(all.cost ?? []).filter((x) => x.date !== date), { date, amount, currency: rest[1] }].sort((a, b) => a.date.localeCompare(b.date)); } else { const text = rest.join(' ').trim(); if (text.length < 10) stop('Say in a sentence what was done and what was seen.'); if (scanLine(text, 'fact').length) stop('This looks like it holds a key or password. Say where it is kept, never what it is.'); all[name] = { date, text }; } }
  fs.mkdirSync(path.dirname(FACTS()), { recursive: true }); write(FACTS(), all); console.log(`Saved: ${name}.`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Node uses a company proxy only when told to at the start.
  if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY && Number(process.versions.node.split('.')[0]) >= 22) process.exit(spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' } }).status ?? 1);
  const [cmd, ...rest] = process.argv.slice(2); const o = options(rest); const go = KINDS.includes(cmd) ? () => run(cmd, o) : { report: () => report(o), show: async () => { const d = open(o._[0]); show(o._[0], settle(d, await kindOf(d.kind), json(path.join(o._[0], 'review.json')))); }, fact: () => fact(o) }[cmd]; if (!go) { console.log(HELP); process.exit(cmd && cmd !== '--help' ? 1 : 0); }
  try { await go(); } catch (e) { stop(e.message); }
}
