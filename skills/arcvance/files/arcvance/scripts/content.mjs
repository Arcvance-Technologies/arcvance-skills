#!/usr/bin/env node
// Which pages and answers are missing, and whether a new text is ready: short, clear, and with no invented fact.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { git } from './secure/history.mjs';
import { words } from './visibility/html.mjs';

const HELP = `usage: node content.mjs <command>

  gaps [site]          questions without a good answer, from the newest SEO, AEO and GEO reports
  facts                the owner's facts (.arcvance/content/facts.md)
  check <draft.md...>  whether a draft is ready: its form, its length, and every number in it`;
const stop = (m) => { console.error(m); process.exit(1); };
const home = () => { const r = git(process.cwd(), ['rev-parse', '--show-toplevel']); return r.ok ? path.resolve(r.out) : process.cwd(); };
const BASE = () => path.join(home(), '.arcvance', 'content'); const FACTS = () => path.join(BASE(), 'facts.md'); const plain = (s) => String(s ?? '').toLowerCase().replace(/[“”„]/g, '"').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

// The newest reviewed report of each kind, for one site.
export function reports(root, site) {
  const base = path.join(root, '.arcvance', 'visibility'); if (!fs.existsSync(base)) return []; const all = fs.readdirSync(base, { withFileTypes: true }).filter((e) => e.isDirectory() && (!site || e.name.includes(site.replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/[^\w.-]+/g, '-')))).flatMap((e) => fs.readdirSync(path.join(base, e.name)).map((n) => ({ dir: path.join(base, e.name, n), site: e.name, kind: n.match(/-(seo|aeo|geo)(?:-\d+)?$/)?.[1] }))).filter((x) => x.kind && fs.existsSync(path.join(x.dir, 'audit.json'))).map((x) => ({ ...x, at: fs.statSync(path.join(x.dir, 'audit.json')).mtimeMs })).sort((a, b) => b.at - a.at);
  const first = all[0]?.site; const out = []; for (const x of all) if (x.site === first && !out.some((y) => y.kind === x.kind)) { try { out.push({ ...x, data: JSON.parse(fs.readFileSync(path.join(x.dir, 'audit.json'), 'utf8')) }); } catch { /* a report cut short */ } } return out;
}
const pagesOf = (d) => d.audit?.pages ?? d.pages ?? []; const reviewOf = (d) => d.reviewed ?? d.review ?? null;

function gaps(site) {
  const r = reports(home(), site); if (!r.length) stop('There is no report yet. Run /arcvance-aeo or /arcvance-seo for the site first: it finds what is missing.'); console.log(`${r[0].site}: ${r.map((x) => x.kind.toUpperCase()).join(', ')}, ${pagesOf(r[0].data).length} pages read`); const seen = new Set(); let n = 0;
  for (const x of r) for (const q of reviewOf(x.data)?.questions ?? []) { const k = plain(q.question); if (q.answered === 'yes' || seen.has(k)) continue; seen.add(k); console.log(`${++n}. [${q.answered === 'no' ? 'missing' : 'half answered'}] ${q.question}${q.page ? `\n   now on ${q.page}` : ''}${q.suggest ? `\n   suggested: ${q.suggest}` : ''}`); }
  if (!n) console.log(r.some((x) => reviewOf(x.data)) ? 'No open question in these reports.' : 'These reports have no review yet. Finish one first.'); console.log('Pages there are:'); for (const p of pagesOf(r[0].data).slice(0, 40)) console.log(`  ${p.url}  ${p.title}`);
}

