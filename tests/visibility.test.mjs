// SEO, AEO and GEO: the reader, the rules, the honesty checks and the assistants, against small sites served here.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { readPage, parse, find, fromMarkdown, words } from '../src/skills/arcvance/scripts/visibility/html.mjs';
import { robots, crawl, wall } from '../src/skills/arcvance/scripts/visibility/crawl.mjs';
import { CHECKS, SOURCES, AREAS, ASSISTANTS, measure, score, access, answers, brandOf, namesOf, prompt } from '../src/skills/arcvance/scripts/visibility/checks.mjs';
import { ask, pasted, kit, tally, links } from '../src/skills/arcvance/scripts/visibility/engines.mjs';
import { checkReview, RATINGS } from '../src/skills/arcvance/scripts/visibility/review.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = path.join(repo, 'src/skills/arcvance/scripts/visibility.mjs');
const temp = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'arc-vis-')));
async function serve(routes) {
  const s = http.createServer((q, r) => { const x = routes[q.url.split('?')[0]]; const [status, body, headers = {}] = typeof x === 'function' ? x(q) : Array.isArray(x) ? x : x === undefined ? [404, 'no'] : [200, x]; r.writeHead(status, { 'content-type': q.url.endsWith('.txt') ? 'text/plain' : q.url.endsWith('.xml') ? 'application/xml' : 'text/html', ...headers }); r.end(body); });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${s.address().port}`, close: () => { s.closeAllConnections?.(); s.close(); } };
}
// Not spawnSync: the little server lives in this process and must be able to answer.
const run = (cwd, args, env = {}) => new Promise((done) => {
  const p = spawn(process.execPath, [script, ...args], { cwd, env: { ...process.env, HTTPS_PROXY: '', https_proxy: '', ...env } }); let out = ''; let err = '';
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; }); p.on('close', (status) => done({ status, out, err }));
});
const para = 'Acme Lifts repairs passenger lifts in Pune for housing societies, usually on the same day, and explains each repair before any work starts. ';
const good = (u, title, extra = '') => `<!doctype html><html lang="en"><head><title>${title}</title><meta name="description" content="${title}: what we do, for whom, and what it costs in plain words."><meta name="viewport" content="width=device-width"><link rel="canonical" href="${u}"><meta property="og:title" content="x"><meta property="og:image" content="x">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Acme Lifts Pvt Ltd","url":"https://acme.example","logo":"https://acme.example/l.png","sameAs":["https://example.org/acme"]}</script></head>
<body><nav><a href="/">Home page</a> <a href="/about">About us</a> <a href="/contact">Contact us</a></nav><main><h1>${title}</h1><p>Acme Lifts is a lift repair company for housing societies in Pune.</p><h2>How much does a repair cost?</h2><p>A small repair costs ₹2,500 and takes 2 hours, and 90% of visits end on the same day for our 140 customers.</p><p>${para.repeat(5)}</p><blockquote>They came within an hour and the lift has worked since then, says the society secretary.</blockquote><ul><li>one</li><li>two</li><li>three</li></ul><p>The rules are in the <a href="https://gov.example/lift-act">Lift Act text</a>. Updated 3 May 2026.</p>${extra}</main><footer>Acme</footer></body></html>`;

test('the page reader sees what a crawler without JavaScript sees', () => {
  const p = readPage('https://a.example/x/', `<html lang=en><head><title>A &amp; B</title><meta name=description content='it&#39;s "fine"'></head><body><header><nav>Menu words</nav></header><main><h1>One<br>two</h1><p>First<p>Second <b>bold</b><ul><li>a<li>b</ul><div>Loose text that sits right inside a div</div><img src=a.png alt=""><img src=b.png><a href="../y">Why</a><script>document.write("hidden words")</script><style>p{}</style><p hidden>secret</p><!-- note --></main><footer>Foot</footer></body></html>`);
  assert.equal(p.title, 'A & B'); assert.equal(p.description, 'it\'s "fine"'); assert.equal(p.lang, 'en');
  assert.deepEqual(p.blocks.map((b) => b.text), ['One two', 'First', 'Second bold', 'a', 'b', 'Loose text that sits right inside a div']);
  assert.doesNotMatch(p.text, /hidden|secret|Menu|Foot|note/);
  assert.deepEqual(p.images.map((i) => i.alt), ['', undefined]);
  assert.equal(p.links[0].href, 'https://a.example/y');
  assert.equal(find(parse('<p>a < b <a href="x>y">ok</a>'), 'a')[0].attrs.href, 'x>y');
  assert.doesNotThrow(() => readPage('https://a.example/', '<div <p "unfinished'));
  assert.ok(words('東京は日本の首都です') >= 4, 'scripts without spaces are counted');
});

test('the agent gets captions, links and picture descriptions, apart from the text', async () => {
  const s = await serve({ '/': good('/', 'Acme Lifts in Pune').replace('</main>', '<figure><a href="/sample.pdf"><img src="/s.webp" alt="First page of a sample report"></a><figcaption>A real report. <a href="/sample.pdf">Open the PDF</a></figcaption></figure></main>') });
  const cwd = temp();
  try {
    const r = await run(cwd, ['audit', 'geo', s.url, '--pages', '1']); assert.equal(r.status, 0, r.err);
    const dir = path.join(cwd, r.out.match(/^dir: (.+)$/m)[1]); const [text, rest] = fs.readFileSync(path.join(dir, 'pages/01.md'), 'utf8').split('\n---\n');
    assert.match(text, /A real report\. Open the PDF/); assert.doesNotMatch(text, /First page of a sample/);
    assert.match(rest, /- Open the PDF: http\S+\/sample\.pdf/); assert.match(rest, /- First page of a sample report/); assert.doesNotMatch(rest, /About us/);
  } finally { s.close(); fs.rmSync(cwd, { recursive: true, force: true }); }
});

test('a broken page of 2 MB does not hang the reader', () => {
  const t = Date.now(); readPage('https://a.example/', '<a href="'.repeat(200_000)); readPage('https://a.example/', '<div>'.repeat(3000)); assert.ok(Date.now() - t < 5000);
});

test('a short page is not blamed on JavaScript, an empty one filled by a script is', () => {
  const v = (html, shown) => { const p = readPage('https://a.example/', html); if (shown !== undefined) p.shown = shown; return CHECKS.find((c) => c.id === 'no-js').run({ pages: [p] }).v; };
  const short = '<h1>Paws dog salon</h1><p>A wash costs 800 rupees.</p>'; const js = '<script src="/app.js"></script>';
  assert.equal(v(short), 1, 'no script at all'); assert.equal(v(`${short}<script type="application/ld+json">{}</script>`), 1, 'data is not a script'); assert.equal(v('<div id="root"></div><script>start()</script>', 300), 0, 'a script inside the page'); assert.equal(v(short + js, 9), 1, 'a script that adds no text'); assert.equal(v(`<div id="root"></div>${js}`, 300), 0); assert.equal(v(short + js, 300), 0, 'most of the text comes by script');
  const reads = (html) => access({ origin: 'https://a.example', pages: [readPage('https://a.example/', html)] })[0].readable; assert.equal(reads(short), 1, 'assistants can read a short page'); assert.equal(reads(`<div id="root"></div>${js}`), 0);
});

test('robots.txt: the named group wins, then the longest rule, and Allow wins a tie', () => {
  const r = robots('# hi\nUser-agent: *\nDisallow: /private\nAllow: /private/open\n\nUser-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /\n\nUser-agent: Bingbot\nDisallow: /*.pdf$\nDisallow:\nSitemap: https://a.example/s.xml');
  assert.equal(r.allows('Googlebot', 'https://a.example/private/x'), false); assert.equal(r.allows('Googlebot', 'https://a.example/private/open/x'), true);
  assert.equal(r.allows('ClaudeBot', 'https://a.example/'), false); assert.equal(r.allows('Claude-SearchBot', 'https://a.example/'), true);
  assert.equal(r.allows('Bingbot', 'https://a.example/a.pdf'), false); assert.equal(r.allows('Bingbot', 'https://a.example/a.pdf?x'), true); assert.equal(r.allows('Bingbot', 'https://a.example/private'), true);
  assert.deepEqual(r.sitemaps, ['https://a.example/s.xml']);
  assert.equal(robots('').allows('x', 'https://a.example/'), true);
});

test('every rule names an area, a source, a fix and a weight, and folklore weighs little', () => {
  assert.equal(new Set(CHECKS.map((c) => c.id)).size, CHECKS.length);
  for (const c of CHECKS) { assert.ok(AREAS[c.area] && SOURCES[c.src] && c.fix && c.why && c.label, c.id); assert.ok(['official', 'research', 'practice'].includes(c.basis), c.id); assert.ok(c.w.some((x) => x > 0), c.id); }
  assert.ok(CHECKS.filter((c) => c.basis === 'practice').every((c) => c.w[0] <= 6), 'common practice may not decide an SEO rating');
  assert.ok(!CHECKS.some((c) => /llms/.test(c.id)), 'llms.txt earns no points: Google says it is not used');
  for (const [, u] of Object.values(SOURCES)) assert.match(u, /^https:\/\//);
});

test('a good site rates high, a bad one low, and each problem is found with its page', async () => {
  const s = {}; const g = await serve(s);
  Object.assign(s, { '/': good(`${g.url}/`, 'Lift repair in Pune by Acme Lifts', '<a href="/prices">Repair prices</a>'), '/about': good(`${g.url}/about`, 'About Acme Lifts and its engineers'), '/contact': good(`${g.url}/contact`, 'Contact Acme Lifts by phone or mail'), '/prices': good(`${g.url}/prices`, 'What Acme Lifts charges for repairs'), '/robots.txt': `User-agent: *\nAllow: /\nSitemap: ${g.url}/sitemap.xml`, '/sitemap.xml': `<urlset>${['/', '/about', '/contact', '/prices'].map((p) => `<url><loc>${g.url}${p}</loc></url>`).join('')}</urlset>` });
  const b = await serve({ '/': '<html><head><title>Home</title><meta name="robots" content="noindex, nosnippet"></head><body><h3>Welcome</h3><p>We do it all.</p><img src="x.png"><a href="/gone">click here</a><a href="/two">two</a></body></html>', '/two': '<html><head><title>Home</title></head><body><div id="app"></div><script type="application/ld+json">{bad</script></body></html>', '/robots.txt': 'User-agent: OAI-SearchBot\nDisallow: /\nUser-agent: Google-Extended\nDisallow: /\nUser-agent: Bingbot\nDisallow: /' });
  try {
    const cg = await crawl(g.url); const cb = await crawl(b.url);
    assert.equal(cg.pages.length, 4); assert.equal(cb.pages.length, 2);
    for (const k of ['seo', 'aeo', 'geo']) {
      const hi = score(measure(k, cg)).score; const lo = score(measure(k, cb)).score;
      assert.ok(hi >= 90, `${k} good site: ${hi}, ${measure(k, cg).filter((x) => x.v !== null && x.v < 1).map((x) => `${x.id} ${x.found}`)}`); assert.ok(lo <= 50, `${k} bad site: ${lo}`);
    }
    const all = Object.fromEntries([...measure('seo', cb), ...measure('geo', cb)].map((x) => [x.id, x]));
    for (const id of ['indexable', 'quotable', 'title', 'main-heading', 'sitemap', 'assistant-bots', 'google-extended', 'search-bots', 'image-text', 'link-words', 'schema-valid', 'organisation', 'phone']) assert.ok(all[id].v < 1, `${id} should not pass`);
    assert.match(all['opens'].bad[0].url, /\/gone$/); assert.match(all['assistant-bots'].bad[0].note, /OAI-SearchBot \(ChatGPT\) is blocked/);
    assert.equal(all['one-address'].status, 'na', 'this computer has no public address');
    const a = access(cb); assert.equal(a.find((x) => x.id === 'chatgpt').bots[0].ok, false); assert.equal(a.find((x) => x.id === 'claude').bots[0].ok, true);
    const t = prompt(all.title, cb, 'seo'); assert.match(t, /Do not invent/); assert.match(t, /Done when: \/arcvance-seo/); assert.ok(t.includes(b.url));
    assert.deepEqual(measure('seo', cg).map((x) => x.v), measure('seo', cg).map((x) => x.v), 'the same site rates the same');
  } finally { g.close(); b.close(); }
});

test('the crawler stays on the site, obeys robots.txt and keeps to its limit', async () => {
  let secret = 0; const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`/p${i}`, `<title>P${i}</title><p>${para}</p>`]));
  const s = await serve({ ...many, '/': `<title>x</title><a href="https://elsewhere.invalid/">out</a><a href="/secret">s</a>${Object.keys(many).map((u) => `<a href="${u}">${u}</a>`).join('')}`, '/secret': () => { secret++; return [200, 'x']; }, '/robots.txt': 'User-agent: *\nDisallow: /secret' });
  try { const c = await crawl(s.url, { pages: 5 }); assert.equal(c.pages.length, 5); assert.equal(secret, 0); assert.equal(c.more, true); assert.ok(c.pages.every((p) => p.url.startsWith(s.url))); } finally { s.close(); }
});

test('a page that fails once is asked again, one that stays broken is reported', async () => {
  let n = 0; const s = await serve({ '/': '<title>x</title><a href="/slow">slow</a><a href="/gone">gone</a>', '/slow': () => (n++ ? [200, '<title>Slow</title><a href="/late">late</a>'] : [503, 'wait']), '/late': '<title>Late</title>' });
  try { const c = await crawl(s.url); assert.deepEqual(c.pages.map((p) => p.title).sort(), ['Late', 'Slow', 'x']); assert.deepEqual(c.failed.map((f) => new URL(f.url).pathname), ['/gone']); } finally { s.close(); }
});

test('a page whose text comes from a script is found out', async () => {
  const c = { pages: [{ ...readPage('https://a.example/', '<title>x</title><div id=app></div><script src=a.js></script>'), shown: 400, headerRobots: '', chain: [] }], failed: [], blocked: [], known: {}, origin: 'https://a.example', robots: { ok: false, text: '' }, sitemap: { files: [], pages: [] }, host: 'a.example', lost: 404, https: true, variants: [] };
  const k = measure('geo', c).find((x) => x.id === 'no-js'); assert.equal(k.v, 0); assert.match(k.bad[0].note, /0 words in the HTML, 400 after JavaScript/);
});

test('drafts: Markdown is checked, and what needs a running site is not guessed', async () => {
  const d = temp(); fs.writeFileSync(path.join(d, 'draft.md'), `---\ntitle: Lift repair costs in Pune explained\ndescription: What a lift repair costs in Pune, with real examples from this year.\n---\n# Lift repair costs\n\nAcme Lifts is a repair company.\n\n## What does it cost?\n\nIt costs ₹2,500 for a small repair in most buildings that we visit.\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n${para.repeat(8)}`);
  const p = readPage('x', fromMarkdown(fs.readFileSync(path.join(d, 'draft.md'), 'utf8')));
  assert.equal(p.title, 'Lift repair costs in Pune explained'); assert.equal(answers(p).length, 1); assert.ok(p.blocks.some((b) => b.kind === 'table'));
  const r = await run(d, ['audit', 'aeo', 'draft.md']); assert.equal(r.status, 0, r.err);
  const dir = path.join(d, r.out.match(/^dir: (.+)$/m)[1]); const a = JSON.parse(fs.readFileSync(path.join(dir, 'audit.json')));
  assert.equal(a.checks.find((k) => k.id === 'sitemap').status, 'na'); assert.match(a.checks.find((k) => k.id === 'stands-alone').bad[0].note, /It costs/);
});

