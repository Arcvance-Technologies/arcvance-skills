import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { CHOICES, needed } from '../bin/arcvance.mjs';
import { next } from '../scripts/version.mjs';
import { notes } from '../scripts/notes.mjs';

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
  assert.deepEqual(Object.keys(hooks).sort(), ['PostToolUse', 'SessionStart', 'Stop', 'SubagentStop']);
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

const installed = (r, f) => path.join(r.claude, f);

test('a broken settings.json stops the install before anything is copied, and fixing it is enough', { skip }, () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-proj-'));
  fs.mkdirSync(path.join(project, '.claude'));
  const settings = path.join(project, '.claude/settings.json');
  fs.writeFileSync(settings, '{ "permissions": {}, // mine\n}');
  const r = run([], { project });
  assert.equal(r.status, 1); assert.match(r.stderr, /not valid JSON[\s\S]*nothing was changed/);
  assert.deepEqual(fs.readdirSync(path.join(project, '.claude')), ['settings.json']);
  fs.writeFileSync(settings, '{}');
  assert.equal(run([], { project }).status, 0);
  // Files of ours with no list, as an interrupted install of an older version left them.
  fs.rmSync(path.join(project, '.claude/arcvance-skills.json'));
  assert.equal(run([], { project }).status, 0, 'our own files are recognised');
});

test('files you edited are kept when an update or uninstall replaces them', { skip }, () => {
  const r = run([]);
  const file = installed(r, 'skills/arc-brd/SKILL.md');
  fs.appendFileSync(file, '\nmy own rule\n');
  const up = run(['update'], { project: r.project });
  assert.match(up.stdout, /You had edited 1 file[\s\S]*skills\/arc-brd\/SKILL\.md/);
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /my own rule/);
  const backup = fs.readdirSync(installed(r, 'arcvance-backup'));
  assert.match(fs.readFileSync(installed(r, `arcvance-backup/${backup[0]}/skills/arc-brd/SKILL.md`), 'utf8'), /my own rule/);
  assert.doesNotMatch(run(['update'], { project: r.project }).stdout, /You had edited/, 'nothing edited, nothing kept');
  // An install from before edits were recorded.
  const manifest = installed(r, 'arcvance-skills.json');
  const m = JSON.parse(fs.readFileSync(manifest, 'utf8')); delete m.hashes; m.version = '0.1.2';
  fs.writeFileSync(manifest, JSON.stringify(m)); fs.appendFileSync(file, 'older edit');
  assert.match(run(['update'], { project: r.project }).stdout, /1 file\(s\) that changed were copied/);
  assert.match(fs.readFileSync(installed(r, 'arcvance-backup/0.1.2/skills/arc-brd/SKILL.md'), 'utf8'), /older edit/);
  fs.appendFileSync(file, 'last edit');
  assert.match(run(['uninstall'], { project: r.project }).stdout, /You had edited 1 file/);
});

test('a hook of the project in the same entry as ours stays', { skip }, () => {
  const r = run([]);
  const f = installed(r, 'settings.json');
  const s = JSON.parse(fs.readFileSync(f, 'utf8'));
  s.hooks.Stop[0].hooks.push({ type: 'command', command: 'echo mine' });
  fs.writeFileSync(f, JSON.stringify(s));
  run(['update'], { project: r.project });
  const all = JSON.parse(fs.readFileSync(f, 'utf8')).hooks.Stop.flatMap((e) => e.hooks.map((h) => h.command));
  assert.equal(all.filter((c) => c === 'echo mine').length, 1);
  assert.equal(all.filter((c) => c.includes('arc.mjs')).length, 1);
});

test('a tampered file list never reaches outside .claude/skills and .claude/agents', { skip }, () => {
  for (const command of ['uninstall', 'update']) {
    const r = run([]);
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-out-'));
    const keep = [path.join(r.project, 'important.txt'), path.join(out, 'linked.txt'), installed(r, 'settings.local.json')];
    for (const f of keep) fs.writeFileSync(f, 'keep me');
    fs.symlinkSync(out, installed(r, 'skills/link'));
    const manifest = installed(r, 'arcvance-skills.json');
    const m = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    m.files.push('../important.txt', 'skills/../../important.txt', keep[0], 'settings.local.json', 'skills/link/linked.txt', null);
    fs.writeFileSync(manifest, JSON.stringify(m));
    const again = run([command], { project: r.project });
    assert.equal(again.status, 0, again.stderr); assert.match(again.stdout, /Left alone: 6 path/);
    for (const f of keep) assert.equal(fs.readFileSync(f, 'utf8'), 'keep me', `${command} ${f}`);
  }
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-proj-'));
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-out-'));
  fs.mkdirSync(path.join(project, '.claude')); fs.symlinkSync(out, path.join(project, '.claude/skills'));
  assert.match(run([], { project }).stderr, /leads outside the project/);
  assert.deepEqual(fs.readdirSync(out), []);
});

test('agents say where their files are when Claude Code starts in a subfolder; an older version says so', { skip }, () => {
  const r = run([]);
  for (const f of fs.readdirSync(installed(r, 'agents'))) assert.match(fs.readFileSync(installed(r, `agents/${f}`), 'utf8'), /^---\n[\s\S]*?\n---\n\nPaths that start with `\.claude\/` are in the project folder/, f);
  const manifest = installed(r, 'arcvance-skills.json');
  const m = JSON.parse(fs.readFileSync(manifest, 'utf8')); m.version = '9.9.9';
  fs.writeFileSync(manifest, JSON.stringify(m));
  assert.match(run(['update'], { project: r.project }).stdout, /had the newer version 9\.9\.9/);
});

