// Can everyone use the site? Looks at each page in a real browser, against WCAG 2.2, level A and AA.
import { kit } from './web.mjs';

const W = (n) => `https://www.w3.org/WAI/WCAG22/Understanding/${n}`;
const { c, res, na, some } = kit;
export const title = 'Accessibility'; export const goal = 'Whether people can use the site with a keyboard, a screen reader, a small screen or poor eyesight.';
export const AREAS = { see: 'Seeing', use: 'Keyboard and touch', hear: 'Screen reader', read: 'Reading and judging' };
export const CHECKS = [
  c('contrast', 'see', 14, 'Text stands out from its background', 'Pale text is lost on people with weak eyes, and on everyone in the sun.', W('contrast-minimum')),
  c('reflow', 'see', 7, 'Nothing is cut off when zoomed or on a small phone', 'People who enlarge the page four times see what a 320 pixel wide screen shows.', W('reflow')),
  c('zoom', 'see', 5, 'Visitors can zoom', 'Switching zoom off locks out everyone who needs bigger text.', W('resize-text')),
  c('motion', 'see', 4, 'Movement can be avoided', 'Endless movement makes some people ill, and others cannot read next to it.', W('pause-stop-hide')),
  c('keyboard', 'use', 10, 'Everything clickable works with the keyboard', 'Many people cannot use a mouse. What the Tab key does not reach does not exist for them.', W('keyboard')),
  c('trap', 'use', 8, 'The keyboard never gets stuck', 'Whoever is caught in one part of the page can only close it.', W('no-keyboard-trap')),
  c('focus', 'use', 9, 'You can see where the keyboard is', 'Without a visible mark, moving with the Tab key is guessing.', W('focus-visible')),
  c('target', 'use', 4, 'Buttons are big enough to hit', 'Shaking hands and thumbs need at least 24 by 24 pixels.', W('target-size-minimum')),
  c('names', 'hear', 12, 'Buttons and links say what they do', 'A screen reader reads an icon without a name as “button”.', W('name-role-value')),
  c('labels', 'hear', 10, 'Form fields have a label', 'Without one, nobody hears what to fill in, and a hint inside the field disappears while typing.', W('labels-or-instructions')),
  c('images', 'hear', 8, 'Pictures have a text', 'The text is all that somebody who cannot see the picture gets.', W('non-text-content')),
  c('structure', 'hear', 6, 'Headings and main part are marked', 'Screen reader users jump from heading to heading, as others skim with their eyes.', W('info-and-relationships')),
  c('lang', 'hear', 4, 'The language and the title are set', 'Otherwise the page is read aloud with the wrong voice, and tabs cannot be told apart.', W('language-of-page')),
  c('aria', 'hear', 5, 'Special markup points to something real', 'A broken reference is worse than none: people hear nothing, or something wrong.', W('name-role-value')),
  { judge: true, ...c('judged', 'read', 14, 'Text, order and messages make sense', 'A machine sees that a picture has a text, not whether it says the right thing.', 'https://www.w3.org/WAI/test-evaluate/preliminary/') },
];