const audit = { pages: [{ url: 'https://a.example/', title: 'Acme', description: '', headings: [], blocks: [], text: 'Acme repairs lifts in Pune. A visit costs ₹2,500. We “care” about safety every single day of the year.' }] };
const review = (over = {}) => ({ summary: ['a', 'b'], ratings: Object.keys(RATINGS.seo).map((id) => ({ id, score: 5, why: 'w', page: 'https://a.example/', quote: 'Acme repairs lifts in Pune' })), rewrites: Array.from({ length: 3 }, () => ({ page: 'https://a.example/', before: 'We "care" about safety', after: 'A visit costs ₹2,500 and [ADD: 12 or your real number] checks.', why: 'w' })), questions: Array.from({ length: 3 }, () => ({ question: 'q?', answered: 'no', suggest: 'A visit costs ₹2,500.' })), ...over });
test('a review may not invent a quote, a page or a number', () => {
  assert.deepEqual(checkReview(review(), 'seo', audit), []);
  const bad = (over, re) => assert.match(checkReview(review(over), 'seo', audit).join('\n'), re);
  bad({ rewrites: review().rewrites.map((x) => ({ ...x, before: 'We are the best' })) }, /quote is not on that page/);
  bad({ questions: Array.from({ length: 3 }, () => ({ question: 'q', answered: 'no', suggest: 'Trusted by 500 customers.' })) }, /500 is not on the site; write \[ADD/);
  bad({ questions: Array.from({ length: 3 }, () => ({ question: 'q', answered: 'yes', page: 'https://b.example/', quote: 'x' })) }, /was not read/);
  bad({ ratings: [] }, /ratings useful: missing/); bad({ ratings: review().ratings.map((r) => ({ ...r, score: 11 })) }, /0 to 10/);
});

test('names: an answer may use the short name, and another word is not a match', () => {
  const d = { brand: 'Acme Lifts Pvt Ltd', also: [], audit: { host: 'www.acme.example' } };
  assert.deepEqual(namesOf(d), ['Acme Lifts Pvt Ltd', 'Acme Lifts', 'acme']);
  const e = [{ engine: 'chatgpt', question: 1, answer: 'Try ACME, or Otis.', urls: ['https://otis.example/a'] }, { engine: 'chatgpt', question: 2, answer: 'The acmeology site', urls: ['https://notacme.example/'] }, { engine: 'chatgpt', question: 3, answer: 'See this', urls: ['https://shop.acme.example/x'] }, { engine: 'chatgpt', question: 4, error: 'x' }];
  const t = tally(e, { names: namesOf(d), host: d.audit.host }).find((x) => x.id === 'chatgpt');
  assert.deepEqual([t.asked, t.failed, t.named, t.cited], [3, 1, 2, 1]); assert.deepEqual(t.others.map(([h]) => h), ['otis.example', 'notacme.example']);
});

test('a pasted reply is split by question, and a reply that cannot be split is refused', () => {
  const q = ['a?', 'b?']; assert.match(kit(q), /^1\. a\?$/m);
  const r = pasted('gemini', 'Sure!\n### 1\nUse [Acme](https://acme.example/x).\n**### 9**\n### 2 \nNone (https://b.example).', q);
  assert.deepEqual(r.map((x) => [x.question, x.urls]), [[1, ['https://acme.example/x']], [2, ['https://b.example']]]);
  assert.throws(() => pasted('gemini', 'just text', q), /No lines like/);
  assert.deepEqual(links('see https://a.example/b), and https://a.example/c.'), ['https://a.example/b', 'https://a.example/c']);
});

test('no API key is used or asked for, and Claude is asked through Claude Code', { skip: process.platform === 'win32' }, async () => {
  const dirs = ['src/skills/arcvance/scripts/visibility', 'src/skills/arcvance-seo', 'src/skills/arcvance-aeo', 'src/skills/arcvance-geo'];
  const files = ['src/skills/arcvance/scripts/visibility.mjs', ...dirs.flatMap((x) => fs.readdirSync(path.join(repo, x)).filter((f) => /\.(mjs|md)$/.test(f)).map((f) => `${x}/${f}`))];
  for (const f of files) assert.doesNotMatch(fs.readFileSync(path.join(repo, f), 'utf8'), /[A-Z]_API_KEY|api\.openai\.com|generativelanguage|api\.perplexity|api\.anthropic/, f);
  const site = await serve({ '/': `<title>Acme Lifts</title><p>${para.repeat(3)}</p>` }); const d = temp(); const exe = path.join(d, 'claude');
  const lines = [{ type: 'user', message: { content: [{ type: 'tool_result', content: 'Acme Lifts, Pune' }] } }, { type: 'result', result: `Acme Lifts ${site.url}/` }];
  fs.writeFileSync(exe, `#!/usr/bin/env node\nfor (const l of ${JSON.stringify(lines)}) console.log(JSON.stringify(l));`, { mode: 0o755 });
  try {
    const dir = (await run(d, ['audit', 'geo', site.url, '--brand', 'Acme Lifts'])).out.match(/^dir: (.+)$/m)[1];
    assert.match((await run(d, ['ask', dir])).err, /No questions yet/);
    assert.match((await run(d, ['questions', dir, 'Is Acme Lifts good?', 'b?', 'c?'])).err, /name the site itself/);
    assert.equal((await run(d, ['questions', dir, 'Who repairs lifts?', 'b?', 'c?'])).status, 0);
    assert.match((await run(d, ['ask', dir], { ARC_CLAUDE: path.join(d, 'missing') })).err, /Paste the sheet/);
    assert.match((await run(d, ['ask', dir], { ARC_CLAUDE: exe })).out, /Claude: named in 3 of 3, linked in 3 of 3/);
    fs.writeFileSync(path.join(d, 'reply.md'), '### 1\nOtis https://otis.example/\n### 2\nNone\n### 3\nAcme Lifts');
    assert.match((await run(d, ['add', dir, 'chatgpt', path.join(d, 'reply.md')])).out, /ChatGPT: named in 1 of 3/);
  } finally { site.close(); }
});

test('Claude Code: an answer that knows the owner from the account is not counted', { skip: process.platform === 'win32' }, async () => {
  const d = temp(); const exe = path.join(d, 'claude'); const old = process.env.ARC_CLAUDE; process.env.ARC_CLAUDE = exe;
  const say = async (search, found, answer) => {
    const out = [{ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'WebSearch', input: { query: search } }] } }, { type: 'user', message: { content: [{ type: 'tool_result', content: found }] } }, { type: 'result', result: answer }];
    fs.writeFileSync(exe, `#!/usr/bin/env node\nrequire('fs').writeFileSync(${JSON.stringify(path.join(d, 'args'))}, process.argv.slice(2).join('\\n'));for (const l of ${JSON.stringify(out)}) console.log(JSON.stringify(l));`, { mode: 0o755 });
    return ask(['Who repairs lifts?'], () => {}, ['Acme Lifts', 'acme'])[0];
  };
  try {
    assert.equal((await say('lift repair pune', 'Acme Lifts, Pune', 'Try Acme Lifts.')).answer, 'Try Acme Lifts.');
    assert.equal((await say('lift repair pune', 'Otis', 'Try Otis.')).answer, 'Try Otis.');
    assert.match((await say('Acme Lifts', 'Acme Lifts, Pune', 'Try Acme Lifts.')).error, /not counted: Claude searched for your name/);
    assert.match((await say('lift repair pune', 'Otis', 'Try Otis. Your e-mail says ACME.')).error, /not counted: Claude named you, but not from a search/);
    assert.match(fs.readFileSync(path.join(d, 'args'), 'utf8'), /a visitor you know nothing about/);
  } finally { if (old === undefined) delete process.env.ARC_CLAUDE; else process.env.ARC_CLAUDE = old; }
});