test('one version everywhere, and it steps the way we release', () => {
  assert.equal(json('package.json').version, json('.claude-plugin/plugin.json').version);
  assert.equal(next('0.1.0', 'patch'), '0.1.1'); assert.equal(next('0.1.7', 'major'), '1.0.0'); assert.equal(next('0.9.0', '0.1.0'), '0.1.0');
  assert.throws(() => next('0.1.0', 'big'), /major/);
  // CI makes the GitHub release from these notes.
  assert.ok(notes(fs.readFileSync(path.join(repo, 'CHANGELOG.md'), 'utf8'), json('package.json').version).length > 20, 'the changelog has notes for this version');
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

const skillsOf = (r) => fs.readdirSync(path.join(r.claude, 'skills')).filter((s) => fs.existsSync(path.join(r.claude, 'skills', s, 'SKILL.md'))).sort();
const saved = (r) => JSON.parse(fs.readFileSync(path.join(r.claude, 'arcvance-skills.json'), 'utf8')).skills;

test('each skill can be installed alone, with everything it needs and nothing of the pilot', { skip }, async () => {
  const seen = new Set();
  for (const c of CHOICES) {
    const files = needed([c.name]); files.forEach((f) => seen.add(f));
    for (const s of c.skills) assert.ok(files.includes(`skills/${s}/SKILL.md`) && (s === 'arcvance' || files.includes(`agents/${s.replace(/^(arcvance|arc)-/, '')}.md`)), `${c.name}: ${s}`);
    if (c.name !== 'arcvance') assert.ok(!files.includes('skills/arcvance/SKILL.md'), c.name);
    for (const f of files) {
      const text = fs.readFileSync(path.join(repo, f), 'utf8');
      if (f.endsWith('.mjs')) for (const [, to] of text.matchAll(/from '(\.{1,2}\/[^']+)'/g)) assert.ok(files.includes(path.posix.join(path.posix.dirname(f), to)), `${c.name}: ${f} needs ${to}`);
      if (f.endsWith('.md')) for (const [, to] of text.matchAll(/arcvance\/((?:scripts|references)\/[\w./-]+\.(?:mjs|md))/g)) assert.ok(files.includes(`skills/arcvance/${to}`), `${c.name}: ${f} names ${to}`);
    }
  }
  const all = needed(CHOICES.map((c) => c.name)); assert.deepEqual(all.filter((f) => !seen.has(f)), [], 'a file that no choice brings along');
  const r = run(['add', 'seo']); assert.equal(r.status, 0, r.stderr); assert.deepEqual(skillsOf(r), ['arcvance-seo']);
  assert.ok(!fs.existsSync(path.join(r.claude, 'settings.json')), 'hooks belong to the pilot');
  const go = spawnSync(process.execPath, [path.join(r.claude, 'skills/arcvance/scripts/visibility.mjs'), '--help'], { encoding: 'utf8' }); assert.equal(go.status, 0, go.stderr);
  assert.match(fs.readFileSync(path.join(r.claude, 'skills/arcvance-seo/SKILL.md'), 'utf8'), /Not installed here: `\/arcvance`.*add arcvance`/);
});

test('the choice is kept, grows with add and shrinks with remove', { skip }, () => {
  const r = run(['add', '/arcvance-seo,GEO', 'arcvance-fix']); const go = (...a) => { const x = run(a, { project: r.project }); assert.equal(x.status, 0, x.stderr); return x; };
  assert.deepEqual(saved(r), ['seo', 'geo', 'fix']);
  go(); go('update'); assert.deepEqual(saved(r), ['seo', 'geo', 'fix'], 'no terminal, no question, same choice');
  go('add', 'arcvance'); assert.ok(skillsOf(r).includes('arc-brd')); assert.ok(JSON.parse(fs.readFileSync(path.join(r.claude, 'settings.json'), 'utf8')).hooks.Stop);
  assert.match(go('remove', 'explain').stdout, /part of arcvance/); assert.ok(skillsOf(r).includes('explain'));
  go('remove', 'arc-brd', 'fix', 'explain', 'questionnaire'); assert.deepEqual(skillsOf(r), ['arcvance-geo', 'arcvance-seo']);
  assert.doesNotMatch(fs.existsSync(path.join(r.claude, 'settings.json')) ? fs.readFileSync(path.join(r.claude, 'settings.json'), 'utf8') : '', /arc\.mjs/);
  assert.match(go('list').stdout, /\[x\] seo[\s\S]*\[ \] secure/);
  assert.match(go('remove', 'grill').stdout, /Nothing was changed/);
  go('--all'); assert.equal(saved(r), 'all'); assert.equal(skillsOf(r).length, 30);
  go('remove', ...CHOICES.map((c) => c.name)); assert.ok(!fs.existsSync(path.join(r.claude, 'arcvance-skills.json')));
});

test('a wrong name, a name without a command and an install from before the choice', { skip }, () => {
  const wrong = run(['add', 'seoo']); assert.equal(wrong.status, 1); assert.match(wrong.stderr, /no skill is called seoo.*seo, aeo, geo/); assert.ok(!fs.existsSync(wrong.claude));
  for (const a of [['add'], ['remove'], ['seo'], ['add', 'seo', '--fast']]) assert.equal(run(a).status, 1, a.join(' '));
  const r = run([]); const f = path.join(r.claude, 'arcvance-skills.json'); const m = JSON.parse(fs.readFileSync(f, 'utf8')); delete m.skills; m.version = '0.1.4'; fs.writeFileSync(f, JSON.stringify(m));
  assert.equal(run(['update'], { project: r.project }).status, 0); assert.equal(skillsOf(r).length, 30, 'an older install had everything and keeps it');
});
