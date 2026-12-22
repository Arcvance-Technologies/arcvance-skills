#!/usr/bin/env node
// SEO, AEO and GEO: reads a site, rates it by fixed rules, asks the assistants, and writes a report (HTML and PDF).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crawl, readFiles, rendered, get, isLocal } from './visibility/crawl.mjs';
import { KINDS, measure, score, access, brandOf, namesOf, prompt, grade, noindex } from './visibility/checks.mjs';
import { APIS, plan, ask, kit, pasted, tally } from './visibility/engines.mjs';
import { checkReview, RATINGS } from './visibility/review.mjs';
import { html, pdf, total } from './visibility/report.mjs';

const HELP = `usage: node visibility.mjs <command>

  audit <seo|aeo|geo> <address, folder or file> [--pages 20] [--brand "Name"] [--also "Other name"] [--speed]
        reads the site and rates it. Prints the folder it saved to, called <dir> below
  questions <dir> "<question>" ...   save 3 to 12 questions customers ask; writes the sheet to paste into assistants
  ask <dir> [--engines claude,chatgpt,gemini,perplexity] [--yes]
        without --yes: shows what it would ask, through what, and the cost. Asks nothing
  add <dir> <chatgpt|claude|gemini|perplexity|copilot|google> <file>   save a reply the owner pasted
  report <dir>                       checks review.json, then writes the report (HTML, PDF) and fix-prompts.md
  show <dir>                         the rating and what to fix, in a few lines`;

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const write = (f, s) => fs.writeFileSync(f, typeof s === 'string' ? s : `${JSON.stringify(s, null, 1)}\n`);
const stop = (m) => { console.error(m); process.exit(1); };
const project = () => { const g = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }); return g.status === 0 && g.stdout.trim() ? path.resolve(g.stdout.trim()) : process.cwd(); };
const BASE = () => path.join(project(), '.arcvance', 'visibility');

function options(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) { if (!args[i].startsWith('--')) { o._.push(args[i]); continue; } const k = args[i].slice(2); o[k] = ['yes', 'speed'].includes(k) ? true : args[++i]; if (o[k] === undefined) stop(`--${k} needs a value`); }
  return o;
}
function load(dir) {
  if (!dir) stop(HELP);
  const f = path.join(dir, 'audit.json'); const d = readJson(f);
  if (!d) stop(`No audit in ${dir}. Run audit first; it prints the folder.`);
  return d;
}
const engineFile = (dir) => path.join(dir, 'assistants.json');
const loadEngines = (dir) => readJson(engineFile(dir), { questions: [], entries: [] });
// A new answer to the same question replaces the old one.
const keep = (old, more) => [...old.filter((e) => !more.some((m) => m.engine === e.engine && m.question === e.question)), ...more];

