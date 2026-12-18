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
function run(args, { project = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-proj-')), market = null, config = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-cfg-')) } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-bin-'));
  const log = path.join(dir, 'calls');
  const listed = JSON.stringify(market ? [{ name: 'arcvance', ...market }] : []);
  fs.writeFileSync(path.join(dir, 'claude'), `#!/bin/sh
echo "$*" >> "${log}"
case "$*" in "plugin marketplace list --json") echo '${listed}';; esac
`, { mode: 0o755 });
  const r = spawnSync(process.execPath, [bin, '--dir', project, ...args], { encoding: 'utf8', env: { PATH: `${dir}:/bin:/usr/bin`, CLAUDE_CONFIG_DIR: config, HOME: config } });
  return { ...r, project, config, claude: path.join(project, '.claude'), calls: fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : [] };
}
const skip = process.platform === 'win32' && 'the stand-in is a shell script';
const walkAll = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkAll(path.join(d, e.name)) : [path.join(d, e.name)]));

test('npx puts every skill, agent and hook into the project, with project paths', { skip }, () => {
  const r = run([]);
  assert.equal(r.status, 0, r.stderr);
  for (const s of fs.readdirSync(path.join(repo, 'skills'))) assert.ok(fs.existsSync(path.join(r.claude, 'skills', s, 'SKILL.md')), s);
  for (const a of fs.readdirSync(path.join(repo, 'agents'))) {
    const text = fs.readFileSync(path.join(r.claude, 'agents', `arcvance-${a}`), 'utf8');
    assert.match(text, new RegExp(`^name: arcvance-${a.replace('.md', '')}$`, 'm'), a);
  }
  for (const f of walkAll(r.claude)) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /CLAUDE_PLUGIN_ROOT|arcvance-skills:/, f);
  assert.match(fs.readFileSync(path.join(r.claude, 'skills/arcvance/SKILL.md'), 'utf8'), /`arcvance-<phase>`/);
  assert.match(fs.readFileSync(path.join(r.claude, 'skills/grill/SKILL.md'), 'utf8'), /`arcvance-grill` agent/);
  assert.match(fs.readFileSync(path.join(r.claude, 'agents/arcvance-brd.md'), 'utf8'), /`\.claude\/skills\/arc-brd\/SKILL\.md`/);
  const hooks = JSON.parse(fs.readFileSync(path.join(r.claude, 'settings.json'), 'utf8')).hooks;
  assert.deepEqual(Object.keys(hooks).sort(), ['SessionStart', 'Stop', 'SubagentStop']);
  assert.equal(hooks.Stop[0].hooks[0].command, 'node "$CLAUDE_PROJECT_DIR/.claude/skills/arcvance/scripts/arc.mjs" hook');
  assert.ok(fs.existsSync(path.join(r.claude, 'skills/arcvance/scripts/arc.mjs')));
  assert.equal(JSON.parse(fs.readFileSync(path.join(r.claude, 'arcvance-skills.json'), 'utf8')).version, json('package.json').version);
  assert.ok(!r.calls.some((c) => c.startsWith('plugin install')), 'no plugin is installed');
});

test('update replaces only its own files and hooks, and keeps the project\'s', { skip }, () => {
  const first = run([]);
  const settings = path.join(first.claude, 'settings.json');
  const s = JSON.parse(fs.readFileSync(settings, 'utf8'));
  s.permissions = { allow: ['Bash(ls)'] };
  s.hooks.Stop.push({ hooks: [{ type: 'command', command: 'echo mine' }] });
  fs.writeFileSync(settings, JSON.stringify(s));
  fs.mkdirSync(path.join(first.claude, 'skills/own'), { recursive: true });
  fs.writeFileSync(path.join(first.claude, 'skills/own/SKILL.md'), 'the project\'s own');
  const manifest = path.join(first.claude, 'arcvance-skills.json');
  const m = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  fs.writeFileSync(path.join(first.claude, 'skills/arcvance/old.md'), 'from an older version');
  m.files.push('skills/arcvance/old.md'); fs.writeFileSync(manifest, JSON.stringify(m));

  const again = run(['update'], { project: first.project });
  assert.equal(again.status, 0, again.stderr);
  const after = JSON.parse(fs.readFileSync(settings, 'utf8'));
  assert.deepEqual(after.permissions, { allow: ['Bash(ls)'] });
  assert.equal(after.hooks.Stop.length, 2, 'ours once, theirs kept');
  assert.ok(!fs.existsSync(path.join(first.claude, 'skills/arcvance/old.md')), 'nothing old is left behind');

  const gone = run(['uninstall'], { project: first.project });
  assert.equal(gone.status, 0, gone.stderr);
  assert.deepEqual(fs.readdirSync(path.join(first.claude, 'skills')), ['own']);
  assert.ok(!fs.existsSync(path.join(first.claude, 'agents')));
  const left = JSON.parse(fs.readFileSync(settings, 'utf8'));
  assert.deepEqual(left.hooks, { Stop: [{ hooks: [{ type: 'command', command: 'echo mine' }] }] });
});

test('npx will not overwrite a skill it did not put there, and removes the old plugin install', { skip }, () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-proj-'));
  fs.mkdirSync(path.join(project, '.claude/skills/grill'), { recursive: true });
  fs.writeFileSync(path.join(project, '.claude/skills/grill/SKILL.md'), 'theirs');
  const refused = run([], { project });
  assert.equal(refused.status, 1); assert.match(refused.stderr, /skills\/grill[\s\S]*--force/);
  assert.equal(fs.readFileSync(path.join(project, '.claude/skills/grill/SKILL.md'), 'utf8'), 'theirs');
  assert.equal(run(['--force'], { project }).status, 0);

  const config = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-cfg-'));
  fs.mkdirSync(path.join(config, 'arcvance-plugin/skills'), { recursive: true });
  const moved = run([], { config, market: { source: 'directory', path: path.join(config, 'arcvance-plugin') } });
  assert.deepEqual(moved.calls, ['plugin marketplace list --json', 'plugin uninstall arcvance-skills@arcvance', 'plugin uninstall arcvance@arcvance', 'plugin marketplace remove arcvance']);
  assert.ok(!fs.existsSync(path.join(config, 'arcvance-plugin')));
  for (const bad of [['instal'], ['--dir']]) {
    const wrong = spawnSync(process.execPath, [bin, ...bad], { encoding: 'utf8' });
    assert.equal(wrong.status, 1, bad.join(' '));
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
