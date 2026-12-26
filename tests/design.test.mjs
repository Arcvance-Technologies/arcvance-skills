// The owner sees every screen before it is built, and gets exactly those.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { changedSince, checkDirections, checkOptions, checkPage, checkPlan, checkScreens, markShown, phaseProblems, planProblems, prints, ticketProblems, turnProblems } from '../src/skills/arcvance/scripts/design/check.mjs';
import { differences, mapSize, spread, swatches } from '../src/skills/arcvance/scripts/design.mjs';
import { contrast, makeTheme, productFiles, THEMES, tokensCss } from '../src/skills/arcvance/scripts/design/themes.mjs';
import { hasBrowser } from '../src/skills/arcvance/scripts/check/browser.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const tool = path.join(repo, 'src/skills/arcvance/scripts/design.mjs');
const TOKENS = tokensCss(makeTheme('hearth')); const kitFile = (f) => fs.readFileSync(path.join(repo, 'src/skills/arcvance/scripts/design', f), 'utf8');
const draw = (body, css = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>x</title><link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="kit.css"><style>${css}</style></head><body><main class="container section stack">${body}</main><script src="kit.js"></script></body></html>`;
const HOME = '<h1>Pick a time</h1><p data-sample>Tomorrow 10:00</p><a class="btn" data-main href="S2.html">Book this time</a>';
const DONE = '<h1>You are booked</h1><p>Number <b data-sample>4182</b></p><a class="btn" data-main href="S1.html">Back to start</a>';
const plan = () => ({ product: 'Groomly', devices: ['phone'], samples: ['S1'], recommend: 'A', because: 'most people book on a phone', chosen: 'A',
  directions: [['A', 'Calm counter', 'Guided', 'hearth'], ['B', 'Loud board', 'Everything at once', 'pulse'], ['C', 'First free time', 'Overview first', 'atelier']].map(([id, name, style, theme]) => ({ id, name, style, theme, feel: 'quiet and quick', good: 'busy evenings', less: 'little brand' })),
  screens: [{ id: 'S1', name: 'Home', who: 'Pet owner', does: 'Picks a time', covers: ['F1'], goes: ['S2'], states: [{ id: 'empty', name: 'No free time' }] }, { id: 'S2', name: 'Booked', who: 'Pet owner', does: 'Sees the number', covers: ['F2'], goes: ['S1'] }] });
function idea(d = plan()) {
  const folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'arc-des-'))); const dir = path.join(folder, 'design'); const put = (f, x) => { const p = path.join(dir, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, x); };
  put('design.json', JSON.stringify(d)); for (const at of ['options/A', 'options/B', 'options/C', 'screens']) for (const f of ['kit.css', 'kit.js']) put(`${at}/${f}`, kitFile(f));
  for (const [x, t] of [['A', 'hearth'], ['B', 'pulse'], ['C', 'atelier']]) { put(`options/${x}/tokens.css`, tokensCss(makeTheme(t))); put(`options/${x}/S1.html`, draw({ A: HOME, B: `<header><b>Groomly</b></header><section>${HOME}</section>`, C: `<section>${HOME}</section>` }[x])); }
  put('screens/tokens.css', TOKENS); put('screens/S1.html', draw(HOME)); put('screens/S1.empty.html', draw('<h1>No free time today</h1><a class="btn" data-main href="S1.html">See tomorrow</a>')); put('screens/S2.html', draw(DONE));
  return { folder, dir, put };
}
const run = (...args) => spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8' });
const has = (bad, re) => assert.ok(bad.some((b) => re.test(b)), `${re} not in:\n${bad.join('\n')}`);

test('the plan names every screen, who it is for, how people get there and which requirement it serves', () => {
  assert.deepEqual(checkPlan(plan(), ['F1', 'F2']), []); has(checkPlan(plan(), ['F1', 'F2', 'F9']), /F9/); assert.deepEqual(checkPlan({ ...plan(), none: { F9: 'runs at night' } }, ['F9']), []);
  const d = plan(); d.screens.push({ id: 'S3', name: 'Help', who: 'Pet owner', does: 'Reads' }); has(checkPlan(d), /nothing leads to S3/); d.screens[2].opens = 'the link in the message'; assert.deepEqual(checkPlan(d), []);
  d.screens[0].main = 'desktop'; has(checkPlan(d), /"main" must be one of/); d.screens[0].goes = ['S9']; has(checkPlan(d), /goes to S9/); assert.deepEqual(checkPlan({ product: 'An API', noScreens: 'only other programs call it' }, ['F1']), []); has(checkPlan({ product: 'X', screens: [], devices: ['tv'] }), /devices/);
});

test('looks to pick from are three, honest, and different in structure', () => {
  const { dir, put } = idea(); assert.deepEqual(checkOptions(dir, plan()), []);
  put('options/B/S1.html', draw(HOME, 'h1{color:var(--primary)}')); has(checkOptions(dir, plan()), /same structure/);
put('options/B/S1.html', draw(`<section><p>One</p>${HOME}</section>`)); put('options/C/tokens.css', tokensCss(makeTheme('atelier', { primary: '#1f4d3a' }))); has(checkOptions(dir, plan()), /A \(#1f5b43\) and C \(#1f4d3a\) have almost the same main colour/); assert.deepEqual(checkOptions(dir, { ...plan(), brand: 'the logo guide allows only this green' }), []);   const two = plan(); two.directions.pop(); has(checkDirections(two), /needs three/); const d = plan(); delete d.directions[1].less; d.recommend = 'D'; d.directions[1].theme = 'hearth'; has(checkDirections(d), /same "theme"/); d.directions[1].theme = 'homemade'; has(checkDirections(d), /"theme" must be one of meridian/); has(checkDirections(d), /"less"/); has(checkDirections(d), /"recommend"/); assert.deepEqual(checkDirections({ look: 'the look of the running shop, app/theme.css' }), []);
});

test('a drawn page stands alone, takes its colours from the tokens and has real words', () => {
  const { dir, put } = idea(); const f = path.join(dir, 'screens/S2.html'); assert.deepEqual(checkPage(f, { links: ['S1'] }), []);
  put('screens/S2.html', draw('<h1>Lorem ipsum</h1><h1>Two</h1><img src="https://cdn.example/x.png"><p style="color:#ff0000">Hi</p>')); const bad = checkPage(f, { links: ['S1'] });
  for (const re of [/lorem/, /2 main headings/, /from outside/, /#ff0000/, /no main action/, /no link to S1/]) has(bad, re);
  put('screens/S2.html', draw('<h1>Hi 🐶</h1><i data-icon="unicorn"></i>', 'p{font-size:17px}')); for (const re of [/emoji/, /unicorn/, /its own text size/]) has(checkPage(f, { kit: true }), re); has(checkPage(f, { kit: true }).length ? checkPage(path.join(dir, 'options/A/S1.html'), { kit: true }).concat('ok') : [], /ok/);
  put('screens/S2.html', draw(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">${DONE}`)); assert.deepEqual(checkPage(f), []);
  has(checkScreens(dir, { ...plan(), chosen: '' }), /"chosen"/); fs.rmSync(path.join(dir, 'screens/S1.empty.html')); has(checkScreens(dir, plan()), /S1\.empty\.html the file is missing/);
});