async function pagespeed(url) {
  const r = await get(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&strategy=mobile${process.env.PAGESPEED_API_KEY ? `&key=${process.env.PAGESPEED_API_KEY}` : ''}`);
  let j; try { j = JSON.parse(r.body); } catch { j = null; }
  if (r.status !== 200 || !j) return { why: (j?.error?.code ?? r.status) === 429 && !process.env.PAGESPEED_API_KEY ? 'Google’s shared free limit is used up for today. Open the test page, or set PAGESPEED_API_KEY (free from Google)' : `Google PageSpeed Insights did not answer (${j?.error?.code ?? r.status ?? r.error})` };
  const m = j.loadingExperience?.metrics;
  if (!m || j.loadingExperience?.origin_fallback === undefined && !m.LARGEST_CONTENTFUL_PAINT_MS) return { why: 'Google has too few visits to this site to report real speed' };
  const pick = (k, max, text) => (m[k] ? { good: m[k].percentile <= max, text: text(m[k].percentile) } : null);
  const metrics = Object.fromEntries(Object.entries({ LCP: pick('LARGEST_CONTENTFUL_PAINT_MS', 2500, (v) => `${(v / 1000).toFixed(1)} s`), INP: pick('INTERACTION_TO_NEXT_PAINT', 200, (v) => `${v} ms`), CLS: pick('CUMULATIVE_LAYOUT_SHIFT_SCORE', 10, (v) => `${(v / 100).toFixed(2)}`) }).filter(([, v]) => v));
  return Object.keys(metrics).length ? { metrics } : { why: 'Google has too few visits to this site to report real speed' };
}

async function audit(o) {
  const [kind, target] = o._;
  if (!KINDS[kind] || !target) stop(HELP);
  const limit = Number(o.pages ?? 20); if (!(Number.isInteger(limit) && limit >= 1 && limit <= 100)) stop('--pages must be from 1 to 100');
  const log = (m) => console.error(m);
  const isFile = !/^https?:/i.test(target) && fs.existsSync(target);
  const c = isFile ? readFiles(target, { pages: limit }) : await crawl(target, { pages: limit, log });
  if (!c.pages.length) stop('No page could be read, so there is nothing to rate.');
  // Pages that look empty: does their text come from JavaScript?
  if (!c.files) for (const p of c.pages.filter((x) => x.words < 40 && x.scripts).slice(0, 3)) { log(`opening ${p.url} in a browser: its HTML is almost empty`); const r = rendered(p.url); if (r) p.shown = r.words; }
  if (o.speed && !c.files && !isLocal(new URL(c.first).hostname)) { log('asking Google PageSpeed Insights'); c.vitals = await pagespeed(c.first); }
  const checks = measure(kind, c); const result = score(checks);
  const date = new Date().toISOString().slice(0, 10);
  const name = c.host.replace(/[^\w.-]+/g, '-');
  const parent = path.join(BASE(), name);
  const before = fs.existsSync(parent) ? fs.readdirSync(parent).filter((n) => n.endsWith(`-${kind}`) || new RegExp(`-${kind}-\\d+$`).test(n)).sort((a, b) => fs.statSync(path.join(parent, b)).mtimeMs - fs.statSync(path.join(parent, a)).mtimeMs).map((n) => path.join(parent, n)).find((d) => fs.existsSync(path.join(d, 'audit.json'))) : null;
  let dir = path.join(parent, `${date}-${kind}`); for (let i = 2; fs.existsSync(dir); i++) dir = path.join(parent, `${date}-${kind}-${i}`);
  fs.mkdirSync(path.join(dir, 'pages'), { recursive: true });
  // The report is for people; the raw text of a client's site does not belong in git.
  if (!fs.existsSync(path.join(BASE(), '.gitignore'))) write(path.join(BASE(), '.gitignore'), 'pages/\naudit.json\n');
  c.pages.forEach((p, i) => { p.file = `pages/${String(i + 1).padStart(2, '0')}.md`; write(path.join(dir, p.file), `Page: ${p.url}\nTitle: ${p.title}\nDescription: ${p.description}\n\n${p.blocks.map((b) => (b.kind === 'h' ? `${'#'.repeat(b.level)} ${b.text}` : b.kind === 'li' ? `- ${b.text}` : b.text)).join('\n\n') || p.text}\n`); });
  const old = before && readJson(path.join(before, 'audit.json'));
  const d = { kind, date, limit, brand: o.brand ?? brandOf(c), also: o.also ? o.also.split(',').map((s) => s.trim()) : [], audit: c, checks, result, access: access(c), before: old ? { dir: before, date: old.date, score: old.final ?? old.result.score, failed: old.checks.filter((k) => k.gain > 0).map((k) => k.id) } : null };
  write(path.join(dir, 'audit.json'), d);
  // The questions stay the same from report to report, so the answers can be compared.
  const q = before && loadEngines(before).questions; if (q?.length) { write(engineFile(dir), { questions: q, entries: [] }); write(path.join(dir, 'ask-the-assistants.md'), sheet(q)); }
  show(dir, d);
  console.log(`\nPages to read: ${c.pages.map((p) => p.file).join(', ')}${c.more ? `\nMore pages exist; raise --pages to read more than ${limit}.` : ''}${q?.length ? '\nThe questions of the last report were kept.' : ''}`);
}

function show(dir, d) {
  const t = total({ result: d.result, review: d.reviewed });
  console.log(`dir: ${path.relative(process.cwd(), dir) || '.'}\n${KINDS[d.kind]} for ${d.brand}: ${t.score}/100, ${grade(t.score)}${t.review === null ? ' (measured part only)' : ` (measured ${t.measured}, content ${t.review})`}${d.before ? `; ${d.before.score} on ${d.before.date}` : ''}`);
  console.log(`${d.audit.pages.length} pages read, ${d.result.tested} of ${d.result.all} tests possible`);
  for (const a of d.result.areas) console.log(`  ${a.label}: ${a.score}`);
  const todo = d.checks.filter((k) => k.gain > 0).sort((a, b) => b.gain - a.gain);
  console.log(todo.length ? 'To fix, biggest first:' : 'Every test passed.');
  for (const k of todo) console.log(`  [${k.id}] ${k.label}: ${k.found} (+${k.gain})`);
  if (d.before) { const now = new Set(todo.map((k) => k.id)); const done = d.before.failed.filter((x) => !now.has(x)); if (done.length) console.log(`Fixed since ${d.before.date}: ${done.join(', ')}`); }
}

const sheet = (q) => `# Ask the assistants

1. Open ChatGPT, Gemini, Perplexity and Copilot. Use a new, temporary or private chat, with web search on, so your history does not lean on the answer.
2. Paste the message below into each one.
3. Copy each whole reply back to Claude Code and say which assistant it came from.

Do not add your company's name to the message: the point is to see whether it comes up by itself.

\`\`\`text
${kit(q)}
\`\`\`
`;

function questions(o) {
  const [dir, ...q] = o._; const d = load(dir);
  if (q.length < 3 || q.length > 12) stop('Give 3 to 12 questions.');
  const own = [...namesOf(d), d.audit.files ? '' : d.audit.host.replace(/^www\./, '')].filter(Boolean);
  const led = q.filter((x) => own.some((n) => x.toLowerCase().includes(n.toLowerCase())));
  if (led.length) stop(`These name the site itself, so of course it comes up. Ask as a customer who does not know it yet:\n${led.map((x) => `- ${x}`).join('\n')}`);
  write(engineFile(dir), { questions: q, entries: [] }); write(path.join(dir, 'ask-the-assistants.md'), sheet(q));
  console.log(`Saved ${q.length} questions. To paste into the assistants: ${path.join(dir, 'ask-the-assistants.md')}`);
}

async function askAll(o) {
  const [dir] = o._; const d = load(dir); const e = loadEngines(dir);
  if (!e.questions.length) stop('No questions yet. Save them with: questions <dir> "<question>" ...');
  const only = o.engines?.split(',').map((s) => s.trim()); const odd = only?.filter((x) => !APIS[x]); if (odd?.length) stop(`Cannot ask ${odd.join(', ')} directly. Use the sheet and add. Possible: ${Object.keys(APIS).join(', ')}`);
  const p = plan(e.questions, only); const can = p.filter((x) => x.how);
  for (const x of p) console.log(`${x.name}: ${x.how === 'api' ? `${x.calls} questions through its API, about $${x.cost.toFixed(2)} on your account` : x.how === 'claude-code' ? `${x.calls} questions through Claude Code, on your own Claude plan` : `cannot be asked from here (needs ${x.need}). Use the sheet ask-the-assistants.md`}`);
  if (!o.yes) return console.log(can.length ? '\nNothing was asked. Run it again with --yes to ask.' : '\nNothing can be asked from here. Paste the sheet instead.');
  for (const x of can) { const r = await ask(x.id, x.how, e.questions, (m) => console.error(m), namesOf(d)); e.entries = keep(e.entries, r); write(engineFile(dir), e); }
  names(d, e);
}
function names(d, e) { for (const t of tally(e.entries, { names: namesOf(d), host: d.audit.host }).filter((x) => x.asked || x.failed)) console.log(`${t.name}: named in ${t.named} of ${t.asked}, linked in ${t.cited} of ${t.asked}${t.failed ? `, ${t.failed} without a usable answer (${t.why})` : ''}${t.others.length ? `. Linked instead: ${t.others.map(([h]) => h).join(', ')}` : ''}`); }
function add(o) {
  const [dir, engine, file] = o._; const d = load(dir); const e = loadEngines(dir);
  if (!['chatgpt', 'claude', 'gemini', 'perplexity', 'copilot', 'google'].includes(engine) || !file) stop(HELP);
  if (!e.questions.length) stop('No questions yet. Save them first.');
  let more; try { more = pasted(engine, fs.readFileSync(file === '-' ? 0 : file, 'utf8'), e.questions); } catch (x) { stop(x.message); }
  e.entries = keep(e.entries, more); write(engineFile(dir), e); console.log(`Saved ${more.length} answers.`); names(d, e);
}

function report(o) {
  const [dir] = o._; const d = load(dir); const file = path.join(dir, 'review.json');
  let review = null;
  if (fs.existsSync(file)) {
    try { review = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (x) { stop(`review.json cannot be read: ${x.message}`); }
    const bad = checkReview(review, d.kind, d.audit);
    if (bad.length) stop(`review.json is not right yet:\n${bad.map((b) => `- ${b}`).join('\n')}`);
  }
  const e = loadEngines(dir);
  const prompts = d.checks.filter((k) => k.gain > 0).sort((a, b) => b.gain - a.gain).map((k) => ({ id: k.id, label: k.label, gain: k.gain, text: prompt(k, d.audit, d.kind) }));
  if (review) {
    prompts.push({ id: 'rewrites', label: 'Use the better wording', text: `Replace these texts on ${d.audit.files ? d.audit.target : d.audit.origin}. Keep the design. Leave every [ADD: ...] visible and list them for me; do not fill them in yourself. Show me the change before you publish it.\n\n${review.rewrites.map((x, i) => `${i + 1}. ${x.page}\nNow: ${x.before}\nBetter: ${x.after}`).join('\n\n')}` });
    const gaps = review.questions.filter((q) => q.answered !== 'yes');
    if (gaps.length) prompts.push({ id: 'questions', label: 'Answer the questions people ask', text: `Add these answers to ${d.audit.files ? d.audit.target : d.audit.origin}. Put each on the page where a visitor would look for it, with the question as a heading and the answer right below. Check every statement with me first. Leave every [ADD: ...] visible and list them for me.\n\n${gaps.map((q, i) => `${i + 1}. ${q.question}\n${q.suggest}`).join('\n\n')}` });
  }
  const full = { ...d, review, prompts, engines: { questions: e.questions, tally: tally(e.entries, { names: namesOf(d), host: d.audit.host }) } };
  const base = `${d.kind}-report-${d.audit.host.replace(/[^\w.-]+/g, '-')}-${d.date}`;
  write(path.join(dir, `${base}.html`), html(full));
  write(path.join(dir, 'fix-prompts.md'), `# Prompts that fix ${d.brand}\n\nPaste one at a time into Claude Code, in the site's project. The biggest gain comes first.\n\n${prompts.map((p, i) => `## ${i + 1}. ${p.label}${p.gain ? ` (+${p.gain})` : ''}\n\n~~~text\n${p.text}\n~~~\n`).join('\n')}`);
  const t = total(full); d.reviewed = review; d.final = t.score; write(path.join(dir, 'audit.json'), d);
  const out = path.join(dir, `${base}.pdf`); fs.rmSync(out, { force: true }); const problem = pdf(path.join(dir, `${base}.html`), out);
  console.log(`${KINDS[d.kind]} for ${d.brand}: ${t.score}/100, ${grade(t.score)}${review ? '' : ' (measured part only: no review.json)'}`);
  console.log(`report: ${path.join(dir, `${base}.html`)}\n${problem ? `pdf: not made. ${problem}` : `pdf: ${out}`}\nprompts: ${path.join(dir, 'fix-prompts.md')} (${prompts.length})`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Node uses a company proxy only when told to at the start.
  if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY && Number(process.versions.node.split('.')[0]) >= 22) {
    process.exit(spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' } }).status ?? 1);
  }
  const [cmd, ...rest] = process.argv.slice(2); const o = options(rest);
  const run = { audit, questions, ask: askAll, add, report, show: () => show(o._[0], load(o._[0])) }[cmd];
  if (!run) { console.log(HELP); process.exit(cmd && cmd !== '--help' ? 1 : 0); }
  try { await run(o); } catch (e) { stop(e.message); }
}
export { RATINGS, noindex };