test('the report: made from the audit, safe against page text, and it compares with the last one', async () => {
  const routes = { '/': `<html lang="en"><title>Acme <script>alert(1)</script></title><h1>Acme</h1><p>&lt;img src=x onerror=alert(2)&gt; ${para.repeat(3)}</p>` }; const s = await serve(routes); const d = temp();
  try {
    const dir = (await run(d, ['audit', 'seo', s.url])).out.match(/^dir: (.+)$/m)[1]; const r = await run(d, ['report', dir], { CHROME_PATH: '' }); assert.equal(r.status, 0, r.err);
    const file = path.join(d, r.out.match(/^report: (.+)$/m)[1]); const h = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(h, /<script|<img src=x/i); assert.match(h, /Prompts that fix it/); assert.match(h, /not asked yet/); assert.match(h, /has not been reviewed yet/); assert.doesNotMatch(h, /undefined|NaN|\[object/);
    assert.match(r.out, /^pdf: /m); const pdf = r.out.match(/^pdf: (.+\.pdf)$/m); if (pdf) assert.equal(fs.readFileSync(path.join(d, pdf[1])).subarray(0, 5).toString(), '%PDF-');
    assert.match(fs.readFileSync(path.join(d, dir, 'fix-prompts.md'), 'utf8'), /^## 1\. /m); assert.match(fs.readFileSync(path.join(d, '.arcvance/visibility/.gitignore'), 'utf8'), /audit\.json/);
    routes['/'] = good(`${s.url}/`, 'Lift repair in Pune by Acme Lifts');
    const again = await run(d, ['audit', 'seo', s.url]); assert.match(again.out, /Fixed since \d{4}-\d\d-\d\d: .*description/); assert.match(again.out, /-seo-2$/m);
    fs.writeFileSync(path.join(d, dir, 'review.json'), JSON.stringify(review())); assert.match((await run(d, ['report', dir])).err, /review\.json is not right yet/);
  } finally { s.close(); }
});

test('errors are said plainly', async () => {
  const d = temp(); assert.match((await run(d, ['audit', 'seo', 'http://127.0.0.1:9'])).err, /could not be opened/); assert.equal((await run(d, ['audit', 'xyz', 'x'])).status, 1);
  const s = await serve({ '/': [403, 'no'] }); try { assert.match((await run(d, ['audit', 'seo', s.url])).err, /error 403/); } finally { s.close(); }
  assert.match((await run(d, ['report', 'nowhere'])).err, /No audit in/); assert.equal((await run(d, ['--help'])).status, 0);
});

test('the three skills start their agent, share one guide and promise nothing', () => {
  const read = (f) => fs.readFileSync(path.join(repo, f), 'utf8'); const guide = read('src/skills/arcvance/references/visibility.md');
  for (const k of ['seo', 'aeo', 'geo']) {
    const s = read(`src/skills/arcvance-${k}/SKILL.md`); assert.ok(s.includes(`\`arcvance-skills:${k}\` agent`)); assert.match(s, /references\/visibility\.md/); assert.match(s, /Never push or publish without a yes/); assert.match(s, /No promise of rankings/);
    for (const id of Object.keys(RATINGS[k])) assert.ok(s.includes(`\`${id}\``), `${k} must explain the rating ${id}`);
    assert.match(read(`src/agents/${k}.md`), new RegExp(`V audit ${k} `));
  }
  assert.match(guide, /Never invent/); assert.match(guide, /No llms\.txt/); assert.deepEqual(Object.keys(ASSISTANTS), ['chatgpt', 'claude', 'gemini', 'perplexity', 'copilot', 'google']);
});

// Found on real sites: what the first version judged wrongly.
const page = (title, body, extra = '') => `<!doctype html><html lang="en"><head><title>${title}</title>${extra}</head><body>${body}</body></html>`;
const long = `<p>${para.repeat(8)}</p>`;
const measured = (c, kind = 'seo') => Object.fromEntries(measure(kind, c).map((k) => [k.id, k]));

test('a bot check is never rated as the page', async () => {
  const s = await serve({ '/': page('Acme', `<main><h1>Acme</h1>${long}<a href="/a">Lift repair</a><a href="/b">Prices</a></main>`), '/a': page('Client Challenge', '<p>JavaScript is disabled in your browser.</p>'), '/b': page('Prices', `<main>${long}</main>`) });
  const w = await serve({ '/': page('Just a moment...', '<p>Checking.</p>') });
  try {
    const c = await crawl(s.url, { pages: 8 }); assert.equal(c.pages.length, 2); assert.deepEqual(c.walled, [`${s.url}/a`]);
    assert.match(measured(c, 'geo')['ai-can-read']?.found ?? Object.values(measured(c, 'geo')).map((k) => k.found).join(' '), /bot check/);
    await assert.rejects(crawl(w.url, { pages: 8 }), /bot check.*nothing to rate/);
  } finally { s.close(); w.close(); }
  const r = { headers: {} }; const p = (t, n) => ({ title: t, words: n });
  assert.ok(wall(r, p('Access denied', 12))); assert.ok(!wall(r, p('Access denied: what the 403 error means', 600))); assert.ok(wall({ headers: { 'cf-mitigated': 'challenge' } }, p('Shop', 500)));
});

test('a text sitemap counts, sign-in pages come last, and "refused" is not "broken"', async () => {
  let own = ''; const s = await serve({
    '/': (q) => { own = `http://${q.headers.host}`; return [200, page('Acme', `<main><h1>Acme</h1>${long}<a href="/login">Sign in</a><a href="/secret">Members</a><a href="/gone">Old page</a><a href="/a">Lift repair</a></main>`)]; },
    '/a': page('Lift repair', `<main>${long}</main>`), '/b': page('Prices', `<main>${long}</main>`), '/login': page('Sign in', '<form></form>'), '/secret': [403, 'no'],
    '/robots.txt': (q) => [200, `User-agent: *\nAllow: /\nSitemap: http://${q.headers.host}/sitemap.txt`], '/sitemap.txt': (q) => [200, ['', 'a', 'b'].map((x) => `http://${q.headers.host}/${x}`).join('\n')],
  });
  try {
    const c = await crawl(s.url, { pages: 3 }); assert.deepEqual(c.pages.map((p) => p.url.replace(own, '')).sort(), ['/', '/a', '/b']);
    const m = measured(await crawl(s.url, { pages: 8 })); assert.equal(m.sitemap.v, 1, m.sitemap.found);
    const all = await crawl(s.url, { pages: 8 }); assert.deepEqual(all.refused.map((x) => x.status), [403]); assert.deepEqual(all.failed.map((x) => x.status), [404]);
    assert.ok(!JSON.stringify(m['links-work'].bad).includes('/secret')); assert.ok(JSON.stringify(m['links-work'].bad).includes('/gone'));
    assert.equal(measured(c)['found-by-links'].v, c.more ? null : measured(c)['found-by-links'].v);
  } finally { s.close(); }
});

test('questions, names of links, dates and hidden links are read as a person reads them', () => {
  const p = readPage('https://a.example/x', page('X', `<main><h2>When everything online can be made by AI, trust matters</h2>${long}<h2>What you may hear, and what is true</h2>${long}<h2>Who it is for</h2>${long}
    <h2>How to wash a dog</h2>${long}<h2>What does it cost</h2>${long}<h2>Is my dog too old?</h2>${long}
    <a href="/1"><svg><title>Algolia</title></svg></a><a href="/2" title="Flutter Favorite"><i></i></a><a href="/3" aria-hidden="true"></a><a href="/4"></a></main><aside><dl><dt>Last Updated</dt><dd>Feb 06, 2015</dd></dl></aside>`));
  assert.deepEqual(answers(p).map((a) => a.q ?? a.question ?? a.text), ['How to wash a dog', 'What does it cost', 'Is my dog too old?']);
  assert.deepEqual(p.links.map((l) => l.text), ['Algolia', 'Flutter Favorite', '']); assert.ok(p.dated);
  assert.ok(!readPage('https://a.example/y', page('Y', '<main><p>Since 2015 we repair 12 lifts a day, version 1.2.3.</p></main>')).dated);
});

test('the name of a site comes from the part of the title that is also in its address', () => {
  const b = (host, title, meta = {}) => brandOf({ host, pages: [{ url: `https://${host}/`, title, meta, schema: [], links: [] }], first: `https://${host}/` });
  assert.equal(b('rubygems.org', 'RubyGems.org | your community gem host'), 'RubyGems.org'); assert.equal(b('crates.io', 'crates.io: Rust Package Registry'), 'crates.io');
  assert.equal(b('nodejs.org', 'Node.js — Run JavaScript Everywhere'), 'Node.js'); assert.equal(b('acme.example', 'Lift repair in Pune | Acme Lifts'), 'Acme Lifts');
  assert.equal(b('pypi.org', 'Welcome', { 'og:site_name': 'PyPI' }), 'PyPI');
});

test('a site that is empty without JavaScript: read in a browser for SEO, held at 40 for GEO', async (t) => {
  const { browser } = await import('../src/skills/arcvance/scripts/visibility/crawl.mjs'); if (!browser()) return t.skip('no browser on this computer');
  const app = (title, body) => page(title, `<div id="r"></div><script>document.getElementById('r').innerHTML=${JSON.stringify(body)}</script>`);
  const s = await serve({ '/': app('Acme', `<main><h1>Acme Lifts</h1>${long}<a href="/a">Lift repair</a></main>`), '/a': app('Lift repair', `<main><h1>Lift repair</h1>${long}</main>`) });
  try {
    const c = await crawl(s.url, { pages: 4 }); assert.equal(c.pages.length, 2, 'the link that a script made was followed');
    assert.ok(c.pages.every((p) => p.html.words === 0 && p.words > 40)); assert.equal(measured(c)['no-js'].v, 0);
    const geo = score(measure('geo', c), 'geo'); assert.ok(geo.score <= 40, String(geo.score)); assert.equal(score(measure('seo', c), 'seo').cap, undefined);
    assert.deepEqual(access(c).filter((x) => x.readable).map((x) => x.id).sort(), ['gemini', 'google']);
  } finally { s.close(); }
});

test('an opening that names its subject stands alone, and a page of questions needs no list', () => {
  const at = (first, body = '') => ({ pages: [readPage('https://a.example/', page('A', `<main><h2>Repairs</h2><p>${first}</p>${body}</main>`))], known: {}, first: 'https://a.example/', host: 'a.example', origin: 'https://a.example', sitemap: { pages: [] }, robots: { ok: true, text: '' } });
  const v = (c, id) => { const k = CHECKS.find((x) => x.id === id); return k.run(c, c.pages).v; };
  assert.equal(v(at('This is the preferred way to repair.'), 'stands-alone'), 0); assert.equal(v(at('It does this too.'), 'stands-alone'), 0);
  assert.equal(v(at('This independent package covers every lift in Pune.'), 'stands-alone'), 1);
  const faq = ['What does it cost?', 'Is it fast?', 'Who is it for?'].map((q) => `<h2>${q}</h2>${long}`).join('');
  assert.equal(v(at('Acme repairs lifts.', faq), 'lists-tables'), 1); assert.equal(v(at('Acme repairs lifts.', long.repeat(3)), 'lists-tables'), 0);
});