test('one screen at a time: the next only after a yes, and only a yes to the newest picture counts', async () => {
  const { folder, dir, put } = idea(); const d = plan(); const all = []; const wait = () => new Promise((r) => { setTimeout(r, 5); }); const bad = () => phaseProblems(folder, all, ['F1', 'F2']).bad;
  const show = async (id) => { await wait(); markShown(dir, 'one', { [id]: prints(dir, d)[id] }); await wait(); }; const say = (id, answer) => all.push({ id: `Q-design-${id}`, answer, at: new Date().toISOString() }); const turn = (id) => turnProblems(dir, d, id, all);
  has(bad(), /has not seen the looks/); has(turn('S1'), /has not picked a look/); markShown(dir, 'options', 'ABC'); say('look', 'B: Loud board'); has(turn('S1'), /picked B/); all.pop(); say('look', 'B with the colours of A'); assert.deepEqual(turn('S1'), [], 'a mix is drawn, not matched by letter'); say('look-2', 'A: Calm counter');
  assert.deepEqual(turn('S1'), []); has(turn('S2'), /one screen at a time: the owner has not seen S1/); await show('S1'); has(turn('S2'), /has not said yes to S1/);
  for (const no of ['The time bigger', 'Change something', 'Yes, but the time bigger']) { say('S1', no); has(turn('S2'), /last word on S1/); } assert.deepEqual(turn('S1'), []);
  put('screens/S1.html', draw(HOME.replace('Pick', 'Choose'))); await show('S1'); say('S1-2', 'Yes, next screen'); assert.deepEqual(turn('S2'), []); has(bad(), /has not seen S2/);
  await show('S2'); say('S2', 'Yes, that is all'); has(bad(), /every screen has its yes: make the whole set/); markShown(dir, 'screens', prints(dir, d)); assert.deepEqual(bad(), []); assert.deepEqual(Object.keys(phaseProblems(folder, all).design.screens), ['S1', 'S2']);
  put('screens/tokens.css', `${TOKENS}\n:root{--radius:3px}`); has(bad(), /S1 \(Home\) changed after/); has(bad(), /S2 \(Booked\) changed after/); assert.deepEqual(turn('S2'), [], 'a colour change does not start everything again');
  await wait(); markShown(dir, 'screens', prints(dir, d)); has(bad(), /changed after/); await wait(); say('screens', 'assumed: Yes, build these (waiting for the client)'); assert.deepEqual(bad(), []); assert.equal(phaseProblems(folder, all).design.assumed, true);
  has(turnProblems(dir, d, 'S9', all), /not in design\.json/); has(phaseProblems(fs.mkdtempSync(path.join(os.tmpdir(), 'arc-des-')), []).bad, /design\.json is missing/);
});

