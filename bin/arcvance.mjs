#!/usr/bin/env node
// The npx installer. It puts the skills, agents and hooks into the project itself, under .claude/,
// so every SKILL.md sits in the codebase, can be committed, and is shared with everyone on the project.
// The repository keeps the plugin layout for its checks; paths and names are rewritten on the way in.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const SOURCE = fileURLToPath(new URL('../', import.meta.url));
const { version } = JSON.parse(fs.readFileSync(path.join(SOURCE, 'package.json'), 'utf8'));
const MANIFEST = 'arcvance-skills.json'; // in .claude/: what we put there, so update and uninstall touch nothing else
const BACKUPS = 'arcvance-backup'; // in .claude/: files you had edited, kept when an update replaces them
const OURS = '.claude/skills/arcvance/scripts/arc.mjs'; // how our hooks are told apart from the project's own
// Up to 0.1.1 this was a Claude Code plugin installed for the whole computer; that copy is removed.
const OLD_HOME = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'arcvance-plugin');

// What can be chosen: name, what it is for, how it is called, and the skills that come with it.
const PHASES = fs.readdirSync(path.join(SOURCE, 'skills')).filter((n) => n.startsWith('arc-'));
export const CHOICES = [
  ['arcvance', 'Build a product from an idea, start to finish', '/arcvance your idea', ['arcvance', ...PHASES, 'retro', 'explain', 'questionnaire']],
  ['seo', 'Be found in Google and Bing', '/arcvance-seo https://your-site.com'],
  ['aeo', 'Be the direct answer in search and voice', '/arcvance-aeo https://your-site.com'],
  ['geo', 'Be named by ChatGPT, Claude, Gemini and Perplexity', '/arcvance-geo https://your-site.com'],
  ['secure', 'Find leaked keys in every commit, and open doors', '/arcvance-secure'],
  ['audit', 'Rate any codebase', '/arcvance-audit'],
  ['launch', 'Go online, with a way back', '/arcvance-launch'],
  ['care', 'Monthly health check of a live site', '/arcvance-care https://your-site.com'],
  ['access', 'Can everyone use your site?', '/arcvance-access https://your-site.com'],
  ['content', 'Write website pages from your real facts', '/arcvance-content'],
  ['quote', 'Turn a client request into a quotation', '/arcvance-quote'],
  ['fix', 'Find and fix a bug for good', '/arcvance-fix what goes wrong'],
  ['grill', 'Questions that test a plan before you build', '/grill your plan', ['grill']],
  ['explain', 'Say it again in plain words', '/explain', ['explain']],
  ['questionnaire', 'Questions to send to somebody else', '/questionnaire', ['questionnaire']],
].map(([name, what, call, skills = [`arcvance-${name}`]]) => ({ name, what, call, skills }));
const NPX = 'npx @arcvance-technologies/skills@latest';

const HELP = `Arcvance Skills ${version}: add the skills to this project for Claude Code.

  (nothing)          in a terminal, asks which skills you want; elsewhere installs all of them
  add <skill ...>    add only these, for example: add seo aeo geo
  remove <skill ...> take these out again
  list               every skill you can choose, and which ones you have
  update             bring the skills you have up to date
  uninstall          remove them all from the project (your .arcvance folder stays)
                     files you edited are copied to .claude/arcvance-backup first
  --all              every skill, without asking
  --dir <folder>     the project (default: the git repository you are in, else this folder)
  --force            replace skills or agents of the same name that did not come from here
  --version, --help

Files go to <project>/.claude/skills, .claude/agents and .claude/settings.json (hooks).`;

// Plugin paths and names become project ones.
export function rewrite(text) {
  return text
    .replaceAll('${CLAUDE_PLUGIN_ROOT}/', '.claude/')
    .replace(/\/arcvance-skills:([a-z-]+)/g, '/$1')
    .replaceAll('arcvance-skills:<phase>', 'arcvance-<phase>')
    .replace(/arcvance-skills:([a-z]+)/g, 'arcvance-$1');
}

function projectRoot(dir) {
  if (dir) return path.resolve(dir);
  const git = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  return git.status === 0 && git.stdout.trim() ? path.resolve(git.stdout.trim()) : process.cwd();
}

// Plugin paths start at the project folder; Claude Code may have been opened in a folder below it.
const FROM_ROOT = 'Paths that start with `.claude/` are in the project folder, the one that holds `.claude/skills/arcvance`. If one is not found, you are in a folder below it: use the skills folder in your prompt, or look in the folders above.';

