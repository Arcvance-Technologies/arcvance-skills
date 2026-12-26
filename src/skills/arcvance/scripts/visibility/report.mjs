// The report: one HTML page made for A4, and the same page as a PDF.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { SOURCES, KINDS, grade } from './checks.mjs';
import { RATINGS, reviewScore } from './review.mjs';
import { chrome, browser } from './crawl.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const FULL = { seo: 'Search engine optimisation', aeo: 'Answer engine optimisation', geo: 'Generative engine optimisation' };
const GOAL = { seo: 'How well search engines can find, read and rank the site.', aeo: 'How ready the site is to be the direct answer, in search boxes, voice and AI answers.', geo: 'How ready the site is to be named and linked by ChatGPT, Claude, Gemini, Perplexity and Copilot.' };
export const LOGO = `data:image/webp;base64,${fs.readFileSync(new URL('./mark.webp', import.meta.url)).toString('base64')}`;
const BASIS = { official: 'Official advice', research: 'Published study', practice: 'Common practice' };
const ORDER = { fail: 0, part: 1, pass: 2, na: 3 };
const MARK = { pass: ['✓', 'Passed'], part: ['–', 'Partly'], fail: ['✕', 'Not yet'], na: ['?', 'Not tested'] };
export const tag = (s, word = MARK[s][1]) => `<span class="tag ${s}"><i>${MARK[s][0]}</i>${word}</span>`;
export const bar = (n) => `<span class="bar"><b style="width:${Math.max(0, Math.min(100, n))}%"></b></span>`;
const short = (u) => { try { const x = new URL(u); return x.protocol === 'file:' ? u : (x.pathname + x.search).replace(/^\/$/, 'home page'); } catch { return u; } };
const src = (k) => `<a href="${esc(SOURCES[k][1])}">${esc(SOURCES[k][0])}</a>`;

export function total(d) { const m = d.result.score; const r = d.review ? reviewScore(d.review) : null; return { measured: m, review: r, score: Math.min(d.result.cap?.max ?? 100, r === null ? m : Math.round(m * 0.7 + r * 0.3)) }; }

