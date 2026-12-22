#!/usr/bin/env node
// The npx installer. It puts the skills, agents and hooks into the project itself, under .claude/,
// so every SKILL.md sits in the codebase, can be committed, and is shared with everyone on the project.
// The repository keeps the plugin layout for its checks; paths and names are rewritten on the way in.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = fileURLToPath(new URL('../', import.meta.url));
const { version } = JSON.parse(fs.readFileSync(path.join(SOURCE, 'package.json'), 'utf8'));
const MANIFEST = 'arcvance-skills.json'; // in .claude/: what we put there, so update and uninstall touch nothing else
const BACKUPS = 'arcvance-backup'; // in .claude/: files you had edited, kept when an update replaces them
const OURS = '.claude/skills/arcvance/scripts/arc.mjs'; // how our hooks are told apart from the project's own
// Up to 0.1.1 this was a Claude Code plugin installed for the whole computer; that copy is removed.
const OLD_HOME = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'arcvance-plugin');
const HELP = `Arcvance Skills ${version}: add the skills to this project for Claude Code.

  install     add them to the project, or bring them up to date (the default)
  update      same as install
  uninstall   remove them from the project (your .arcvance folder stays)
              files you edited are copied to .claude/arcvance-backup first
  --dir <folder>   the project (default: the git repository you are in, else this folder)
  --force          replace skills or agents of the same name that did not come from here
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

// Every file to write: its path inside .claude/ -> { data, mode }, worked out before anything is touched.
function plan() {
  const files = new Map();
  const add = (to, from) => {
    let data = fs.readFileSync(from);
    if (TEXT.test(from)) {
      let text = rewrite(data.toString('utf8'));
      if (to.startsWith('agents/')) text = text.replace(/^name: ([a-z]+)$/m, 'name: arcvance-$1').replace(/^(---\n[\s\S]*?\n---\n)/, (head) => `${head}\n${FROM_ROOT}\n`);
      data = Buffer.from(text);
    }
    files.set(to, { data, mode: fs.statSync(from).mode & 0o777 });
  };
  for (const f of walk(path.join(SOURCE, 'skills'))) add(path.relative(SOURCE, f).split(path.sep).join('/'), f);
  for (const f of walk(path.join(SOURCE, 'agents'))) add(`agents/arcvance-${path.basename(f)}`, f);
  return files;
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

function main(argv) {
  const args = [...argv];
  if (args.includes('--help') || args.includes('-h')) return console.log(HELP);
  if (args.includes('--version') || args.includes('-v')) return console.log(version);
  const force = args.includes('--force');
  if (force) args.splice(args.indexOf('--force'), 1);
  const at = args.indexOf('--dir');
  const dir = at >= 0 ? args.splice(at, 2)[1] : null;
  const command = args[0] ?? 'install';
  if (dir === undefined || args.length > 1 || !['install', 'update', 'uninstall'].includes(command)) throw new Error(`not understood: ${argv.join(' ')}\n\n${HELP}`);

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
  readSettings(settingsFile);

  if (command === 'uninstall') {
    const kept = backUp(claudeDir, manifest, before, null);
    removeFiles(claudeDir, before);
    setHooks(settingsFile, false);
    fs.rmSync(manifestFile, { force: true });
    try { fs.rmdirSync(claudeDir); } catch { /* holds other things */ }
    return console.log(`Arcvance Skills is removed from ${root}. Your .arcvance folder is untouched.${kept ? `\nYou had edited ${kept.edited.length} file(s); copies are in ${kept.to}` : ''}`);
  }

  const files = plan();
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
  writeJson(manifestFile, { name: '@arcvance-technologies/skills', version, files: [...new Set([...targets, ...before])].sort(), hashes });
  // Replaced whole, so a file dropped from a newer version does not linger.
  removeFiles(claudeDir, before);
  for (const [to, { data, mode }] of files) {
    const out = path.join(claudeDir, to);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.rmSync(out, { force: true }); // never write through a link
    fs.writeFileSync(out, data);
    fs.chmodSync(out, mode);
  }
  setHooks(settingsFile, true);
  writeJson(manifestFile, { name: '@arcvance-technologies/skills', version, files: targets, hashes });
  if (newer(manifest.version, version)) console.log(`Note: this project had the newer version ${manifest.version}; it now has ${version}. For the newest, run npx @arcvance-technologies/skills@latest`);
  if (kept) {
    console.log(manifest.hashes ? `You had edited ${kept.edited.length} file(s), and the update replaced them:\n  ${kept.edited.join('\n  ')}\nYour versions are in ${kept.to}`
      : `The version before this one kept no record of your edits, so the ${kept.edited.length} file(s) that changed were copied to ${kept.to}. If you never edited them, delete that folder.`);
  }
  removeOldPlugin();
  const skills = new Set(targets.filter((t) => t.startsWith('skills/')).map((t) => t.split('/')[1]));
  console.log(`\nArcvance Skills ${version} is in ${claudeDir}
  skills/          ${skills.size} skills, each with its SKILL.md
  agents/          ${targets.filter((t) => t.startsWith('agents/')).length} agents, named arcvance-<name>
  settings.json    hooks that keep a run going
Commit .claude/ to share them with your team. Restart Claude Code in this project, then run: /arcvance your idea
To let it work without a permission click at every step, switch to auto mode in Claude Code (Shift+Tab).`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(`error: ${e.message}`); process.exitCode = 1; }
}
