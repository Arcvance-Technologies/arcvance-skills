#!/usr/bin/env node
// Makes skills/ from src/: npm run build. Never edit skills/ by hand.
//
// "npx skills add arcvance/skills" copies one skill folder at a time and nothing else: no agents, no hooks, no shared
// scripts. So every folder in skills/ carries all it needs in files/, laid out exactly as in src/skills:
//
//   skills/arcvance-seo/SKILL.md                     what Claude Code loads
//   skills/arcvance-seo/files/arcvance/scripts/...   the scripts and guides it uses
//   skills/arcvance-seo/files/agents/arcvance-seo.md its agent, started as a general-purpose agent
//
// The text keeps saying "<skills folder>/arcvance/..."; here that folder is files/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const SRC = path.join(root, 'src');
const TEXT = /\.(md|mjs|js|json|html|css|txt)$/;
// In src/ the names are those of a plugin; installed as skills they are plain ones.
const rewrite = (text) => text
  .replace(/\/arcvance-skills:([a-z-]+)/g, '/$1')
  .replaceAll('arcvance-skills:<phase>', 'arcvance-<phase>')
  .replace(/arcvance-skills:([a-z]+)/g, 'arcvance-$1');
export const ADD = 'npx skills@latest add arcvance/skills';

// The groups people see in the list, in marketplace.json. The names are sorted there by the skills command.
export const GROUPS = [
  { name: 'build-a-product', description: 'From one sentence to tested code, run by Arc Pilot, and a look back afterwards.', skills: ['arcvance', 'retro'] },
  { name: 'check-and-launch', description: 'Leaked keys, code audit, launch, monthly care and accessibility.', skills: ['arcvance-secure', 'arcvance-audit', 'arcvance-launch', 'arcvance-care', 'arcvance-access'] },
  { name: 'everyday-tools', description: 'Fix a bug, test a plan, explain simply, ask somebody else, write a quotation.', skills: ['arcvance-fix', 'grill', 'explain', 'questionnaire', 'arcvance-quote'] },
  { name: 'get-found', description: 'SEO, AEO and GEO: be found in search, be the answer, be named by AI assistants, and write the missing pages.', skills: ['arcvance-seo', 'arcvance-aeo', 'arcvance-geo', 'arcvance-content'] },
];
export const SKILLS = GROUPS.flatMap((g) => g.skills);

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const rel = (from, f) => path.relative(from, f).split(path.sep).join('/');
const EVERY = [...walk(path.join(SRC, 'skills')), ...walk(path.join(SRC, 'agents'))].map((f) => rel(SRC, f));
const source = (f) => fs.readFileSync(path.join(SRC, f), 'utf8');

