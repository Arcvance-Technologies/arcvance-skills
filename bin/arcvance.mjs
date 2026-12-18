#!/usr/bin/env node
// The npx installer. It puts the skills, agents and hooks into the project itself, under .claude/,
// so every SKILL.md sits in the codebase, can be committed, and is shared with everyone on the project.
// The repository keeps the plugin layout for its checks; paths and names are rewritten on the way in.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = fileURLToPath(new URL('../', import.meta.url));
const { version } = JSON.parse(fs.readFileSync(path.join(SOURCE, 'package.json'), 'utf8'));
const MANIFEST = 'arcvance-skills.json'; // in .claude/: what we put there, so update and uninstall touch nothing else
const OURS = '.claude/skills/arcvance/scripts/arc.mjs'; // how our hooks are told apart from the project's own
// Up to 0.1.1 this was a Claude Code plugin installed for the whole computer; that copy is removed.
const OLD_HOME = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'arcvance-plugin');
const HELP = `Arcvance Skills ${version}: add the skills to this project for Claude Code.

  install     add them to the project, or bring them up to date (the default)
  update      same as install
  uninstall   remove them from the project (your .arcvance folder stays)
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

const readJson = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } };
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const TEXT = /\.(md|mjs|js|json|html|css|txt)$/;

// Every file to write: its path inside .claude/ -> the source file.
function plan() {
  const files = new Map();
  for (const f of walk(path.join(SOURCE, 'skills'))) files.set(path.relative(SOURCE, f).split(path.sep).join('/'), f);
  for (const f of walk(path.join(SOURCE, 'agents'))) files.set(`agents/arcvance-${path.basename(f)}`, f);
  return files;
}

function hooks() {
  const src = readJson(path.join(SOURCE, 'hooks/hooks.json'), {}).hooks ?? {};
  return JSON.parse(JSON.stringify(src).replaceAll('${CLAUDE_PLUGIN_ROOT}', '$CLAUDE_PROJECT_DIR/.claude'));
}

const mine = (entry) => (entry.hooks ?? []).some((h) => String(h.command ?? '').includes(OURS));
function setHooks(settingsFile, add) {
  const settings = readJson(settingsFile, null);
  if (settings === null && fs.existsSync(settingsFile)) throw new Error(`${settingsFile} is not valid JSON; fix it and run again`);
  const s = settings ?? {};
  const all = s.hooks ?? {};
  for (const event of Object.keys(all)) {
    all[event] = all[event].filter((e) => !mine(e));
    if (!all[event].length) delete all[event];
  }
  if (add) for (const [event, entries] of Object.entries(hooks())) all[event] = [...(all[event] ?? []), ...entries];
  if (Object.keys(all).length) s.hooks = all; else delete s.hooks;
  if (Object.keys(s).length) writeJson(settingsFile, s);
  else fs.rmSync(settingsFile, { force: true });
}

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
  const before = readJson(manifestFile, { files: [] }).files ?? [];

  if (command === 'uninstall') {
    removeFiles(claudeDir, before);
    setHooks(path.join(claudeDir, 'settings.json'), false);
    fs.rmSync(manifestFile, { force: true });
    try { fs.rmdirSync(claudeDir); } catch { /* holds other things */ }
    return console.log(`Arcvance Skills is removed from ${root}. Your .arcvance folder is untouched.`);
  }

  const files = plan();
  const targets = [...files.keys()].sort();
  const known = new Set(before);
  const clash = [...new Set(targets.filter((t) => !known.has(t) && fs.existsSync(path.join(claudeDir, t))).map((t) => t.split('/').slice(0, 2).join('/')))];
  if (clash.length && !force) throw new Error(`these are already in ${claudeDir} and did not come from Arcvance Skills:\n  ${clash.join('\n  ')}\nRename them, or run again with --force to replace them.`);

  // Replaced whole, so a file dropped from a newer version does not linger.
  removeFiles(claudeDir, before);
  for (const [to, from] of files) {
    const out = path.join(claudeDir, to);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    let text = TEXT.test(from) ? rewrite(fs.readFileSync(from, 'utf8')) : null;
    if (text !== null && to.startsWith('agents/')) text = text.replace(/^name: ([a-z]+)$/m, 'name: arcvance-$1');
    if (text !== null) fs.writeFileSync(out, text);
    else fs.copyFileSync(from, out);
    fs.chmodSync(out, fs.statSync(from).mode & 0o777);
  }
  setHooks(path.join(claudeDir, 'settings.json'), true);
  writeJson(manifestFile, { name: '@arcvance-technologies/skills', version, files: targets });
  removeOldPlugin();
  const skills = new Set(targets.filter((t) => t.startsWith('skills/')).map((t) => t.split('/')[1]));
  console.log(`\nArcvance Skills ${version} is in ${claudeDir}
  skills/          ${skills.size} skills, each with its SKILL.md
  agents/          ${targets.filter((t) => t.startsWith('agents/')).length} agents, named arcvance-<name>
  settings.json    hooks that keep a run going
Commit .claude/ to share them with your team. Restart Claude Code in this project, then run: /arcvance your idea`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(`error: ${e.message}`); process.exitCode = 1; }
}
