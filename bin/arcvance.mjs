#!/usr/bin/env node
// The npx installer. The plugin travels inside the npm package: it is copied to a folder that stays
// (npx's own cache does not) and Claude Code is asked to read it from there.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PARTS = ['.claude-plugin', 'agents', 'hooks', 'skills'];
const HOME = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'arcvance-plugin');
const PLUGIN = 'arcvance-skills@arcvance';
// The plugin was called "arcvance" up to 0.1.x; that copy is removed so the commands are not listed twice.
const OLD_PLUGIN = 'arcvance@arcvance';
const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const HELP = `Arcvance Skills ${version}: install the Claude Code plugin.

  install     add it, or bring it up to date (the default)
  update      same as install
  uninstall   remove it
  --repo <address or folder>   read it from a git repository or folder instead of this package
  --version, --help`;

const windows = process.platform === 'win32'; // there "claude" is a .cmd file, which needs a shell
function claude(args, quiet = false) {
  const r = spawnSync('claude', windows ? args.map((a) => `"${a}"`) : args, { stdio: quiet ? 'pipe' : 'inherit', encoding: 'utf8', shell: windows });
  return { ok: r.status === 0, out: r.stdout ?? '' };
}
const must = (args, help) => { if (!claude(args).ok) throw new Error(help ?? `"claude ${args.join(' ')}" failed; its message is above`); };

function added() {
  const r = claude(['plugin', 'marketplace', 'list', '--json'], true);
  try { return JSON.parse(r.out).find((m) => m.name === 'arcvance'); } catch { return undefined; }
}

// Replaced whole, so a file dropped from a newer version does not linger.
function copyPlugin() {
  const from = fileURLToPath(new URL('../', import.meta.url));
  fs.rmSync(HOME, { recursive: true, force: true });
  for (const part of PARTS) fs.cpSync(path.join(from, part), path.join(HOME, part), { recursive: true });
}

function main(argv) {
  const args = [...argv];
  if (args.includes('--help') || args.includes('-h')) return console.log(HELP);
  if (args.includes('--version') || args.includes('-v')) return console.log(version);
  const at = args.indexOf('--repo');
  const repo = at >= 0 ? args.splice(at, 2)[1] : null;
  const command = args[0] ?? 'install';
  if (repo === undefined || args.length > 1 || !['install', 'update', 'uninstall'].includes(command)) throw new Error(`not understood: ${argv.join(' ')}\n\n${HELP}`);
  if (!claude(['--version'], true).ok) throw new Error('Claude Code is not installed, or "claude" is not on your PATH: https://code.claude.com/docs');

  if (command === 'uninstall') {
    claude(['plugin', 'uninstall', PLUGIN]);
    claude(['plugin', 'uninstall', OLD_PLUGIN], true);
    must(['plugin', 'marketplace', 'remove', 'arcvance']);
    fs.rmSync(HOME, { recursive: true, force: true });
    return console.log('Arcvance Skills is removed. Your .arcvance folders are untouched.');
  }
  const old = added();
  if (!repo) copyPlugin();
  // Already read from the same place: refresh it. From somewhere else: swap the source.
  const same = old && (repo ? true : path.resolve(old.path ?? '') === HOME);
  if (same) must(['plugin', 'marketplace', 'update', 'arcvance']);
  else {
    if (old) must(['plugin', 'marketplace', 'remove', 'arcvance']);
    must(['plugin', 'marketplace', 'add', repo ?? HOME], repo ? `could not add ${repo}. A private repository needs your GitHub account to have access` : undefined);
  }
  claude(['plugin', 'uninstall', OLD_PLUGIN], true);
  must(['plugin', 'install', PLUGIN]);
  must(['plugin', 'update', PLUGIN]);
  console.log('\nArcvance Skills is ready. Restart Claude Code, then run: /arcvance your idea');
}

try { main(process.argv.slice(2)); } catch (e) { console.error(`error: ${e.message}`); process.exitCode = 1; }
