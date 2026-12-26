#!/usr/bin/env node
// Every check a pull request must pass, in one command: npm run validate
// CI runs exactly this with --ci, which also makes "claude plugin validate" required.
// No dependencies: Node.js 18 or newer is enough.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stale } from './build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ci = process.argv.includes('--ci');
const windows = process.platform === 'win32';
const rel = (f) => path.relative(root, f).split(path.sep).join('/');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const exists = (f) => fs.existsSync(path.join(root, f));
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: root, encoding: 'utf8', shell: windows, ...opts });

const results = [];
function check(name, fn) {
  try {
    const problems = [fn()].flat().filter(Boolean);
    results.push({ name, ok: problems.length === 0, problems });
  } catch (e) {
    results.push({ name, ok: false, problems: [e.message] });
  }
}
const skip = (name, why) => results.push({ name, ok: true, skipped: why, problems: [] });

function walk(dir, keep = () => true) {
  if (!exists(dir)) return [];
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const p = `${dir}/${e.name}`;
    return e.isDirectory() ? walk(p, keep) : keep(p) ? [p] : [];
  });
}

// "---\nkey: value\n---" at the top of a Markdown file
function frontmatter(file) {
  const m = read(file).match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  return Object.fromEntries(m[1].split(/\r?\n/).filter((l) => /^[\w-]+:/.test(l)).map((l) => {
    const i = l.indexOf(':');
    return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
  }));
}

const json = {};
check('JSON files parse', () => {
  const files = ['package.json', 'src/.claude-plugin/plugin.json', '.claude-plugin/marketplace.json', 'src/hooks/hooks.json'];
  return files.map((f) => {
    if (!exists(f)) return `${f} is missing`;
    try { json[f] = JSON.parse(read(f)); } catch (e) { return `${f}: ${e.message}`; }
  });
});

check('Package details', () => {
  const p = json['package.json'] ?? {};
  return [
    p.private !== true && 'package.json must say "private": true; the skills are installed from GitHub, not npm',
    p.license !== 'MIT' && `package.json license is "${p.license}", expected "MIT"`,
    !exists('LICENSE') && 'LICENSE file is missing',
    !/^\d+\.\d+\.\d+$/.test(p.version ?? '') && `package.json version "${p.version}" is not x.y.z`,
  ];
});

check('Versions match', () => {
  const a = json['package.json']?.version;
  const b = json['src/.claude-plugin/plugin.json']?.version;
  return a !== b && `package.json is ${a} but src/.claude-plugin/plugin.json is ${b}; run npm run bump`;
});

check('skills/ is made from src/', () => stale().slice(0, 10).map((p) => `${p}; run npm run build`));

check('Every skill to install is in one group, and the plugin is complete', () => {
  const plugin = json['src/.claude-plugin/plugin.json'] ?? {};
  const listed = (json['.claude-plugin/marketplace.json']?.plugins ?? []).flatMap((p) => p.skills ?? []);
  return [
    !plugin.name && 'plugin.json has no name',
    !plugin.description && 'plugin.json has no description',
    ...listed.filter((s, i) => listed.indexOf(s) !== i).map((s) => `${s} is in two groups`),
    ...listed.filter((s) => !exists(`${s}/SKILL.md`)).map((s) => `marketplace.json lists ${s}, which does not exist`),
  ];
});

