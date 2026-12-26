#!/usr/bin/env node
// Shows the owner what they will get before it is built: three looks to choose from, then one screen at a time, as pictures and PDFs.
// Later it puts each built screen beside the approved one and names what differs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { designAnswers, mustIds } from './arc.mjs';
import { launch } from './check/browser.mjs';
import { look as measureLook } from './check/access.mjs';
import { makeTheme, productFiles, themeSheet, THEMES, tokensCss } from './design/themes.mjs';
import { allFiles, approvals, builtFile, checkOptions, checkScreen, checkScreens, DEVICES, fileOf, markShown, prints, readBuilt, readDesign, turnProblems } from './design/check.mjs';
import { esc, LOGO, pdf } from './visibility/report.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HELP = `usage: node design.mjs <command> <the idea's design folder>

  themes                           the finished themes to start from
  theme <dir> <A|B|C> <theme>      puts one in options/A: tokens.css, kit.css and kit.js
      --primary "#1f5b43" --highlight "#f3c969" --radius 14   the client's own colours and corners
  theme <dir> screens              puts the chosen look in screens/
  options <dir>                    draws the first screen in three themes: design-options.pdf, to pick one
  screen <dir> <S1>                draws one screen in the chosen look: design-S1.pdf, to say yes to before the next
  screens <dir>                    when each has its yes: all of them in design-screens.pdf,
                                   and theme/globals.css (Tailwind 4, shadcn/ui) and theme/tokens.json for the build
  compare <dir> <screen> <address> the running screen beside the approved one, and what differs (S1, or S1.empty for a state)
      --first <address> --do "<js>"  open this first and run this there, such as a sign-in with the demo account
      --picture <file>               for an app that is no website: a screenshot, with --says "<what you compared and saw>"
      --agreed "<who, and why>"      a difference that was agreed
  built <dir>                      every approved screen beside the built one: design-check.pdf