// Runs inside the page. Everything it needs has to be in here.
export function look() {
  const out = { contrast: [], unclear: 0, texts: 0, keyboard: [], target: [], names: [], labels: [], images: [], structure: [], lang: [], aria: [], motion: [], zoom: [], alts: [], links: [] };
  const sel = (e) => { const id = e.id ? `#${e.id}` : ''; const cls = !id && typeof e.className === 'string' && e.className.trim() ? `.${e.className.trim().split(/\s+/)[0]}` : ''; const t = (e.innerText || e.getAttribute('src') || e.getAttribute('name') || '').replace(/\s+/g, ' ').trim().slice(0, 40); return `<${e.tagName.toLowerCase()}${id || cls}>${t ? ` “${t}”` : ''}`; };
  const shown = (e) => { if (!e.getClientRects().length) return false; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const s = getComputedStyle(n); if (s.visibility === 'hidden' && n === e) return false; if (Number(s.opacity) === 0) return false; } return true; };
  const quiet = (e) => !!e.closest('[aria-hidden="true"],[inert]'); const clipped = (e) => { const r = e.getBoundingClientRect(); return r.width <= 1 || r.height <= 1 || r.right <= 0 || r.bottom + scrollY <= 0; };
  const byId = (e, a) => (e.getAttribute(a) ?? '').split(/\s+/).filter(Boolean).map((i) => document.getElementById(i));
  const textIn = (n) => { if (n.nodeType === 3) return n.textContent; if (n.nodeType !== 1 || n.getAttribute('aria-hidden') === 'true' || getComputedStyle(n).display === 'none') return ''; const l = n.getAttribute('aria-label'); if (l) return l; if (n.tagName === 'IMG' || (n.tagName === 'INPUT' && n.type === 'image')) return n.alt ?? ''; if (n.tagName === 'svg') return n.querySelector('title')?.textContent ?? ''; return [...n.childNodes, ...(n.shadowRoot?.childNodes ?? [])].map(textIn).join(' '); };
  const name = (e) => (byId(e, 'aria-labelledby').filter(Boolean).map(textIn).join(' ') || e.getAttribute('aria-label') || (['INPUT'].includes(e.tagName) && ['submit', 'reset', 'button'].includes(e.type) ? e.value || (e.type !== 'button' ? e.type : '') : '') || textIn(e) || e.title || '').trim();
  const all = [...document.querySelectorAll('body *')];

  // Colours, painted on a canvas so that every way of writing a colour works.
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true }); const seen = new Map();
  const rgba = (s) => { if (!seen.has(s)) { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = s; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; seen.set(s, [d[0], d[1], d[2], d[3] / 255]); } return seen.get(s); };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = (k) => { const [r, g, b] = k.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const behind = (e) => { const stack = []; for (let n = e; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none' || s.backdropFilter !== 'none' && s.backdropFilter || s.mixBlendMode !== 'normal') return null; const k = rgba(s.backgroundColor); if (k[3] > 0) stack.push(k); if (k[3] === 1) break; if (['absolute', 'fixed'].includes(s.position) && k[3] < 1) { const r = n.getBoundingClientRect(); const under = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).find((x) => !n.contains(x) && !x.contains(n)); if (under) return null; } } return stack.reverse().reduce((b, k) => over(k, b), rgba(getComputedStyle(document.documentElement).colorScheme === 'dark' ? '#121212' : '#fff')); };
  const done = new Set();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const t = walk.currentNode; const e = t.parentElement; if (!e || !t.textContent.trim() || done.has(e) || !/[\p{L}\p{N}]/u.test(t.textContent)) continue; done.add(e);
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'OPTION'].includes(e.tagName) || e.closest('svg,[disabled],[aria-disabled="true"],fieldset:disabled') || quiet(e) || !shown(e) || clipped(e)) continue;
    const s = getComputedStyle(e); if (s.webkitTextFillColor !== s.color || s.backgroundClip === 'text' || s.textShadow !== 'none') { out.unclear++; continue; }
    out.texts++; const bg = behind(e); if (!bg) { out.unclear++; continue; }
    let k = rgba(s.color); let a = 1; for (let n = e; n; n = n.parentElement) a *= Number(getComputedStyle(n).opacity); k = [k[0], k[1], k[2], k[3] * a]; const f = over(k, bg);
    const [x, y] = [lum(f), lum(bg)].sort((p, q) => q - p); const ratio = (x + 0.05) / (y + 0.05); const px = parseFloat(s.fontSize); const big = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700); const need = big ? 3 : 4.5;
    if (ratio < need - 0.01) out.contrast.push(`${sel(e)}: ${ratio.toFixed(1)} to 1, needs ${need}`);
  }

  const NATIVE = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[contenteditable=""],[contenteditable="true"],audio[controls],video[controls],iframe'; const ROLE = '[role=button],[role=link],[role=checkbox],[role=switch],[role=tab],[role=menuitem],[role=radio],[role=option],[role=slider],[role=combobox]';
  for (const e of all) {
    if (!shown(e) || quiet(e)) continue; const native = e.matches(NATIVE);
    if (!native && (e.hasAttribute('onclick') || e.matches(ROLE)) && !e.hasAttribute('tabindex') && !e.closest('a[href],button,label,[aria-activedescendant],[role=tablist],[role=radiogroup],[role=menu],[role=listbox]') && !e.matches('label')) out.keyboard.push(sel(e));
    if (e.tagName === 'A' && !e.hasAttribute('href') && e.hasAttribute('onclick') && !out.keyboard.includes(sel(e))) out.keyboard.push(sel(e));
    if ((e.matches('a[href],button,summary,input[type=submit],input[type=button],input[type=image]') || e.matches('[role=button],[role=link],[role=tab],[role=menuitem]')) && !name(e)) out.names.push(sel(e) + (e.tagName === 'A' ? ` to ${e.getAttribute('href').slice(0, 60)}` : ''));
    if (e.tagName === 'IFRAME' && !name(e)) out.names.push(`${sel(e)} has no title`);
    if (e.matches('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]):not([type=image]),select,textarea') && ![...(e.labels ?? [])].some((l) => textIn(l).trim()) && !name(e).trim()) out.labels.push(`${sel(e)}${e.type ? ` (${e.type})` : ''}${e.placeholder ? ', only a hint inside' : ''}`);
    if (native && !e.matches('iframe') && !clipped(e)) { const r = e.getBoundingClientRect(); const inline = getComputedStyle(e).display.startsWith('inline') && e.closest('p,li,td,dd,blockquote,figcaption') && e.closest('p,li,td,dd,blockquote,figcaption').innerText.trim().length > (e.innerText ?? '').trim().length; if ((r.width < 24 || r.height < 24) && !inline && !(e.matches('input[type=checkbox],input[type=radio]') && r.width >= 13)) { const cxm = r.left + r.width / 2; const cym = r.top + r.height / 2; const near = all.some((o) => o !== e && o.matches(NATIVE) && !o.contains(e) && !e.contains(o) && shown(o) && (() => { const q = o.getBoundingClientRect(); const dx = Math.max(q.left - cxm, 0, cxm - q.right); const dy = Math.max(q.top - cym, 0, cym - q.bottom); return Math.hypot(dx, dy) < 12; })()); if (near) out.target.push(`${sel(e)}: ${Math.round(r.width)} by ${Math.round(r.height)}`); } }
  }
  for (const e of document.querySelectorAll('img,[role=img],input[type=image],area[href]')) { if (quiet(e) || !e.getClientRects().length && e.tagName !== 'AREA') continue; if (e.tagName === 'IMG' && ['presentation', 'none'].includes(e.getAttribute('role'))) continue; if (e.tagName === 'IMG' ? !e.hasAttribute('alt') && !e.getAttribute('aria-label') && !e.hasAttribute('aria-labelledby') : !name(e) && !e.alt) out.images.push(sel(e)); else if (e.alt) { if (/^(?:img|image|photo|picture|dsc|screenshot)?[-_ ]?\d*$|\.(?:jpe?g|png|webp|gif|svg)$/i.test(e.alt.trim())) out.images.push(`${sel(e)}: the text is only “${e.alt}”`); else if (out.alts.length < 25) out.alts.push({ src: (e.currentSrc || e.src || '').slice(-60), alt: e.alt }); } }
  const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')].filter((e) => !quiet(e) && getComputedStyle(e).display !== 'none' && textIn(e).trim()); const level = (e) => Number(e.getAttribute('aria-level') ?? e.tagName[1]) || 2;
  if (!hs.some((e) => level(e) === 1)) out.structure.push('No main heading (h1)'); hs.forEach((e, i) => { if (i && level(e) > level(hs[i - 1]) + 1) out.structure.push(`${sel(e)} jumps from level ${level(hs[i - 1])} to ${level(e)}`); });
  if (!document.querySelector('main,[role=main]')) out.structure.push('The main part of the page is not marked (main)'); const first = document.querySelector('a[href^="#"]'); if (document.querySelectorAll('nav a, header a').length > 6 && !(first && [...document.querySelectorAll('a[href],button')].indexOf(first) < 3)) out.structure.push('No link to skip the menu');
  for (const t of document.querySelectorAll('table')) if (t.rows.length > 1 && t.rows[0].cells.length > 1 && !t.querySelector('th,[role=columnheader]') && !['presentation', 'none'].includes(t.getAttribute('role')) && shown(t)) out.structure.push(`${sel(t)}: a table without header cells`);
  const lang = document.documentElement.lang.trim(); if (!lang) out.lang.push('The page does not say its language'); else if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/i.test(lang)) out.lang.push(`“${lang}” is not a language code`); if (!document.title.trim()) out.lang.push('The page has no title');
  for (const e of document.querySelectorAll('[aria-labelledby],[aria-describedby],[aria-controls][aria-expanded=true]')) for (const a of ['aria-labelledby', 'aria-describedby']) if (e.hasAttribute(a) && byId(e, a).some((x) => !x)) out.aria.push(`${sel(e)}: ${a} points to nothing`);
  for (const e of document.querySelectorAll('[aria-hidden="true"]')) { const f = [e, ...e.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].find((x) => x.matches('a[href],button,input:not([type=hidden]),select,textarea,[tabindex]') && x.tabIndex >= 0 && !x.disabled && shown(x)); if (f) out.aria.push(`${sel(f)} is hidden from screen readers but the keyboard reaches it`); }
  const vp = document.querySelector('meta[name=viewport]')?.content ?? ''; if (/user-scalable\s*=\s*(?:no|0)/i.test(vp) || Number(vp.match(/maximum-scale\s*=\s*([\d.]+)/i)?.[1] ?? 9) < 2) out.zoom.push(`viewport: ${vp}`);
  for (const a of document.getAnimations?.() ?? []) { const t = a.effect?.getComputedTiming?.(); const e = a.effect?.target; if (a.playState === 'running' && t && (t.iterations === Infinity || t.activeDuration > 5000) && e && shown(e) && !out.motion.includes(sel(e))) out.motion.push(sel(e)); }
  for (const v of document.querySelectorAll('video[autoplay],audio[autoplay]')) if (!v.controls && (!v.muted || v.loop || v.duration > 5)) out.motion.push(`${sel(v)} plays by itself without a way to stop it`);
  for (const a of document.querySelectorAll('main a[href]')) if (/^(?:click here|here|read more|more|learn more|details|link)$/i.test(name(a)) && out.links.length < 10) out.links.push(name(a));
  for (const k of ['contrast', 'keyboard', 'target', 'names', 'labels', 'images', 'structure', 'aria', 'motion']) out[k] = [...new Set(out[k])];
  return out;
}
// What the element with the keyboard looks like, with and without it.
function stop(reset) {
  const w = window; if (reset) { w.__arc = { list: [], last: null }; document.activeElement?.blur?.(); return null; } const e = document.activeElement; if (!e || e === document.body || e === document.documentElement) return { end: true };
  const look = (x) => { const s = getComputedStyle(x); return [s.outlineStyle === 'none' || parseFloat(s.outlineWidth) === 0 ? '' : `${s.outlineStyle}${s.outlineWidth}${s.outlineColor}`, s.boxShadow, s.borderColor, s.borderWidth, s.backgroundColor, s.color, s.textDecorationLine, s.transform, s.opacity].join('|'); };
  const around = [e, e.parentElement, e.nextElementSibling, ...(e.labels ?? [])].filter(Boolean); const on = around.map(look).join('#'); const i = w.__arc.list.indexOf(e); if (i < 0) w.__arc.list.push(e);
  const same = w.__arc.last === e; w.__arc.last = e; const r = e.getBoundingClientRect(); const id = e.id ? `#${e.id}` : typeof e.className === 'string' && e.className.trim() ? `.${e.className.trim().split(/\s+/)[0]}` : ''; const label = `<${e.tagName.toLowerCase()}${id}> “${(e.innerText || e.getAttribute('aria-label') || e.name || '').replace(/\s+/g, ' ').trim().slice(0, 40)}”`;
  if (i >= 0 || e.tagName === 'IFRAME') return { again: i, same, label, frame: e.tagName === 'IFRAME', inner: e.matches('input[type=date],input[type=time],input[type=month],input[type=week],input[type=datetime-local],video,audio') };
  // Compare with the same element after it has lost the keyboard, then give it back.
  e.style.setProperty('transition', 'none', 'important'); const on2 = around.map(look).join('#'); e.blur(); const off = around.map(look).join('#'); e.focus({ preventScroll: true, focusVisible: true }); e.style.removeProperty('transition');
  return { label, visible: on !== off || on2 !== off, box: [r.width, r.height] };
}

