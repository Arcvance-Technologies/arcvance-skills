import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { checkTickets, PHASES, ticketModel, existingCode, checkFinish, alreadyThere, mustIds, resultWord, ticketIdsIn, usedArcPilot } from '../src/skills/arcvance/scripts/arc.mjs';
import { REQUIRED, check, render } from '../src/skills/arcvance/scripts/report.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = path.join(repo, 'src/skills/arcvance/scripts/arc.mjs');
const project = () => fs.mkdtempSync(path.join(os.tmpdir(), 'arc-'));
// Who is signed in comes from git; each test says who it is, whatever this machine's own settings are.
const as = (email) => ({ ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', ...(email ? { GIT_CONFIG_COUNT: '2', GIT_CONFIG_KEY_0: 'user.email', GIT_CONFIG_VALUE_0: email, GIT_CONFIG_KEY_1: 'user.name', GIT_CONFIG_VALUE_1: email.split('@')[0] } : { GIT_CONFIG_COUNT: '0' }) });
const arc = (cwd, args, input, email = 'asha@example.com') => spawnSync('node', [script, ...args], { cwd, input, encoding: 'utf8', env: as(email) });
const ok = (cwd, ...args) => { const r = arc(cwd, args); assert.equal(r.status, 0, r.stderr); return r.stdout; };
const fails = (cwd, re, ...args) => { const r = arc(cwd, args); assert.equal(r.status, 1); assert.match(r.stderr, re); };
const okAs = (email, cwd, ...args) => { const r = arc(cwd, args, undefined, email); assert.equal(r.status, 0, r.stderr); return r.stdout; };
const failsAs = (email, cwd, re, ...args) => { const r = arc(cwd, args, undefined, email); assert.equal(r.status, 1); assert.match(r.stderr, re); };
const idea = () => {
  const d = project();
  ok(d, 'config', 'tracker', 'local');
  ok(d, 'new', 'movies', 'movie reservation');
  return d;
};
const BODY = { discover: 'Exists: yes\nTop rated: BookMyShow (https://in.bookmyshow.com), 4.6 from 1.2M ratings', ideas: '## New ideas\n1. Group seat polls' };
const finish = (d, p) => {
  fs.writeFileSync(path.join(d, '.arcvance/movies', `${p}.md`), BODY[p] ?? 'x');
  fs.writeFileSync(path.join(d, '.arcvance/movies', `${p}.html`), 'x');
  ok(d, 'start', p); ok(d, 'done', p, `${p}.md`, `${p} summary`);
};

test('a new project asks for setup', () => assert.match(ok(project(), 'status'), /NO_SETUP/));

test('progress and an open question survive a new session', () => {
  const d = idea();
  finish(d, 'discover');
  ok(d, 'start', 'market'); ok(d, 'ask', 'market', 'Which countries?');
  let s = ok(d, 'status');
  assert.match(s, /"tracker":"local"/); assert.match(s, /discover: done/); assert.match(s, /next: reverse/);
  assert.match(s, /OPEN QUESTION \(market\): Which countries\?/);
  fails(d, /already open/, 'ask', 'market', 'Another?');
  ok(d, 'answer', 'ભારત');
  s = ok(d, 'status');
  assert.doesNotMatch(s, /OPEN QUESTION/); assert.match(s, /Which countries\? => ભારત/);
});

test('a half-finished phase resumes from its note', () => {
  const d = idea();
  fails(d, /not started/, 'note', 'discover', 'x');
  ok(d, 'start', 'discover');
  assert.match(ok(d, 'status'), /UNFINISHED discover: started, no note/);
  ok(d, 'note', 'discover', 'done: 3 apps; left: table');
  assert.match(ok(d, 'status'), /UNFINISHED discover: done: 3 apps; left: table/);
  finish(d, 'discover');
  assert.doesNotMatch(ok(d, 'status'), /UNFINISHED/);
});

test('a teammate keeps the project choices and is never asked for a language', () => {
  const d = idea();
  ok(d, 'config', 'style', 'technical');
  assert.equal(fs.readFileSync(path.join(d, '.arcvance/.gitignore'), 'utf8'), 'me.json\n*/activity.jsonl\n.lock*\n');
  fs.rmSync(path.join(d, '.arcvance/me.json')); // what a fresh clone looks like
  const s = ok(d, 'status');
  assert.doesNotMatch(s, /NO_LANGUAGE/); assert.match(s, /"tracker":"local"/); assert.match(s, /movies\*/); assert.doesNotMatch(s, /technical/);
});

test('phases carry on by themselves, in order', () => {
  const d = idea();
  fails(d, /finish, approve or skip first/, 'start', 'brd');
  finish(d, 'discover'); ok(d, 'skip', 'reverse', 'no target'); finish(d, 'market');
  ok(d, 'start', 'ideas');
  fs.writeFileSync(path.join(d, '.arcvance/movies/ideas.md'), BODY.ideas);
  assert.match(ok(d, 'done', 'ideas', 'ideas.md', 's'), /next: the requirements interview \(brd\)/);
  assert.match(ok(d, 'next'), /NEXT run brd: asks first/);
  fails(d, /not waiting/, 'approve', 'ideas');
  assert.match(ok(d, 'status'), /ideas: done/);
});

test('a don\'t-build verdict always waits for the owner', () => {
  const d = idea();
  finish(d, 'discover'); ok(d, 'skip', 'reverse', 'no target'); finish(d, 'market');
  ok(d, 'start', 'ideas');
  fs.writeFileSync(path.join(d, '.arcvance/movies/ideas.md'), `**Don't build it.** Nobody pays for this.\n${BODY.ideas}`);
  assert.match(ok(d, 'done', 'ideas', 'ideas.md', 's'), /waits for the owner/);
  assert.match(ok(d, 'next'), /NEXT approve ideas: the verdict is don't build/);
  fails(d, /ideas/, 'start', 'brd');
  ok(d, 'approve', 'ideas'); ok(d, 'start', 'brd');
});

test('with approvals ask, every deciding phase waits for approval', () => {
  const d = idea();
  ok(d, 'config', 'approvals', 'ask');
  finish(d, 'discover'); ok(d, 'skip', 'reverse', 'no target'); finish(d, 'market'); finish(d, 'ideas');
  fails(d, /ideas/, 'start', 'brd');
  ok(d, 'approve', 'ideas'); ok(d, 'start', 'brd');
  fails(d, /does not exist/, 'done', 'brd', 'missing.md', 's');
  fails(d, /not waiting/, 'approve', 'brd');
});

test('reopening marks later work stale but keeps skips', () => {
  const d = idea();
  finish(d, 'discover'); ok(d, 'skip', 'reverse', 'no target'); finish(d, 'market');
  ok(d, 'reopen', 'discover');
  const s = ok(d, 'status');
  assert.match(s, /discover: stale/); assert.match(s, /reverse: skipped/); assert.match(s, /market: stale/);
});

test('bad names and broken state are refused', () => {
  const d = idea();
  fails(d, /kebab/, 'new', '../evil', 'x'); fails(d, /kebab/, 'new', 'usage', 'x'); fails(d, /already exists/, 'new', 'movies', 'x');
  fails(d, /unknown phase/, 'start', 'nope');
  fs.writeFileSync(path.join(d, '.arcvance/movies/state.json'), '{bad');
  fails(d, /not valid JSON/, 'status');
});

test('tokens: no double count, right phase, unrelated work left out', () => {
  const d = idea();
  ok(d, 'start', 'discover');
  const t = (min) => new Date(Date.now() + min * 60000).toISOString();
  const line = (id, at, out, content = []) => JSON.stringify({ type: 'assistant', timestamp: at, message: { id, model: 'm', content, usage: { input_tokens: 1, output_tokens: out, cache_read_input_tokens: 10, cache_creation_input_tokens: 5 } } });
  const file = path.join(d, 's1.jsonl');
  const run = () => { const r = arc(d, ['hook'], JSON.stringify({ hook_event_name: 'Stop', cwd: d, transcript_path: file })); assert.equal(r.status, 0); };
  const usage = path.join(d, '.arcvance/usage/s1.json');

  fs.writeFileSync(file, line('z', t(1), 999));
  run(); assert.ok(!fs.existsSync(usage), 'a session that never used Arcvance is not counted');

  fs.writeFileSync(file, [
    line('old', t(-60), 999),
    JSON.stringify({ type: 'user', timestamp: t(1), message: { content: '/arcvance' } }),
    line('a', t(2), 5, [{ type: 'tool_use', input: { command: 'node arc.mjs status' } }]),
    line('a', t(2), 100),
    '{"half',
  ].join('\n'));
  const subs = path.join(d, 's1/subagents'); fs.mkdirSync(subs, { recursive: true });
  fs.writeFileSync(path.join(subs, 'agent-1.jsonl'), [
    JSON.stringify({ type: 'user', timestamp: t(2), message: { content: 'Read /x/arc-market/SKILL.md' } }), line('b', t(3), 50)].join('\n'));
  run(); run();
  const u = JSON.parse(fs.readFileSync(usage));
  assert.deepEqual(u['movies/discover'].m, { in: 1, out: 100, cacheRead: 10, cacheWrite: 5 });
  assert.equal(u['movies/market'].m.out, 50);
  assert.match(ok(d, 'tokens'), /total \| \| 2 \| 150 \| 20 \| 10/);
});

test('tokens spent during setup are charged to the idea that follows', () => {
  const d = idea();
  const before = new Date(Date.now() - 60000).toISOString();
  const file = path.join(d, 's2.jsonl');
  fs.writeFileSync(file, JSON.stringify({ type: 'assistant', timestamp: before, message: { id: 'x', model: 'm', content: [{ type: 'tool_use', input: { command: 'node arc.mjs status' } }], usage: { input_tokens: 3, output_tokens: 4 } } }));
  arc(d, ['hook'], JSON.stringify({ hook_event_name: 'Stop', cwd: d, transcript_path: file }));
  assert.match(ok(d, 'tokens'), /arc-pilot \| m \| 3 \| 4/);
});

test('tokens saved under the old name, conductor, show as Arc Pilot', () => {
  const d = idea();
  fs.mkdirSync(path.join(d, '.arcvance/usage'), { recursive: true });
  fs.writeFileSync(path.join(d, '.arcvance/usage/old.json'), JSON.stringify({ 'movies/conductor': { m: { in: 7, out: 8, cacheRead: 0, cacheWrite: 0 } } }));
  const out = ok(d, 'tokens');
  assert.match(out, /arc-pilot \| m \| 7 \| 8/);
  assert.doesNotMatch(out, /conductor/);
});

test('hooks are silent outside Arcvance projects and on bad input', () => {
  const d = project();
  for (const input of ['', 'junk', JSON.stringify({ hook_event_name: 'SessionStart', cwd: d })]) {
    const r = arc(d, ['hook'], input); assert.equal(r.status, 0); assert.equal(r.stdout + r.stderr, '');
  }
});

const MORE = ['secure', 'audit', 'care', 'access', 'launch', 'quote', 'content'];
test('every phase has a skill, and only Arc Pilot costs tokens when idle', () => {
  const dirs = fs.readdirSync(path.join(repo, 'src/skills')).sort();
  // Phase skills, Arc Pilot, and four standalone skills the user calls by name (hidden from the model, so no idle cost).
  // The arcvance-* skills stay visible, so "it crashes" or "are my keys safe" starts them; their descriptions are kept short.
  const seen = ['arcvance', 'arcvance-fix', 'arcvance-seo', 'arcvance-aeo', 'arcvance-geo', ...MORE.map((n) => `arcvance-${n}`)];
  assert.deepEqual(dirs, [...seen, 'explain', 'grill', 'questionnaire', 'retro', ...[...PHASES, 'setup', 'spec', 'accept', 'security'].map((p) => `arc-${p}`)].sort());
  for (const n of dirs) {
    const text = fs.readFileSync(path.join(repo, 'src/skills', n, 'SKILL.md'), 'utf8');
    const [, fm] = text.split('---\n');
    assert.match(fm, new RegExp(`^name: ${n}$`, 'm'));
    assert.equal(/disable-model-invocation: true/.test(fm), !seen.includes(n), n);
    if (seen.includes(n)) assert.ok(fm.replace(/^allowed-tools:.*\n/m, '').length < 400, `${n}: description is too long`);
    const limit = n === 'arcvance' ? 8000 : 6000;
    assert.ok(text.length < limit, `${n} is ${text.length} characters`);
    for (const [, link] of text.matchAll(/\]\((references\/[^)]+)\)/g)) assert.ok(fs.existsSync(path.join(repo, 'src/skills', n, link)), link);
  }
});

test('every skill has its own agent, with a short description', () => {
  const dir = path.join(repo, 'src/agents');
  assert.deepEqual(fs.readdirSync(dir).sort(), [...PHASES, 'review', 'setup', 'grill', 'questionnaire', 'retro', 'explain', 'spec', 'accept', 'security', 'fix', 'seo', 'aeo', 'geo', ...MORE].map((p) => `${p}.md`).sort());
  for (const f of fs.readdirSync(dir)) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.ok(text.match(/^description: (.*)$/m)[1].length < 70, f);
    for (const [, file] of text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^`]+)/g)) assert.ok(fs.existsSync(path.join(repo, 'src', file)), file);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(dir, 'review.md'), 'utf8'), /^tools:.*(Write|Edit)/m);
});

test('tickets: order, one at a time, and no finish without review', () => {
  const d = idea();
  const dir = path.join(d, '.arcvance/movies/tickets'); fs.mkdirSync(dir);
  const put = (id, needs, status = 'todo') => fs.writeFileSync(path.join(dir, `0${id}-t.md`), `---\nid: 0${id}\ntitle: T${id}\nstatus: ${status}\nneeds: [${needs}]\nexternal:\n---\nstatus: body text\n`);
  put(1, ''); put(2, '01'); put(3, '');
  assert.match(ok(d, 'tickets'), /2 \| todo \(waits for 1\)[\s\S]*next ticket: 1 \[developer model sonnet; reviewer model sonnet: routine\]\n/);
  fails(d, /waits for: 1/, 'ticket', '2', 'doing');
  fails(d, /not been reviewed/, 'ticket', '1', 'done');
  ok(d, 'ticket', '1', 'doing');
  fails(d, /finish or block ticket 1/, 'ticket', '3', 'doing');
  assert.match(ok(d, 'tickets'), /next ticket: 1 \(already begun/);
  ok(d, 'ticket', '1', 'review');
  fails(d, /needs the independent reviewer's verdict/, 'ticket', '1', 'done');
  fails(d, /needs the independent reviewer's verdict/, 'ticket', '1', 'done', '--review', 'FIX: the hold is not released after 8 minutes');
  ok(d, 'ticket', '1', 'done', '--review', 'PASS: review agent (opus) ran npm test, 12 passed');
  const one = fs.readFileSync(path.join(dir, '01-t.md'), 'utf8');
  assert.match(one, /status: done[\s\S]*status: body text/);
  assert.match(one, /## Review\n- \d{4}-\d\d-\d\d PASS: review agent \(opus\) ran npm test, 12 passed/);
  assert.match(ok(d, 'tickets'), /finished: 1\/3\nnext ticket: 2/);
  put(1, '2'); fails(d, /circle/, 'tickets');
  put(1, '9'); fails(d, /does not exist/, 'tickets');
});

test('discover and market cannot finish without the HTML report', () => {
  const d = idea();
  fs.writeFileSync(path.join(d, '.arcvance/movies/01.md'), 'Exists: no');
  ok(d, 'start', 'discover');
  fails(d, /HTML report is missing/, 'done', 'discover', '01.md', 's');
  fs.writeFileSync(path.join(d, '.arcvance/movies/01.html'), 'x');
  fails(d, /give the \.md file/, 'done', 'discover', '01.html', 's');
  ok(d, 'done', 'discover', '01.md', 's');
});

const sample = () => JSON.parse(fs.readFileSync(path.join(repo, 'tests/market.sample.json'), 'utf8'));
test('report: the sample renders with no outside files', () => {
  const d = sample();
  assert.deepEqual(check(d), []);
  const html = render(d);
  assert.doesNotMatch(html, /<script src|<link|@import|undefined|NaN/);
  for (const id of Object.keys(REQUIRED.market)) assert.match(html, new RegExp(`id="${id}"`));
});

test('report: refuses invented, missing or broken data, and escapes text', () => {
  const broken = (fn) => { const d = sample(); fn(d, (id) => d.charts.find((c) => c.id === id)); return check(d).join('\n'); };
  assert.match(broken((d, c) => { c('users').rows[0].src = []; }), /a fact needs src/);
  assert.match(broken((d, c) => { delete c('users').rows[0].basis; }), /basis must be/);
  assert.match(broken((d, c) => { c('users').rows[0].src = ['zz']; }), /unknown source zz/);
  assert.match(broken((d, c) => { c('share').rows[0].values = [90, 40, 5]; }), /more than 100%/);
  assert.match(broken((d) => { d.charts = d.charts.filter((c) => c.id !== 'sale'); }), /chart sale: required/);
  assert.match(broken((d) => { d.sources[0].url = 'javascript:alert(1)'; }), /must start with http/);
  const d = sample(); d.title = '<img src=x onerror=alert(1)>'; d.charts[0].rows[0].note = '"><script>';
  const html = render(d);
  assert.doesNotMatch(html, /<img|"><script>/);
});

const GOOD = (id, over = {}) => {
  const h = { id, title: `"[Booking] Customer can do thing ${id}"`, type: 'feature', priority: 'must', area: 'Booking', milestone: 1, size: 'S', status: 'todo', needs: '[]', connects: '[]', covers: '[F1]', external: '', ...over.head };
  const rows = over.rows ?? [`| QA-${id}.1 | normal | free | tap a \\| b | held | auto | |`, `| QA-${id}.2 | failure | taken | tap | refused | manual | |`];
  return `---\n${Object.entries(h).map(([a, b]) => `${a}: ${b}`).join('\n')}\n---\n${['Why', 'What', 'Done when', 'Connected areas', 'How'].map((x) => `## ${x}\ntext\n`).join('\n')}\n## QA testing\n| ID | Type | Start with | Steps | Expected | Run | Result |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n\n## Not included\ntext\n`;
};

test('tickets check: complete tickets pass, weak ones are listed', () => {
  const d = idea();
  const dir = path.join(d, '.arcvance/movies/tickets'); fs.mkdirSync(dir);
  const put = (id, over) => fs.writeFileSync(path.join(dir, `0${id}.md`), GOOD(id, over));
  put(1);
  assert.match(ok(d, 'tickets', 'check'), /1 tickets with 2 QA cases: all complete/);
  fs.writeFileSync(path.join(d, '.arcvance/movies/05-brd.md'), '| F1 | a | must | x |\n| F2 | b | Must | x |\n| F3 | c | could | x |\n');
  const r = arc(d, ['tickets', 'check']).stderr;
  assert.match(r, /must requirement F2/); assert.doesNotMatch(r, /F1|F3/);
  put(1, { head: { covers: '[F1, F2]' } });
  put(2, { head: { title: 'Fix', needs: '[1]', connects: '[7]', priority: 'high' }, rows: ['| QA-2.1 | normal | a | b | | auto | |'] });
  const bad = arc(d, ['tickets', 'check']).stderr;
  for (const re of [/title must look like/, /connects to 7/, /priority must be/, /QA-2\.1: start, steps and expected/, /normal and a failure/, /regression case/]) assert.match(bad, re);
});

test('a ticket closes only after its QA cases passed', () => {
  const d = idea();
  const dir = path.join(d, '.arcvance/movies/tickets'); fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, '01.md'), GOOD(1));
  ok(d, 'ticket', '1', 'doing'); ok(d, 'ticket', '1', 'review');
  fails(d, /QA not passed: QA-1\.1 \(auto\), QA-1\.2 \(manual\)/, 'ticket', '1', 'done');
  assert.match(ok(d, 'qa', '1', 'pass', 'QA-1.1', '--evidence', 'npm test: 12 passed, hold shown'), /not passed yet: QA-1\.2/);
  ok(d, 'qa', '1', 'fail', 'QA-1.2'); fails(d, /QA-1\.2/, 'ticket', '1', 'done');
  fails(d, /no case QA-1\.9/, 'qa', '1', 'pass', 'QA-1.9', '--evidence', 'npm test passed');
  ok(d, 'qa', '1', 'pass', 'QA-1.2', '--evidence', 'manual: tapped twice on a phone, one hold'); ok(d, 'ticket', '1', 'done', '--review', 'PASS: reviewer ran both cases');
  assert.match(fs.readFileSync(path.join(dir, '01.md'), 'utf8'), /tap a \\\| b \| held \| auto \| pass \|/);
});

test('the ticket index is made from the files and follows progress', () => {
  const d = idea();
  const dir = path.join(d, '.arcvance/movies/tickets'); fs.mkdirSync(dir);
  const index = path.join(d, '.arcvance/movies/09-tickets.md');
  const read = () => fs.readFileSync(index, 'utf8');
  fs.writeFileSync(index, '# Plan\n\nMy notes.\n');
  fs.writeFileSync(path.join(dir, '01.md'), GOOD(1));
  ok(d, 'tickets', 'check'); ok(d, 'tickets', 'check');
  assert.match(read(), /My notes\./); assert.equal(read().split('## All tickets').length, 2);
  assert.match(read(), /\| \*\*All\*\* \| 1 \| 0 \| 2 \| 0 \|/);
  ok(d, 'ticket', '1', 'doing'); ok(d, 'ticket', '1', 'review'); ok(d, 'qa', '1', 'pass', 'QA-1.1', 'QA-1.2', '--evidence', 'ran both cases, results as expected'); ok(d, 'ticket', '1', 'done', '--review', 'PASS: reviewer ran both cases');
  assert.match(read(), /\| \*\*All\*\* \| 1 \| 1 \| 2 \| 2 \|/); assert.match(read(), /My notes\./);
});

test('a QA pass needs evidence of what was run, and keeps it', () => {
  const d = idea();
  const dir = path.join(d, '.arcvance/movies/tickets'); fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, '01.md'), GOOD(1));
  fails(d, /needs --evidence/, 'qa', '1', 'pass', 'QA-1.1');
  fails(d, /needs --evidence/, 'qa', '1', 'pass', 'QA-1.1', '--evidence', 'ok');
  ok(d, 'qa', '1', 'fail', 'QA-1.2');
  ok(d, 'qa', '1', 'pass', 'QA-1.1', '--evidence', 'curl /health returned 200 on staging');
  const text = fs.readFileSync(path.join(dir, '01.md'), 'utf8');
  assert.match(text, /## QA evidence/);
  assert.match(text, /QA-1\.1 pass: curl \/health returned 200 on staging/);
  assert.equal(text.split('## QA evidence').length, 2);
});