Needs Chrome, Edge or Chromium for the pictures and the PDF.`;
const stop = (m) => { console.error(m); process.exit(1); };
const list = (x) => (Array.isArray(x) ? x : []);
const url = (f) => pathToFileURL(path.resolve(f)).href;
// The theme and the components, as files beside the pages that use them.
function theme(dir, to, id, o) {
  if (!dir || !to) stop(HELP); const at = to === 'screens' ? path.join(dir, 'screens') : /^[ABC]$/.test(to) ? path.join(dir, 'options', to) : stop('Say A, B, C or screens'); fs.mkdirSync(at, { recursive: true });
  if (to === 'screens' && !id) { const d = need(dir); const from = path.join(dir, 'options', d.chosen || '?', 'tokens.css'); if (!fs.existsSync(from)) stop('Put the letter the owner picked in "chosen" of design.json first'); fs.copyFileSync(from, path.join(at, 'tokens.css')); } else { if (!id) stop(HELP); fs.writeFileSync(path.join(at, 'tokens.css'), tokensCss(makeTheme(id, { primary: o.primary, highlight: o.highlight, radius: o.radius === undefined ? undefined : Number(o.radius) }))); }
  for (const f of ['kit.css', 'kit.js']) fs.copyFileSync(path.join(HERE, 'design', f), path.join(at, f)); console.log(`${at}: tokens.css, kit.css, kit.js`);
}
// Two pictures of the whole theme, light and dark, in one row.
const SHEET = { width: 860, height: 610 };
async function sheets(view, dir, folder, title) {
  const at = path.join(dir, folder); const css = fs.readFileSync(path.join(at, 'tokens.css'), 'utf8'); if (!fs.existsSync(path.join(at, 'kit.css')) || !/--primary-foreground/.test(css)) return '';
  const file = path.join(at, 'theme.html'); fs.writeFileSync(file, themeSheet(title, css)); if (!view) return '';
  const pics = []; for (const m of ['light', 'dark']) { const open = async (height) => { const p = await view.page({ ...SHEET, height, calm: true, scale: 1.8 }); await p.goto(`${url(file)}${m === 'dark' ? '?dark' : ''}`); await p.evaluate(() => document.fonts.ready.then(() => 1)); return p; }; let p = await open(SHEET.height); try { const high = await p.evaluate(() => Math.ceil(document.querySelector('body>div').getBoundingClientRect().height)); if (high !== SHEET.height) { await p.close(); p = await open(high); } const f = path.join(dir, 'pictures', `theme-${path.basename(folder)}-${m}.png`); await p.shot(f); pics.push(`<figure style="width:133mm"><img alt="The theme, ${m}" src="${esc(encodeURI(path.relative(dir, f).split(path.sep).join('/')))}"><figcaption>${m === 'light' ? 'Light' : 'Dark'}</figcaption></figure>`); } finally { await p.close(); } }
  return `<div class="row">${pics.join('')}</div>`;
}
const NO_BROWSER = 'No Chrome, Edge, Brave or Chromium found, so there are no pictures';

async function pool(items, n, fn) { const out = []; let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } })); return out; }

// Pictures of one page on one device: what is seen first, then what is further down.
async function shoot(view, address, device, file, { parts = DEVICES[device].parts, setup, measure = true, dark = false } = {}) {
  const v = DEVICES[device]; const p = await view.page({ width: v.width, height: v.height, phone: device !== 'desktop', calm: true, scale: device === 'desktop' ? 1.5 : 2 });
  try {
    if (setup) await setup(p);
    await p.goto(address); await p.evaluate(() => document.fonts.ready.then(() => 1));
    const size = await p.evaluate(() => ({ h: Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0), w: document.documentElement.scrollWidth }));
    const shots = []; fs.mkdirSync(path.dirname(file), { recursive: true });
    const rest = v.height * 0.1; // less than a tenth more is not worth another picture
    for (let y = 0; y < Math.max(1, size.h - rest) && shots.length < parts; y += v.height) { const f = `${file}-${device}${shots.length ? `-${shots.length + 1}` : ''}.png`; const top = Math.max(0, Math.min(y, size.h - v.height)); await p.evaluate(async (to) => { scrollTo({ top: to, behavior: 'instant' }); await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); }); }, top); await p.shot(f, { y: top, width: v.width, height: v.height }); shots.push({ file: f }); }
    const bad = [];
    if (measure) {
      const own = size.w - v.width; if (own > 2) bad.push(`is ${size.w} pixels wide on a ${v.width} pixel ${v.name.toLowerCase()}: it scrolls sideways`);
      const m = await p.evaluate(measureLook); for (const x of m.contrast.slice(0, 3)) bad.push(`has pale text, ${x}`); for (const x of [...m.names, ...m.labels].slice(0, 3)) bad.push(`has a control without a name: ${x}`);
      // The dark version of the same theme must be readable as well.
      if (dark) { const pale = await p.evaluate(() => { document.documentElement.classList.add('dark'); return new Promise((r) => { setTimeout(r, 60); }); }).then(() => p.evaluate(measureLook)); await p.evaluate(() => document.documentElement.classList.remove('dark')); for (const x of pale.contrast.slice(0, 2)) bad.push(`has pale text in dark mode, ${x}`); }
      if (device === 'phone') for (const x of (await p.evaluate(small)).slice(0, 3)) bad.push(`has a small touch target, ${x}`);
      for (const e of p.errors) bad.push(`has a script error: ${e.text}`);
      const lost = p.requests.filter((r) => (r.failed || r.status >= 400) && /fonts\.g/.test(r.url)); if (lost.length) bad.fonts = true;
    }
    return { device, shots, more: size.h - rest > parts * v.height, bad, facts: await p.evaluate(facts) };
  } finally { await p.close(); }
}
function small() {
  const out = [];
  for (const e of document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,[role=button]')) {
    const r = e.getBoundingClientRect(); const s = getComputedStyle(e); if (!r.width || !r.height || s.visibility === 'hidden' || (e.tagName === 'A' && s.display === 'inline')) continue;
    const l = e.closest('label')?.getBoundingClientRect() ?? r; const h = Math.max(r.height, l.height); const w = Math.max(r.width, l.width); // the whole label can be tapped
    if (h < 43.5 || w < 43.5) out.push(`“${(e.innerText || e.getAttribute('aria-label') || e.name || e.tagName).trim().slice(0, 30)}” is ${Math.round(w)} by ${Math.round(h)}, needs 44 by 44`);
  }
  return [...new Set(out)];
}
// The words and the look that must be the same in the design and in the product. Runs inside the page.
function facts(mainWords) {
  const tidy = (x) => (x ?? '').replace(/\s+/g, ' ').trim(); const seen = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0; };
  // Data that changes becomes a gap: “See you and … on …”.
  const words = (e) => { if (!e.querySelector('[data-sample]')) return tidy(e.innerText); const c = e.cloneNode(true); c.querySelectorAll('script,style').forEach((x) => x.remove()); c.querySelectorAll('[data-sample]').forEach((x) => x.replaceWith(' … ')); return tidy(c.textContent); };
  const labels = []; for (const e of document.querySelectorAll('h1,h2,h3,button,[role=button],label,legend,th,nav a,[data-main],[data-words]')) if (!e.closest('[data-sample]') && seen(e)) { const w = words(e); if (/\p{L}/u.test(w)) labels.push(w); }
  for (const e of document.querySelectorAll('input[placeholder],textarea[placeholder]')) if (!e.closest('[data-sample]') && seen(e)) labels.push(tidy(e.placeholder));
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); const rgb = (x) => { c.clearRect(0, 0, 1, 1); c.fillStyle = '#000'; c.fillStyle = x; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return d[3] < 8 ? null : [d[0], d[1], d[2]]; };
  const behind = (e) => { for (let n = e; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none') return null; const x = rgb(s.backgroundColor); if (x) return x; } return [255, 255, 255]; };
  const style = (e) => { if (!e) return null; const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return { words: words(e), color: rgb(s.color), back: behind(e), font: s.fontFamily.split(',')[0].replace(/["']/g, '').trim(), size: parseFloat(s.fontSize), weight: +s.fontWeight, round: Math.min(parseFloat(s.borderTopLeftRadius) || 0, r.height / 2), top: r.top + scrollY, height: r.height }; };
  const same = (a, b) => { let at = 0; const text = tidy(a).toLowerCase(); const parts = tidy(b).toLowerCase().split('…').map((x) => x.trim()); if (parts.length === 1) return text === parts[0]; return parts.every((x) => { const i = text.indexOf(x, at); at = i + x.length; return i >= 0; }); }; const press = [...document.querySelectorAll('button,a,[role=button],input[type=submit]')].filter(seen);
  const main = mainWords ? press.find((e) => same(e.innerText || e.value, mainWords)) : [...document.querySelectorAll('[data-main]')].find(seen); // a phone and a computer may each have their own
  return { labels: [...new Set(labels)], all: tidy([document.body.innerText, ...[...document.querySelectorAll('input,textarea')].flatMap((e) => [e.placeholder, e.type === 'submit' ? e.value : ''])].join(' ')).toLowerCase(), page: style(document.body), title: style([...document.querySelectorAll('h1')].find(seen)), main: style(main), high: innerHeight };
}

const hex = (c) => (c ? `#${c.map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()}` : 'a picture');
const far = (a, b) => (a && b ? Math.max(...a.map((x, i) => Math.abs(x - b[i]))) > 8 : Boolean(a) !== Boolean(b));
const bare = (f) => f.toLowerCase().replace(/[^a-z0-9]/g, '');
export function differences(want, got) {
  const out = []; const lost = want.labels.filter((w) => w.toLowerCase().split('…').map((x) => x.trim()).some((x) => /\p{L}/u.test(x) && !got.all.includes(x)));
  if (lost.length) out.push(`words missing: ${lost.slice(0, 8).map((w) => `“${w.slice(0, 50)}”`).join(', ')}${lost.length > 8 ? ` and ${lost.length - 8} more` : ''}`);
  const pair = (name, a, b, { type = true } = {}) => {
    if (!a) return; if (!b) { if (name !== 'the page') out.push(`${name} ${a.words ? `“${a.words.slice(0, 40)}” ` : ''}is not there`); return; }
    if (far(a.back, b.back)) out.push(`${name} has the background ${hex(b.back)}, the design has ${hex(a.back)}`);
    if (far(a.color, b.color)) out.push(`${name} has the text colour ${hex(b.color)}, the design has ${hex(a.color)}`);
    if (!type) return;
    if (!bare(b.font).includes(bare(a.font)) && !bare(a.font).includes(bare(b.font))) out.push(`${name} uses the font ${b.font}, the design has ${a.font}`);
    if (Math.abs(a.size - b.size) > Math.max(1.5, a.size * 0.12)) out.push(`${name} has text of ${Math.round(b.size)} pixels, the design has ${Math.round(a.size)}`);
  };
  pair('the page', want.page, got.page); pair('the title', want.title, got.title); pair('the main button', want.main, got.main);
  if (want.main && got.main) {
    if (Math.abs(want.main.round - got.main.round) > 3) out.push(`the main button has corners of ${Math.round(got.main.round)} pixels, the design has ${Math.round(want.main.round)}`);
    if (want.main.top < want.high && got.main.top >= got.high) out.push('the main button is only seen after scrolling; in the design it is seen at once');
  }
  return out;
}