// What one skill uses, followed from its own text: its agents, the shared guides and scripts, and what those import.
// Agents named inside scripts are not followed: only Arc Pilot starts those.
function closure(skill) {
  const take = new Set(); const queue = [];
  const add = (f) => { if (EVERY.includes(f) && !take.has(f)) { take.add(f); queue.push(f); } };
  const all = (start) => EVERY.filter((f) => f.startsWith(start)).forEach(add);
  all(`skills/${skill}/`);
  if (skill === 'arcvance') {
    for (const f of EVERY) if (/^skills\/arc-/.test(f)) { add(f); const a = f.match(/^skills\/arc-([a-z]+)\//)[1]; add(`agents/${a}.md`); }
  }
  while (queue.length) {
    const f = queue.shift(); if (!TEXT.test(f)) continue;
    const text = source(f);
    if (f.endsWith('.mjs')) {
      for (const [, to] of text.matchAll(/['"](\.{1,2}\/[\w./-]+)['"]/g)) add(path.posix.normalize(path.posix.join(path.posix.dirname(f), to)));
      for (const [, name] of text.matchAll(/['"]([\w-]+\.(?:webp|png|svg|json|md|html|mjs))['"]/g)) add(`${path.posix.dirname(f)}/${name}`);
    } else {
      for (const [, a] of text.matchAll(/(?<!\/)arcvance-skills:([a-z]+)/g)) add(`agents/${a}.md`);
      for (const [name] of text.matchAll(/(?:[\w-]+\/)*[\w-]+\.(?:mjs|md)\b/g)) {
        const tail = `/${name.replace(/^.*?((?:scripts|references)\/)/, '$1')}`;
        EVERY.filter((x) => /^skills\/arcvance\/(scripts|references)\//.test(x) && x.endsWith(tail)).forEach(add);
      }
    }
  }
  return [...take];
}

const quoted = (line) => line.replace(/^(description|argument-hint): (?!["'])(.*)$/, (_, k, v) => `${k}: ${JSON.stringify(v)}`);

// SKILL.md: Claude Code fills in ${CLAUDE_SKILL_DIR} here, and only here.
function top(skill, text, agents, others) {
  const [, head, body] = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const here = (t) => rewrite(t)
    .replaceAll('${CLAUDE_SKILL_DIR}/..', '${CLAUDE_SKILL_DIR}/files')
    .replace(/\$\{CLAUDE_SKILL_DIR\}\/(scripts|references)\//g, `\${CLAUDE_SKILL_DIR}/files/${skill}/$1/`);
  const lines = here(head).split('\n').map(quoted);
  if (skill === 'arcvance') lines.push(...hooks());
  const notes = [];
  if (agents.length) {
    notes.push(`## Agents in this skill

The agents named here (${agents.map((a) => `\`arcvance-${a}\``).join(', ')}) are files in this skill, not installed agents. To start \`arcvance-<name>\`: use the Agent tool with \`subagent_type\` \`general-purpose\`, the \`model\` this skill names for it, or else the \`model\` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read \`\${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md\` first: it is who you are and how you work. Use only the tools it lists. The skills folder is \`\${CLAUDE_SKILL_DIR}/files\`.

Send it later messages with SendMessage, as with any agent.`);
  }
  const named = others.filter((o) => new RegExp(`/${o}(?![\\w-])`).test(body.replace(/\$\{CLAUDE[^\s`]*/g, '')));
  if (named.length) notes.push(`Separate skills, perhaps not installed: ${named.map((o) => `\`/${o}\``).join(', ')}. When one is not in your list of skills, name it only with how to add it: \`${ADD} --skill <name>\`.`);
  return `---\n${lines.join('\n')}\n---\n${here(body).trimEnd()}\n${notes.length ? `\n${notes.join('\n\n')}\n` : ''}`;
}

// Hooks that live as long as the session in which /arcvance was called.
function hooks() {
  const events = JSON.parse(source('hooks/hooks.json')).hooks; const out = ['hooks:'];
  for (const [event, entries] of Object.entries(events)) {
    if (event === 'SessionStart') continue; // over before a skill can be called
    out.push(`  ${event}:`);
    for (const e of entries) {
      out.push(e.matcher ? `    - matcher: ${JSON.stringify(e.matcher)}\n      hooks:` : '    - hooks:');
      for (const h of e.hooks) out.push('        - type: command', `          command: ${JSON.stringify(h.command.replace('${CLAUDE_PLUGIN_ROOT}/skills/arcvance/', '${CLAUDE_PROJECT_DIR}/.claude/skills/arcvance/files/arcvance/'))}`, `          timeout: ${h.timeout}`);
    }
  }
  return out;
}

// Every other text: read as a file, so nothing is filled in and the folder is named in words.
function inner(skill, f, text) {
  const t = rewrite(text.replaceAll('${CLAUDE_PLUGIN_ROOT}/skills/', '<skills folder>/').replaceAll('${CLAUDE_SKILL_DIR}/../', '<skills folder>/'));
  return t.replaceAll(`\`<skills folder>/${skill}/SKILL.md\``, '`SKILL.md` one folder above the skills folder');
}

// Every generated file: its path from the project's root -> { data, mode }.
export function bundles() {
  const out = new Map();
  const put = (f, data, mode = 0o644) => out.set(f, { data: Buffer.from(data), mode });
  for (const skill of SKILLS) {
    const files = closure(skill); const agents = files.filter((f) => f.startsWith('agents/')).map((f) => path.basename(f, '.md')).sort();
    for (const f of files) {
      if (f === `skills/${skill}/SKILL.md`) { put(f, top(skill, source(f), agents, SKILLS.filter((s) => s !== skill))); continue; }
      const to = `skills/${skill}/files/${f.replace(/^skills\//, '').replace(/^agents\//, 'agents/arcvance-')}`;
      const { mode } = fs.statSync(path.join(SRC, f));
      const data = fs.readFileSync(path.join(SRC, f));
      put(to, TEXT.test(f) ? inner(skill, f, data.toString('utf8')) : data, mode & 0o111 ? 0o755 : 0o644);
    }
  }
  const market = JSON.parse(fs.readFileSync(path.join(root, '.claude-plugin/marketplace.json'), 'utf8'));
  market.plugins = GROUPS.map((g) => ({ name: g.name, source: './', strict: false, description: g.description, skills: g.skills.map((s) => `./skills/${s}`) }));
  put('.claude-plugin/marketplace.json', `${JSON.stringify(market, null, 2)}\n`);
  return out;
}

// What on disk differs from what src/ gives now.
export function stale() {
  const want = bundles(); const at = path.join(root, 'skills');
  const have = fs.existsSync(at) ? walk(at).map((f) => rel(root, f)) : [];
  return [
    ...have.filter((f) => !want.has(f) && path.basename(f) !== '.DS_Store').map((f) => `${f} does not come from src/`),
    ...[...want].filter(([f, { data }]) => !fs.existsSync(path.join(root, f)) || !fs.readFileSync(path.join(root, f)).equals(data)).map(([f]) => `${f} is out of date`),
  ];
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = bundles();
  // Only what was generated before is replaced; anything else in skills/ stops the build.
  const mine = new Set(SKILLS); const at = path.join(root, 'skills');
  const foreign = fs.existsSync(at) ? fs.readdirSync(at).filter((n) => !mine.has(n) && n !== '.DS_Store') : [];
  if (foreign.length) { console.error(`skills/ is made from src/. Move these to src/skills first: ${foreign.join(', ')}`); process.exit(1); }
  for (const s of SKILLS) fs.rmSync(path.join(at, s), { recursive: true, force: true });
  for (const [f, { data, mode }] of files) {
    const to = path.join(root, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, data); fs.chmodSync(to, mode);
  }
  console.log(`skills/: ${SKILLS.length} skills, ${files.size - 1} files`);
}