test('every screen has a ticket, and the ticket closes only when the built screen was compared', () => {
  const { folder, dir, put } = idea(); const t = (x) => `---\nid: 1\nscreens: [${x}]\n---\n`; const approved = { screens: prints(dir, plan()) };
  assert.deepEqual(planProblems(folder, [t('S1'), t('S2')], approved), []); has(planProblems(folder, [t('S1')], approved), /no ticket finishes screen S2/); has(planProblems(folder, [t('S1, S2, S7')], approved), /S7/);
  has(ticketProblems(folder, t('S1')), /was not compared/); const print = approved.screens.S1; const save = (x) => put('built/S1.json', JSON.stringify({ print, differences: [], ...x }));
  save({}); assert.deepEqual(ticketProblems(folder, t('S1')), []); save({ differences: ['the main button is not there'] }); has(ticketProblems(folder, t('S1')), /differs from the approved/); save({ print: 'old' }); has(ticketProblems(folder, t('S1')), /changed after it was compared/);
  assert.deepEqual(ticketProblems(folder, '---\nid: 2\n---\n'), []); put('screens/tokens.css', `${TOKENS}\n:root{--background:#eeeeee}`); has(changedSince(folder, approved), /S1, S2 changed/);
});

test('every theme can be read, in light and dark, also in a client\'s own colour', () => {
  const PAIRS = [['foreground', 'background'], ['muted-foreground', 'background'], ['muted-foreground', 'card'], ['muted-foreground', 'muted'], ['primary-foreground', 'primary'], ['primary-foreground', 'primary-hover'], ['primary-text', 'card'], ['primary-text', 'primary-soft'], ['highlight-foreground', 'highlight'], ['destructive', 'destructive-soft'], ['destructive-foreground', 'destructive'], ['success', 'success-soft'], ['warning', 'warning-soft'], ['info', 'info-soft'], ['sidebar-foreground', 'sidebar'], ['sidebar-accent-foreground', 'sidebar-accent']];
  const names = Object.keys(THEMES); assert.ok(names.length >= 10); let shape;
  for (const id of names) for (const own of [{}, ...['#ffd400', '#ff0000', '#00ff88', '#777777', '#000000', '#ffffff', '#7c3aed'].map((primary) => ({ primary }))]) { const t = makeTheme(id, own); for (const m of ['light', 'dark']) { for (const [a, b] of PAIRS) assert.ok(contrast(t[m][a], t[m][b]) >= 4.5, `${id} ${own.primary ?? ''} ${m}: ${a} on ${b}`); assert.ok(contrast(t[m].input, t[m].card) >= 3, `${id} ${m}: the edge of a field`); } shape ??= Object.keys(t.light).join(); assert.equal(Object.keys(t.dark).join(), shape); }
  assert.equal(makeTheme('hearth', { primary: '#1f5b43' }).light.primary, '#1f5b43', 'a readable brand colour stays exactly as it is'); assert.throws(() => makeTheme('nice'), /Choose from: meridian/); assert.throws(() => makeTheme('hearth', { primary: 'green' }), /must look like/);
});