const SPEC = 'Result: clear\n| Story | From | Passes when |\n|---|---|---|\n| S1 A parent can book a lesson | F1 | the booking shows in their list |';
const BRD = (extra = '') => [
  '# Tutors: Business Requirements', 'Version 1 · Status: draft',
  ...Array.from({ length: 15 }, (_, i) => `## ${i + 1}. Section ${i + 1}`),
  '| ID | Requirement | Priority | Done when | From |', '|---|---|---|---|---|', '| F1 | Parent books | must | booked | user |',
  'R1 A lesson is 60 minutes.', extra].join('\n');

test('the requirements phase needs a complete file and a glossary', () => {
  const d = idea();
  for (const p of ['discover', 'reverse', 'market']) finish(d, p);
  finish(d, 'ideas'); ok(d, 'start', 'brd');
  const f = path.join(d, '.arcvance/movies/05-brd.md');
  fs.writeFileSync(f, 'only a few words');
  fails(d, /section 1 is missing[\s\S]*no requirement row[\s\S]*05-glossary\.md is missing/, 'done', 'brd', '05-brd.md', 's');
  fs.writeFileSync(f, BRD().replace('## 15. Section 15', ''));
  fails(d, /section 15 is missing \(the 15 sections of arc-brd: 15 is the future sweep\)/, 'done', 'brd', '05-brd.md', 's');
  fs.writeFileSync(f, BRD());
  fails(d, /05-glossary\.md is missing/, 'done', 'brd', '05-brd.md', 's');
  fs.writeFileSync(path.join(d, '.arcvance/movies/05-glossary.md'), '**Lesson**: 60 minutes with one tutor.');
  fails(d, /05-spec-check\.md is missing: start the arcvance-skills:spec agent/, 'done', 'brd', '05-brd.md', 's');
  const spec = path.join(d, '.arcvance/movies/05-spec-check.md');
  fs.writeFileSync(spec, 'Result: flags\n- R1 does not say what happens when a lesson runs over');
  fails(d, /does not say "Result: clear"[\s\S]*no story for F1/, 'done', 'brd', '05-brd.md', 's');
  fs.writeFileSync(spec, SPEC);
  assert.match(ok(d, 'done', 'brd', '05-brd.md', 's'), /next: the expected usage and the tech stack \(stack\)/);
});