const hash = (data) => createHash('sha256').update(data).digest('hex');
const readJson = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } };
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const TEXT = /\.(md|mjs|js|json|html|css|txt)$/;

// The names somebody typed (seo, arcvance-seo, /arcvance-seo, arc-brd) as names from CHOICES.
export function chosen(words) {
  const unknown = []; const out = new Set();
  for (const w of words.flatMap((x) => x.split(',')).filter(Boolean)) {
    const n = w.toLowerCase().replace(/^\//, '');
    const c = CHOICES.find((x) => x.name === n || x.name === n.replace(/^arcvance-/, '')) ?? CHOICES.find((x) => x.skills.includes(n));
    if (n === 'pilot' || n === 'arc-pilot') out.add('arcvance'); else if (c) out.add(c.name); else unknown.push(w);
  }
  if (unknown.length) throw new Error(`no skill is called ${unknown.join(', ')}. You can choose from: ${CHOICES.map((c) => c.name).join(', ')}`);
  return CHOICES.filter((c) => out.has(c.name)).map((c) => c.name);
}

// The files the chosen skills need: their own folder, their agent, and from the shared folder (skills/arcvance)
// only the guides and scripts that these mention, directly or through each other.
export function needed(names) {
  const rel = (f) => path.relative(SOURCE, f).split(path.sep).join('/');
  const every = [...walk(path.join(SOURCE, 'skills')), ...walk(path.join(SOURCE, 'agents'))].map(rel);
  if (names.length === CHOICES.length) return every;
  const skills = new Set(CHOICES.filter((c) => names.includes(c.name)).flatMap((c) => c.skills));
  const shared = every.filter((f) => /^skills\/arcvance\/(scripts|references)\//.test(f));
  const take = new Set(); const queue = [];
  const add = (f) => { if (every.includes(f) && !take.has(f)) { take.add(f); queue.push(f); } };
  for (const f of every) if (skills.has(f.split('/')[1]) && f.startsWith('skills/')) add(f);
  for (const n of skills) add(`agents/${n.replace(/^(arcvance|arc)-/, '')}.md`);
  while (queue.length) {
    const f = queue.shift(); if (!TEXT.test(f)) continue;
    const text = fs.readFileSync(path.join(SOURCE, f), 'utf8');
    for (const [, a] of text.matchAll(/arcvance-skills:([a-z]+)/g)) add(`agents/${a}.md`);
    if (f.endsWith('.mjs')) {
      for (const [, to] of text.matchAll(/['"](\.{1,2}\/[\w./-]+)['"]/g)) add(path.posix.normalize(path.posix.join(path.posix.dirname(f), to)));
      for (const [, name] of text.matchAll(/['"]([\w-]+\.(?:webp|png|svg|json|md|html|mjs))['"]/g)) add(`${path.posix.dirname(f)}/${name}`);
    } else for (const [name] of text.matchAll(/(?:[\w-]+\/)*[\w-]+\.(?:mjs|md)\b/g)) shared.filter((x) => x.endsWith(`/${name.replace(/^.*?((?:scripts|references)\/)/, '$1')}`)).forEach(add);
  }
  return [...take];
}

// Every file to write: its path inside .claude/ -> { data, mode }, worked out before anything is touched.
function plan(names) {
  const files = new Map(); const have = new Set(CHOICES.filter((c) => names.includes(c.name)).flatMap((c) => c.skills));
  const others = CHOICES.filter((c) => !have.has(c.skills[0])).map((c) => ({ name: c.name, call: `/${c.skills[0]}` }));
  for (const rel of needed(names)) {
    const from = path.join(SOURCE, rel); const to = rel.startsWith('agents/') ? `agents/arcvance-${path.basename(rel)}` : rel;
    let data = fs.readFileSync(from);
    if (TEXT.test(from)) {
      let text = rewrite(data.toString('utf8'));
      if (to.startsWith('agents/')) text = text.replace(/^name: ([a-z]+)$/m, 'name: arcvance-$1').replace(/^(---\n[\s\S]*?\n---\n)/, (head) => `${head}\n${FROM_ROOT}\n`);
      // A skill that points to one the owner did not choose must not send them to a command that is not there.
      if (to.endsWith('/SKILL.md')) {
        const missing = others.filter((o) => new RegExp(`${o.call}(?![\\w-])`).test(text));
        if (missing.length) text = `${text.trimEnd()}\n\nNot installed here: ${missing.map((o) => `\`${o.call}\``).join(', ')}. Name one only with how to add it: \`${NPX} add ${missing.map((o) => o.name).join(' ')}\`.\n`;
      }
      data = Buffer.from(text);
    }
    files.set(to, { data, mode: fs.statSync(from).mode & 0o777 });
  }
  return files;
}

// A list in the terminal: arrows move, Space marks, Enter goes on. Returns null when it is left with Esc or Ctrl+C.
function menu(title, items, { many = false, marked = [] } = {}) {
  const { stdin, stdout } = process; const on = new Set(marked); let at = 0; let drawn = 0; let hint = '';
  const wide = Math.max(...items.map((i) => i.label.length));
  const draw = () => {
    // A low terminal shows a part of the list that moves along.
    const fit = Math.min(items.length, Math.max(3, (stdout.rows || 24) - title.split('\n').length - 2)); const from = Math.min(Math.max(0, at - fit + 2), items.length - fit);
    const lines = [...title.split('\n'), ...items.map((i, n) => `${n === at ? '>' : ' '} ${many ? (on.has(i.value) ? '[x] ' : '[ ] ') : ''}${i.label.padEnd(wide)}  ${i.text ?? ''}`).slice(from, from + fit), hint || (many ? 'Arrows: move   Space: mark   A: all or none   Enter: install   Esc: cancel' : 'Arrows: move   Enter: choose   Esc: cancel')];
    const room = Math.max(20, (stdout.columns || 80) - 1); // a line that wraps would break the redraw
    if (drawn) stdout.write(`\x1b[${drawn}A\x1b[J`);
    stdout.write(lines.map((l, n) => { const t = l.trimEnd().slice(0, room); return n === at - from + title.split('\n').length ? `\x1b[1m${t}\x1b[22m` : t; }).join('\n') + '\n'); drawn = lines.length;
  };
  return new Promise((done) => {
    const end = (v) => { stdin.off('keypress', key); stdin.setRawMode(false); stdin.pause(); stdout.write('\x1b[?25h'); done(v); };
    const key = (ch, k = {}) => {
      hint = '';
      if (k.name === 'escape' || (k.ctrl && k.name === 'c')) return end(null);
      if (k.name === 'up' || ch === 'k') at = (at + items.length - 1) % items.length;
      else if (k.name === 'down' || ch === 'j') at = (at + 1) % items.length;
      else if (many && k.name === 'space') { const v = items[at].value; if (!on.delete(v)) on.add(v); }
      else if (many && ch?.toLowerCase() === 'a') { if (on.size === items.length) on.clear(); else items.forEach((i) => on.add(i.value)); }
      else if (k.name === 'return' || k.name === 'enter') { if (!many) return end(items[at].value); if (on.size) return end(items.map((i) => i.value).filter((v) => on.has(v))); hint = 'Nothing is marked yet. Press Space to mark a skill, or A for all.'; }
      return draw();
    };
    readline.emitKeypressEvents(stdin); stdin.setRawMode(true); stdin.resume(); stdin.on('keypress', key); stdout.write('\x1b[?25l'); draw();
  });
}

async function askWhich(have) {
  const all = CHOICES.map((c) => c.name);
  const first = await menu(`\nArcvance Skills ${version}. Which skills do you want in this project?`, [
    ...(have ? [{ value: 'keep', label: 'Update', text: have.length === all.length ? 'every skill, as now' : `the ones you have: ${have.join(', ')}` }] : []),
    ...(have?.length === all.length ? [] : [{ value: 'all', label: 'Everything', text: 'all skills, from idea to live product' }]),
    { value: 'pick', label: 'Let me choose', text: 'mark the ones you want' },
  ]);
  if (first === null || first === 'keep') return first && have;
  if (first === 'all') return all;
  return menu('\nMark the skills you want:', CHOICES.map((c) => ({ value: c.name, label: c.name, text: c.what })), { many: true, marked: have ?? [] });
}

// The list of files is read from the project, which may be someone else's: only plain paths inside our two folders
// are followed, and never through a link that leads out of the project.
const listed = (rel) => typeof rel === 'string' && /^(skills|agents)\/[^\\:\0]+$/.test(rel) && !rel.split('/').some((p) => p === '' || p === '.' || p === '..');
function inside(root, file) {
  let dir = path.dirname(file);
  while (!fs.existsSync(dir)) dir = path.dirname(dir);
  const rel = path.relative(fs.realpathSync(root), fs.realpathSync(dir));
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

function hooks() {
  const src = readJson(path.join(SOURCE, 'hooks/hooks.json'), {}).hooks ?? {};
  return JSON.parse(JSON.stringify(src).replaceAll('${CLAUDE_PLUGIN_ROOT}', '$CLAUDE_PROJECT_DIR/.claude'));
}

// Read before anything is copied, so a mistake in it never leaves a half-finished install.
function readSettings(file) {
  if (!fs.existsSync(file)) return {};
  let settings;
  try { settings = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { settings = null; }
  if (settings === null || typeof settings !== 'object' || Array.isArray(settings)) throw new Error(`${file} is not valid JSON. Fix it and run again; nothing was changed`);
  return settings;
}

const isOurs = (h) => String(h?.command ?? '').includes(OURS);
function setHooks(settingsFile, add) {
  const s = readSettings(settingsFile);
  const all = s.hooks ?? {};
  for (const event of Object.keys(all)) {
    if (!Array.isArray(all[event])) continue;
    // Only our command goes; a hook the project added beside it stays.
    all[event] = all[event].flatMap((e) => {
      if (!Array.isArray(e?.hooks) || !e.hooks.some(isOurs)) return [e];
      const rest = e.hooks.filter((h) => !isOurs(h));
      return rest.length ? [{ ...e, hooks: rest }] : [];
    });
    if (!all[event].length) delete all[event];
  }
  if (add) for (const [event, entries] of Object.entries(hooks())) all[event] = [...(all[event] ?? []), ...entries];
  if (Object.keys(all).length) s.hooks = all; else delete s.hooks;
  if (Object.keys(s).length) writeJson(settingsFile, s);
  else fs.rmSync(settingsFile, { force: true });
}

// Copies the files the owner edited before they are replaced. An install from before 0.1.5 has no record of what we
// wrote, so there every file that differs from the new one may be an edit, and is kept.
function backUp(claudeDir, manifest, list, files) {
  const edited = list.filter((rel) => {
    const at = path.join(claudeDir, rel);
    if (!fs.existsSync(at)) return false;
    const now = hash(fs.readFileSync(at));
    if (files && files.has(rel) && hash(files.get(rel).data) === now) return false;
    return manifest.hashes ? manifest.hashes[rel] !== undefined && manifest.hashes[rel] !== now : Boolean(files);
  });
  if (!edited.length) return null;
  const from = /^\d+\.\d+\.\d+$/.test(manifest.version) ? manifest.version : 'unknown';
  let to = path.join(claudeDir, BACKUPS, from);
  for (let n = 2; fs.existsSync(to); n++) to = path.join(claudeDir, BACKUPS, `${from}-${n}`);
  for (const rel of edited) {
    const out = path.join(to, rel);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.copyFileSync(path.join(claudeDir, rel), out);
  }
  return { to, edited };
}
const newer = (a, b) => { const [x, y] = [a, b].map((v) => String(v).split('.').map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

function removeFiles(claudeDir, list) {
  for (const rel of list) fs.rmSync(path.join(claudeDir, rel), { force: true });
  // Folders left empty go too, deepest first.
  const dirs = [...new Set(list.flatMap((rel) => {
    const parts = rel.split('/').slice(0, -1);
    return parts.map((_, i) => parts.slice(0, i + 1).join('/'));
  }))].sort((a, b) => b.length - a.length);
  for (const d of dirs) { try { fs.rmdirSync(path.join(claudeDir, d)); } catch { /* not empty */ } }
}

// The plugin install of 0.1.1 and before, so the commands are not listed twice.
function removeOldPlugin() {
  const windows = process.platform === 'win32';
  const claude = (args) => spawnSync('claude', windows ? args.map((a) => `"${a}"`) : args, { stdio: 'pipe', encoding: 'utf8', shell: windows });
  const list = claude(['plugin', 'marketplace', 'list', '--json']);
  let market;
  try { market = list.status === 0 && JSON.parse(list.stdout).find((m) => m.name === 'arcvance'); } catch { market = undefined; }
  if (market) {
    claude(['plugin', 'uninstall', 'arcvance-skills@arcvance']);
    claude(['plugin', 'uninstall', 'arcvance@arcvance']);
    claude(['plugin', 'marketplace', 'remove', 'arcvance']);
  }
  const had = fs.existsSync(OLD_HOME);
  fs.rmSync(OLD_HOME, { recursive: true, force: true });
  if (market || had) console.log('Removed the older plugin install (0.1.1 and before) from this computer.');
}

async function main(argv) {
  const args = [...argv];
  if (args.includes('--help') || args.includes('-h')) return console.log(HELP);
  if (args.includes('--version') || args.includes('-v')) return console.log(version);
  const flag = (name) => { const i = args.indexOf(name); if (i >= 0) args.splice(i, 1); return i >= 0; };
  const force = flag('--force'); const every = flag('--all'); const quiet = flag('--yes') || flag('-y');
  const at = args.indexOf('--dir');
  const dir = at >= 0 ? args.splice(at, 2)[1] : null;
  const command = args[0] ?? 'install'; const names = args.slice(1); const takes = ['add', 'remove'].includes(command);
  if (dir === undefined || args.some((a) => a.startsWith('-')) || (names.length && !takes) || !['install', 'add', 'remove', 'list', 'update', 'uninstall'].includes(command)) throw new Error(`not understood: ${argv.join(' ')}\n\n${HELP}`);

  const root = projectRoot(dir);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new Error(`${root} is not a folder`);
  if (root === path.resolve(os.homedir())) throw new Error('this is your home folder, so the skills would apply to every project. Run it inside a project folder, or pass --dir <project>');
  const claudeDir = path.join(root, '.claude');
  const manifestFile = path.join(claudeDir, MANIFEST);
  const manifest = readJson(manifestFile, {}) ?? {};
  const all = Array.isArray(manifest.files) ? manifest.files : [];
  const before = all.filter((rel) => listed(rel) && inside(root, path.join(claudeDir, rel)));
  if (before.length < all.length) console.log(`Left alone: ${all.length - before.length} path(s) in ${MANIFEST} that are not Arcvance files in this project.`);
  const settingsFile = path.join(claudeDir, 'settings.json');
  // Before 0.1.5 there was no choice, so an install without a list has every skill.
  const have = before.length ? (Array.isArray(manifest.skills) ? CHOICES.map((c) => c.name).filter((n) => manifest.skills.includes(n)) : CHOICES.map((c) => c.name)) : null;
  if (command === 'list') {
    console.log(`Arcvance Skills ${version}. [x] is in ${root}\n`);
    const wide = Math.max(...CHOICES.map((c) => c.name.length));
    for (const c of CHOICES) console.log(`  ${have?.includes(c.name) ? '[x]' : '[ ]'} ${c.name.padEnd(wide)}  ${c.what}`);
    return console.log(`\nAdd some:  ${NPX} add seo aeo geo\nAdd all:   ${NPX} --all`);
  }
  if (takes && !names.length) throw new Error(`name at least one skill, for example: ${command} seo geo. See them with: list`);
  readSettings(settingsFile);

  let want = CHOICES.map((c) => c.name);
  if (command === 'add' && !every) want = want.filter((n) => chosen(names).includes(n) || have?.includes(n));
  else if (command === 'remove') {
    if (!have) throw new Error(`Arcvance Skills is not in ${root}`);
    const out = chosen(names); const gone = out.filter((n) => have.includes(n)); if (!gone.length) return console.log(`Not installed here: ${out.join(', ')}. Nothing was changed.`);
    want = have.filter((n) => !out.includes(n));
  } else if (command !== 'uninstall' && !every) {
    if (command === 'install' && !quiet && !process.env.CI && process.stdin.isTTY && process.stdout.isTTY) {
      want = await askWhich(have); if (!want) return console.log('Nothing was changed.');
    } else if (have) want = have;
  }

  if (command === 'uninstall' || !want.length) {
    const kept = backUp(claudeDir, manifest, before, null);
    removeFiles(claudeDir, before);
    setHooks(settingsFile, false);
    fs.rmSync(manifestFile, { force: true });
    try { fs.rmdirSync(claudeDir); } catch { /* holds other things */ }
    return console.log(`Arcvance Skills is removed from ${root}. Your .arcvance folder is untouched.${kept ? `\nYou had edited ${kept.edited.length} file(s); copies are in ${kept.to}` : ''}`);
  }

  // What comes with a chosen skill is chosen too.
  const come = new Set(CHOICES.filter((c) => want.includes(c.name)).flatMap((c) => c.skills));
  const staying = command === 'remove' ? chosen(names).filter((n) => come.has(CHOICES.find((c) => c.name === n).skills[0])) : [];
  want = CHOICES.filter((c) => come.has(c.skills[0])).map((c) => c.name);
  if (staying.length) console.log(`${staying.join(' and ')} ${staying.length === 1 ? 'stays: it is' : 'stay: they are'} part of arcvance.`);
  const files = plan(want);
  const targets = [...files.keys()].sort();
  const known = new Set(before);
  const clash = [...new Set(targets.filter((t) => {
    const at = path.join(claudeDir, t);
    // A file that already holds what we would write is ours, left by an install that stopped halfway.
    return !known.has(t) && fs.existsSync(at) && !(fs.statSync(at).isFile() && hash(fs.readFileSync(at)) === hash(files.get(t).data));
  }).map((t) => t.split('/').slice(0, 2).join('/')))];
  if (clash.length && !force) throw new Error(`these are already in ${claudeDir} and did not come from Arcvance Skills:\n  ${clash.join('\n  ')}\nRename them, or run again with --force to replace them.`);

  const outside = targets.find((t) => !inside(root, path.join(claudeDir, t)));
  if (outside) throw new Error(`${path.join(claudeDir, outside)} leads outside the project through a link, so nothing was written`);

  const kept = backUp(claudeDir, manifest, before, files);
  // The list is saved before the files, so an install that is interrupted can simply be run again.
  const hashes = Object.fromEntries(targets.map((t) => [t, hash(files.get(t).data)]));
  writeJson(manifestFile, { name: '@arcvance-technologies/skills', version, skills: want.length === CHOICES.length ? 'all' : want, files: [...new Set([...targets, ...before])].sort(), hashes });
  // Replaced whole, so a file dropped from a newer version does not linger.
  removeFiles(claudeDir, before);
  for (const [to, { data, mode }] of files) {
    const out = path.join(claudeDir, to);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.rmSync(out, { force: true }); // never write through a link
    fs.writeFileSync(out, data);
    fs.chmodSync(out, mode);
  }
  // The hooks keep a run of Arc Pilot going; without it they would have nothing to do.
  const pilot = want.includes('arcvance');
  if (pilot || fs.existsSync(settingsFile)) setHooks(settingsFile, pilot);
  writeJson(manifestFile, { name: '@arcvance-technologies/skills', version, skills: want.length === CHOICES.length ? 'all' : want, files: targets, hashes });
  if (newer(manifest.version, version)) console.log(`Note: this project had the newer version ${manifest.version}; it now has ${version}. For the newest, run npx @arcvance-technologies/skills@latest`);
  if (kept) {
    console.log(manifest.hashes ? `You had edited ${kept.edited.length} file(s), and the update replaced them:\n  ${kept.edited.join('\n  ')}\nYour versions are in ${kept.to}`
      : `The version before this one kept no record of your edits, so the ${kept.edited.length} file(s) that changed were copied to ${kept.to}. If you never edited them, delete that folder.`);
  }
  removeOldPlugin();
  const skills = targets.filter((t) => t.endsWith('/SKILL.md')).length; const agents = targets.filter((t) => t.startsWith('agents/')).length;
  const some = want.length < CHOICES.length; const calls = CHOICES.filter((c) => want.includes(c.name)).map((c) => c.call);
  console.log(`\nArcvance Skills ${version} is in ${claudeDir}
  skills/          ${skills === 1 ? '1 skill' : `${skills} skills, each`} with its SKILL.md${some ? `: ${want.join(', ')}` : ''}
  agents/          ${agents} ${agents === 1 ? `agent, ${targets.find((t) => t.startsWith('agents/')).slice(7, -3)}` : 'agents, named arcvance-<name>'}${pilot ? '\n  settings.json    hooks that keep a run going' : ''}
Commit .claude/ to share them with your team. Restart Claude Code in this project, then run:${some ? calls.slice(0, 4).map((c) => `\n  ${c}`).join('') : ' /arcvance your idea'}${pilot ? '\nTo let it work without a permission click at every step, switch to auto mode in Claude Code (Shift+Tab).' : ''}
${some ? `More skills: ${NPX} list` : `Want only some of them? ${NPX} remove <skill ...>, or run it in a terminal and choose.`}`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(process.argv.slice(2)); } catch (e) { console.error(`error: ${e.message}`); process.exitCode = 1; }
}