test('the approved theme is the file the product is built with', () => {
  const t = makeTheme('ledger'); const f = productFiles(tokensCss(t)); for (const x of ['--background', '--primary-foreground', '--sidebar', '--ring', '--chart-1', '--radius']) assert.ok(f['globals.css'].includes(`  ${x}: `), x); assert.match(f['globals.css'], /--color-primary: var\(--primary\);/); assert.match(f['globals.css'], /\.dark \{[\s\S]*--background: #/); assert.match(f['globals.css'], /--font-sans: "IBM Plex Sans"/); assert.ok(!/--font-(\w+): var\(--font-\1\)/.test(f['globals.css']), 'a font never points at itself');
  const j = JSON.parse(f['tokens.json']); assert.equal(j.color.light.primary.$value, t.light.primary); assert.equal(j.color.dark.primary.$value, t.dark.primary); assert.equal(j.fontFamily.sans.$value[0], 'IBM Plex Sans');
  const { dir } = idea(); assert.equal(run('theme', dir, 'C', 'clinic', '--primary', '#7c3aed').status, 0); assert.match(fs.readFileSync(path.join(dir, 'options/C/tokens.css'), 'utf8'), /--primary: #7c3aed/); assert.ok(fs.existsSync(path.join(dir, 'options/C/kit.js'))); assert.equal(run('theme', dir, 'screens').status, 0); assert.match(run('theme', dir, 'A', 'nice').stderr, /no theme/); assert.match(run('themes').stdout, /hearth .*salons/i);
  const css = kitFile('kit.css'); assert.deepEqual(css.match(/#[0-9a-f]{3,8}\b/gi), null, 'the components own no colour'); const known = new Set(tokensCss(t).match(/--[\w-]+(?=:)/g)); const own = new Set(css.match(/--(?:gap|min|side|ratio|days|people|hours|quarter|from|to|at|h)\b/g)); for (const v of new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))) assert.ok(known.has(v) || own.has(v), `kit.css uses ${v}, which no theme has`);
});

test('what differs is said in words', () => {
  const at = { color: [0, 0, 0], back: [255, 250, 242], font: 'Inter', size: 16, round: 8, top: 100, height: 48, words: 'Book' }; const want = { labels: ['Pick a time', 'Book'], all: '', page: at, title: { ...at, size: 32 }, main: at, high: 844 };
  const got = { all: 'pick a time book', page: { ...at, font: '__Inter_a1b2' }, title: { ...at, size: 33 }, main: { ...at, back: [252, 250, 240] }, high: 844 }; assert.deepEqual(differences(want, got), []);
  const out = differences(want, { ...got, all: 'choose', page: { ...at, back: [255, 255, 255] }, title: { ...at, size: 20 }, main: { ...at, round: 24, top: 900 } });
  for (const re of [/words missing: “Pick a time”, “Book”/, /the page has the background #FFFFFF, the design has #FFFAF2/, /text of 20 pixels, the design has 32/, /corners of 24/, /only seen after scrolling/]) has(out, re); has(differences(want, { ...got, main: null }), /main button “Book” is not there/);
  assert.deepEqual(swatches(':root{--green:#1d4d3a;--color-bg:#fffaf2;--color-accent:var(--green);--font-body:Georgia,serif}'), { colours: [['bg', '#fffaf2'], ['accent', '#1d4d3a']], fonts: ['Georgia'] });
});

test('pages are filled evenly, whatever the number of screens', () => {
  assert.deepEqual(spread([1, 2, 3, 4, 5, 6], 5).map((x) => x.length), [3, 3]); assert.deepEqual(spread([1, 2, 3, 4, 5, 6, 7], 5).flat(), [1, 2, 3, 4, 5, 6, 7]); assert.deepEqual(spread([], 5), []);
  for (const ratio of [390 / 844, 1280 / 860]) for (const n of [1, 2, 6, 12, 25, 40]) { const [cols, h] = mapSize(n, ratio); assert.ok(h > 5 && Math.ceil(n / cols) * (h + 18) <= 130.01 && cols * h * ratio + 5 * (cols - 1) <= 273.01, `${n} at ${ratio}`); }
});

test('pictures and PDFs, and a built screen beside the approved one', { skip: !hasBrowser() && 'no browser on this computer' }, () => {
  const { dir, put } = idea(); const o = run('options', dir); assert.equal(o.status, 0, o.stderr); for (const f of ['design-options.pdf', 'design-options.png', 'pictures/B-S1-phone.png']) assert.ok(fs.existsSync(path.join(dir, f)), f); assert.match(o.stdout, /Q-design-look/);
  assert.equal((fs.readFileSync(path.join(dir, 'design-options.html'), 'utf8').match(/class="page"/g) ?? []).length, 4, 'three looks on one page, then one page each'); const one = run('screen', dir, 'S1'); assert.equal(one.status, 0, one.stderr); assert.match(one.stdout, /screen 1 of 2[\s\S]*Q-design-S1[\s\S]*Draw S2 Booked only after their yes/); for (const f of ['design-S1.pdf', 'design-S1.png']) assert.ok(fs.existsSync(path.join(dir, f)), f); assert.ok(!fs.existsSync(path.join(dir, 'pictures/S2-phone.png')));
  const s = run('screens', dir); assert.equal(s.status, 0, s.stderr); assert.match(s.stdout, /2 screens, 3 pictures/); assert.ok(fs.statSync(path.join(dir, 'design-screens.pdf')).size > 10_000); assert.ok(fs.existsSync(path.join(dir, 'pictures/S1.empty-phone.png')) && fs.existsSync(path.join(dir, 'pictures/theme-screens-dark.png'))); assert.match(fs.readFileSync(path.join(dir, 'theme/globals.css'), 'utf8'), /@theme inline/);
  put('../app/ok.html', draw('<h1>Pick a time</h1><p>Friday 16:30</p><button class="btn">Book this time</button>').replaceAll(/(tokens\.css|kit\.css|kit\.js)/g, '../design/screens/$1')); put('../app/off.html', '<h1>Choose a slot</h1>'); const at = (f) => `file://${path.join(dir, '../app', f)}`;
  const good = run('compare', dir, 'S1', at('ok.html')); assert.equal(good.status, 0, good.stdout + good.stderr); assert.match(good.stdout, /the same words/); assert.ok(fs.existsSync(path.join(dir, 'built/S1-beside.png')));
  // Data inside a sentence or a button may differ; the words around it and the colours may not.
  put('screens/S2.html', draw('<h1>See you and <span data-sample>Laddoo</span> on <span data-sample>Sunday</span></h1><a class="btn" data-main href="S1.html">Book <span data-sample>11:30</span> now</a>')); const built = '<h1>See you and Max on Friday</h1><button class="btn">Book 16:00 now</button>'; const real = (x) => draw(x).replaceAll(/(tokens\.css|kit\.css|kit\.js)/g, '../design/screens/$1');
  put('../app/data.html', real(built)); const data = run('compare', dir, 'S2', at('data.html')); assert.equal(data.status, 0, data.stdout); put('../app/colour.html', real(built).replace('<style>', '<style>.btn{background:#2350d2}')); assert.match(run('compare', dir, 'S2', at('colour.html')).stdout, /main button has the background #2350D2/);
  const off = run('compare', dir, 'S2', at('off.html')); assert.equal(off.status, 1); assert.match(off.stdout, /words missing/); assert.match(run('compare', dir, 'S9', at('ok.html')).stderr, /not in design\.json/);
  assert.match(run('compare', dir, 'S2', at('off.html'), '--agreed', 'Owner, on 25 December: shorter').stdout, /agreed/); const b = run('built', dir); assert.equal(b.status, 0, b.stderr); assert.ok(fs.existsSync(path.join(dir, 'design-check.pdf')));
  put('screens/S2.html', draw(DONE, '.btn{width:900px}b{color:var(--background)}')); const wide = run('screens', dir); assert.equal(wide.status, 1); assert.match(wide.stderr, /scrolls sideways/); assert.match(wide.stderr, /pale text/);
});

test('through the real commands: no yes, no design; no comparison, no closed ticket', () => {
  const script = path.join(repo, 'src/skills/arcvance/scripts/arc.mjs'); const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-dcli-')); const env = { ...process.env, ARCVANCE_NO_OPEN: '1', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'user.email', GIT_CONFIG_VALUE_0: 'asha@example.com' };
  const arc = (...a) => spawnSync(process.execPath, [script, ...a], { cwd, encoding: 'utf8', env }); const ok = (...a) => { const r = arc(...a); assert.equal(r.status, 0, r.stderr); return r.stdout; }; const no = (re, ...a) => { const r = arc(...a); assert.equal(r.status, 1, r.stdout); assert.match(r.stderr, re); };
  ok('config', 'tracker', 'local'); ok('new', 'groomly', 'book a groomer'); const folder = path.join(cwd, '.arcvance/groomly'); const made = idea(); fs.cpSync(made.dir, path.join(folder, 'design'), { recursive: true }); const dir = path.join(folder, 'design'); fs.writeFileSync(path.join(folder, '08-design.md'), '# Design\nShort.');
  for (const p of ['discover', 'reverse', 'market', 'ideas', 'brd', 'stack', 'system']) ok('skip', p, 'test'); ok('start', 'design'); no(/has not seen the looks/, 'done', 'design', '08-design.md', 'x');
  const card = (id, options) => `id: ${id}\nwhere: Design\nweight: big\nquestion: Which one?\nwhy: it decides the build\noptions:\n${options.map((o) => `- ${o}: it is like this`).join('\n')}\nrecommend: ${options[0]}, because it fits\ndefault: ${options[0]}\nneeds: none`;
  markShown(dir, 'options', 'ABC'); ok('ask', 'design', card('Q-design-look', ['A: Calm counter', 'B: Loud board'])); assert.match(ok('answer', 'A: Calm counter'), /15 more until the next review/, 'a yes to a picture is no answer to review'); no(/has not seen S1/, 'done', 'design', '08-design.md', 'x');
  assert.match(run('screen', dir, 'S2').stderr, /one screen at a time: the owner has not seen S1/); no(/does not exist/, 'show', 'S1'); fs.writeFileSync(path.join(dir, 'design-S1.pdf'), 'x'); assert.match(ok('show', 'S1'), /pdf: .*design-S1\.pdf/);
  for (const id of ['S1', 'S2']) { markShown(dir, 'one', { [id]: prints(dir, plan())[id] }); ok('ask', 'design', card(`Q-design-${id}`, ['Yes, next screen', 'Change something'])); assert.doesNotMatch(ok('answer', 'Yes, next screen'), /CHECK/); }
  markShown(dir, 'screens', prints(dir, plan())); ok('done', 'design', '08-design.md', 'look A, 2 screens');
  const put = (id, screens) => fs.writeFileSync(path.join(folder, 'tickets', `0${id}-x.md`), `---\nid: ${id}\ntitle: Screen ${id}\ntype: feature\nmilestone: M1\nstatus: todo\nneeds: []\nunlocks: []\ncovers: []\n${screens ? `screens: [${screens}]\n` : ''}---\n\n## What\nPick a time.\n\n## QA test cases\n- [x] QA-${id}.1 (auto) Pick a time. Expected: it is held. (evidence: ran it, held)\n`);
  fs.mkdirSync(path.join(folder, 'tickets'), { recursive: true }); put(1, 'S1'); no(/no ticket finishes screen S2/, 'tickets', 'check'); const brief = ok('brief', '1'); assert.match(brief, /SCREENS IT FINISHES/); assert.match(brief, /S1 Home/); assert.match(brief, /design\.mjs" compare/);
  ok('ticket', '1', 'doing'); ok('ticket', '1', 'review'); no(/was not compared/, 'ticket', '1', 'done', '--review', 'PASS: reviewer ran the case'); fs.mkdirSync(path.join(dir, 'built')); fs.writeFileSync(path.join(dir, 'built/S1.json'), JSON.stringify({ print: prints(dir, plan()).S1, differences: [] })); ok('ticket', '1', 'done', '--review', 'PASS: reviewer ran the case');
});
