// Audit, care, access and launch: planted faults must be found, and a clean site must stay clean.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { hasBrowser } from '../src/skills/arcvance/scripts/check/browser.mjs';
import { pick } from '../src/skills/arcvance/scripts/check/web.mjs';
import { score } from '../src/skills/arcvance/scripts/check/report.mjs';
import { copies } from '../src/skills/arcvance/scripts/check/audit.mjs';
import { bought } from '../src/skills/arcvance/scripts/check/care.mjs';
import { verdict, FACTS, CHECKS as LAUNCH } from '../src/skills/arcvance/scripts/check/launch.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const C = path.join(repo, 'src/skills/arcvance/scripts/check.mjs');
const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.com', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' };
const fresh = () => { const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'arc-chk-'))); spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: d, env }); return d; };
const run = (d, ...a) => new Promise((ok) => { const p = spawn(process.execPath, [C, ...a], { cwd: d, env }); let out = ''; let err = ''; p.stdout.on('data', (x) => { out += x; }); p.stderr.on('data', (x) => { err += x; }); p.on('close', (status) => ok({ status, out, err })); });
const put = (d, f, t) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); };
const dirOf = (d, r) => path.join(d, (r.out.match(/^dir: (.*)$/m) ?? assert.fail(r.out + r.err))[1]); const found = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'findings.json'), 'utf8')).at;
async function serve(pages, work, headers = {}) { const s = http.createServer((q, r) => { const p = pages[q.url.split('?')[0]]; r.writeHead(p === undefined ? 404 : 200, { 'content-type': q.url.endsWith('.txt') ? 'text/plain' : 'text/html; charset=utf-8', ...headers }); r.end(q.method === 'HEAD' ? '' : p ?? '<h1>Not here</h1>'); }); await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); try { return await work(`http://127.0.0.1:${s.address().port}/`); } finally { s.closeAllConnections?.(); s.close(); } }
const shell = (body, head = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paws, dog care in Pune</title><meta name="description" content="Dog care"><link rel="icon" href="data:,"><meta property="og:image" content="/a.png"><style>body{font:16px sans-serif;color:#111;background:#fff}a,button{display:inline-block;padding:8px}</style>${head}</head><body>${body}</body></html>`;
const GOOD = shell('<main><h1>Dog care</h1><p>We wash and cut dogs in Pune, every day.</p><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="A wet dog" width="40" height="40"><form><label>Your name <input name="n"></label><label>Day <input type="date" name="d"></label><button>Book</button></form><p><a href="/privacy">Privacy</a> <a href="mailto:hi@paws.in">Contact</a></p></main>');
const none = hasBrowser() ? false : 'no browser here';

// They do not depend on each other, so they run side by side.
describe('checks', { concurrency: 3 }, () => {
test('access: every planted barrier is found, with its place', { skip: none }, async () => {
  const bad = `<!doctype html><html><head><meta name="viewport" content="width=device-width,user-scalable=no"><title></title><style>.pale{color:#bbb}.nofocus{outline:none!important}.wide{width:900px;height:9px}@keyframes s{to{transform:rotate(360deg)}}.spin{width:30px;height:30px;animation:s 1s linear infinite}.s{width:12px;height:12px;padding:0;border:0;display:inline-block}</style></head><body><h2>Hi</h2><h5>Deep</h5><p class="pale">Pale words here</p><div class="wide"></div><div class="spin">o</div><div onclick="go()">Open the menu</div><a href="/x" class="nofocus">Next page</a><button class="ico"><svg width="20" height="20"></svg></button><input name="mail" placeholder="Email"><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="30" height="30"><button class="s" aria-label="a"></button><button class="s" aria-label="b"></button><div aria-hidden="true"><button>Ghost</button></div></body></html>`;
  await serve({ '/': bad, '/x': GOOD }, async (u) => { const d = fresh(); const r = await run(d, 'access', u, '--pages', '1'); assert.equal(r.status, 0, r.err); const at = found(dirOf(d, r));
    for (const k of ['contrast', 'reflow', 'zoom', 'motion', 'keyboard', 'focus', 'target', 'names', 'labels', 'images', 'structure', 'lang', 'aria']) assert.notEqual(at[k].status, 'pass', `${k}: ${at[k].found}`);
    assert.match(at.contrast.bad.join(), /Pale words here.*1\.9 to 1/); assert.match(at.keyboard.bad.join(), /Open the menu/); assert.match(at.focus.bad.join(), /Next page/); assert.equal(at.trap.status, 'pass'); });
});
test('access: a clean page passes everything, and a keyboard trap is seen', { skip: none }, async () => {
  const trap = shell('<main><h1>Box</h1><a href="/">Home</a><input aria-label="Code" id="c"></main><script>c.onkeydown=(e)=>{if(e.key==="Tab")e.preventDefault()}</script>');
  await serve({ '/': GOOD, '/privacy': GOOD }, async (u) => { const d = fresh(); const dir = dirOf(d, await run(d, 'access', u)); const at = found(dir); assert.deepEqual(Object.entries(at).filter(([, v]) => v.status !== 'pass').map(([k, v]) => `${k}: ${v.found} ${v.bad}`), []);
    const no = await run(d, 'report', dir); assert.equal(no.status, 0, no.err); put(dir, 'review.json', JSON.stringify({ summary: ['The page can be used by all.'], judged: {} })); const r = await run(d, 'report', dir); assert.equal(r.status, 1); assert.match(r.err, /judged\.judged/); put(dir, 'review.json', JSON.stringify({ summary: ['The page can be used by all.'], judged: { judged: { status: 'pass', why: 'Texts and order make sense' } } })); const ok = await run(d, 'report', dir); assert.equal(ok.status, 0, ok.err); assert.match(ok.out, /100\/100[\s\S]*pdf: .*\.pdf/); });
  await serve({ '/': trap }, async (u) => { const d = fresh(); assert.equal(found(dirOf(d, await run(d, 'access', u))).trap.status, 'fail'); });
});
test('launch: not ready until every must is proven, and leftovers are found', { skip: none }, async () => {
  const left = shell('<main><h1>Shop</h1><p>Lorem ipsum dolor sit amet</p><a href="http://localhost:3000/pay">Pay</a> <a href="/gone">Gone</a></main><script>boom()</script>');
  await serve({ '/': left, '/.env': 'SOME_NAME=1\n' }, async (u) => { const d = fresh(); const r = await run(d, 'launch', u); assert.match(r.out, /NOT READY/); const at = found(dirOf(d, r)); for (const k of ['leftovers', 'broken', 'errors', 'exposed', 'legal', 'journey', 'backup', 'undo', 'alarm', 'secrets']) assert.equal(at[k].status, 'fail', `${k}: ${at[k].found}`); assert.match(at.errors.bad.join(), /boom/); assert.match(at.leftovers.bad.join(), /Lorem ipsum/); });
  await serve({ '/': GOOD, '/privacy': GOOD }, async (u) => { const d = fresh(); const day = new Date().toISOString().slice(0, 10); for (const k of Object.keys(FACTS)) assert.equal((await run(d, 'fact', k, day, 'Done together, and we both saw it work')).status, 0); const at = found(dirOf(d, await run(d, 'launch', u))); for (const k of ['leftovers', 'broken', 'errors', 'phone', 'exposed', 'legal', 'journey', 'backup', 'card', 'lost']) assert.equal(at[k].status, 'pass', `${k}: ${at[k].found}`); });
  const all = LAUNCH.map((k) => ({ ...k, status: 'pass' })); assert.equal(verdict(all).ready, true); assert.equal(verdict(all, [{ title: 'Orders of others can be read', why: 'No check' }]).ready, false); for (const status of ['fail', 'na']) assert.equal(verdict(all.map((k) => (k.id === 'https' ? { ...k, status } : k))).ready, false); assert.equal(verdict(all.map((k) => (k.must ? k : { ...k, status: 'fail' }))).ready, true);
});
test('care: broken links, old facts and a jump in cost are seen, and compared with last time', { skip: none }, async () => {
  await serve({ '/': GOOD.replace('</main>', '<a href="/old">Old</a></main>'), '/privacy': GOOD }, async (u) => {
    const d = fresh(); assert.equal((await run(d, 'fact', 'cost', '2026-01-31', '1000', 'INR')).status, 0); await run(d, 'fact', 'cost', '2026-02-28', '1800', 'INR'); await run(d, 'fact', 'backup', '2025-01-01', 'The database, into an empty one');
    const a = found(dirOf(d, await run(d, 'care', u))); assert.equal(a.broken.status, 'part'); assert.match(a.broken.bad[0], /\/old answers 404, linked from the home page/); assert.equal(a.cost.status, 'fail'); assert.match(a.cost.found, /80% more/); assert.equal(a.backup.status, 'fail'); assert.equal(a.alarm.status, 'na'); assert.equal(a.errors.status, 'pass', a.errors.bad.join());
    const r = await run(d, 'care', u); assert.match(r.out, /\/100 on 20|; \d+ on 20/); });
});
test('facts: no key, no future date, no empty word', async () => {
  const d = fresh(); const key = ['gh', 'p_', 'Zk7Qw2Rt9Yb4Nm6Vc3Xs8Lp5Hj1Gf0DqTzWu'].join('');
  assert.match((await run(d, 'fact', 'secrets', '2026-01-01', `The key is ${key}`)).err, /never what it is/); assert.match((await run(d, 'fact', 'backup', '2999-01-01', 'Brought back into an empty place')).err, /future/); assert.match((await run(d, 'fact', 'backup', '2026-01-01', 'yes')).err, /what was done/); assert.equal(fs.existsSync(path.join(d, '.arcvance/facts.json')), false);
});
test('audit: planted weak points are found, and the review is checked against the files', async () => {
  const d = fresh(); const twin = Array.from({ length: 40 }, (_, i) => `  total = total + prices[${i}] * amounts[${i}];`).join('\n');
  put(d, 'src/a.js', `export function a(prices, amounts) {\n  let total = 0;\n${twin}\n  return total;\n}\ntry { run(process.env.SHOP_MODE); } catch (e) {}\n`); put(d, 'src/b.js', `export function b(prices, amounts) {\n  let total = 0;\n${twin}\n  return total;\n}\nel.innerHTML = name;\n`); put(d, 'src/long.js', Array.from({ length: 520 }, (_, i) => `export const v${i} = ${i};`).join('\n')); put(d, 'README.md', '# Shop\n');
  const r = await run(d, 'audit'); assert.equal(r.status, 0, r.err); const dir = dirOf(d, r); const at = found(dir); for (const k of ['exist', 'ci', 'big', 'twins', 'silent', 'lint', 'readme', 'env']) assert.ok(['fail', 'part'].includes(at[k].status), `${k}: ${at[k].found}`); assert.match(at.env.bad[0], /SHOP_MODE, used in src\/a\.js:\d+/); assert.match(at.twins.bad[0], /src\/a\.js:\d+ and src\/b\.js/); assert.match(r.out, /risky place: .*src\/b\.js:45/);
  const j = (status) => ({ status, why: 'Looked at it closely', places: ['src/b.js:45'] }); const review = { summary: ['No tests, and one open door.'], judged: { spots: j('fail'), access: j('na'), run: j('fail'), shape: j('pass') }, extra: [{ title: 'Name is shown unchecked', where: 'src/b.js:45', quote: 'el.innerHTML = other', level: 'high', why: 'A visitor can run code', fix: 'Use textContent' }] };
  put(dir, 'review.json', JSON.stringify(review)); assert.match((await run(d, 'report', dir)).err, /quote must be copied from src\/b\.js/); review.extra[0].quote = 'el.innerHTML = name'; review.extra[0].where = '../../etc/hosts:1'; put(dir, 'review.json', JSON.stringify(review)); assert.match((await run(d, 'report', dir)).err, /cannot be read/); review.extra[0].where = 'src/b.js:45'; review.wrong = { exist: 'I looked, and there are none' }; put(dir, 'review.json', JSON.stringify(review)); assert.equal((await run(d, 'report', dir)).status, 0); assert.match(fs.readFileSync(path.join(dir, fs.readdirSync(dir).find((f) => f.endsWith('.html'))), 'utf8'), /Measured wrongly: I looked/); review.wrong = { keys: 'There is a key somewhere here' }; review.judged.big = j('pass'); put(dir, 'review.json', JSON.stringify(review)); assert.match((await run(d, 'report', dir)).err, /judged\.big: this is measured[\s\S]*wrong\.keys/); delete review.judged.big; delete review.wrong; put(dir, 'review.json', JSON.stringify(review)); const ok = await run(d, 'report', dir); assert.equal(ok.status, 0, ok.err); assert.match(fs.readFileSync(path.join(dir, 'fix-prompts.md'), 'utf8'), /## 1\. Name is shown unchecked/); assert.ok(Number(ok.out.match(/: (\d+)\/100/)[1]) <= 60, 'something serious holds the rating down');
  assert.equal(spawnSync('git', ['status', '--porcelain', '--', '.arcvance'], { cwd: d, env, encoding: 'utf8' }).stdout.trim(), '', 'reports stay out of git');
});
test('small parts: rating, copied code, one page of each kind, and the domain that is bought', () => {
  const k = (id, status) => ({ id, area: 'a', weight: 10, status }); assert.equal(score([k(1, 'pass'), k(2, 'fail'), k(3, 'na')], { a: 'A' }).score, 50); assert.equal(score([k(1, 'pass')], { a: 'A' }, 40).score, 40); assert.equal(copies([['a', 'x = 1\n'.repeat(3)], ['b', 'y = 2\n']]).share, 0);
  assert.deepEqual(pick(['https://a.in/', 'https://a.in/blog/1', 'https://a.in/blog/2', 'https://a.in/price'], 3), ['https://a.in/', 'https://a.in/blog/1', 'https://a.in/price']); assert.equal(bought('skills.arcvance.in'), 'arcvance.in'); assert.equal(bought('www.shop.co.in'), 'shop.co.in'); assert.equal(bought('example.com'), 'example.com');
});
test('wrong use is answered with a sentence, not a crash', async () => {
  const d = fresh(); for (const [a, re] of [[['access'], /address of the running site/], [['launch', 'nothing-here'], /address/], [['audit', 'no-such'], /not a folder/], [['care', '--what'], /not known/], [['access', 'http://127.0.0.1:9'], /could not be opened/], [['report', 'x'], /No check in x/], [['audit'], /no code/i]]) { const r = await run(d, ...a); assert.equal(r.status, 1, a.join(' ')); assert.match(r.err, re); assert.doesNotMatch(r.err, /\n\s+at /); }
});
});