export function html(d) {
  const { kind, audit: a, checks, review: r, engines, prompts } = d; const t = total(d);
  const todo = checks.filter((k) => k.gain > 0).sort((x, y) => y.gain - x.gain);
  const n = (s) => checks.filter((k) => k.status === s).length;
  const no = new Map(prompts.map((p, i) => [p.id, i + 1]));
  const section = (title, lead, body, cls = '') => `<section class="${cls}"><h2>${esc(title)}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}${body}</section>`;
  const asked = engines.tally.filter((e) => e.asked);
  const change = d.before ? t.score - d.before.score : null;

  const cover = `<header><p class="brand"><img src="${LOGO}" alt="">Arcvance Skills</p><p class="kind">${KINDS[kind]} report</p><h1>${esc(d.brand)}</h1><p class="sub">${esc(a.files ? a.target : a.origin)} · ${esc(d.date)} · ${a.pages.length} ${a.pages.length === 1 ? 'page' : 'pages'} read${a.more ? ' of a larger site' : ''}</p>
  <div class="hero"><div><div class="num">${t.score}<small>/100</small></div><p class="grade">${grade(t.score)}${change === null ? '' : ` <span>${change > 0 ? '+' : ''}${change} since ${esc(d.before.date)}</span>`}</p></div><div class="what"><p><b>${FULL[kind]}.</b> ${GOAL[kind]}</p>
  <table class="plain"><tr><td>Measured on the site</td><td>${bar(t.measured)}</td><td>${t.measured}</td></tr>${t.review === null ? '' : `<tr><td>Content, read and judged</td><td>${bar(t.review)}</td><td>${t.review}</td></tr>`}</table><p class="small">${t.review === null ? 'The content has not been reviewed yet, so the rating is the measured part only.' : 'The rating is 70% measured and 30% judged.'} ${d.result.cap ? `<b>It is held at ${d.result.cap.max}: ${esc(d.result.cap.why)}.</b> ` : ''}It rates readiness. It does not promise a position in any search or answer.</p></div></div></header>`;

  const first = section('What matters most', '', `${r ? `<ol class="find">${r.summary.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
  ${todo.length ? `<h3>Fix these first</h3><table><thead><tr><th>Fix</th><th>Found now</th><th class="r">Worth</th><th class="r">Prompt</th></tr></thead><tbody>${todo.slice(0, 6).map((k) => `<tr><td><b>${esc(k.label)}</b></td><td>${esc(k.found)}</td><td class="r">+${k.gain}</td><td class="r">${no.get(k.id) ?? ''}</td></tr>`).join('')}</tbody></table><p class="small after">“Worth” is how many points of the measured part the fix brings.</p>` : '<p>Every test passed.</p>'}`);

  const areas = section('Rating by area', `${n('pass')} passed, ${n('part')} partly, ${n('fail')} not yet, ${n('na')} not tested.`, `<table class="plain areas">${d.result.areas.map((x) => `<tr><td>${esc(x.label)}</td><td>${bar(x.score)}</td><td><b>${x.score}</b></td><td class="small">${x.weight}% of the measured part</td></tr>`).join('')}</table>`);

  const yes = (b) => (b.ok === null ? '?' : b.ok ? '✓' : '✕');
  const assistants = section('ChatGPT, Claude, Gemini, Perplexity and the others', 'First whether each one may read the site, then what it answered when it was asked your customers’ questions.', `
  <table><thead><tr><th>Assistant</th><th>Its crawlers</th><th class="r">Pages it can read</th><th class="r">Named you</th><th class="r">Linked you</th></tr></thead><tbody>${d.access.map((x) => { const e = engines.tally.find((y) => y.id === x.id); return `<tr><td><b>${esc(x.name)}</b></td><td>${x.bots.map((b) => `<span class="bot ${b.ok === false ? 'no' : ''}">${yes(b)} ${esc(b.bot)}</span>`).join(' ')}${x.training.length ? `<br><span class="small">Training, your choice: ${x.training.map((b) => `${esc(b.bot)} ${b.ok === false ? 'blocked' : b.ok ? 'allowed' : 'not known'}`).join(', ')}</span>` : ''}</td><td class="r">${Math.min(x.readable, x.quotable)} of ${x.pages}</td>${e?.asked ? `<td class="r">${e.named} of ${e.asked}${e.failed ? `<br><span class="small">${e.failed} not counted</span>` : ''}</td><td class="r">${e.cited} of ${e.asked}</td>` : `<td class="r small" colspan="2">${e?.failed ? 'failed' : 'not asked yet'}</td>`}</tr>`; }).join('')}</tbody></table>
  ${asked.length ? `<h3>Who was linked instead</h3><table><thead><tr><th>Assistant</th><th>Most linked sites</th><th>How it was asked</th></tr></thead><tbody>${asked.map((e) => `<tr><td><b>${esc(e.name)}</b></td><td>${e.others.length ? e.others.map(([h, c]) => `${esc(h)} (${c})`).join(', ') : 'none'}</td><td class="small">${{ 'claude-code': `Claude Code with web search${e.model ? `, ${esc(e.model)}` : ''}`, pasted: 'reply pasted by you' }[e.how]}, ${esc(e.date)}</td></tr>`).join('')}</tbody></table>
  <h3>Question by question</h3><table><thead><tr><th>Question</th>${asked.map((e) => `<th>${esc(e.name)}</th>`).join('')}</tr></thead><tbody>${engines.questions.map((q, i) => `<tr><td>${esc(q)}</td>${asked.map((e) => { const x = e.rows.find((y) => y.question === i + 1); return `<td>${!x ? 'no answer' : x.cited ? '✓ linked' : x.named ? 'named' : '✕ not named'}</td>`; }).join('')}</tr>`).join('')}</tbody></table>` : ''}
  <p class="small after">${asked.length ? 'One try per question. The same question can get another answer tomorrow, so look at the trend over several reports. The full answers are in assistants.json.' : 'No assistant was asked yet. The question sheet beside this report (ask-the-assistants.md) can be pasted into each of them.'} These results are not part of the rating.</p>`);

  const judged = !r ? '' : section('Content feedback', 'Read by the agent. Every quote below was checked against the page.', `
  ${r.ratings.map((x) => `<div class="rate"><div class="rh"><b>${esc(RATINGS[kind][x.id] ?? x.id)}</b><span>${x.score}/10</span></div>${bar(x.score * 10)}<p>${esc(x.why)}</p><blockquote>${esc(x.quote)}<cite>${esc(short(x.page))}</cite></blockquote></div>`).join('')}
  <h3>Better wording, ready to use</h3>${r.rewrites.map((x) => `<div class="rw"><p class="small">${esc(short(x.page))} · ${esc(x.why)}</p><div class="ba"><div><span>Now</span>${esc(x.before)}</div><div><span>Better</span>${esc(x.after)}</div></div></div>`).join('')}`);

  const questions = !r ? '' : section('Questions people ask', 'What customers ask in this field, and whether the site answers it.', `<table><thead><tr><th>Question</th><th>Answered</th><th>On the site, or the answer to add</th></tr></thead><tbody>${r.questions.map((q) => `<tr><td><b>${esc(q.question)}</b></td><td>${tag(...{ yes: ['pass', 'Yes'], partly: ['part', 'Partly'], no: ['fail', 'Missing'] }[q.answered])}</td><td>${q.quote ? `“${esc(q.quote)}” <span class="small">${esc(short(q.page))}</span>` : ''}${q.suggest ? `${q.quote ? '<br>' : ''}<b>Add:</b> ${esc(q.suggest)}` : ''}</td></tr>`).join('')}</tbody></table>`);

  const every = section('Every test', 'What was found, why it matters, and how sure the advice is.', d.result.areas.concat(checks.some((k) => !d.result.areas.some((x) => x.id === k.area)) ? [{ id: null, label: 'Not tested' }] : []).map((x) => {
    const list = checks.filter((k) => (x.id ? k.area === x.id : !d.result.areas.some((y) => y.id === k.area))).sort((p, q) => ORDER[p.status] - ORDER[q.status]); if (!list.length) return '';
    return `<h3>${esc(x.label)}</h3>${list.map((k) => `<div class="test"><div class="th"><b>${esc(k.label)}</b>${tag(k.status)}</div><p>${esc(k.found)}${k.next ? ` · <a href="${esc(k.next)}">open the test</a>` : ''}</p>${k.bad.length ? `<ul>${k.bad.slice(0, 6).map((b) => `<li>${esc(short(b.url))}${b.note ? `: ${esc(b.note)}` : ''}</li>`).join('')}${k.bad.length > 6 ? `<li>and ${k.bad.length - 6} more, listed in audit.json</li>` : ''}</ul>` : ''}<p class="small">${esc(k.why)} ${BASIS[k.basis]}: ${src(k.src)}</p></div>`).join('')}`;
  }).join(''), 'new');

  const pages = section('Page by page', '', `<table><thead><tr><th>Page</th><th>Title</th><th class="r">Words</th><th class="r">To fix</th></tr></thead><tbody>${a.pages.map((p) => `<tr><td class="path">${esc(short(p.url))}</td><td>${esc(p.title || 'no title')}</td><td class="r">${p.words}</td><td class="r">${checks.filter((k) => k.bad.some((b) => b.url === p.url)).length}</td></tr>`).join('')}</tbody></table>`);

  const fixes = !prompts.length ? '' : section('Prompts that fix it', 'Paste one into Claude Code in the site’s project, or into any assistant together with the page. They are also in fix-prompts.md, easy to copy.', prompts.map((p, i) => `<div class="pr"><h3><span>${i + 1}</span>${esc(p.label)}${p.gain ? `<em>+${p.gain}</em>` : ''}</h3><pre>${esc(p.text)}</pre></div>`).join(''), 'new');

  const na = checks.filter((k) => k.status === 'na');
  const how = section('How this was measured', '', `<ul class="notes"><li>${a.files ? 'The files were read as they are, without a running site.' : `The pages were read like a crawler does: plain HTML, at most ${d.limit} pages, following robots.txt.`}</li><li>Each test is worth a fixed number of points, so the same site gets the same measured rating every time.</li><li>“Common practice” means experience, not proof. Those tests weigh less.</li><li>Google says its AI answers need no llms.txt, no special markup and no text cut into pieces (${src('aiguide')}). This report gives no points for them.${a.files ? '' : ` This site has ${a.llms ? 'an' : 'no'} llms.txt.`}</li><li>Google stopped showing FAQ rich results in May 2026 (${src('faq')}). Questions and answers on the page still help people and assistants.</li>${a.blocked.length ? `<li>${a.blocked.length} pages were not read because robots.txt blocks them.</li>` : ''}${a.walled?.length ? `<li>${a.walled.length === 1 ? 'One page' : `${a.walled.length} pages`} answered with a bot check instead of the page, so they are not rated: ${a.walled.map(esc).join(', ')}.</li>` : ''}${a.refused?.length ? `<li>Not let in, so not rated (401, 403 or 429): ${a.refused.map((x) => esc(x.url)).join(', ')}.</li>` : ''}${a.pages.some((p) => p.html) ? '<li>Some pages have almost no text in their HTML. Their content was read after JavaScript ran, in a browser.</li>' : ''}<li>Not looked at: links from other sites, search volume, competitors’ sites and your visitor numbers. Use Google Search Console and Bing Webmaster Tools for those; both are free and now report on AI answers.</li></ul>${na.length ? `<h3>Not tested</h3><ul class="notes">${na.map((k) => `<li><b>${esc(k.label)}</b>: ${esc(k.found)}</li>`).join('')}</ul>` : ''}`);

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${KINDS[kind]} report: ${esc(d.brand)}</title><style>${CSS}</style></head><body>${cover}${first}${areas}${kind === 'seo' ? judged + assistants : assistants + judged}${questions}${every}${pages}${fixes}${how}<footer>Made with Arcvance Skills · <a href="https://skills.arcvance.in">skills.arcvance.in</a></footer></body></html>`;
}

export const CSS = `
@page{size:A4;margin:17mm 16mm 18mm;@bottom-left{content:"Arcvance Skills";font:9px sans-serif;color:#5b606b}@bottom-right{content:counter(page) " / " counter(pages);font:9px sans-serif;color:#5b606b}}
*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0 auto;max-width:860px;padding:32px 24px;color:#16181d;background:#fff;font:14.5px/1.5 "IBM Plex Sans","Segoe UI",-apple-system,"Helvetica Neue",Arial,"Noto Sans",sans-serif;overflow-wrap:break-word}
p{margin:0 0 8px}a{color:#b44a0c}h1{font-size:40px;line-height:1.1;letter-spacing:-.02em;margin:0 0 8px}h2{font-size:25px;line-height:1.2;letter-spacing:-.015em;margin:0 0 6px}h3{font-size:16px;margin:22px 0 8px}
section{margin-top:40px;border-top:2px solid #16181d;padding-top:14px}.lead{color:#5b606b;margin-bottom:14px}.small,cite{font-size:12.5px;color:#5b606b}
.brand{font-weight:600;margin-bottom:40px;display:flex;align-items:center;gap:9px}.brand img{height:30px}.kind{color:#b44a0c;font-weight:600;font-size:17px;margin-bottom:4px}.sub{color:#5b606b}
.hero{display:grid;grid-template-columns:auto 1fr;gap:40px;margin-top:30px;align-items:start}.num{font-size:104px;line-height:.9;font-weight:600;letter-spacing:-.05em}.num small{font-size:24px;color:#5b606b;letter-spacing:0;font-weight:400}.grade{font-size:21px;font-weight:600;margin-top:14px}.grade span{display:block;font-size:14.5px;color:#5b606b;font-weight:400}
table{width:100%;border-collapse:collapse;font-size:13.5px}th{text-align:left;font-weight:600;color:#5b606b;font-size:12.5px;padding:6px 14px 6px 0;border-bottom:1px solid #c9ccd2;vertical-align:bottom}td{padding:8px 14px 8px 0;border-bottom:1px solid #e5e6ea;vertical-align:top}th:last-child,td:last-child{padding-right:0}.r{text-align:right;white-space:nowrap}thead{display:table-header-group}tr{break-inside:avoid}
.plain td{border:0;padding:5px 14px 5px 0;vertical-align:middle}.plain td:nth-child(2){width:46%}.areas td:first-child{width:27%}.areas td:last-child{text-align:right}
.bar{display:block;height:8px;border-radius:4px;background:#f3e4da;overflow:hidden}.bar b{display:block;height:100%;border-radius:4px;background:#b44a0c}
.find{padding-left:20px;font-size:16px}.find li{margin-bottom:8px;padding-left:4px}
.tag{white-space:nowrap;font-size:12.5px;font-weight:600}.tag i{font-style:normal;display:inline-block;width:17px;height:17px;line-height:17px;border-radius:50%;text-align:center;color:#fff;font-size:11px;margin-right:6px}.pass i{background:#18794e}.part i{background:#946800}.fail i{background:#c22a1c}.na i{background:#6b707b}.pass{color:#18794e}.part{color:#805a00}.fail{color:#b42318}.na{color:#5b606b}
.bot{white-space:nowrap;margin-right:8px}.bot.no{color:#b42318;font-weight:600}.path{overflow-wrap:anywhere;max-width:240px}
.rate{margin-bottom:18px;break-inside:avoid}.rh{display:flex;justify-content:space-between;margin-bottom:5px}.rh span{font-weight:600}.rate p{margin:8px 0 6px}blockquote{margin:0;padding-left:12px;border-left:2px solid #c9ccd2;color:#3d414b}cite{display:block;font-style:normal}
.rw{margin-bottom:16px;break-inside:avoid}.ba{display:grid;grid-template-columns:1fr 1fr;gap:20px}.ba>div{border-top:1px solid #c9ccd2;padding-top:8px}.ba span{display:block;font-size:12.5px;font-weight:600;color:#5b606b}.ba>div:last-child{border-top:2px solid #b44a0c;padding-top:7px}.ba>div:last-child span{color:#b44a0c}
.test{padding:10px 0;border-bottom:1px solid #e5e6ea;break-inside:avoid}.test p{margin:2px 0 4px}.test ul{margin:2px 0 6px;padding-left:18px;font-size:13px;overflow-wrap:anywhere}.th{display:flex;justify-content:space-between;gap:16px}
.pr h3{display:flex;gap:10px;align-items:baseline;break-after:avoid}.pr h3 span{color:#b44a0c}.pr h3 em{margin-left:auto;font-style:normal;color:#5b606b;font-weight:400}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.5 "IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace;background:#f6f6f4;border-radius:6px;padding:12px 14px;margin:0;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.after{margin-top:8px}.notes{padding-left:18px}.notes li{margin-bottom:6px}footer{margin-top:40px;color:#5b606b;font-size:13px}h2,h3,.lead{break-after:avoid}
@media print{body{max-width:none;padding:0;font-size:12px}section{margin-top:28px}.new{break-before:page;margin-top:0}h1{font-size:34px}h2{font-size:20px}h3{font-size:13.5px}table{font-size:11.5px}th,.small,cite,.tag,.ba span{font-size:10.5px}.find{font-size:13px}.test ul{font-size:10.5px}pre{font-size:10px}.sub{font-size:12.5px}.plain td{padding:3px 14px 3px 0}.kind{font-size:15px}footer{display:none}}
@media (max-width:640px){.hero,.ba{grid-template-columns:1fr;gap:18px}section{overflow-x:auto}}`;

export function pdf(file, out) {
  if (!browser()) return 'No Chrome, Edge, Brave or Chromium found. Open the HTML report and print it to PDF, or set CHROME_PATH.';
  const r = chrome(['--no-pdf-header-footer', `--print-to-pdf=${path.resolve(out)}`, pathToFileURL(path.resolve(file)).href]);
  return r && fs.existsSync(out) && fs.readFileSync(out).subarray(0, 5).toString() === '%PDF-' ? null : `The browser could not make the PDF (${(r?.stderr ?? '').trim().split('\n').pop()?.slice(0, 160) || r?.error?.message || 'no reason given'}). Open the HTML report and print it to PDF.`;
}
