// skills/ is what "npx skills add arcvance/skills" installs, one folder at a time. Each must work with nothing beside it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { next } from '../scripts/version.mjs';
import { notes } from '../scripts/notes.mjs';
import { GROUPS, SKILLS, stale } from '../scripts/build.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const alone = (skill) => { const d = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'arc-one-')), '.claude/skills', skill); fs.cpSync(path.join(repo, 'skills', skill), d, { recursive: true }); return d; };

test('skills/ is what src/ makes, and holds every skill people can choose', () => {
  assert.deepEqual(stale(), [], 'run npm run build');
  assert.deepEqual([...SKILLS].sort(), fs.readdirSync(path.join(repo, 'src/skills')).filter((n) => !n.startsWith('arc-')).sort());
  const plugins = JSON.parse(fs.readFileSync(path.join(repo, '.claude-plugin/marketplace.json'), 'utf8')).plugins;
  assert.deepEqual(plugins.map((p) => [p.name, p.skills]), GROUPS.map((g) => [g.name, g.skills.map((s) => `./skills/${s}`)]));
});

test('each skill, copied alone, finds every file it names', () => {
  for (const skill of SKILLS) {
    const dir = alone(skill); const files = path.join(dir, 'files');
    for (const f of walk(dir)) {
      const name = `${skill}: ${path.relative(dir, f)}`; if (!/\.(md|mjs)$/.test(f)) continue;
      const text = fs.readFileSync(f, 'utf8');
      assert.doesNotMatch(text, /CLAUDE_PLUGIN_ROOT|arcvance-skills:|CLAUDE_SKILL_DIR\}\/\.\./, name);
      if (f !== path.join(dir, 'SKILL.md')) assert.doesNotMatch(text, /\$\{CLAUDE_SKILL_DIR\}/, `${name} is read as a file, so nothing fills this in`);
      const named = [
        ...[...text.matchAll(/\$\{CLAUDE_SKILL_DIR\}\/([\w./-]+\.(?:md|mjs))/g)].map((m) => path.join(dir, m[1])),
        ...[...text.matchAll(/<skills folder>\/([\w./-]+\.(?:md|mjs))/g)].map((m) => path.join(files, m[1])),
        ...(f.endsWith('.mjs') ? [...text.matchAll(/(?:from|import\() ?'(\.{1,2}\/[^']+)'/g)].map((m) => path.join(path.dirname(f), m[1])) : []),
        ...(f.endsWith('.md') ? [...text.matchAll(/\]\((references\/[^)]+)\)/g)].map((m) => path.join(path.dirname(f), m[1])) : []),
      ];
      for (const n of named) assert.ok(fs.existsSync(n), `${name} names ${path.relative(dir, n)}`);
      if (f.endsWith('.md')) for (const [, a] of text.matchAll(/`arcvance-([a-z]+)` agent/g)) assert.ok(fs.existsSync(path.join(files, 'agents', `arcvance-${a}.md`)), `${name} starts ${a}`);
    }
  }
});

test('the scripts start from a skill that was copied alone', () => {
  const runs = { 'arcvance-seo': 'visibility', 'arcvance-aeo': 'visibility', 'arcvance-geo': 'visibility', 'arcvance-content': 'content', 'arcvance-secure': 'secure', 'arcvance-audit': 'check', 'arcvance-launch': 'check', 'arcvance-care': 'check', 'arcvance-access': 'check', 'arcvance-quote': 'quote', 'arcvance-fix': 'arc', arcvance: 'arc' };
  for (const [skill, script] of Object.entries(runs)) {
    const dir = alone(skill);
    const r = spawnSync(process.execPath, [path.join(dir, `files/arcvance/scripts/${script}.mjs`), '--help'], { cwd: path.dirname(dir), encoding: 'utf8' });
    assert.doesNotMatch(r.stderr, /ERR_MODULE_NOT_FOUND|Cannot find|SyntaxError|ENOENT/, `${skill}: ${r.stderr}`); assert.ok((r.stdout + r.stderr).trim(), skill);
  }
});

test('Arc Pilot brings its phases, their agents and the hooks', () => {
  const dir = alone('arcvance'); const head = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8').split('\n---\n')[0];
  for (const p of fs.readdirSync(path.join(repo, 'src/skills')).filter((n) => n.startsWith('arc-'))) {
    assert.ok(fs.existsSync(path.join(dir, 'files', p, 'SKILL.md')), p); assert.ok(fs.existsSync(path.join(dir, 'files/agents', `arcvance-${p.slice(4)}.md`)), p);
  }
  assert.ok(fs.existsSync(path.join(dir, 'files/agents/arcvance-review.md')));
  for (const e of ['PostToolUse', 'Stop', 'SubagentStop']) assert.match(head, new RegExp(`^  ${e}:$`, 'm'));
  const project = path.resolve(dir, '../../..');
  for (const [, command] of head.matchAll(/command: (".*")$/gm)) {
    const script = JSON.parse(command).match(/^node "(.*)" hook$/)[1].replace('${CLAUDE_PROJECT_DIR}', project);
    const r = spawnSync(process.execPath, [script, 'hook'], { cwd: project, input: '{"hook_event_name":"Stop"}', encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout, '');
  }
});

test('one version everywhere, and it steps the way we release', () => {
  const json = (f) => JSON.parse(fs.readFileSync(path.join(repo, f), 'utf8'));
  assert.equal(json('package.json').version, json('src/.claude-plugin/plugin.json').version);
  assert.equal(json('package.json').private, true, 'nothing goes to npm');
  assert.equal(next('0.1.0', 'patch'), '0.1.1'); assert.equal(next('0.1.7', 'major'), '1.0.0'); assert.equal(next('0.9.0', '0.1.0'), '0.1.0');
  assert.throws(() => next('0.1.0', 'big'), /major/);
  // CI makes the GitHub release from these notes.
  assert.ok(notes(fs.readFileSync(path.join(repo, 'CHANGELOG.md'), 'utf8'), json('package.json').version).length > 20, 'the changelog has notes for this version');
});