test('the stack file must show the expected usage and carry a verification table', () => {
  const d = idea();
  for (const p of ['discover', 'reverse', 'market']) finish(d, p);
  finish(d, 'ideas');
  fs.writeFileSync(path.join(d, '.arcvance/movies/05-glossary.md'), 'x');
  fs.writeFileSync(path.join(d, '.arcvance/movies/05-brd.md'), BRD());
  fs.writeFileSync(path.join(d, '.arcvance/movies/05-spec-check.md'), SPEC);
  ok(d, 'start', 'brd'); ok(d, 'done', 'brd', '05-brd.md', 's'); ok(d, 'start', 'stack');
  const f = path.join(d, '.arcvance/movies/06-stack.md');
  fs.writeFileSync(f, '# Stack\nNext.js');
  fails(d, /## Expected usage/, 'done', 'stack', '06-stack.md', 's');
  fs.writeFileSync(f, '# Stack\n## Expected usage\n| Users at launch | 500 |');
  fails(d, /## Verification/, 'done', 'stack', '06-stack.md', 's');
  fs.writeFileSync(f, '# Stack\n## Expected usage\n| Users at launch | 500 |\n## Verification\n| Next.js | 15 | MIT | free | https://nextjs.org | 2026-12-16 | verified |');
  assert.match(ok(d, 'done', 'stack', '06-stack.md', 's'), /next: the system design \(system\)/);
  ok(d, 'start', 'system');
  const sys = path.join(d, '.arcvance/movies/07-system.md');
  fs.writeFileSync(sys, '# System\n## Data model\nlesson(id, tutor_id)');
  fails(d, /data and API contract[\s\S]*"## API", "## Permissions" missing/, 'done', 'system', '07-system.md', 's');
  fs.writeFileSync(sys, '# System\n## Data model\nlesson\n## API\nPOST /lessons\n## Permissions\n| Role | Book a lesson |\n|---|---|\n| Parent | allow |');
  assert.match(ok(d, 'done', 'system', '07-system.md', 's'), /next: the screens/);
});

test('the questioning guides exist and every asking phase points to them', () => {
  const ref = (f) => fs.readFileSync(path.join(repo, 'src/skills/arcvance/references', f), 'utf8');
  assert.match(ref('grilling.md'), /frontier/); assert.match(ref('grilling.md'), /recommend/i);
  assert.match(ref('probes.md'), /Two-sided marketplace/); assert.match(ref('probes.md'), /Children or young people/);
  for (const p of ['brd', 'stack', 'design', 'ideas']) assert.match(fs.readFileSync(path.join(repo, `src/skills/arc-${p}/SKILL.md`), 'utf8'), /grilling\.md/, `${p} must point to grilling.md`);
  assert.match(fs.readFileSync(path.join(repo, 'src/skills/arc-brd/SKILL.md'), 'utf8'), /probes\.md/);
});

test('people must have a reason to change and a real commitment before anything is built', () => {
  const read = (f) => fs.readFileSync(path.join(repo, 'src/skills', f), 'utf8');
  assert.match(read('grill/SKILL.md'), /\*\*Why change\*\*[^\n]*WhatsApp[^\n]*the end customer too/);
  assert.match(read('grill/SKILL.md'), /After round one, judge it/);
  assert.match(read('grill/SKILL.md'), /\*\*before building\*\* and \*\*before launch\*\*/);
  assert.match(read('arcvance/references/probes.md'), /\| Why change \|/);
  assert.match(read('arc-ideas/SKILL.md'), /\| Reason to change \|/);
  assert.match(read('arc-ideas/SKILL.md'), /nobody has committed[^\n]*at most \*\*Not proven\*\*/);
  assert.match(read('arcvance/references/standard-questions.md'), /\*\*I3\. [\s\S]*Build now[\s\S]*`ARC stop`/);
  assert.match(read('arc-implement/SKILL.md'), /I1, I2 and I3/);
});

test('every question is multiple choice with a typed way out, and the run never stops to ask whether to go on', () => {
  const read = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
  assert.match(read('src/skills/arcvance/references/grilling.md'), /Every question is multiple choice/);
  assert.match(read('src/skills/arcvance/references/grilling.md'), /Other/);
  assert.match(read('src/skills/arcvance/SKILL.md'), /Every question is multiple choice, in AskUserQuestion/);
  for (const f of ['src/skills/arcvance/SKILL.md', 'src/skills/arcvance/references/grilling.md']) assert.match(read(f), /Not sure, ask the client[\s\S]*@unsure[\s\S]*@skip/, f);
  assert.match(read('src/skills/arcvance/SKILL.md'), /\*\*Approve\*\* \(recommended\)/);
  assert.match(read('src/skills/arcvance/SKILL.md'), /Never ask "shall I go on\?"/);
  assert.match(read('src/skills/arc-setup/SKILL.md'), /\*\*Other\*\*/);
  assert.match(read('src/skills/arc-tickets/SKILL.md'), /goes straight on to building, ticket after ticket, without asking/);
  assert.match(read('src/skills/arc-implement/SKILL.md'), /Work through the ready tickets without a gate before, between or after them/);
  assert.match(read('src/skills/arc-implement/SKILL.md'), /Never pass such a case/);
});

test('a QA result is written to its own table row, not to a look-alike line elsewhere', () => {
  const d = idea();
  const dir = path.join(d, '.arcvance/movies/tickets'); fs.mkdirSync(dir);
  const file = path.join(dir, '01.md');
  const row = GOOD(1).split('\n').find((l) => l.startsWith('| QA-1.2'));
  fs.writeFileSync(file, GOOD(1).replace('## How', `## Connected note\n| Check | ${row.slice(2)}\n\n## How`));
  ok(d, 'qa', '1', 'pass', 'QA-1.2', '--evidence', 'ran it by hand and saw the result');
  const text = fs.readFileSync(file, 'utf8');
  assert.match(text, /^\| QA-1\.2 .*\| manual \| pass \|$/m);
  assert.match(text, /^\| Check \| QA-1\.2 .*\| manual \| \|$/m);
});

test('the engineering and UI rules exist and the agents and phases use them', () => {
  const read = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
  assert.match(read('src/skills/arcvance/references/engineering-rules.md'), /No completion claim without fresh evidence/i);
  assert.match(read('src/skills/arcvance/references/ui-rules.md'), /Pre-delivery checklist/);
  for (const a of ['implement', 'review']) assert.match(read(`src/agents/${a}.md`), /engineering-rules\.md/);
  assert.match(read('src/agents/review.md'), /Pass 1, spec/);
  assert.match(read('src/skills/arc-design/SKILL.md'), /ui-rules\.md/);
  assert.match(read('src/skills/arc-implement/SKILL.md'), /Evidence gate/);
  assert.match(read('src/skills/arc-implement/SKILL.md'), /Without stopping/);
  assert.match(read('src/skills/arc-tickets/references/template.md'), /verify: it fails/);
  assert.match(read('src/skills/arcvance/references/grilling.md'), /Lay out the approaches/);
  assert.ok(fs.existsSync(path.join(repo, 'docs/knowledge.md')));
});

test('standalone skills exist, are user-invoked and short, and every skill stays small', () => {
  for (const s of ['grill', 'questionnaire', 'explain', 'retro']) {
    const text = fs.readFileSync(path.join(repo, `src/skills/${s}/SKILL.md`), 'utf8');
    assert.match(text, new RegExp(`^---\\nname: ${s}\\n`), `${s} needs frontmatter`);
    assert.match(text, /disable-model-invocation: true/);
    assert.ok(text.split('\n').length < 40, `${s} is too long`);
  }
  assert.match(fs.readFileSync(path.join(repo, 'src/skills/grill/SKILL.md'), 'utf8'), /grilling\.md/);
  // Sprawl guard: a skill file that grows past this should push reference material into references/.
  for (const dir of fs.readdirSync(path.join(repo, 'src/skills'))) {
    const f = path.join(repo, 'src/skills', dir, 'SKILL.md');
    if (fs.existsSync(f)) assert.ok(fs.readFileSync(f, 'utf8').split('\n').length <= 120, `${dir}/SKILL.md is over 120 lines: move reference material to references/`);
    const d = fs.readFileSync(f, 'utf8').match(/^description:\s*(.+)$/m)?.[1] ?? '';
    assert.ok(d.length <= 420, `${dir} description is too long: it costs context every turn`);
  }
  assert.match(fs.readFileSync(path.join(repo, 'src/skills/arcvance/references/engineering-rules.md'), 'utf8'), /Tautological/);
});

test('only the signed-in owner answers the questionnaire; others can read', () => {
  const d = project();
  ok(d, 'config', 'tracker', 'local');
  failsAs(null, d, /nobody is signed in/, 'new', 'tutors', 'GCSE tutoring');
  assert.match(okAs(null, d, 'status'), /NO_SETUP|NO_IDENTITY/);
  assert.match(ok(d, 'new', 'tutors', 'GCSE tutoring'), /owner: asha <asha@example\.com>/);
  ok(d, 'start', 'discover'); ok(d, 'ask', 'discover', 'Which exam boards?');
  const bob = 'bob@example.com';
  failsAs(bob, d, /only asha <asha@example\.com> answers[\s\S]*signed in as bob/, 'answer', 'AQA');
  failsAs(bob, d, /only asha/, 'owner', bob);
  assert.match(okAs(bob, d, 'status'), /NOT_OWNER: you are bob/);
  assert.match(okAs(bob, d, 'next'), /NEXT read-only/);
  ok(d, 'answer', 'AQA and Edexcel');
  ok(d, 'owner', bob);
  failsAs('asha@example.com', d, /only bob/, 'ask', 'discover', 'Another?');
  okAs(bob, d, 'ask', 'discover', 'Which subjects?');
});

test('several questions at once, one reply each, and nothing is asked twice', () => {
  const d = idea();
  ok(d, 'start', 'discover');
  ok(d, 'ask', 'discover', 'Q1 Who pays?\noptions...', 'Q2 Which country first?');
  fails(d, /one reply per open question[\s\S]*2 open, 1 given/, 'answer', 'parents');
  assert.match(ok(d, 'answer', 'parents', 'UK'), /13 more until the next review/);
  fails(d, /already answered, never ask again: Q1 Who pays\? => parents/, 'ask', 'discover', 'q1 who pays?');
  fails(d, /has 5 options; the question tool shows at most 4/, 'ask', 'discover', 'Which ideas go in?\noptions:\n- one\n- two\n- three\n- four\n- five');
});

test('a round of more than four questions is split into calls, and answered one call at a time', () => {
  const d = idea();
  ok(d, 'start', 'discover');
  const out = ok(d, 'ask', 'discover', 'D1?', 'D2?', 'D3?', 'D4?', 'D5?');
  assert.match(out, /2 AskUserQuestion calls[\s\S]*call 1 = questions 1-4, call 2 = question 5/);
  fails(d, /one reply per question of this call, in order: questions 1-4 of 5 open, 5 given/, 'answer', 'a', 'b', 'c', 'd', 'e');
  assert.match(ok(d, 'answer', 'a', 'b', 'c', 'd'), /1 question\(s\) of this round still open/);
  assert.match(ok(d, 'status'), /OPEN QUESTION \(discover\): D5\?/);
  fails(d, /already open/, 'ask', 'discover', 'D6?');
  ok(d, 'answer', 'e');
  assert.doesNotMatch(ok(d, 'status'), /OPEN QUESTION/);
});

test('a phase that has not started cannot ask', () => {
  const d = idea();
  fails(d, /brd has not started, so it cannot ask yet/, 'ask', 'brd', 'Who books?');
  ok(d, 'skip', 'discover', 'nothing to search');
  fails(d, /discover has not started/, 'ask', 'discover', 'Who books?');
});

test('replies given out of order are refused; typed answers are kept and pointed out', () => {
  const d = idea();
  ok(d, 'start', 'discover');
  const card = (q, a, b) => `id: Q-brd-${q}\nquestion: ${q === 1 ? 'Who books?' : 'How are bills paid?'}\noptions:\n- ${a} (Recommended): reason\n- ${b}\n- Not sure, ask the client`;
  ok(d, 'ask', 'discover', card(1, 'Staff only', 'Staff and clients online'), card(2, 'Record the payment only', 'Online through a gateway'));
  fails(d, /reply 1 \("Record the payment only"\) is an option of question 2, not of question 1 \("Who books\?"\)[\s\S]*nothing was saved/, 'answer', 'Record the payment only', 'Staff only');
  assert.match(ok(d, 'status'), /OPEN QUESTION/);
  const out = ok(d, 'answer', 'Staff only: front desk books calls', 'Cash and UPI at the counter');
  assert.match(out, /answer 2 is the owner's own words[\s\S]*How are bills paid\?/);
  assert.doesNotMatch(out, /answer 1 is the owner's own words/);
});

test('a typed reply that only starts like another question\'s option is not refused', () => {
  const d = idea();
  ok(d, 'start', 'discover');
  ok(d, 'ask', 'discover', 'question: Which platform first?\noptions:\n- Web only (Recommended): cheapest\n- Web and phone apps', 'question: Take payments online?\noptions:\n- Yes: cards and UPI\n- No: cash at the counter');
  const out = ok(d, 'answer', 'Yes, but web first', 'No');
  assert.match(out, /answer 1 is the owner's own words/);
});

test('every 15 answers the owner confirms them before the next question', () => {
  const d = idea();
  ok(d, 'start', 'discover');
  let out = '';
  for (let i = 1; i <= 15; i++) { ok(d, 'ask', 'discover', `Question ${i}?`); out = ok(d, 'answer', `reply ${i}`); }
  assert.match(out, /REVIEW DUE: 15 answers/);
  fails(d, /review is due first/, 'ask', 'discover', 'Question 16?');
  assert.match(ok(d, 'next'), /NEXT review: 15 answers[\s\S]*ask them to confirm or change/);
  const t = path.join(d, 't.jsonl'); fs.writeFileSync(t, 'node "/x/arc.mjs" next');
  assert.equal(arc(d, ['hook'], JSON.stringify({ hook_event_name: 'Stop', cwd: d, transcript_path: t, session_id: `r${Date.now()}` })).stdout, '', 'the review waits for the owner, so Claude may stop');
  const list = ok(d, 'review');
  assert.match(list, /answers 1 to 15/); assert.match(list, /15\. \(discover\) Question 15\? => reply 15/);
  assert.match(ok(d, 'revise', '3', 'better reply'), /answer 3 changed/);
  assert.match(ok(d, 'review'), /3\. \(discover\) Question 3\? => better reply {2}\[was: reply 3\]/);
  ok(d, 'review', 'done', 'fixed answer 3');
  ok(d, 'ask', 'discover', 'Question 16?');
  assert.match(ok(d, 'answer', 'reply 16'), /14 more until the next review/);
});

test('the review comes after exactly 15 answers with rounds of four, and shows questions, not ids', () => {
  const d = idea();
  ok(d, 'start', 'discover');
  const card = (n) => `id: Q-discover-${n}\nquestion: Question number ${n}?\noptions:\n- Yes (Recommended)\n- No`;
  for (let r = 0; r < 3; r++) { ok(d, 'ask', 'discover', ...[1, 2, 3, 4].map((i) => card(r * 4 + i))); ok(d, 'answer', 'Yes', 'Yes', 'Yes', 'Yes'); }
  assert.match(ok(d, 'ask', 'discover', card(13), card(14), card(15), card(16)), /call 1 = questions 1-3 \(then the 15-answer review\), call 2 = question 4/);
  const saved = ok(d, 'answer', 'Yes', 'No', 'Yes');
  assert.match(saved, /REVIEW DUE: 15 answers/);
  assert.match(saved, /1 question\(s\) of this round still open: ask them next, after the review/);
  fails(d, /review is due first/, 'answer', 'Yes');
  assert.match(ok(d, 'next'), /NEXT review/);
  const list = ok(d, 'review');
  assert.match(list, /14\. \(discover\) Question number 14\? => No/);
  assert.doesNotMatch(list, /id: Q-/);
  assert.match(list, /after the review: 1 question\(s\) of this round still to ask/);
  assert.match(ok(d, 'review', 'done', 'All correct, continue'), /Now ask the 1 open question/);
  assert.match(ok(d, 'next'), /NEXT ask: 1 open question/);
  ok(d, 'answer', 'No');
  const rec = fs.readFileSync(path.join(d, '.arcvance/movies/documents/record.md'), 'utf8');
  assert.match(rec, /Review of answers 1 to 15: All correct, continue/);
});

test('the stack phase asks the owner to choose each layer, not what the team knows', () => {
  const stack = fs.readFileSync(path.join(repo, 'src/skills/arc-stack/SKILL.md'), 'utf8');
  const layers = fs.readFileSync(path.join(repo, 'src/skills/arc-stack/references/layers.md'), 'utf8');
  for (const q of ['Where should it run?', 'Which database should it use?', 'Which backend language and framework?', 'Which frontend framework?', 'How should people sign in?'])
    assert.ok(layers.includes(q), q);
  assert.match(stack, /references\/layers\.md/);
  assert.match(stack, /Never ask what the team knows/);
  for (const t of [stack, layers]) assert.doesNotMatch(t, /What the team already knows well/);
});

test('interviews draft first, give big decisions the full picture, and sweep the future', () => {
  const g = fs.readFileSync(path.join(repo, 'src/skills/arcvance/references/grilling.md'), 'utf8');
  for (const w of ['Draft first, then ask', 'Never ask twice', '**Leads to**', '**Best for**', '**Evidence**', 'Where the owner is', 'Think ahead: the future sweep', 'Push back once']) assert.ok(g.includes(w), w);
  assert.match(fs.readFileSync(path.join(repo, 'src/skills/arc-brd/SKILL.md'), 'utf8'), /## 15\. Future/);
  assert.doesNotMatch(fs.readFileSync(path.join(repo, 'src/skills/arc-system/SKILL.md'), 'utf8'), /^1\. Users expected/m);
});

test('a card\'s place and weight are read apart from its other fields', async () => {
  const { readCard } = await import(path.join(repo, 'src/skills/arcvance/scripts/documents.mjs'));
  const c = readCard('id: Q-stack-2\nwhere: Stack · Database (2 of about 9)\nweight: big\nquestion: Which database should it use?\noptions:\n- PostgreSQL 17 (Recommended): free\n- MySQL 8.4: free\nneeds: none');
  assert.equal(c.question, 'Which database should it use?');
  assert.deepEqual(c.options, ['PostgreSQL 17: free', 'MySQL 8.4: free']);
});

test('a later answer that undoes an earlier one is caught, put to the owner, and settled in the record', () => {
  const d = idea();
  ok(d, 'start', 'discover');
  ok(d, 'ask', 'discover', 'id: Q-discover-1\nquestion: How many branches will the salon have at launch?\noptions:\n- One branch (Recommended)\n- Three branches');
  ok(d, 'answer', 'One branch');
  ok(d, 'ask', 'discover', 'id: Q-discover-2\nquestion: Should staff see bookings across every branch?\noptions:\n- Each branch sees only its own (Recommended)\n- Every branch sees all branches');
  const out = ok(d, 'answer', 'Every branch sees all branches');
  assert.match(out, /CHECK answer 2 against earlier answers on the same subject: answer 1 \(discover\): "How many branches will the salon have at launch\?" => "One branch"/);
  fails(d, /usage: conflict/, 'conflict', '1', '2', 'wrong order');
  const prompt = ok(d, 'conflict', '2', '1', 'one branch at launch, but staff are to see several branches');
  assert.match(prompt, /CONFLICT 1: answer 2 does not fit answer 1/);
  assert.match(prompt, /Earlier, answer 1 \(discover\): "How many branches will the salon have at launch\?" => "One branch"/);
  assert.match(prompt, /Keep answer 1 \(change answer 2 to fit\) \| Switch to answer 2 \(change answer 1\) \| Change both/);
  assert.match(ok(d, 'next'), /NEXT conflict 1: answer 2 against answer 1/);
  fails(d, /conflict 1 is open/, 'ask', 'discover', 'Which colour?');
  assert.match(ok(d, 'resolve', '1', 'newer', 'Three branches'), /conflict 1 settled: answer 2 kept; changed answer 1/);
  const status = ok(d, 'review');
  assert.match(status, /1\. \(discover\) How many branches will the salon have at launch\? => Three branches  \[was: One branch\]/);
  const rec = fs.readFileSync(path.join(d, '.arcvance/movies/documents/record.md'), 'utf8');
  assert.match(rec, /answer 2 did not fit answer 1: one branch at launch[\s\S]*Settled [\d-]+: kept answer 2/);
  assert.doesNotMatch(ok(d, 'next'), /NEXT conflict/);
});

test('the build is finished only after the acceptance review and the security check pass', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-finish-'));
  fs.writeFileSync(path.join(dir, '05-brd.md'), '| F1 | Parent books | must | x | Q-brd-1 |\n| F2 | Tutor rates | could | x | idea 1 |');
  const s = { phases: { brd: { file: '05-brd.md' } } };
  assert.match(checkFinish(dir, s).join('\n'), /11-acceptance\.md is missing[\s\S]*12-security\.md is missing/);
  fs.writeFileSync(path.join(dir, '11-acceptance.md'), '| Req | Story | Result |\n| F1 | A parent can book | missing |');
  fs.writeFileSync(path.join(dir, '12-security.md'), '| Staff sees another branch | deny | fail |');
  const bad = checkFinish(dir, s).join('\n');
  assert.match(bad, /found F1 missing or partial/);
  assert.match(bad, /security check failed for: Staff sees another branch/);
  fs.writeFileSync(path.join(dir, '11-acceptance.md'), '| Req | Story | Result |\n| F1 | A parent can book | pass |');
  fs.writeFileSync(path.join(dir, '12-security.md'), '| Staff sees another branch | deny | pass |');
  assert.deepEqual(checkFinish(dir, s), []);
});

test('the finish gate reads the newest result, and a failed basic blocks it too', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-finish-'));
  fs.writeFileSync(path.join(dir, '05-brd.md'), '| F1 | Parent books | must | x | Q-brd-1 |\n| F2 | Tutor rates | must | x | idea 1 |');
  const s = { phases: { brd: { file: '05-brd.md' } } };
  const head = '| Req | Story | Result | What was done and seen |\n|---|---|---|---|\n';
  // Milestone 1 found F1 partial; the newer section at the top shows it fixed. F2 is still missing in the newest run.
  fs.writeFileSync(path.join(dir, '11-acceptance.md'), `## Milestone 2\n${head}| F1 | A parent can book | pass | booked lesson 4 |\n| F2 | Tutor rates | missing | no rating screen |\n\n## Milestone 1\n${head}| F1 | A parent can book | partial | no cancel |\n| F2 | Tutor rates | pass | old |`);
  const sec = '| Role and action | Expected | Result | Request made and response |\n|---|---|---|---|\n| Stylist sees branch 2 | deny | pass | 403 |\n\n| Check | Expected | Result | What was tried |\n|---|---|---|---|\n| No secret in the repository | none | fail | API key in config.js |\n';
  fs.writeFileSync(path.join(dir, '12-security.md'), `${sec}\n- Sign-in on every private page: fail, /admin opens without it\n`);
  const bad = checkFinish(dir, s).join('\n');
  assert.match(bad, /found F2 missing or partial/);
  assert.doesNotMatch(bad, /F1 missing/);
  assert.match(bad, /security check failed for: No secret in the repository; Sign-in on every private page/);
  fs.writeFileSync(path.join(dir, '11-acceptance.md'), `## Final\n${head}| F1 | A parent can book | pass | ok |\n| F2 | Tutor rates | pass | rated tutor 3 |`);
  fs.writeFileSync(path.join(dir, '12-security.md'), `## Run 2\n| Check | Expected | Result | What was tried |\n|---|---|---|---|\n| No secret in the repository | none | pass | key moved to env |\n- Sign-in on every private page: pass, /admin redirects to sign-in\n\n## Run 1\n${sec}\n- Sign-in on every private page: fail, /admin opens without it\n`);
  assert.deepEqual(checkFinish(dir, s), []);
});

test('setup answers are in the record, and a second idea says it reuses them', () => {
  const d = project();
  ok(d, 'config', 'tracker', 'local', 'style', 'simple');
  const first = ok(d, 'new', 'salon', 'salon system');
  assert.match(first, /setup: tickets go to local; explanations in simple words/); assert.doesNotMatch(first, /REUSED SETUP/);
  const rec = fs.readFileSync(path.join(d, '.arcvance/salon/documents/record.md'), 'utf8');
  assert.match(rec, /## Setup[\s\S]*Where should tickets go\? \| Files in this project[\s\S]*How should I explain things\? \| Simple words[\s\S]*feature in this codebase\? \| A new product/);
  assert.match(ok(d, 'new', 'events', 'event system', '--track', 'client'), /REUSED SETUP: these answers were given for salon\. Tell the owner in one line/);
  assert.match(fs.readFileSync(path.join(d, '.arcvance/events/documents/record.md'), 'utf8'), /A project for a client or our own team[\s\S]*reused for this idea/);
});

test('a setup in a folder above the repository is not borrowed', () => {
  const d = project();
  ok(d, 'config', 'tracker', 'local');
  const inner = path.join(d, 'app'); fs.mkdirSync(path.join(inner, '.git'), { recursive: true });
  assert.match(ok(inner, 'status'), /NO_SETUP/);
  const sub = path.join(d, 'docs'); fs.mkdirSync(sub);
  assert.doesNotMatch(ok(sub, 'status'), /NO_SETUP/);
  assert.match(ok(sub, 'status'), /SUBFOLDER: the project is/); assert.doesNotMatch(ok(d, 'status'), /SUBFOLDER/);
  // The code folder the owner chose, with its own git, still belongs to the project.
  ok(d, 'config', 'codeFolder', 'app');
  assert.doesNotMatch(ok(path.join(inner), 'status'), /NO_SETUP/);
  const other = path.join(d, 'tools'); fs.mkdirSync(path.join(other, '.git'), { recursive: true });
  assert.match(ok(other, 'status'), /NO_SETUP/);
});

test('a client build skips the market; the verdict and the next phase are said in plain words', () => {
  const d = project();
  ok(d, 'config', 'tracker', 'local');
  ok(d, 'new', 'movies', 'cinema booking for one chain', '--track', 'client');
  finish(d, 'discover'); ok(d, 'skip', 'reverse', 'no target');
  assert.match(ok(d, 'next'), /NEXT skip market "a build for a known client or team/);
  ok(d, 'skip', 'market', 'client build');
  ok(d, 'start', 'ideas');
  fs.writeFileSync(path.join(d, '.arcvance/movies/04-ideas.md'), `**Build it.** The chain pays.\n${BODY.ideas}`);
  const out = ok(d, 'done', 'ideas', '04-ideas.md', 'Build it: the chain pays');
  assert.match(out, /the verdict is to build it as planned; next: the requirements interview \(brd\)/);
  assert.match(ok(d, 'track', 'feature'), /skips market, ideas/);
});

test('an app-store page as the top-rated product is not sent to reverse as is', () => {
  const d = idea();
  const f = path.join(d, '.arcvance/movies/01-discover.md');
  fs.writeFileSync(f, 'Exists: yes\nTop rated: Fresha (https://apps.apple.com/app/fresha/id1), 4.9 from 300k ratings');
  fs.writeFileSync(path.join(d, '.arcvance/movies/01-discover.html'), 'x');
  ok(d, 'start', 'discover'); ok(d, 'done', 'discover', '01-discover.md', 's');
  assert.match(ok(d, 'next'), /NEXT run reverse: target Fresha .*app-store page, which cannot be opened here: take apart the product's own website or web app/);
});

test('a manual check that cannot run here is deferred, and does not hold up the tickets after it', () => {
  const d = idea();
  const dir = path.join(d, '.arcvance/movies/tickets'); fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, '01.md'), GOOD(1));
  fs.writeFileSync(path.join(dir, '02.md'), GOOD(2, { head: { needs: '[1]' } }));
  ok(d, 'ticket', '1', 'doing'); ok(d, 'ticket', '1', 'review');
  ok(d, 'qa', '1', 'pass', 'QA-1.1', '--evidence', 'npm test: 12 passed, hold shown');
  fails(d, /QA-1\.1 runs automatically; only a manual check can be deferred/, 'qa', '1', 'defer', 'QA-1.1', '--evidence', 'no phone here to run it on');
  fails(d, /a deferred check needs --evidence/, 'qa', '1', 'defer', 'QA-1.2');
  assert.match(ok(d, 'qa', '1', 'defer', 'QA-1.2', '--evidence', 'needs a real phone; the owner checks it'), /passed or deferred \(a person still checks QA-1\.2\)/);
  assert.match(ok(d, 'ticket', '1', 'done', '--review', 'PASS: reviewer ran QA-1.1'), /a person still checks QA-1\.2/);
  assert.match(ok(d, 'tickets'), /2 \| todo \(ready\)/);
  assert.match(fs.readFileSync(path.join(d, '.arcvance/movies/09-tickets.md'), 'utf8'), /1\/2 \(1 deferred\)/);
  ok(d, 'ticket', '2', 'doing');
});

test('next works out the step from what is saved, and skips reverse when nothing exists', () => {
  const d = idea();
  assert.match(ok(d, 'next'), /NEXT run discover \[model sonnet\]\n/);
  ok(d, 'start', 'discover');
  assert.match(ok(d, 'next'), /NEXT continue discover/);
  const f = path.join(d, '.arcvance/movies/01-discover.md');
  fs.writeFileSync(path.join(d, '.arcvance/movies/01-discover.html'), 'x');
  fs.writeFileSync(f, 'Five findings');
  fails(d, /Exists: yes/, 'done', 'discover', '01-discover.md', 's');
  fs.writeFileSync(f, 'Exists: partly');
  fails(d, /Top rated:/, 'done', 'discover', '01-discover.md', 's');
  fs.writeFileSync(f, '**Exists:** no\nNothing like it in 40 sources.');
  ok(d, 'done', 'discover', '01-discover.md', 's');
  assert.match(ok(d, 'next'), /NEXT skip reverse "discover found nothing/);
  fs.writeFileSync(f, 'Exists: yes\nTop rated: Tutorful (https://tutorful.co.uk), 4.9 from 9k reviews');
  assert.match(ok(d, 'next'), /NEXT run reverse: target Tutorful \(https:\/\/tutorful\.co\.uk\)/);
  ok(d, 'skip', 'reverse', 'r'); finish(d, 'market');
  assert.match(ok(d, 'next'), /NEXT run ideas: asks first \[model opus\]/);
  ok(d, 'start', 'ideas');
  fs.writeFileSync(path.join(d, '.arcvance/movies/04-ideas.md'), 'Build it');
  fails(d, /## New ideas/, 'done', 'ideas', '04-ideas.md', 's');
  fs.writeFileSync(path.join(d, '.arcvance/movies/04-ideas.md'), '## New ideas\n1. x');
  ok(d, 'done', 'ideas', '04-ideas.md', 's');
  assert.match(ok(d, 'next'), /NEXT run brd: asks first/);
});

test('the activity trail is kept per idea, out of git, and only for what succeeded', () => {
  const d = idea();
  ok(d, 'start', 'discover'); fails(d, /not started/, 'note', 'market', 'x');
  ok(d, 'ask', 'discover', 'Who pays?'); ok(d, 'answer', 'parents');
  const log = ok(d, 'log');
  assert.match(log, /asha@example\.com new movies/); assert.match(log, /answer parents/);
  assert.doesNotMatch(log, /note market/);
  assert.match(ok(d, 'next'), /recent: .*answer parents/);
  const r = spawnSync('git', ['check-ignore', '.arcvance/movies/activity.jsonl'], { cwd: d, encoding: 'utf8' });
  if (spawnSync('git', ['init', '-q'], { cwd: d }).status === 0) {
    assert.equal(spawnSync('git', ['check-ignore', '-q', '.arcvance/movies/activity.jsonl'], { cwd: d }).status, 0, r.stderr);
    assert.notEqual(spawnSync('git', ['check-ignore', '-q', '.arcvance/movies/state.json'], { cwd: d }).status, 0);
  }
});

test('a state from the older version keeps its verdict and open question', () => {
  const d = idea();
  const f = path.join(d, '.arcvance/movies/state.json');
  const old = JSON.parse(fs.readFileSync(f));
  delete old.owner; delete old.open; delete old.reviewed;
  old.phases = { discover: { status: 'done' }, reverse: { status: 'skipped' }, market: { status: 'done' }, verdict: { status: 'review', file: '04-verdict.md' } };
  old.question = { phase: 'verdict', text: 'Goal?', at: 'x' };
  fs.writeFileSync(f, JSON.stringify(old));
  const s = ok(d, 'status');
  assert.match(s, /ideas: review \[04-verdict\.md\]/); assert.match(s, /OPEN QUESTION \(ideas\): Goal\?/);
  ok(d, 'answer', 'a business');
  assert.match(ok(d, 'status'), /owner: asha <asha@example\.com> \(you\)/);
});

test('thinking work goes to the strong model, routine building to the cheaper one, and the person can change both', () => {
  const t = (head, what = 'Shows the list.') => `---\nid: 4\ntitle: ${head.title}\narea: ${head.area}\nsize: ${head.size ?? 'S'}\nneeds: ${head.needs ?? ''}\nconnects: ${head.connects ?? ''}\n${head.model ? `model: ${head.model}\n` : ''}---\n## What\n${what}\n## How\nUse the auth middleware and the session helper.\n`;
  assert.deepEqual(ticketModel(t({ title: '[Lessons] Parent sees upcoming lessons', area: 'Lessons' })), { model: 'sonnet', reviewer: 'sonnet', why: 'routine' });
  const pays = ticketModel(t({ title: '[Payments] Parent pays for a lesson', area: 'Payments' }));
  assert.deepEqual(pays, { model: 'sonnet', reviewer: 'opus', why: 'money' }, 'a risky ticket is built fast and reviewed by the strong model');
  assert.equal(ticketModel(t({ title: '[Payments] Parent pays for a lesson', area: 'Payments', size: 'L' })).model, 'opus', 'a big risky one is also built by it');
  assert.equal(ticketModel(`${t({ title: '[Lessons] List', area: 'Lessons' })}\n## QA evidence\n- 2026-12-01 QA-4.1 fail: nothing shows\n`).model, 'opus', 'and one that failed before');
  assert.match(ticketModel(t({ title: '[Lessons] Parent books a slot', area: 'Lessons' }, 'Two parents must never double-book one slot.')).why, /concurrency/);
  assert.match(ticketModel(t({ title: '[Lessons] Big one', area: 'Lessons', size: 'L' })).why, /size L/);
  assert.equal(ticketModel(t({ title: '[Payments] Pay', area: 'Payments', model: 'sonnet' })).model, 'sonnet');
  assert.equal(ticketModel(t({ title: '[Payments] Pay', area: 'Payments' }), { research: 'haiku', think: 'sonnet', build: 'haiku' }).reviewer, 'sonnet');

  const d = idea();
  ok(d, 'config', 'modelThink', 'sonnet', 'modelResearch', 'haiku');
  assert.match(ok(d, 'next'), /NEXT run discover \[model haiku\]/);
  assert.match(ok(d, 'status'), /models: research haiku, thinking sonnet, building sonnet/);
  assert.match(fs.readFileSync(path.join(d, '.arcvance/me.json'), 'utf8'), /modelThink/, 'model choices follow the person, not the project');
  for (const f of ['brd', 'stack', 'system', 'design', 'ideas', 'tickets', 'review', 'spec', 'accept', 'security']) assert.match(fs.readFileSync(path.join(repo, `src/agents/${f}.md`), 'utf8'), /^model: opus$/m, f);
  for (const f of ['discover', 'reverse', 'market', 'implement']) assert.match(fs.readFileSync(path.join(repo, `src/agents/${f}.md`), 'utf8'), /^model: sonnet$/m, f);
});

test('a feature in an existing codebase skips the market and ideas; doctor suggests the track', () => {
  const d = project();
  ok(d, 'config', 'tracker', 'local');
  fails(d, /--track must be/, 'new', 'x', 'y', '--track', 'nope');
  assert.match(ok(d, 'new', 'search', 'add search to my app', '--track', 'feature'), /track: feature/);
  finish2(d, 'search', 'discover', 'Exists: no');
  assert.match(ok(d, 'next'), /NEXT skip reverse/); ok(d, 'skip', 'reverse', 'nothing');
  assert.match(ok(d, 'next'), /NEXT skip market "a feature of an existing product/); ok(d, 'skip', 'market', 'feature');
  assert.match(ok(d, 'next'), /NEXT skip ideas/);
  assert.match(ok(d, 'track', 'product'), /track: product/);
  assert.match(ok(d, 'next'), /NEXT run ideas: asks first/, 'switching back runs what was not skipped yet');
  failsAs('bob@example.com', d, /only asha/, 'track', 'feature');
  assert.deepEqual(existingCode(d), []);
  fs.writeFileSync(path.join(d, 'go.mod'), 'module x');
  assert.deepEqual(existingCode(d), ['go.mod']);
  const doc = ok(d, 'doctor');
  assert.match(doc, /^ok +Node\.js/m); assert.match(doc, /signed in as asha/); assert.match(doc, /track feature is suggested/);
  assert.match(okAs(null, project(), 'doctor'), /MISSING signed in as nobody[\s\S]*MISSING project set up/);
});

function finish2(d, slug, p, body) {
  fs.writeFileSync(path.join(d, `.arcvance/${slug}`, `${p}.md`), body);
  fs.writeFileSync(path.join(d, `.arcvance/${slug}`, `${p}.html`), 'x');
  ok(d, 'start', p); ok(d, 'done', p, `${p}.md`, 's');
}

test('why-chain: a line of code traces back to the evidence, and impact traces an answer forward to the code', () => {
  const d = idea();
  const f = (name, text) => { fs.mkdirSync(path.dirname(path.join(d, '.arcvance/movies', name)), { recursive: true }); fs.writeFileSync(path.join(d, '.arcvance/movies', name), text); };
  ok(d, 'start', 'discover');
  ok(d, 'ask', 'discover', 'id: Q-brd-1\nquestion: Who pays for lessons?\nwhy: Parents pay in most UK tutoring [fact: Sutton Trust 2023]\noptions: parents | students');
  ok(d, 'answer', 'Parents');
  f('04-ideas.md', '# Ideas\n## New ideas\n1. **Progress mapped to the exam spec**\n   - **From**: 41 of 120 MyTutor reviews ask for it\n2. Group lessons\n');
  f('05-brd.md', ['## 6. Requirements', '| ID | Requirement | Priority | Done when | From |', '|---|---|---|---|---|',
    '| F1 | Parent pays by card before a lesson is confirmed | must | paid lesson shows confirmed | Q-brd-1 |',
    '| F2 | Parent sees progress against the spec | should | chart per topic | idea 1 |',
    '## 7. Business rules', '- R1: a refund is automatic if the tutor cancels (Q-brd-1)'].join('\n'));
  f('tickets/01-pay.md', '---\nid: 1\ntitle: "[Payments] Parent pays for a lesson"\nstatus: done\ncovers: [F1, R1]\n---\n');
  f('tickets/02-progress.md', '---\nid: 2\ntitle: "[Progress] Parent sees progress"\nstatus: todo\ncovers: [F2]\n---\n');

  const g = (...a) => { const r = spawnSync('git', a, { cwd: d, env: as('asha@example.com'), encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  g('init', '-q'); fs.mkdirSync(path.join(d, 'src'));
  fs.writeFileSync(path.join(d, 'src/pay.js'), 'export const pay = () => 1;\n');
  g('add', 'src'); g('commit', '-q', '-m', 'T1 [Payments] Parent pays for a lesson');
  fs.writeFileSync(path.join(d, 'src/readme.txt'), 'x'); g('add', 'src'); g('commit', '-q', '-m', 'tidy up');

  const w = ok(d, 'why', 'src/pay.js:1');
  assert.match(w, /commit \w{7} "T1 \[Payments\] Parent pays for a lesson"/);
  assert.match(w, /ticket 1 \[Payments\] Parent pays for a lesson \[done\]/);
  assert.match(w, /F1 Parent pays by card before a lesson is confirmed {2}\(must\)/);
  assert.match(w, /answer 1 \(discover, asha@example\.com, \d{4}-\d\d-\d\d\): Who pays for lessons\? => Parents/);
  assert.match(w, /evidence: Parents pay in most UK tutoring \[fact: Sutton Trust 2023\]/);
  assert.match(w, /R1 a refund is automatic/);
  assert.match(ok(d, 'why', 'src/readme.txt:1'), /names no ticket/);
  assert.match(ok(d, 'why', 'F2'), /idea 1: Progress mapped to the exam spec[\s\S]*from: 41 of 120 MyTutor reviews/);
  assert.match(ok(d, 'why', 'T2'), /ticket 2 \[Progress\][\s\S]*F2/);

  const i = ok(d, 'impact', '1');
  assert.match(i, /^answer 1 \(discover\): Who pays for lessons\? => Parents/); assert.match(i, /requirements: F1, R1/); assert.match(i, /tickets: 1 \[Payments\]/); assert.match(i, /code: src\/pay\.js \(T1\)/);
  assert.match(i, /revise 1 "<new answer>", then reopen discover/);
  assert.match(ok(d, 'impact', 'Q-brd-1'), /requirements: F1, R1/);
  assert.match(ok(d, 'impact', 'idea 1'), /requirements: F2\ntickets: 2 \[Progress\][\s\S]*code: no commits yet/);
  fails(d, /no answer 9/, 'impact', '9');
});

const CARD = (id, question, assume) => `id: ${id}\nquestion: ${question} Or choose Other to type your own.\nwhy: it changes what is built [fact: example]\noptions:\n- Parents (Recommended): one payer\n- Students: needs a card of their own\nrecommend: Parents\ndefault: ${assume}\nneeds: none`;
const doc = (d, f) => fs.readFileSync(path.join(d, '.arcvance/movies/documents', f), 'utf8');

test('a question nobody can answer does not stop the work: it is assumed and put to the client', () => {
  const d = idea();
  ok(d, 'start', 'discover');
  ok(d, 'ask', 'discover', CARD('Q-brd-1', 'Who pays for lessons?', 'Parents pay'), CARD('Q-brd-2', 'Which country first?', 'UK only'), 'Cash too?');
  assert.ok(!fs.existsSync(path.join(d, '.arcvance/movies/documents/client-report.html')), 'nothing waits yet');
  const out = ok(d, 'answer', '@unsure: finance decides', '@skip', 'No cash');
  assert.match(out, /answer 1 waits for the client; carry on, assuming: Parents pay/);
  assert.match(out, /answer 2 waits for the client; carry on, assuming: UK only/);
  fails(d, /already answered/, 'ask', 'discover', CARD('Q-brd-1', 'Who pays for lessons?', 'Parents pay'));
  assert.match(ok(d, 'status'), /waiting for the client: answer 1, 2; report to send: .*client-report\.html/);
  assert.match(ok(d, 'next'), /waiting for the client: answer 1, 2/);

  for (const f of ['client-report.html', 'client-report.md']) {
    const r = doc(d, f);
    assert.match(r, /Who pays for lessons\?/); assert.match(r, /Parents pay/); assert.match(r, /No cash/);
    assert.doesNotMatch(r, /asha@example\.com|choose Other|Recommended|finance decides/, `${f} goes outside the team`);
  }
  assert.doesNotMatch(doc(d, 'client-report.html'), /<(link|img)\b|src=/, 'one file, nothing loaded from outside');

  const rec = doc(d, 'record.md');
  assert.match(rec, /The request, word for word: "movie reservation"/);
  assert.match(rec, /Waiting for the client\.\*\* Assumed meanwhile: Parents pay/);
  assert.match(rec, /Not known by asha@example\.com on .*: "finance decides"/);
  assert.match(rec, /asha@example\.com: answered 1 question\(s\), left 2 for the client/);
});

test('the client\'s reply settles the assumption, and only the owner records it', () => {
  const d = idea();
  ok(d, 'start', 'discover');
  ok(d, 'ask', 'discover', CARD('Q-brd-1', 'Who pays for lessons?', 'Parents pay'), CARD('Q-brd-2', 'Which country first?', 'UK only'));
  ok(d, 'answer', '@skip', '@skip');
  failsAs('bob@example.com', d, /only asha/, 'client', '1', '@yes');
  fails(d, /no answer 9/, 'client', '1', '@yes', '9', 'x');
  assert.match(ok(d, 'status'), /waiting for the client: answer 1, 2/, 'one bad pair saves nothing');
  const out = ok(d, 'client', '1', '@yes', '2', 'India first');
  assert.match(out, /answer 1: the client confirmed/); assert.match(out, /answer 2: saved from the client/);
  assert.doesNotMatch(ok(d, 'status'), /waiting for the client/);
  assert.match(doc(d, 'client-report.md'), /Nothing is waiting/);
  const rec = doc(d, 'record.md');
  assert.match(rec, /Answer from the client:\*\* Parents pay \(confirmed what was assumed\)/);
  assert.match(rec, /Answer from the client:\*\* India first/);
  assert.match(rec, /Before: assumed: UK only/);
});

test('every intent is kept, the documents follow each change, and hostile text is escaped', () => {
  const d = idea();
  ok(d, 'intent', 'also let parents book for two children');
  assert.match(doc(d, 'record.md'), /"also let parents book for two children"/);
  failsAs('bob@example.com', d, /only asha/, 'intent', 'drop refunds');
  ok(d, 'start', 'discover');
  ok(d, 'ask', 'discover', 'id: Q-x-1\nquestion: <img src=x onerror=alert(1)>?\ndefault: </script><b>x');
  ok(d, 'answer', '@unsure');
  assert.doesNotMatch(doc(d, 'client-report.html'), /<img|<b>x/);
  const before = doc(d, 'record.md');
  ok(d, 'documents');
  assert.equal(doc(d, 'record.md'), before, 'making them again changes nothing');
  // English only, whatever an older setup saved.
  ok(d, 'config', 'docs', 'Hindi'); ok(d, 'documents');
  assert.match(doc(d, 'client-report.html'), /lang="en"/);
});

test('building on an unconfirmed assumption is said out loud, not blocked', () => {
  const d = idea();
  ok(d, 'start', 'discover');
  ok(d, 'ask', 'discover', CARD('Q-brd-1', 'Who pays for lessons?', 'Parents pay'));
  ok(d, 'answer', '@skip');
  const dir = path.join(d, '.arcvance/movies');
  fs.writeFileSync(path.join(dir, '05-brd.md'), '| F1 | Parent pays by card (assumed) | must | paid shows confirmed | Q-brd-1 |\n');
  fs.mkdirSync(path.join(dir, 'tickets'));
  fs.writeFileSync(path.join(dir, 'tickets/01-pay.md'), '---\nid: 1\ntitle: "[Payments] Parent pays"\nstatus: todo\ncovers: [F1]\n---\n');
  assert.match(ok(d, 'ticket', '1', 'doing'), /ticket 1 rests on answer 1, still waiting for the client/);
  assert.match(ok(d, 'impact', '1'), /client 1 "<the client's answer>"/);
});

test('every skill starts its own agent; Arc Pilot runs them all', () => {
  const read = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
  for (const n of ['grill', 'questionnaire', 'retro', 'explain']) assert.match(read(`src/skills/${n}/SKILL.md`), new RegExp(`arcvance-skills:${n}\` agent`), n);
  for (const n of [...MORE, 'fix', 'seo', 'aeo', 'geo']) assert.match(read(`src/skills/arcvance-${n}/SKILL.md`), new RegExp(`arcvance-skills:${n}\` agent`), n);
  assert.match(read('src/skills/arc-setup/SKILL.md'), /`arcvance-skills:setup` agent/);
  assert.match(read('src/skills/arcvance/SKILL.md'), /`arcvance-skills:<phase>`/);
  for (const p of PHASES) assert.ok(fs.existsSync(path.join(repo, 'src/agents', `${p}.md`)), p);
});

test('the run is English only: no language question in setup', () => {
  const read = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
  for (const f of ['src/skills/arc-setup/SKILL.md', 'src/skills/arcvance/scripts/documents.mjs', 'src/skills/arcvance/scripts/report.mjs', 'src/skills/arcvance/scripts/arc.mjs']) assert.doesNotMatch(read(f), /Hindi|Gujarati|Devanagari|[\u0900-\u097F\u0A80-\u0AFF]/, f);
  assert.doesNotMatch(read('src/skills/arcvance/SKILL.md'), /NO_LANGUAGE/);
  assert.doesNotMatch(ok(idea(), 'status'), /NO_LANGUAGE/);
});

test('the stop hook keeps Arc Pilot going until the owner stops it', () => {
  const d = idea();
  const file = path.join(d, 'session.jsonl');
  const stop = (extra = {}) => {
    const r = arc(d, ['hook'], JSON.stringify({ hook_event_name: 'Stop', cwd: d, transcript_path: file, session_id: `t${process.pid}${Date.now()}`, ...extra }));
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim() ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : null;
  };
  fs.writeFileSync(file, JSON.stringify({ type: 'user', message: { content: 'hello' } }));
  assert.equal(stop(), null, 'a session that never ran Arc Pilot may stop');
  fs.writeFileSync(file, JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', input: { command: 'node "/x/arc.mjs" next' } }] } }));
  const sid = `same${process.pid}${Date.now()}`;
  const first = stop({ session_id: sid });
  assert.match(first, /next is phase discover/); assert.match(first, /never answer it for them/);
  assert.equal(stop({ session_id: sid, stop_hook_active: true }), null, 'nothing moved since the last nudge, so it may stop');
  ok(d, 'start', 'discover');
  assert.ok(stop({ session_id: sid, stop_hook_active: true }), 'the phase moved, so it goes on');
  for (let i = 0; i < 3; i++) { ok(d, 'note', 'discover', `part ${i}`); assert.ok(stop({ session_id: sid, stop_hook_active: true }), 'a saved note is progress too'); }
  ok(d, 'note', 'discover', 'part 4'); assert.equal(stop({ session_id: sid, stop_hook_active: true }), null, 'notes alone never keep it going for ever');
  ok(d, 'start', 'discover');
  assert.equal(stop({ background_tasks: [{ type: 'subagent', status: 'running' }] }), null, 'an agent still works in the background, so nothing has stopped');
  assert.match(stop({ session_id: `${sid}b`, background_tasks: [{ type: 'subagent', status: 'completed' }] }), /phase discover, which is unfinished/);
  ok(d, 'ask', 'discover', 'Who pays?');
  assert.equal(stop(), null, 'a question waits for the owner');
  ok(d, 'answer', 'parents');
  assert.match(ok(d, 'stop'), /stopped/);
  assert.equal(stop(), null, 'the owner said stop');
  ok(d, 'next');
  assert.ok(stop(), 'running Arc Pilot again picks the run back up');
  failsAs('bob@example.com', d, /only asha/, 'stop');
});

// ---------- 0.1.5: checks that could be passed by accident ----------

const ACC = '| Req | Story | Result | What was done and seen |\n|---|---|---|---|\n';
const SEC = '| Role and action | Expected | Result | Request made and response |\n|---|---|---|---|\n';
const finishDir = (brd, acc, sec) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-gate-'));
  fs.writeFileSync(path.join(dir, '05-brd.md'), brd);
  fs.writeFileSync(path.join(dir, '11-acceptance.md'), ACC + acc);
  fs.writeFileSync(path.join(dir, '12-security.md'), SEC + sec);
  return checkFinish(dir, { phases: { brd: { file: '05-brd.md' } } }).join('\n');
};
const F1 = '| F1 | Book | must | x | Q-brd-1 |\n';
const BOOKED = '| F1 | A parent can book | pass | booked lesson 4 |\n';
const SAFE = '| Staff sees branch 2 | deny | pass | 403 |\n';

test('only a clear pass finishes the build: any other wording of a result blocks it', () => {
  assert.equal(finishDir(F1, BOOKED, SAFE), '');
  assert.equal(finishDir(F1, '| **F1** | A parent can book | ✅ Pass | ok |\n', SAFE), '');
  assert.equal(finishDir(F1, '| F1 | A parent can book | deferred: needs a real phone | Asha checks it |\n', SAFE), '');
  for (const said of ['fail', 'FAILED', 'not tested', 'pass, but refunds do not work', 'mostly', '', '❌ pass']) {
    assert.match(finishDir(F1, `| F1 | A parent can book | ${said} | x |\n`, SAFE), /11-acceptance\.md: "F1 \/ A parent can book" has (no result|the result)/, said);
  }
  for (const said of ['fail', '**Fail**', 'fail: refund made', 'FAILED (200)']) assert.match(finishDir(F1, BOOKED, `${SAFE}| Staff refunds | deny | ${said} | 200 |\n`), /security check failed for: Staff refunds/, said);
  for (const said of ['not tested', 'n/a', 'pass?', '']) assert.match(finishDir(F1, BOOKED, `${SAFE}| Staff refunds | deny | ${said} | - |\n`), /12-security\.md: "Staff refunds" has (no result|the result)/, said);
  assert.equal(resultWord('pass, but slow', ['pass', 'fail']), null);
});

test('weaknesses that were there before a feature do not hold it up, and are read out for the owner', () => {
  const sec = `${SAFE}\n## Already there\n\nBefore this feature.\n\n- No sign-in: a stranger can take a member out of a line. Fix: a desk key.\n1. Empty names are saved. Fix: check them.\n\n## Run 1\n- an older note\n`;
  assert.equal(finishDir(F1, BOOKED, sec), '');
  assert.deepEqual(alreadyThere(sec), ['No sign-in: a stranger can take a member out of a line. Fix: a desk key.', 'Empty names are saved. Fix: check them.']);
  assert.deepEqual(alreadyThere(SEC + SAFE), []);
  assert.match(finishDir(F1, BOOKED, `${SAFE}| New route checks input | 400 | fail | 500 |\n\n## Already there\n- No sign-in\n`), /security check failed for: New route/);
});

test('naming a requirement is not checking it, and one good story does not hide a bad one', () => {
  const two = `${F1}| F2 | Pay | must | x | Q-brd-2 |\n`;
  assert.match(finishDir(two, `${BOOKED}\nF2 was not looked at.\n`, SAFE), /does not check F2/);
  assert.match(finishDir(F1, `${BOOKED}| F1 | A parent can cancel | partial | no 2-hour limit |\n`, SAFE), /found F1 missing or partial/);
  // The same role on two rows, with role and action in their own columns.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-gate-'));
  fs.writeFileSync(path.join(dir, '11-acceptance.md'), ACC + BOOKED);
  fs.writeFileSync(path.join(dir, '12-security.md'), '| Role | Action | Expected | Result |\n|---|---|---|---|\n| Staff | see branch 2 | deny | pass |\n| Staff | refund | deny | fail |\n');
  assert.match(checkFinish(dir, { phases: {} }).join('\n'), /security check failed for: Staff \/ refund/);
  // A table of proposed tickets under the results is not a result.
  assert.equal(finishDir(F1, `${BOOKED}\n| Req | What is wrong | Ticket |\n|---|---|---|\n| F1 | nothing now | - |\n`, SAFE), '');
});

test('a must requirement is found however its row is written', () => {
  assert.deepEqual(mustIds('| F1 | Plain | must | x | a |\n| **F2** | Bold | **must** | x | a |\n| F3 | A \\| B | must | x | a |\n  | F4 | Indented | Must have | x | a |\n| F5 | Later | could | x | must ask |'), ['F1', 'F2', 'F3', 'F4']);
  assert.deepEqual(mustIds('| ID | Area | Requirement | Priority | From |\n|---|---|---|---|---|\n| F1 | Pay | You must sign in | should | a |\n| F2 | Pay | Card | must | a |'), ['F2'], 'the Priority column decides, not the word in the text');
});

const builder = (tickets) => {
  const d = idea();
  const dir = path.join(d, '.arcvance/movies');
  const f = path.join(dir, 'state.json');
  const s = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const p of PHASES.slice(0, -1)) s.phases[p] = { status: 'done', file: `${p}.md`, at: s.created };
  s.phases.implement = { status: 'doing' };
  fs.writeFileSync(f, JSON.stringify(s));
  fs.mkdirSync(path.join(dir, 'tickets'));
  for (const [id, status, priority, needs, qa] of tickets) fs.writeFileSync(path.join(dir, 'tickets', `${id}.md`), `---\nid: ${id}\ntitle: "[Area] Someone can do ${id}"\npriority: ${priority}\narea: Area\nstatus: ${status}\nneeds: [${needs}]\n---\n## QA testing\n| ID | Type | Start with | Steps | Expected | Run | Result |\n|---|---|---|---|---|---|---|\n| QA-${id}.1 | normal | a | b | c | auto | ${qa} |\n`);
  fs.writeFileSync(path.join(dir, '10-implement.md'), 'log');
  fs.writeFileSync(path.join(dir, '11-acceptance.md'), ACC + BOOKED);
  fs.writeFileSync(path.join(dir, '12-security.md'), SEC + SAFE);
  return d;
};

test('a build with tickets left is not finished; the owner may leave out what is not a must', () => {
  const end = ['done', 'implement', '10-implement.md', 's'];
  fails(builder([[1, 'done', 'must', '', 'pass'], [2, 'todo', 'must', '', '']]), /must tickets are not built: 2 \[Area\]/, ...end);
  fails(builder([[1, 'done', 'must', '', 'pass'], [2, 'blocked', 'must', '', '']]), /must tickets are not built: 2/, ...end, '--leave', '2');
  const d = builder([[1, 'done', 'must', '', 'pass'], [2, 'todo', 'could', '', '']]);
  fails(d, /not built: 2[\s\S]*ask the owner[\s\S]*--leave "2"/, ...end);
  failsAs('bob@example.com', d, /only asha/, ...end, '--leave', '2');
  assert.match(ok(d, ...end, '--leave', '2'), /every phase is finished[\s\S]*left for later, as the owner agreed: ticket 2/);
});

test('a check that fails after its ticket was closed opens the ticket and the build again', () => {
  const d = builder([[1, 'done', 'must', '', 'pass']]);
  assert.match(ok(d, 'next'), /NEXT finish implement: every ticket is done[\s\S]*\[model opus\]/);
  ok(d, 'done', 'implement', '10-implement.md', 's');
  assert.match(ok(d, 'qa', '1', 'fail', 'QA-1.1', '--evidence', 'the total is wrong'), /open again \(todo\)[\s\S]*the build was finished and is open again/);
  assert.match(ok(d, 'tickets'), /1 \| todo \(ready\)/);
  assert.match(ok(d, 'next'), /NEXT recheck implement/);
});

test('when only the owner can unblock the build, next says what is needed and the hook lets Claude stop', () => {
  const d = builder([[1, 'doing', 'must', '', ''], [2, 'todo', 'must', '1', '']]);
  ok(d, 'ticket', '1', 'blocked', '--needs', 'a Stripe test account: costs $0, see $& docs');
  assert.match(ok(d, 'next'), /NEXT unblock implement:[\s\S]*ticket 1 \[Area\][^:]*: a Stripe test account: costs \$0, see \$& docs\. Waiting for them: 2/);
  const file = path.join(d, 't.jsonl');
  fs.writeFileSync(file, JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', input: { command: 'node "/x/arc.mjs" next' } }] } }));
  assert.equal(arc(d, ['hook'], JSON.stringify({ hook_event_name: 'Stop', cwd: d, transcript_path: file, session_id: `b${process.pid}` })).stdout, '');
  ok(d, 'ticket', '1', 'todo');
  assert.doesNotMatch(fs.readFileSync(path.join(d, '.arcvance/movies/tickets/1.md'), 'utf8'), /^blocked:/m);
  assert.match(ok(d, 'next'), /NEXT continue implement/);
});

test('commands that save at the same moment never lose each other\'s work', async () => {
  const d = idea();
  ok(d, 'start', 'discover');
  const n = 12;
  const codes = await Promise.all([...Array(n)].map((_, i) => new Promise((done) => {
    spawn('node', [script, 'intent', `wish ${i}`], { cwd: d, env: as('asha@example.com') }).on('close', done);
  })));
  assert.deepEqual(codes, Array(n).fill(0));
  const s = JSON.parse(fs.readFileSync(path.join(d, '.arcvance/movies/state.json'), 'utf8'));
  assert.deepEqual(s.intents.map((x) => x.text).sort(), [...Array(n)].map((_, i) => `wish ${i}`).sort());
  assert.ok(!fs.existsSync(path.join(d, '.arcvance/.lock')), 'the lock is given back');
  // A lock left by a command that was killed does not stop the next one.
  const dead = spawnSync('node', ['-e', '']).pid;
  fs.writeFileSync(path.join(d, '.arcvance/.lock'), `${dead} x`);
  ok(d, 'intent', 'after a crash');
});

test('when nobody answers, nothing is decided for them until they reply', () => {
  const d = idea();
  const file = path.join(d, 'session.jsonl');
  const add = (l) => fs.appendFileSync(file, `${JSON.stringify({ timestamp: new Date().toISOString(), ...l })}\n`);
  const hook = (name, more = {}) => { const r = arc(d, ['hook'], JSON.stringify({ hook_event_name: name, cwd: d, transcript_path: file, session_id: `u${process.pid}`, ...more })); assert.equal(r.status, 0); return r.stdout; };
  const question = (tool_response) => hook('PostToolUse', { tool_name: 'AskUserQuestion', tool_response });
  const silent = { answers: {}, afkTimeoutMs: 60000 };
  add({ type: 'user', message: { content: 'a question of other work' } });
  assert.equal(question(silent), '', 'a question outside Arc Pilot is left alone');
  ok(d, 'config', 'style', 'simple');

  add({ type: 'user', message: { content: '<command-name>/arcvance</command-name>' } });
  ok(d, 'start', 'discover'); ok(d, 'ask', 'discover', 'Who pays?');
  add({ type: 'assistant', message: { content: [{ type: 'tool_use', input: { command: 'node "/x/arc.mjs" next' } }] } });
  assert.match(question(silent), /nobody answered[\s\S]*Do not guess/);
  for (const a of [['answer', 'parents'], ['answer', '@skip'], ['approve', 'discover'], ['done', 'discover', '01-discover.md', 'x'], ['review', 'done'], ['config', 'style', 'expert'], ['new', 'other', 'x']]) fails(d, /nobody answered/, ...a);
  ok(d, 'status'); ok(d, 'next'); ok(d, 'review'); ok(d, 'note', 'discover', 'waits');
  assert.equal(hook('Stop'), '', 'it is not sent on while the question has no reply');
  add({ type: 'user', message: { content: '<task-notification>an agent ended</task-notification>' }, origin: { kind: 'task-notification' } });
  fails(d, /nobody answered/, 'answer', 'parents');
  add({ type: 'user', message: { content: 'parents' } });
  assert.match(ok(d, 'answer', 'parents'), /saved/, 'a typed reply counts');

  question(silent); fails(d, /nobody answered/, 'config', 'style', 'simple');
  add({ type: 'attachment', attachment: { type: 'queued_command', origin: { kind: 'human' } } });
  ok(d, 'config', 'style', 'simple');
  question(silent); assert.equal(question({ answers: { q: 'a' } }), ''); ok(d, 'config', 'style', 'simple');
  question(silent); hook('SessionStart'); ok(d, 'config', 'style', 'simple');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d, '.arcvance/movies/state.json'), 'utf8')).answers.map((a) => a.answer), ['parents']);
});

test('the hook leaves an unrelated question alone, and still sees a turn that ran Arc Pilot', () => {
  const user = (content, more = {}) => ({ type: 'user', message: { content }, ...more });
  const bash = (command) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', input: { command } }] } });
  const ran = [user('/arcvance salon'), bash('node "/x/arc.mjs" next')];
  assert.equal(usedArcPilot(ran), true);
  assert.equal(usedArcPilot([...ran, user('what does this regex do?'), bash('grep -n x y')]), false);
  assert.equal(usedArcPilot([...ran, user('how many tokens?'), bash('node "/x/arc.mjs" tokens')]), false, 'looking something up is not running it');
  assert.equal(usedArcPilot([...ran, user([{ type: 'tool_result', content: 'ok' }]), user('Stop hook feedback: go on', { isMeta: true }), user('<task-notification>done</task-notification>', { origin: { kind: 'task-notification' } }), user('summary', { isCompactSummary: true })]), true, 'messages Claude Code writes itself are the same turn');
  assert.equal(usedArcPilot([...ran, user('thanks'), user('<command-name>/arcvance</command-name>')]), true);
  assert.equal(usedArcPilot([user('hi'), bash("node '/x/arc.mjs' done discover a.md s")]), true);
});

test('a "Change it" verdict waits for the owner to choose, and keeps the choice', () => {
  const d = idea();
  for (const p of ['discover', 'reverse', 'market']) ok(d, 'skip', p, 'test');
  ok(d, 'start', 'ideas');
  fs.writeFileSync(path.join(d, '.arcvance/movies/04-ideas.md'), `**Change it**: only for salons\n${BODY.ideas}`);
  assert.match(ok(d, 'done', 'ideas', '04-ideas.md', 'narrow it'), /the verdict is to change it first \(waits for the owner/);
  assert.match(ok(d, 'next'), /NEXT approve ideas: the verdict is to change it first[\s\S]*Take the change \/ Keep the original idea \/ Stop here/);
  fails(d, /finish, approve or skip first: ideas/, 'start', 'brd');
  ok(d, 'approve', 'ideas', 'Take the change: only for salons');
  assert.match(ok(d, 'next'), /NEXT run brd/);
  assert.match(fs.readFileSync(path.join(d, '.arcvance/movies/documents/record.md'), 'utf8'), /On new ideas and the verdict: Take the change: only for salons/);
});

test('the smallest useful version one stays small, and only until it is under way', () => {
  const card = 'id: Q-brd-size\nquestion: How big should version one be?\noptions:\n- Smallest useful: about 5 tickets\n- Fuller: 10 to 20 tickets\ndefault: Smallest useful';
  for (const [a, small] of [['Smallest useful', true], ['Smallest useful (Recommended)', true], ['@unsure', true], ['Fuller', false], ['somewhere in between', false]]) {
    const d = idea(); const dir = path.join(d, '.arcvance/movies');
    for (const p of ['discover', 'reverse', 'market', 'ideas']) ok(d, 'skip', p, 'test');
    ok(d, 'start', 'brd'); ok(d, 'ask', 'brd', card); ok(d, 'answer', a);
    fs.writeFileSync(path.join(dir, '05-brd.md'), `| ID | Requirement | Priority | Done when | From |\n|---|---|---|---|---|\n${[...Array(9)].map((_, i) => `| F${i + 1} | x | must | y | Q-brd-1 |`).join('\n')}`);
    const r = arc(d, ['done', 'brd', '05-brd.md', 'x']); assert.equal(r.status, 1); assert.equal(/9 must requirements, but the owner chose/.test(r.stderr), small, a);
    const folder = path.join(dir, 'tickets'); fs.mkdirSync(folder, { recursive: true });
    const put = (n, status) => fs.writeFileSync(path.join(folder, `${n}.md`), `---\nid: ${n}\ntitle: "[Pay] Parent pays ${n}"\nstatus: ${status}\nneeds: []\n---\n`);
    for (let n = 1; n <= 7; n++) put(n, 'todo');
    const said = () => checkTickets(dir).bad.some((x) => /7 tickets, but the owner chose the smallest useful/.test(x));
    assert.equal(said(), small, a);
    put(1, 'done'); assert.equal(said(), false, 'later wishes may add tickets');
    put(1, 'todo'); if (small) { ok(d, 'revise', '1', 'Fuller'); assert.equal(said(), false, 'the owner may change their mind'); }
  }
});

test('a small feature gets few, short tickets, and a bigger one is left alone', () => {
  const d = idea(); const dir = path.join(d, '.arcvance/movies'); const folder = path.join(dir, 'tickets'); fs.mkdirSync(folder, { recursive: true });
  const brd = (n) => fs.writeFileSync(path.join(dir, '05-brd.md'), `| ID | Requirement | Priority |\n|---|---|---|\n${[...Array(n)].map((_, i) => `| F${i + 1} | x | must |`).join('\n')}`);
  const put = (n, words, status = 'todo') => fs.writeFileSync(path.join(folder, `${n}.md`), `---\nid: ${n}\ntitle: "[Pay] Parent pays ${n}"\nstatus: ${status}\nneeds: []\n---\n## What\n${'word '.repeat(words)}\n| --- | --- |\n`);
  const said = () => checkTickets(dir).bad.filter((x) => /for a small feature|a small plan has/.test(x)).length;
  brd(7); for (let n = 1; n <= 5; n++) put(n, 20); put(1, 800);
  assert.equal(said(), 0, 'a new product that is not marked small');
  const f = path.join(dir, 'state.json'); const state = JSON.parse(fs.readFileSync(f, 'utf8')); state.track = 'feature'; fs.writeFileSync(f, JSON.stringify(state));
  assert.equal(said(), 2, 'one ticket too long, one ticket too many');
  for (const p of ['discover', 'reverse', 'market', 'ideas', 'brd', 'stack', 'system', 'design']) state.phases[p] = { status: 'skipped' };
  fs.writeFileSync(f, JSON.stringify(state));
  assert.match(ok(d, 'next'), /NEXT .*tickets.*\[model sonnet\]/); brd(9); assert.match(ok(d, 'next'), /NEXT .*tickets.*\[model opus\]/);
  brd(9); assert.equal(said(), 0, 'a big feature'); brd(7);
  put(1, 20, 'done'); assert.equal(said(), 0, 'building has started');
  put(1, 20); fs.unlinkSync(path.join(folder, '5.md')); assert.equal(said(), 0);
});

test('the tickets of a small feature are built and reviewed together, with the same proof', () => {
  const d = idea(); const dir = path.join(d, '.arcvance/movies'); const folder = path.join(dir, 'tickets'); fs.mkdirSync(folder, { recursive: true });
  const f = path.join(dir, 'state.json'); const track = (t) => { const s = JSON.parse(fs.readFileSync(f, 'utf8')); s.track = t; fs.writeFileSync(f, JSON.stringify(s)); };
  fs.writeFileSync(path.join(dir, '05-brd.md'), '| ID | Requirement | Priority |\n|---|---|---|\n| F1 | x | must |\n');
  const put = (n, needs) => fs.writeFileSync(path.join(folder, `${n}.md`), `---\nid: ${n}\ntitle: "[Seats] Visitor sees seat ${n}"\nstatus: todo\nneeds: [${needs}]\n---\n## What\nShow it\n\n## QA testing\n| ID | Type | Start with | Steps | Expected | Run | Result |\n|---|---|---|---|---|---|---|\n| QA-${n}.1 | normal | a | b | c | auto | |\n`);
  put(1, ''); put(2, '1');
  assert.match(ok(d, 'tickets'), /next ticket: 1 /); fails(d, /one ticket at a time/, 'ticket', '1,2', 'doing');
  track('feature');
  assert.match(ok(d, 'tickets'), /next together: 1,2 \[developer model sonnet; reviewer model sonnet: small feature; routine\]/);
  const both = ok(d, 'brief', '1,2'); assert.match(both, /TICKET .*1\.md[\s\S]*TICKET .*2\.md/);
  ok(d, 'ticket', '1,2', 'doing'); ok(d, 'ticket', '1,2', 'review');
  fails(d, /QA not passed: QA-1\.1/, 'ticket', '1,2', 'done', '--review', 'PASS: a separate reviewer ran every case');
  for (const n of ['1', '2']) ok(d, 'qa', n, 'pass', `QA-${n}.1`, '--evidence', 'npm test: exit 0, all cases seen');
  fails(d, /independent reviewer/, 'ticket', '1,2', 'done');
  ok(d, 'ticket', '1,2', 'done', '--review', 'PASS: a separate reviewer ran every case');
  assert.match(ok(d, 'tickets'), /finished: 2\/2/);
});

test('a run is light: the next step comes by itself, a ticket is one read, and every agent has a limit on effort', () => {
  const d = idea(); const dir = path.join(d, '.arcvance/movies');
  assert.match(ok(d, 'skip', 'discover', 'test'), /\nNEXT /);
  ok(d, 'skip', 'reverse', 'test'); ok(d, 'skip', 'market', 'test');
  assert.match(ok(d, 'skip', 'ideas', 'test'), /\nNEXT run brd: asks first \[model opus\]/);
  fs.mkdirSync(path.join(dir, 'tickets'), { recursive: true });
  const head = (n, needs, covers) => `---\nid: ${n}\ntitle: "[Seats] Ticket ${n}"\nstatus: todo\nneeds: [${needs}]\ncovers: [${covers}]\n---\n## What\nHold a seat\n`;
  fs.writeFileSync(path.join(dir, 'tickets/01.md'), head(1, '', 'F1'));
  fs.writeFileSync(path.join(dir, 'tickets/02.md'), head(2, '1', 'F2, R1, F9'));
  fs.writeFileSync(path.join(dir, '05-brd.md'), '| ID | Requirement |\n|---|---|\n| F1 | first |\n| F2 | hold a seat |\n| F20 | not this |\n\n- R1: a hold lasts 8 minutes\n');
  fs.writeFileSync(path.join(dir, '06-stack.md'), '## Verification\n| Package | Version |\n|---|---|\n| `react` | 19.3.1 |\n\n## Next\n| x | y |\n');
  const out = ok(d, 'brief', '2');
  for (const w of ['Hold a seat', '| F2 | hold a seat |', 'R1: a hold lasts 8 minutes', 'F9: not found', '1 [Seats] Ticket 1 (todo)', 'react 19.3.1']) assert.ok(out.includes(w), w);
  assert.doesNotMatch(out, /F20|first \|/);
  fails(d, /usage: brief <ticket number> \(1, 2\)/, 'brief', '7');
  for (const f of fs.readdirSync(path.join(repo, 'src/agents'))) assert.match(fs.readFileSync(path.join(repo, 'src/agents', f), 'utf8'), /^effort: (low|medium)$/m, f);
  assert.match(fs.readFileSync(path.join(repo, 'src/skills/arcvance/references/rules.md'), 'utf8'), /Fast and light/);
});

test('a round of questions is saved from the agent\'s file, whole, without typing it again', () => {
  const d = idea(); const f = path.join(d, '.arcvance/movies/round.md'); ok(d, 'start', 'discover');
  const card = (n) => `id: Q-discover-${n}\nquestion: Question ${n}?\noptions:\n- Yes ${n} (Recommended): why\n- No ${n}\ndefault: Yes ${n}`;
  fails(d, /round\.md is not in the idea's folder/, 'ask', 'discover', '--from', 'round.md');
  fs.writeFileSync(f, `${card(1)}\n---\nhello\n`);
  fails(d, /card 2 of round\.md has no "question:"/, 'ask', 'discover', '--from', 'round.md');
  assert.ok(fs.existsSync(f), 'a refused round is kept');
  fs.writeFileSync(f, `\`\`\`\n${[1, 2, 3, 4, 5].map(card).join('\n---\n')}\n\`\`\`\n`);
  const out = ok(d, 'ask', 'discover', '--from', 'round.md');
  assert.match(out, /CARD 5\nid: Q-discover-5[\s\S]*call 1 = /);
  assert.equal(fs.existsSync(f), false);
  assert.match(ok(d, 'next'), /5 open question/);
  ok(d, 'answer', 'Yes 1', 'Yes 2', 'Yes 3', 'Yes 4');
});

test('a commit names its ticket at the start; look-alikes are not tickets', () => {
  assert.deepEqual(ticketIdsIn('T5 [Pay] Parent pays'), [5]);
  assert.deepEqual(ticketIdsIn('feat(pay): T5, T6 Parent pays'), [5, 6]);
  assert.deepEqual(ticketIdsIn('Fix rounding, see ticket #7'), [7]);
  for (const other of ['Move to t3 instance', 'create-t3-app', 't3 stack', 'Upgrade the T4 GPU image']) assert.deepEqual(ticketIdsIn(other), [], other);
});

test('impact finds the code from any folder, and one round never asks the same thing twice', () => {
  const d = builder([[1, 'done', 'must', '', 'pass']]);
  const t = path.join(d, '.arcvance/movies/tickets/1.md');
  fs.writeFileSync(t, fs.readFileSync(t, 'utf8').replace('needs: []', 'needs: []\ncovers: [F1]'));
  fs.writeFileSync(path.join(d, '.arcvance/movies/05-brd.md'), F1);
  const app = path.join(d, 'app'); fs.mkdirSync(path.join(app, 'src'), { recursive: true });
  fs.writeFileSync(path.join(app, 'src/pay.js'), '1');
  for (const a of [['init', '-q'], ['add', '.'], ['commit', '-qm', 'T1 pay']]) assert.equal(spawnSync('git', a, { cwd: app, env: as('asha@example.com') }).status, 0);
  ok(d, 'config', 'codeFolder', './app');
  for (const from of [d, path.join(app, 'src')]) assert.match(ok(from, 'impact', 'F1'), /code: src\/pay\.js \(T1\)/);

  const i = idea(); ok(i, 'start', 'discover');
  const card = (id) => `id: ${id}\nquestion: Who pays?\noptions: A | B`;
  fails(i, /questions 1 and 2 of this round are the same/, 'ask', 'discover', card('Q-d-1'), card('Q-d-1'));
  fails(i, /questions 1 and 2 of this round are the same/, 'ask', 'discover', card('Q-d-1'), card('Q-d-2'));
});

test('the model setting reaches every agent, the checks included', () => {
  const d = builder([[1, 'done', 'must', '', 'pass']]);
  fs.rmSync(path.join(d, '.arcvance/movies/12-security.md'));
  ok(d, 'config', 'modelThink', 'sonnet');
  assert.match(ok(d, 'next'), /NEXT finish implement[\s\S]*\[model sonnet\]/);
  fails(d, /security agent \(arc-security\) with model sonnet/, 'done', 'implement', '10-implement.md', 's');
  const read = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
  for (const n of ['grill', 'retro']) assert.match(read(`src/skills/${n}/SKILL.md`), /modelThink/, n);
});