// ---------- the PDFs ----------
const CSS = `@page{size:A4 landscape;margin:11mm 12mm 13mm;@bottom-left{content:"Arcvance Skills";font:9px sans-serif;color:#5b606b}@bottom-right{content:counter(page) " / " counter(pages);font:9px sans-serif;color:#5b606b}}
*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0 auto;width:273mm;color:#16181d;background:#fff;font:13px/1.45 "IBM Plex Sans","Segoe UI",-apple-system,"Helvetica Neue",Arial,"Noto Sans",sans-serif}
.page{height:184mm;overflow:hidden;break-after:page;display:flex;flex-direction:column}.page:last-of-type{break-after:auto}p{margin:0}h1{font-size:30px;line-height:1.1;letter-spacing:-.02em;margin:0}h2{font-size:24px;line-height:1.15;letter-spacing:-.015em;margin:0}h3{font-size:15px;margin:0}
.brand{display:flex;align-items:center;gap:8px;font-weight:600;margin-bottom:12px}.brand img{height:26px}.lead{font-size:15px;color:#3d414b;margin-top:5px;max-width:225mm}.grey{color:#5b606b}
.head{border-bottom:2px solid #16181d;padding-bottom:8px;margin-bottom:10px}.head .top{display:flex;align-items:baseline;gap:12px}.id{font-weight:600;color:#b44a0c}.facts{display:flex;flex-wrap:wrap;gap:2px 22px;margin-top:4px}.facts b{font-weight:600}
.row{display:flex;gap:6mm;align-items:flex-start;justify-content:center;flex:1}figure{margin:0;flex:none}figure img,figure .live{display:block;width:100%;border:1px solid #c9ccd2;border-radius:6px;overflow:hidden}figcaption{font-size:11.5px;color:#5b606b;margin-top:4px}.live{position:relative}.live iframe{position:absolute;left:0;top:0;border:0;transform-origin:0 0}
.cols{display:grid;gap:9mm;flex:1}.cols>div{min-width:0}.cols figure{margin:8px auto}.letter{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:#16181d;color:#fff;font-weight:600;font-size:15px;margin-right:8px}.rec{color:#b44a0c;font-weight:600}
.look{display:flex;gap:16px;align-items:center;flex-wrap:wrap;border-top:1px solid #c9ccd2;padding-top:8px;margin-top:8px}.sw{display:flex;align-items:center;gap:6px;font-size:11.5px}.sw i{width:34px;height:34px;border-radius:7px;border:1px solid #c9ccd2;flex:none}.sw{line-height:1.35}.strip{display:flex;height:16px;margin-top:6px;border:1px solid #c9ccd2;border-radius:5px;overflow:hidden;max-width:220px}.strip i{flex:1}.strip i:first-child{flex:2}.map{display:grid;gap:5mm;margin-top:10px}.map>div{min-width:0}
.say{font-size:17px;line-height:1.6;max-width:210mm}.say li{margin-bottom:8px}.ok{color:#18794e;font-weight:600}.no{color:#b42318;font-weight:600}ul{margin:4px 0;padding-left:18px}
@media screen{.page{height:auto;overflow:visible;margin:24px 0 48px}}`;
const doc = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`;
const page = (body) => `<section class="page">${body}</section>`;
const brand = `<p class="brand"><img src="${LOGO}" alt="">Arcvance Skills</p>`;
const W = 273; const GAP = 6;
// Shares a list over as few pages as fit, evenly: six pictures are three and three, not five and one.
export const spread = (all, per) => { const n = Math.ceil(all.length / per); return Array.from({ length: n }, (_, i) => all.slice(Math.round((i * all.length) / n), Math.round(((i + 1) * all.length) / n))); };
// The number of columns that shows the pictures of the map biggest: [columns, picture height in mm].
export const mapSize = (n, ratio) => { let best = [1, 0]; for (let cols = 1; cols <= Math.max(1, n); cols++) { const h = Math.min(130 / Math.ceil(n / cols) - 18, (W - 5 * (cols - 1)) / cols / ratio); if (h > best[1]) best = [cols, h]; } return best; };
// Pictures in one row, all at one scale per device and as big as the page allows.
function row(dir, pics, tall = 138, gap = GAP) {
  if (!pics.length) return ''; const wide = pics.reduce((n, p) => n + p.full, 0); const h = Math.min(tall, (W - gap * (pics.length - 1)) / wide);
  return `<div class="row" style="gap:${gap}mm">${pics.map((p) => figure(dir, p, p.full * h)).join('')}</div>`;
}
const figure = (dir, p, width) => {
  const v = DEVICES[p.device]; const cap = p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : '';
  if (p.file) return `<figure style="width:${width.toFixed(1)}mm"><img alt="${esc(p.caption ?? '')}" src="${esc(encodeURI(path.relative(dir, p.file).split(path.sep).join('/')))}">${cap}</figure>`;
  const k = (width * 96) / 25.4 / v.width; return `<figure style="width:${width.toFixed(1)}mm"><div class="live" style="height:${Math.round(v.height * k)}px"><iframe src="${esc(p.live)}" title="${esc(p.caption ?? '')}" width="${v.width}" height="${v.height}" style="transform:scale(${k.toFixed(4)})"></iframe></div>${cap}</figure>`;
};
const full = (device) => DEVICES[device].width / DEVICES[device].height;
const first = (r, caption) => ({ device: r.device, full: full(r.device), file: r.shots[0]?.file, live: r.live, caption });

// The colours and fonts of a look, read from its tokens.css.
export function swatches(css) {
  const vars = new Map([...css.matchAll(/--([\w-]+)\s*:\s*([^;}]+)/g)].map((m) => [m[1], m[2].trim()])); const solve = (v, n = 0) => (n > 8 ? v : v.replace(/var\(\s*--([\w-]+)[^)]*\)/g, (_, k) => solve(vars.get(k) ?? '', n + 1)));
  const out = new Map(); for (const [k, v] of vars) { const x = solve(v); if (/^(#[0-9a-f]{3,8}|(rgb|hsl|oklch)a?\([^)]*\))$/i.test(x) && /bg|back|surface|text|ink|accent|primary|brand|danger|error|success|ok|warn|border|line|muted/i.test(k) && ![...out.values()].includes(x)) out.set(k.replace(/^(color|colour|c)-/, '').replace(/-/g, ' '), x); }
  const fonts = [...new Set([...vars].filter(([k]) => /font/.test(k) && !/size|weight|line/.test(k)).map(([, v]) => solve(v).split(',')[0].replace(/["']/g, '').trim()).filter((x) => /^[a-z]/i.test(x)))];
  return { colours: [...out].slice(0, 8), fonts };
}
// The colours an owner cares about, in words, as people see them in daylight.
const PALETTE = { primary: 'Main colour', 'primary-soft': 'Soft', highlight: 'Highlight', background: 'Background', foreground: 'Text' };
const palette = (css) => { const day = css.match(/:root\s*\{([^}]*)\}/)?.[1] ?? ''; const of = (k) => day.match(new RegExp(`--${k}:\\s*(#[0-9a-f]{3,8})`, 'i'))?.[1]; const list = Object.entries(PALETTE).map(([k, n]) => [n, of(k)]).filter(([, v]) => v); return list.length === 5 ? list : null; };
const strip = (css) => { const p = palette(css); return p ? `<div class="strip">${p.map(([, v]) => `<i style="background:${v}"></i>`).join('')}</div>` : ''; };
const lookLine = (css) => { const p = palette(css); if (p) { const fonts = swatches(css).fonts.filter((f) => !/mono/i.test(f)); return `<div class="look">${p.map(([n, v]) => `<span class="sw"><i style="background:${v}"></i><span><b>${n}</b><br>${v}</span></span>`).join('')}<span class="sw"><span><b>Letters</b><br>${esc(fonts.join(' and '))}</span></span></div>`; } const s = swatches(css); return `<div class="look">${s.colours.map(([k, v]) => `<span class="sw"><i style="background:${esc(v)}"></i>${esc(k)} ${esc(v)}</span>`).join('')}${s.fonts.length ? `<span class="sw">Type: ${esc(s.fonts.join(', '))}</span>` : ''}</div>`; };

function write(dir, name, title, body) {
  const html = path.join(dir, `${name}.html`); const out = path.join(dir, `${name}.pdf`); fs.writeFileSync(html, doc(title, body)); fs.rmSync(out, { force: true });
  const problem = pdf(html, out); return { html, out: problem ? null : out, problem };
}
// One picture of the first page, for a chat where a PDF does not open.
async function sheet(view, made, png) { if (!view) return null; const p = await view.page({ width: 1100, height: 760, scale: 1.6 }); try { await p.goto(url(made.html)); const box = await p.evaluate(() => { const r = document.querySelector('.page').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }); await p.shot(png, { x: Math.max(0, box.x - 12), y: Math.max(0, box.y - 12), width: box.width + 24, height: box.height + 24 }); return png; } finally { await p.close(); } }
const tell = (made, png, folder) => { console.log(made.out ? `pdf: ${made.out}` : `pdf: not made. ${made.problem}\nTo look at it: ${made.html}`); if (png) console.log(`one picture, for a chat: ${png}`); if (folder) console.log(`to click through: ${folder}`); };
const fontNote = (rs) => { if (rs.some((r) => r?.bad?.fonts)) console.log('NOTE: Google Fonts did not load here, so the pictures show a replacement font. Say so to the owner.'); };
const refuse = (bad) => { if (bad.length) stop(`fix these first, then run it again:\n${[...new Set(bad)].map((b) => `- ${b}`).join('\n')}`); };
const need = (dir) => { const d = dir && readDesign(dir); if (!d) stop(dir ? `${dir}/design.json does not exist` : HELP); return d; };

async function options(dir) {
  const d = need(dir); if (d.look) stop('The look is settled ("look" in design.json), so there is nothing to choose. Draw the screens.');
  refuse(checkOptions(dir, d)); const view = await launch(); const jobs = d.directions.flatMap((x) => d.samples.flatMap((id) => d.devices.map((device) => ({ x, id, device, file: path.join(dir, 'options', x.id, `${id}.html`) }))));
  try {
    const got = view ? await pool(jobs, 3, (j) => shoot(view, url(j.file), j.device, path.join(dir, 'pictures', `${j.x.id}-${j.id}`), { parts: 1, dark: true })) : jobs.map((j) => ({ device: j.device, shots: [], live: url(j.file), bad: [] }));
    refuse(jobs.flatMap((j, i) => got[i].bad.map((b) => `options/${j.x.id}/${j.id}.html ${b}`)));
    const at = (x, id, device) => got[jobs.findIndex((j) => j.x === x && j.id === id && j.device === device)]; const [device] = d.devices; const name = (id) => d.screens.find((s) => s.id === id).name; const n = d.directions.length;
    const w = Math.min((W - 9 * (n - 1)) / n, 114 * full(device)); const best = d.directions.find((x) => x.id === d.recommend);
    const cover = page(`${brand}<h1>${esc(d.product)}: pick a look</h1><p class="lead">The same screen, “${esc(name(d.samples[0]))}”, in three themes. We suggest <span class="rec">${best.id}, ${esc(best.name)}</span>: ${esc(d.because)} Say A, B or C, or mix: “B with the colours of A”.</p>
      <div class="cols" style="grid-template-columns:repeat(${n},1fr);margin-top:12px">${d.directions.map((x) => `<div><h3><span class="letter">${x.id}</span>${esc(x.name)}</h3><p class="grey">${esc(x.style)}</p>${strip(fs.readFileSync(path.join(dir, 'options', x.id, 'tokens.css'), 'utf8'))}${figure(dir, first(at(x, d.samples[0], device)), w)}</div>`).join('')}</div>`);
    // One page a look: phone, computer and its colours. Nothing more to read before picking.
    const each = d.directions.flatMap((x) => d.samples.map((id) => page(`<div class="head"><div class="top"><h2><span class="letter">${x.id}</span>${esc(x.name)}</h2><span class="grey">${esc(x.style)}${d.samples.length > 1 ? ` · ${esc(name(id))}` : ''}</span></div><div class="facts"><span>${esc(x.feel)}</span><span><b>Good for:</b> ${esc(x.good)}</span><span><b>Less good:</b> ${esc(x.less)}</span></div></div>${row(dir, d.devices.map((v) => first(at(x, id, v), DEVICES[v].name)), 118)}${lookLine(fs.readFileSync(path.join(dir, 'options', x.id, 'tokens.css'), 'utf8'))}`)));
    const made = write(dir, 'design-options', `${d.product}: pick a look`, cover + each.join('')); const png = await sheet(view, made, path.join(dir, 'design-options.png'));
    markShown(dir, 'options', d.directions.map((x) => x.id).join('')); console.log(`${n} looks on ${d.samples.length} screen(s): ${d.directions.map((x) => `${x.id} ${x.name}`).join(', ')}`); tell(made, png); fontNote(got);
    console.log('ASK THE OWNER with the pictures in front of them: card Q-design-look, one option per letter');
  } finally { await view?.close(); }
}

const mainOf = (d, s) => s.main ?? d.devices[0];
const mustsOf = (dir) => { const f = path.join(dir, '..', '05-brd.md'); return fs.existsSync(f) ? mustIds(fs.readFileSync(f, 'utf8')) : []; };
const key = (j) => `${j.s.id}${j.state ? `.${j.state.id}` : ''}`;
// The pictures of some screens and their states, on the devices they are used on.
async function pictures(view, dir, d, only) {
  const jobs = allFiles(dir, d).filter((x) => !only || x.s.id === only).flatMap((x) => (x.state ? [mainOf(d, x.s)] : d.devices).map((device) => ({ ...x, device })));
  const got = view ? await pool(jobs, 3, (j) => shoot(view, url(j.file), j.device, path.join(dir, 'pictures', key(j)), { parts: j.state ? 1 : undefined, dark: !d.look && j.device === mainOf(d, j.s) })) : jobs.map((j) => ({ device: j.device, shots: [], live: url(j.file), bad: [] }));
  refuse(jobs.flatMap((j, i) => got[i].bad.map((b) => `screens/${key(j)}.html ${b}`)));
  return { got, of: (s, state) => jobs.map((j, i) => ({ j, r: got[i] })).filter(({ j }) => j.s === s && j.state === state) };
}
function pagesOf(dir, d, s, of, aside = '') {
  const name = (id) => d.screens.find((x) => x.id === id).name;
  const head = (more) => `<div class="head"><div class="top"><span class="id" style="font-size:20px">${s.id}</span><h2>${esc(s.name)}</h2>${more || aside ? `<span class="grey">${esc(more || aside)}</span>` : ''}</div>${more ? '' : `<div class="facts"><span><b>For:</b> ${esc(s.who)}</span><span><b>Does:</b> ${esc(s.does)}</span>${list(s.goes).length ? `<span><b>Goes to:</b> ${esc(s.goes.map((g) => `${g} ${name(g)}`).join(', '))}</span>` : ''}${s.opens ? `<span><b>Opened from:</b> ${esc(s.opens)}</span>` : ''}${list(s.covers).length ? `<span class="grey">${esc(s.covers.join(', '))}</span>` : ''}</div>`}</div>`;
  const mine = of(s); const out = [page(head('') + row(dir, mine.map(({ r }) => first(r, DEVICES[r.device].name))))];
  const down = mine.flatMap(({ r }) => r.shots.slice(1).map((x, i) => ({ device: r.device, full: full(r.device), file: x.file, caption: `${DEVICES[r.device].name}, further down${r.more && i === r.shots.length - 2 ? ' (it goes on)' : ''}` })));
  const states = list(s.states).map((x) => first(of(s, x)[0].r, x.name)); const more = [...down, ...states]; const narrow = more.filter((x) => x.full < 1); const wide = more.filter((x) => x.full >= 1);
  for (const part of [...spread(narrow, 5), ...spread(wide, 2)]) out.push(page(head(states.length ? 'further down, and the other cases' : 'further down').replace(down.length ? '' : 'further down, and ', '') + row(dir, part))); return out;
}

// One screen, shown alone. The next is drawn only after a yes to it.
async function screen(dir, id) {
  const d = need(dir); if (d.noScreens) stop(`This product has no screens: ${d.noScreens}`); refuse(turnProblems(dir, d, id, designAnswers(path.join(dir, '..')))); refuse(checkScreen(dir, d, id, mustsOf(dir)));
  const view = await launch();
  try {
    const { got, of } = await pictures(view, dir, d, id); const at = d.screens.findIndex((s) => s.id === id); const s = d.screens[at]; const next = d.screens[at + 1]; const n = d.screens.length;
    const made = write(dir, `design-${id}`, `${d.product}: ${s.name}`, pagesOf(dir, d, s, of, `screen ${at + 1} of ${n}`).join('')); const png = await sheet(view, made, path.join(dir, `design-${id}.png`));
    markShown(dir, 'one', { [id]: prints(dir, d)[id] }); console.log(`${id} ${s.name}: screen ${at + 1} of ${n}, ${1 + list(s.states).length} picture(s)`); tell(made, png); fontNote(got);
    console.log(`ASK THE OWNER now, with only this screen: card Q-design-${id} (after a change: Q-design-${id}-2). ${next ? `Draw ${next.id} ${next.name} only after their yes` : 'It is the last one: after their yes run "screens"'}`);
  } finally { await view?.close(); }
}

async function screens(dir) {
  const d = need(dir); if (d.noScreens) stop(`This product has no screens: ${d.noScreens}`); refuse(checkScreens(dir, d, mustsOf(dir))); const answers = designAnswers(path.join(dir, '..'));
  if (answers) refuse(approvals(dir, d, answers).waiting.filter((w) => !w.had).map((w) => `one screen at a time: ${w.why}`));
  const view = await launch();
  try {
    const { got, of } = await pictures(view, dir, d); const look = d.directions?.find((x) => x.id === d.chosen); const [cols, tall] = mapSize(d.screens.length, full(d.devices[0])); const count = d.screens.reduce((n, s) => n + 1 + list(s.states).length, 0);
    const cover = page(`${brand}<h1>${esc(d.product)}: every screen</h1><p class="lead">${d.screens.length} screen${d.screens.length === 1 ? '' : 's'}${count > d.screens.length ? `, ${count} pictures with the empty, error and other cases` : ''}. Look: ${esc(look ? `${look.id}, ${look.name}` : d.look)}. This is what gets built.</p><div class="map" style="grid-template-columns:repeat(${cols},1fr)">${d.screens.map((s) => { const p = first(of(s)[0].r); return `<div>${figure(dir, p, tall * p.full)}<h3 style="margin-top:5px"><span class="id">${s.id}</span> ${esc(s.name)}</h3>${list(s.goes).length ? `<p class="grey" style="font-size:11.5px">goes to ${s.goes.join(', ')}</p>` : ''}</div>`; }).join('')}</div>`);
    const each = d.screens.flatMap((s) => pagesOf(dir, d, s, of)); const none = Object.entries(d.none ?? {}).map(([k, v]) => `${esc(k)} (${esc(v)})`).join('; '); const without = none ? `<p class="grey" style="margin-top:14px">Without a screen: ${none}</p>` : '';
    const tokens = path.join(dir, 'screens', 'tokens.css'); const sheetOf = await sheets(view, dir, 'screens', d.product); if (sheetOf) { fs.mkdirSync(path.join(dir, 'theme'), { recursive: true }); for (const [f, x] of Object.entries(productFiles(fs.readFileSync(tokens, 'utf8')))) fs.writeFileSync(path.join(dir, 'theme', f), x); }
    each.push(page(`<div class="head"><div class="top"><h2>The theme</h2><span class="grey">${sheetOf ? 'colours, type and components, in light and dark. The same file goes into the product' : 'colours and type'}</span></div></div>${sheetOf || lookLine(fs.readFileSync(tokens, 'utf8'))}${without}`));
    const made = write(dir, 'design-screens', `${d.product}: every screen`, cover + each.join('')); const png = await sheet(view, made, path.join(dir, 'design-screens.png'));
    markShown(dir, 'screens', prints(dir, d)); console.log(`${d.screens.length} screens, ${count} pictures${sheetOf ? `\ntheme for the build: ${path.join(dir, 'theme')}, globals.css and tokens.json` : ''}`); tell(made, png, fileOf(dir, d.screens[0].id)); fontNote(got);
    const again = answers ? approvals(dir, d, answers).waiting.map((w) => w.id) : []; console.log(again.length ? `${again.join(', ')} changed after their yes: ASK THE OWNER once for all of them, card Q-design-screens` : 'Every screen has its yes: nothing more to ask');
  } finally { await view?.close(); }
}

async function compare(dir, target, address, o) {
  const d = need(dir); const [id, state] = String(target ?? '').split('.'); const s = list(d.screens).find((x) => x.id === id); if (!s || (state && !list(s.states).some((x) => x.id === state))) stop(`${target ?? 'no screen'} is not in design.json: ${list(d.screens).map((x) => x.id).join(', ')}`);
  const file = builtFile(dir, id); fs.mkdirSync(path.dirname(file), { recursive: true }); const old = readBuilt(dir, id); const print = prints(dir, d)[id]; const key = state ? `${id}.${state}` : id;
  const keep = old?.print === print ? old.parts ?? {} : {}; let mine;
  if (o.picture) {
    if (!fs.existsSync(o.picture)) stop(`${o.picture} does not exist`); if (String(o.says ?? '').trim().length < 20) stop('Look at both pictures and write what you compared: --says "<words, order, colours and buttons; what differs>"');
    const to = path.join(dir, 'built', `${key}-${d.devices[0]}${path.extname(o.picture) || '.png'}`); fs.copyFileSync(o.picture, to); mine = { address: 'a screenshot', says: o.says, differences: [], shots: { [d.devices[0]]: to } };
  } else {
    if (!/^(https?|file):/.test(address ?? '')) stop('Give the address of the running screen, such as http://localhost:3000/book');
    const view = await launch(); if (!view) stop(`${NO_BROWSER}. Take a screenshot and use --picture with --says`);
    try {
      const setup = o.first || o.do ? async (p) => { await p.goto(o.first ?? address); if (o.do) await p.evaluate(`(async()=>{${o.do}\n})()`); await new Promise((r) => { setTimeout(r, 1500); }); } : undefined;
      const found = []; const shots = {};
      for (const device of d.devices) {
        const want = await shoot(view, url(fileOf(dir, id, state)), device, path.join(dir, 'pictures', key), { parts: 1, measure: false }); const v = DEVICES[device];
        const p = await view.page({ width: v.width, height: v.height, phone: device !== 'desktop', calm: true, scale: device === 'desktop' ? 1.5 : 2 });
        try {
          if (setup) await setup(p); await p.goto(address); await p.evaluate(() => document.fonts.ready.then(() => 1)); const got = await p.evaluate(facts, want.facts.main?.words ?? null); const f = path.join(dir, 'built', `${key}-${device}.png`); await p.shot(f); shots[device] = f;
          const lost = p.requests.find((r) => r.type === 'Document' && r.status >= 400); const wide = await p.evaluate(() => document.documentElement.scrollWidth);
          if (lost) found.push(`${v.name}: the address answers ${lost.status}`); if (wide > v.width + 2) found.push(`${v.name}: it scrolls sideways (${wide} pixels wide)`); found.push(...differences(want.facts, got).map((x) => `${v.name}: ${x}`));
        } finally { await p.close(); }
      }
      // What is wrong on every device is said once.
      const text = found.map((x) => x.replace(/^\w+: /, '')); mine = { address, differences: [...new Set(text)].map((x) => (text.filter((y) => y === x).length === d.devices.length ? x : found[text.indexOf(x)])), shots };
    } finally { await view.close(); }
  }
  const parts = { ...keep, [key]: { ...mine, at: new Date().toISOString(), agreed: o.agreed && String(o.agreed).trim().length > 9 ? o.agreed.trim() : undefined } }; if (o.agreed && !parts[key].agreed) stop('--agreed needs who agreed, and why');
  const open = Object.entries(parts).filter(([, x]) => x.differences.length && !x.agreed);
  fs.writeFileSync(file, `${JSON.stringify({ id, print, differences: open.flatMap(([k, x]) => x.differences.map((y) => (k === id ? y : `${k}: ${y}`))), parts: Object.fromEntries(Object.entries(parts).map(([k, x]) => [k, { ...x, shots: Object.fromEntries(Object.entries(x.shots).map(([v, f]) => [v, path.isAbsolute(f) || f.startsWith(dir) ? path.relative(dir, f) : f])) }])) }, null, 1)}\n`);
  // Both beside each other, for eyes: words and colours can match while the order is wrong.
  const got = parts[key]; const body = page(`<div class="head"><h2><span class="id">${key}</span> ${esc(s.name)}</h2></div>${row(dir, d.devices.filter((v) => got.shots[v]).flatMap((v) => [{ device: v, full: full(v), file: path.join(dir, 'pictures', `${key}-${v}.png`), caption: `Approved, ${DEVICES[v].name.toLowerCase()}` }, { device: v, full: full(v), file: path.resolve(dir, path.relative(dir, got.shots[v])), caption: 'Built' }]), 150)}`);
  const html = path.join(dir, 'built', `.${key}.html`); fs.writeFileSync(html, doc(key, body).replace('<head>', `<head><base href="${url(dir)}/">`)); let png = null; const view = await launch(); try { png = await sheet(view, { html }, path.join(dir, 'built', `${key}-beside.png`)); } finally { await view?.close(); fs.rmSync(html, { force: true }); }
  console.log(`${key} ${s.name}: ${!got.differences.length ? (got.says ? `compared by eye: ${got.says}` : 'the same words, colours, type and main button') : got.agreed ? `${got.differences.length} difference(s), agreed: ${got.agreed}` : `${got.differences.length} difference(s)`}`);
  for (const x of got.differences) console.log(`- ${x}`); if (png) console.log(`beside each other: ${png}\nLOOK at it too: order and spacing are for eyes.`); if (got.differences.length && !got.agreed) process.exitCode = 1;
}

function built(dir) {
  const d = need(dir); const now = prints(dir, d); let same = 0; const missing = [];
  const pages = d.screens.flatMap((s) => {
    const b = readBuilt(dir, s.id); if (!b || b.print !== now[s.id]) { missing.push(`${s.id} ${s.name}`); return []; } if (!b.differences.length) same++;
    return Object.entries(b.parts).map(([k, x]) => page(`<div class="head"><div class="top"><span class="id" style="font-size:20px">${k}</span><h2>${esc(s.name)}</h2>${x.differences.length ? (x.agreed ? `<span class="ok">Different, as agreed: ${esc(x.agreed)}</span>` : '<span class="no">Different</span>') : `<span class="ok">${x.says ? 'Compared by eye' : 'As approved'}</span>`}</div>${x.says ? `<p>${esc(x.says)}</p>` : ''}${x.differences.length ? `<ul>${x.differences.slice(0, 5).map((y) => `<li>${esc(y)}</li>`).join('')}</ul>` : ''}</div>${row(dir, d.devices.filter((v) => x.shots[v]).flatMap((v) => [{ device: v, full: full(v), file: path.join(dir, 'pictures', `${k}-${v}.png`), caption: `Approved, ${DEVICES[v].name.toLowerCase()}` }, { device: v, full: full(v), file: path.join(dir, x.shots[v]), caption: 'Built' }]), 125)}`));
  });
  if (!pages.length) stop('No screen was compared yet: use "compare" first');
  const made = write(dir, 'design-check', `${d.product}: designed and built`, page(`${brand}<h1>${esc(d.product)}: designed and built</h1><p class="lead">${same} of ${d.screens.length} screens are as you approved them, or differ only as agreed.${missing.length ? ` Not compared: ${esc(missing.join(', '))}.` : ''}</p><p class="say" style="margin-top:16px">Compared by the tool: the words, the colours, the type and the main button, on ${d.devices.map((v) => DEVICES[v].name.toLowerCase()).join(' and ')}. Order and spacing are for your eyes: each page shows both.</p>`) + pages.join(''));
  console.log(`${same} of ${d.screens.length} as approved${missing.length ? `; not compared: ${missing.join(', ')}` : ''}`); tell(made);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const o = {}; for (const k of ['first', 'do', 'picture', 'says', 'agreed', 'primary', 'highlight', 'radius']) { const i = args.indexOf(`--${k}`); if (i >= 0) { if (args[i + 1] === undefined) stop(HELP); o[k] = args[i + 1]; args.splice(i, 2); } }
  const [cmd, dir, a, b] = args; const run = { themes: () => console.log(Object.entries(THEMES).map(([k, t]) => `${k.padEnd(11)}${t.for}. ${t.feel}. ${[...new Set([t.heading, t.font])].join(' with ')}, ${t.base} px, corners ${t.radius} px`).join('\n')), theme: () => theme(dir, a, b, o), options: () => options(dir), screen: () => screen(dir, a), screens: () => screens(dir), compare: () => compare(path.resolve(dir ?? ''), a, b, o), built: () => built(dir) }[cmd];
  if (!run) { console.log(HELP); process.exit(cmd && cmd !== '--help' ? 1 : 0); }
  try { await run(); } catch (e) { stop(e.message); }
}