check('Skills have a name and description', () => {
  const dirs = fs.readdirSync(path.join(root, 'src/skills'), { withFileTypes: true }).filter((d) => d.isDirectory());
  if (dirs.length === 0) return 'no skills found';
  return dirs.flatMap(({ name }) => {
    const f = `src/skills/${name}/SKILL.md`;
    if (!exists(f)) return `${f} is missing`;
    const fm = frontmatter(f);
    if (!fm) return `${f} has no frontmatter`;
    return [
      fm.name !== name && `${f}: name is "${fm.name}", expected "${name}" (the folder name)`,
      !fm.description && `${f}: description is missing`,
      // Strict YAML readers, such as "npx skills", skip a skill whose plain text holds ": ".
      ...Object.entries(fm).filter(([, v]) => !/^["']/.test(v) && /: /.test(v)).map(([k]) => `${f}: put ${k} in quotes; it holds ": "`),
      fm.description && fm.description.length > 1024 && `${f}: description is ${fm.description.length} characters; keep it under 1024`,
    ];
  });
});

check('Agents have a name, description and known model', () => {
  return walk('src/agents', (p) => p.endsWith('.md')).flatMap((f) => {
    const fm = frontmatter(f);
    const name = path.basename(f, '.md');
    if (!fm) return `${f} has no frontmatter`;
    return [
      fm.name !== name && `${f}: name is "${fm.name}", expected "${name}" (the file name)`,
      !fm.description && `${f}: description is missing`,
      fm.model && !['opus', 'sonnet', 'haiku', 'inherit'].includes(fm.model) && `${f}: unknown model "${fm.model}"`,
    ];
  });
});

check('Hooks point to files that exist', () => {
  const hooks = json['src/hooks/hooks.json']?.hooks ?? {};
  const commands = Object.values(hooks).flat().flatMap((h) => h.hooks ?? []).map((h) => h.command ?? '');
  return commands.flatMap((c) => [...c.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"' ]+)/g)].map((m) => !exists(`src/${m[1]}`) && `hooks.json runs ${m[1]}, which does not exist`));
});

check('JavaScript files compile', () => {
  const files = ['scripts', 'src', 'tests'].flatMap((d) => walk(d, (p) => p.endsWith('.mjs') || p.endsWith('.js')));
  return files.map((f) => {
    const r = run(process.execPath, ['--check', f]);
    return r.status !== 0 && `${f}: ${(r.stderr || '').trim().split('\n').slice(0, 3).join(' ')}`;
  });
});

check('Links between files resolve', () => {
  const docs = ['README.md', 'CONTRIBUTING.md', 'SECURITY.md', 'CHANGELOG.md', ...walk('src/skills', (p) => p.endsWith('.md')), ...walk('src/agents', (p) => p.endsWith('.md')), ...walk('docs', (p) => p.endsWith('.md'))].filter(exists);
  return docs.flatMap((f) => [...read(f).replace(/```[\s\S]*?```/g, '').matchAll(/\]\(([^)\s]+)\)/g)]
    .map((m) => m[1].split('#')[0])
    .filter((target) => target && !/^[a-z]+:/i.test(target))
    .map((target) => !fs.existsSync(path.join(root, path.dirname(f), decodeURI(target))) && `${f} links to ${target}, which does not exist`));
});

check('Tests pass', () => {
  const tests = walk('tests', (p) => p.endsWith('.test.mjs'));
  if (tests.length === 0) return 'no tests found in tests/';
  const r = run(process.execPath, ['--test', ...tests], { env: { ...process.env, NODE_TEST_CONTEXT: undefined } });
  const summary = (r.stdout.match(/^# (tests|pass|fail) \d+$/gm) ?? []).join(', ').replace(/# /g, '');
  if (r.status === 0) return false;
  // Name the test and its error here: a test that fails only in CI cannot be looked up on your machine.
  const lines = r.stdout.split('\n'); const failed = lines.flatMap((l, i) => (/^\s*not ok/.test(l) ? [lines.slice(i, i + 25).join('\n')] : []));
  return `node --test failed (${summary || 'no summary'}).\n${failed.join('\n').slice(0, 6000)}`;
});

// Claude Code's own validator. Optional on your machine, required in CI.
const claude = run('claude', ['--version']);
if (claude.status === 0) {
  check('claude plugin validate', () => {
    return ['.', 'src'].map((dir) => {
      const r = run('claude', ['plugin', 'validate', dir]);
      return r.status !== 0 && `claude plugin validate ${dir} failed:\n${`${r.stdout}\n${r.stderr}`.trim().split('\n').slice(-12).join('\n')}`;
    });
  });
} else if (ci) {
  results.push({ name: 'claude plugin validate', ok: false, problems: ['Claude Code is not installed in CI; install @anthropic-ai/claude-code first'] });
} else {
  skip('claude plugin validate', 'Claude Code is not installed here; CI runs it');
}

let failed = 0;
for (const r of results) {
  if (r.skipped) console.log(`-  ${r.name} (skipped: ${r.skipped})`);
  else if (r.ok) console.log(`✓  ${r.name}`);
  else {
    failed++;
    console.log(`✗  ${r.name}`);
    for (const p of r.problems) console.log(`     ${p.replace(/\n/g, '\n     ')}`);
  }
}
console.log(failed ? `\n${failed} of ${results.length} checks failed.` : `\nAll ${results.length} checks passed.`);
process.exitCode = failed ? 1 : 0;