export async function measure(ctx) {
  const { pages, view } = ctx; if (!view) throw new Error('This check needs Chrome, Edge, Brave or Chromium on this computer. Install one, or set CHROME_PATH.');
  const found = Object.fromEntries(['contrast', 'reflow', 'zoom', 'motion', 'keyboard', 'trap', 'focus', 'target', 'names', 'labels', 'images', 'structure', 'lang', 'aria'].map((k) => [k, []])); let texts = 0; let unclear = 0; let stops = 0; const alts = []; const links = []; const add = (k, l, p) => { for (const x of l) if (!found[k].some((y) => y.what === x)) found[k].push({ what: x, page: p }); else found[k].find((y) => y.what === x).more = true; };
  const tab = await view.page({ width: 1280, height: 900 }); const still = await view.page({ width: 1280, height: 900, calm: true });
  for (const u of pages) {
    ctx.log(`looking at ${u}`); const p = ctx.short(u);
    await tab.goto(u); const r = await tab.evaluate(look); texts += r.texts; unclear += r.unclear; alts.push(...r.alts.map((a) => ({ ...a, page: p }))); links.push(...r.links.map((l) => ({ text: l, page: p })));
    for (const k of ['contrast', 'zoom', 'keyboard', 'target', 'names', 'labels', 'images', 'structure', 'lang', 'aria']) add(k, r[k], p);
    // Movement only counts when a visitor who asked for calm still gets it.
    if (r.motion.length) { await still.goto(u); add('motion', (await still.evaluate(look)).motion, p); }
    await tab.evaluate(stop, true); const hidden = []; let last = ''; let stuck = 0; const seen = [];
    for (let i = 0; i < 60; i++) { await tab.key('Tab'); const s = await tab.evaluate(stop, false); if (!s || s.end) break; if (s.frame) { last = s.label; continue; } if (s.again !== undefined) { if (s.same) { if (++stuck >= (s.inner ? 15 : 3)) { // a date field has a stop for day, month, year and calendar
 add('trap', [`${s.label} keeps the keyboard`], p); break; } continue; } if (s.again > 0 && seen.length - s.again >= 1 && i < 58) { add('trap', [`From ${last} the Tab key goes back to ${s.label}, and never leaves`], p); } break; } stuck = 0; stops++; seen.push(s.label); last = s.label; if (!s.visible) hidden.push(s.label); }
    add('focus', hidden, p);
    await tab.size(320, 640, true); await new Promise((ok) => setTimeout(ok, 300)); const wide = await tab.evaluate(() => { const w = document.documentElement.scrollWidth; if (w <= 325 || ['hidden', 'clip'].includes(getComputedStyle(document.documentElement).overflowX)) return null; const e = [...document.querySelectorAll('body *')].filter((x) => x.getBoundingClientRect().right > 325 && !x.closest('table,pre,[role=table]') && !(() => { for (let n = x.parentElement; n && n !== document.body; n = n.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(n).overflowX)) return true; return false; })()).sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0]; return `The page is ${w} pixels wide${e ? `, because of <${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? `.${e.className.trim().split(/\s+/)[0]}` : ''}>` : ''}`; }); if (wide) add('reflow', [wide], p); await tab.size(1280, 900, false);
  }
  await tab.close(); await still.close();
  const list = (k) => found[k].map((x) => `${x.what} on ${x.page}${x.more ? ' and other pages' : ''}`); const plain = (k, none) => (found[k].length ? res(found[k].length > 2 ? 'fail' : 'part', some(found[k].length, 'place'), list(k)) : res('pass', none));
  const hard = (k, none) => (found[k].length ? res('fail', some(found[k].length, 'place'), list(k)) : res('pass', none));
  const at = { contrast: plain('contrast', `${texts} texts measured, all clear enough${unclear ? `; ${unclear} on a picture or colour change could not be measured` : ''}`), reflow: hard('reflow', 'Every page fits a 320 pixel wide screen'), zoom: hard('zoom', 'Zoom is allowed'), motion: plain('motion', 'Nothing keeps moving for visitors who ask for calm'), keyboard: plain('keyboard', 'Nothing clickable was found that the keyboard misses'), trap: hard('trap', `${stops} stops with the Tab key, never stuck`), focus: stops ? plain('focus', `All ${stops} stops can be seen`) : na('Nothing on these pages takes the keyboard'), target: found.target.length ? res('part', some(found.target.length, 'small one'), list('target')) : res('pass', 'Big enough, or with room around them'), names: plain('names', 'All have a name'), labels: plain('labels', 'Every field has one'), images: plain('images', 'Every picture has a text, or is marked as decoration'), structure: plain('structure', 'In order'), lang: hard('lang', 'Set on every page'), aria: plain('aria', 'Nothing broken') };
  return { at, judge: { hint: 'Judge what a machine cannot: do these texts say what the picture shows, are link texts clear on their own, is the order sensible, do form errors say what to do?', alts: alts.slice(0, 40), links: links.slice(0, 20) }, unread: ['videos and their captions', 'pages behind a sign-in', 'a real screen reader, such as NVDA or VoiceOver: try the most important journey with one', ...(unclear ? [`${unclear} texts on pictures or colour changes`] : [])] };
}