const FILL = /\b(?:in today's (?:fast-paced|digital)|fast-paced world|ever-(?:evolving|changing)|unlock (?:the|your)|game[- ]chang\w+|cutting[- ]edge|seamless(?:ly)?|leverag(?:e|ing)|delve|look no further|elevate your|revolutioni[sz]\w*|state[- ]of[- ]the[- ]art|take (?:it|your \w+) to the next level|we are passionate|it is important to note|in conclusion|one-stop)\b/gi;
const PRAISE = /\b(?:best|leading|no\.? ?1|#1|number one|top[- ]rated|award[- ]winning|most trusted|trusted by|world[- ]class|guarantee[ds]?|certified|thousands of|hundreds of)\b/gi;
export const numbers = (s) => (s.match(/\d[\d.,]*\d|\d/g) ?? []).map((n) => n.replace(/,/g, '').replace(/\.0+$/, ''));
export function parts(md) { const f = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/); const head = Object.fromEntries((f?.[1] ?? '').split(/\r?\n/).map((l) => l.match(/^(\w+):\s*["']?(.*?)["']?\s*$/)).filter(Boolean).map((m) => [m[1].toLowerCase(), m[2]])); return { head, body: md.slice(f?.[0].length ?? 0) }; }

// known: everything the owner said and the site already shows. pages: the addresses that exist.
export function checkDraft(md, { known, site = '', pages = [] }) {
  const { head, body } = parts(md); const bad = []; const wait = []; const blocks = body.split(/\r?\n\s*\r?\n/).map((b) => b.trim()).filter(Boolean); const prose = blocks.filter((b) => !/^(?:#|[-*+] |\d+[.)] |\||>|```)/.test(b)); const seen = plain(known); const have = new Set(numbers(known));
  if (!head.title) bad.push('title is missing'); else if (head.title.length > 65) bad.push(`title has ${head.title.length} letters; search shows about 60`); if (!head.description) bad.push('description is missing'); else if (head.description.length < 60 || head.description.length > 165) bad.push(`description has ${head.description.length} letters; 70 to 160 is good`); if (!head.question) bad.push('question is missing: the one question this page answers'); if (!head.where) bad.push('where is missing: the address the page gets, or the page it goes into');
  const first = prose[0]; if (!first) bad.push('there is no text'); else { const n = words(first); if (n > 60) bad.push(`the answer at the top has ${n} words; at most 60`); if (blocks.indexOf(first) > 1) bad.push('the answer must come first, right under the heading'); if (/^(?:welcome|in this (?:article|post|guide|page)|are you|have you ever|when it comes to|imagine)\b/i.test(first)) bad.push(`the first sentence says nothing yet: “${first.slice(0, 50)}”`); }
  for (const b of prose) { const n = words(b); if (n > 90) bad.push(`a paragraph of ${n} words: “${b.slice(0, 40)}...”`); } const sentences = prose.join(' ').split(/[.!?।]\s+/).filter((x) => words(x) > 2); const mean = sentences.length ? sentences.reduce((a, x) => a + words(x), 0) / sentences.length : 0; if (mean > 22) bad.push(`sentences have ${Math.round(mean)} words on average; 15 to 20 reads easily`);
  const levels = [...body.matchAll(/^(#{1,6})\s/gm)].map((m) => m[1].length); if (levels.filter((x) => x === 1).length > 1) bad.push('more than one main heading'); if (levels.some((l, i) => i && l > levels[i - 1] + 1)) bad.push('a heading level is skipped');
  const all = [head.title, head.description, body].join('\n'); for (const m of new Set((all.match(FILL) ?? []).map(plain))) bad.push(`empty words: “${m}”`); for (const m of new Set((all.match(PRAISE) ?? []).map(plain))) if (!seen.includes(m)) bad.push(`“${m}” is a claim the owner never gave`);
  // Numbers: links, list numbers and the open questions to the owner do not count.
  const claims = [head.title ?? '', head.description ?? '', body.replace(/^\s*\d+[.)]\s/gm, '').replace(/^```[\s\S]*?^```/gm, '')].join('\n').replace(/\[ADD:[^\]]*\]/g, '').replace(/\]\([^)]*\)/g, ']').replace(/https?:\/\/\S+/g, ''); const made = [...new Set(numbers(claims).filter((n) => !have.has(n)))]; if (made.length) bad.push(`${made.join(', ')}: not in the facts and not on the site. Ask the owner, or write [ADD: ...]`);
  for (const m of claims.matchAll(/["“]([^"”]{25,})["”]/g)) if (!seen.includes(plain(m[1]))) bad.push(`a quotation nobody gave: “${m[1].slice(0, 40)}...”`);
  for (const m of body.matchAll(/\]\((?!https?:|mailto:|tel:|#)([^)\s]+)/g)) if (pages.length && !pages.some((p) => { try { return new URL(p).pathname.replace(/\/$/, '') === m[1].split('#')[0].replace(/\/$/, ''); } catch { return true; } })) bad.push(`the link ${m[1]} leads to no page that was read`); for (const m of all.matchAll(/\[ADD:\s*([^\]]*)\]/g)) wait.push(m[1]);
  const run = (t) => { const w = plain(t).match(/[\p{L}\p{N}]+/gu) ?? []; return new Set(w.slice(7).map((_, i) => w.slice(i, i + 8).join(' '))); }; const mine = run(prose.join(' ')); const theirs = run(site); const same = [...mine].filter((x) => theirs.has(x)).length / Math.max(1, mine.size); if (mine.size > 20 && same > 0.4) bad.push(`${Math.round(same * 100)}% of it already stands on the site word for word`);
  return { bad, wait, words: words(body) };
}

function check(files) {
  if (!files.length) stop(HELP); if (!fs.existsSync(FACTS())) stop(`${path.relative(process.cwd(), FACTS())} is missing: write down what the owner said first.`); let open = 0;
  for (const f of files) { if (!fs.existsSync(f)) stop(`${f} does not exist.`); const md = fs.readFileSync(f, 'utf8'); const r = reports(home(), parts(md).head.site); const pages = r.flatMap((x) => pagesOf(x.data)); const site = [...new Set(pages.map((p) => [p.title, p.description, p.text].join('\n')))].join('\n'); const known = `${fs.readFileSync(FACTS(), 'utf8')}\n${site}`; const c = checkDraft(md, { known, site, pages: pages.map((p) => p.url) }); if (c.bad.length) open++; console.log(`${f}: ${c.words} words, ${c.bad.length ? 'not ready' : c.wait.length ? 'waits for the owner' : 'ready'}`); for (const b of c.bad) console.log(`  - ${b}`); for (const w of c.wait) console.log(`  ? the owner has to say: ${w}`); }
  if (open) process.exit(1);
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) { const [cmd, ...rest] = process.argv.slice(2); if (cmd === 'gaps') gaps(rest[0]); else if (cmd === 'check') check(rest); else if (cmd === 'facts') console.log(fs.existsSync(FACTS()) ? fs.readFileSync(FACTS(), 'utf8') : `No facts yet. Write them to ${path.relative(process.cwd(), FACTS())}.`); else { console.log(HELP); process.exit(cmd && cmd !== '--help' ? 1 : 0); } }
