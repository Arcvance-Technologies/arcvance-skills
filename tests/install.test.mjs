import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { next } from '../scripts/version.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bin = path.join(repo, 'bin/arcvance.mjs');
const json = (f) => JSON.parse(fs.readFileSync(path.join(repo, f), 'utf8'));

// A stand-in for Claude Code that writes down what it was asked, so no real setup is touched.
function install(args, { market = null, fail = '', config = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-npx-')) } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-bin-'));
  const log = path.join(dir, 'calls');
  const listed = JSON.stringify(market ? [{ name: 'arcvance', ...market }] : []);
  fs.writeFileSync(path.join(dir, 'claude'), `#!/bin/sh
echo "$*" >> "${log}"
case "$*" in "plugin marketplace list --json") echo '${listed}';; esac
${fail ? `case "$*" in "${fail}"*) exit 1;; esac` : ''}
`, { mode: 0o755 });
  const r = spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8', env: { PATH: `${dir}:/bin:/usr/bin`, CLAUDE_CONFIG_DIR: config } });
  return { ...r, config, home: path.join(config, 'arcvance-plugin'), calls: fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').slice(1) : [] };
}
const skip = process.platform === 'win32' && 'the stand-in is a shell script';
const AFTER = ['plugin uninstall arcvance@arcvance', 'plugin install arcvance-skills@arcvance', 'plugin update arcvance-skills@arcvance'];

test('npx copies the plugin to a folder that stays, and installs from there', { skip }, () => {
  const first = install([]);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(first.calls.slice(1), [`plugin marketplace add ${first.home}`, ...AFTER]);
  for (const f of ['.claude-plugin/marketplace.json', 'skills/arcvance/scripts/arc.mjs', 'agents/brd.md', 'hooks/hooks.json']) assert.ok(fs.existsSync(path.join(first.home, f)), f);

  fs.writeFileSync(path.join(first.home, 'skills/old.md'), 'from an older version');
  const again = install(['update'], { config: first.config, market: { source: 'directory', path: first.home } });
  assert.deepEqual(again.calls.slice(1), ['plugin marketplace update arcvance', ...AFTER]);
  assert.ok(!fs.existsSync(path.join(first.home, 'skills/old.md')), 'nothing old is left behind');
});

test('npx swaps a GitHub copy for its own, and --repo still reads from git', { skip }, () => {
  const moved = install([], { market: { source: 'git', url: 'x' } });
  assert.deepEqual(moved.calls.slice(1), ['plugin marketplace remove arcvance', `plugin marketplace add ${moved.home}`, ...AFTER]);
  const git = install(['--repo', 'git@work:x/y.git']);
  assert.deepEqual(git.calls.slice(1), ['plugin marketplace add git@work:x/y.git', ...AFTER]);
  assert.ok(!fs.existsSync(git.home));
});

test('npx uninstalls, explains a refused repository, and stops on a wrong word', { skip }, () => {
  const first = install([]);
  const gone = install(['uninstall'], { config: first.config });
  assert.deepEqual(gone.calls, ['plugin uninstall arcvance-skills@arcvance', 'plugin uninstall arcvance@arcvance', 'plugin marketplace remove arcvance']);
  assert.ok(!fs.existsSync(first.home));
  const denied = install(['--repo', 'git@work:x/y.git'], { fail: 'plugin marketplace add' });
  assert.equal(denied.status, 1); assert.match(denied.stderr, /private repository needs/);
  assert.ok(!denied.calls.some((c) => c.startsWith('plugin install')));
  for (const bad of [['instal'], ['--repo']]) {
    const wrong = install(bad);
    assert.equal(wrong.status, 1); assert.deepEqual(wrong.calls, []);
  }
});

test('one version everywhere, and it steps the way we release', () => {
  assert.equal(json('package.json').version, json('.claude-plugin/plugin.json').version);
  assert.equal(next('0.1.0', 'patch'), '0.1.1'); assert.equal(next('0.1.7', 'major'), '1.0.0'); assert.equal(next('0.9.0', '0.1.0'), '0.1.0');
  assert.throws(() => next('0.1.0', 'big'), /major/);
});

test('the public package holds the whole plugin and nothing else', () => {
  const r = spawnSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: repo, encoding: 'utf8', shell: process.platform === 'win32' });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  const files = (Array.isArray(out) ? out[0] : Object.values(out)[0]).files.map((f) => f.path);
  const walk = (d) => fs.readdirSync(path.join(repo, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  for (const f of ['bin', '.claude-plugin', 'agents', 'hooks', 'skills'].flatMap(walk)) assert.ok(files.includes(f), `${f} is missing from the package`);
  for (const f of files) assert.match(f, /^(bin|\.claude-plugin|agents|hooks|skills)\/|^(package\.json|README\.md|LICENSE)$/, `${f} should not be published`);
});
