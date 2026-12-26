// What a design must hold before anyone sees it, and before anyone builds it. Reads files only, no browser.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { find, parse, squash, textOf } from '../visibility/html.mjs';
import { THEMES, toLch } from './themes.mjs';

export const DEVICES = { phone: { width: 390, height: 844, name: 'Phone', parts: 3 }, tablet: { width: 820, height: 1100, name: 'Tablet', parts: 2 }, desktop: { width: 1280, height: 860, name: 'Computer', parts: 2 } };
export const designDir = (idea) => path.join(idea, 'design');
export const fileOf = (dir, id, state) => path.join(dir, 'screens', `${id}${state ? `.${state}` : ''}.html`);
const say = (x, min = 3) => typeof x === 'string' && x.trim().length >= min;
const list = (x) => (Array.isArray(x) ? x : []);

export function readDesign(dir) {
  const f = path.join(dir, 'design.json'); if (!fs.existsSync(f)) return null;
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error(`${f} is not valid JSON: ${e.message}`); }
}
export const allFiles = (dir, d) => list(d.screens).flatMap((s) => [{ s, file: fileOf(dir, s.id) }, ...list(s.states).map((x) => ({ s, state: x, file: fileOf(dir, s.id, x.id) }))]);

// design.json itself: everybody after this step reads it.
export function checkPlan(d, musts = []) {
  if (say(d.noScreens, 10)) return [];
  const bad = []; const ids = list(d.screens).map((s) => s.id);
  if (!say(d.product, 2)) bad.push('"product" is missing');
  if (!list(d.devices).length || d.devices.some((x) => !DEVICES[x])) bad.push('"devices" must list phone, tablet or desktop, the main one first');
  if (!ids.length) bad.push('"screens" is empty. A product without any screen says why in "noScreens"');
  if (new Set(ids).size !== ids.length) bad.push('two screens share an id');
  for (const s of list(d.screens)) {
    const at = `screen ${s.id ?? '?'}`;
    if (!/^S\d+$/.test(s.id ?? '')) bad.push(`${at}: the id must look like S1`);
    for (const k of ['name', 'who', 'does']) if (!say(s[k], 2)) bad.push(`${at}: "${k}" is missing`);
    if (s.main && !list(d.devices).includes(s.main)) bad.push(`${at}: "main" must be one of "devices"`);
    for (const g of list(s.goes)) if (!ids.includes(g)) bad.push(`${at} goes to ${g}, which is not a screen`);
    for (const x of list(s.states)) if (!/^[a-z][a-z-]*$/.test(x.id ?? '') || !say(x.name, 2)) bad.push(`${at}: a state needs an id such as "empty" and a name`);
  }
  const main = ids[0]; const reached = new Set(list(d.screens).flatMap((s) => list(s.goes)));
  for (const s of list(d.screens)) if (s.id !== main && !reached.has(s.id) && !say(s.opens, 3)) bad.push(`nothing leads to ${s.id}: add it to the "goes" of a screen, or say in "opens" how people get there (a link in an email)`);
  const covered = new Set(list(d.screens).flatMap((s) => list(s.covers)));
  for (const id of musts) if (!covered.has(id) && !say(d.none?.[id], 5)) bad.push(`no screen covers must requirement ${id}: name it in a screen's "covers", or say why it needs none in "none"`);
  return bad;
}

export function checkDirections(d) {
  if (say(d.look, 10)) return []; // the look is settled: an existing product, in its own words
  const bad = []; const all = list(d.directions); const ids = all.map((x) => x.id);
  if (ids.join('') !== 'ABC') bad.push('"directions" needs three, with the ids A, B and C. An existing product that keeps its look says so in "look"');
  for (const x of all) for (const k of ['name', 'style', 'feel', 'good', 'less']) if (!say(x[k])) bad.push(`direction ${x.id}: "${k}" is missing`);
  for (const x of all) if (!THEMES[x.theme]) bad.push(`direction ${x.id}: "theme" must be one of ${Object.keys(THEMES).join(', ')}`);
  if (new Set(all.map((x) => x.theme)).size !== all.length) bad.push('directions use the same "theme"');
  if (!ids.includes(d.recommend) || !say(d.because, 10)) bad.push('"recommend" must name one direction, and "because" the reason');
  if (!list(d.samples).length || d.samples.length > 3 || d.samples.some((x) => !list(d.screens).some((s) => s.id === x))) bad.push('"samples" must name one to three screens to show in every direction');
  return bad;
}

const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com(\/|$)/;
const ICONS = (file) => { const f = path.join(path.dirname(file), 'kit.js'); return fs.existsSync(f) ? new Set([...fs.readFileSync(f, 'utf8').matchAll(/"([a-z0-9-]+)":\s*"</g)].map((m) => m[1])) : null; };
const RAW = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\([^)]*\)/gi;
// One drawn page: it must work alone, use the shared look, and show real words.
export function checkPage(file, { links = [], kit = false } = {}) {
  if (!fs.existsSync(file)) return ['the file is missing'];
  const html = fs.readFileSync(file, 'utf8'); const root = parse(html); const bad = [];
  const all = (t) => find(root, t);
  if (!all('link').some((n) => n.attrs.href === 'tokens.css')) bad.push('does not link tokens.css, where the colours, type and spacing live');
  if (!fs.existsSync(path.join(path.dirname(file), 'tokens.css'))) bad.push('there is no tokens.css beside it');
  if (kit && !(all('link').some((n) => n.attrs.href === 'kit.css') && all('script').some((n) => n.attrs.src === 'kit.js'))) bad.push('does not use the components: link kit.css and end the body with <script src="kit.js"></script>');
  const icons = ICONS(file); const no = icons && [...new Set(find(root, (n) => n.attrs?.['data-icon']).map((n) => n.attrs['data-icon']))].filter((x) => !icons.has(x)); if (no?.length) bad.push(`uses icons that are not in kit.js: ${no.join(', ')}`);
  if (/\p{Extended_Pictographic}/u.test(html.replace(/[©®™↔↕▶◀☎]/gu, ''))) bad.push('uses emoji: use <i data-icon="…"></i>');
  const out = [...html.matchAll(/(?:\bsrc|\bsrcset|<link[^>]*\bhref)\s*=\s*["']?(https?:\/\/[^"'\s>]+)|url\(\s*["']?(https?:\/\/[^"')]+)/gi)].map((m) => m[1] ?? m[2]).filter((u) => !FONTS.test(u));
  if (out.length) bad.push(`loads ${out[0]} from outside: only Google Fonts may; draw pictures as SVG or a plain area with a name`);
  const css = [...[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]), ...[...html.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((m) => m[1])].join('\n'); const raw = [...new Set(css.match(RAW) ?? [])];
  if (raw.length) bad.push(`uses ${raw.slice(0, 3).join(', ')} directly: colours belong in tokens.css, so one change reaches every screen`);
  const sizes = css.match(/font(?:-size)?\s*:[^;}]*?\b[\d.]+(?:px|rem|em)\b/g); if (kit && sizes) bad.push(`sets its own text size (${sizes[0].slice(0, 40)}): use the classes, or var(--text-sm) to var(--text-6xl)`);
  if (/lorem ipsum/i.test(html)) bad.push('has "lorem ipsum": write the real words');
  if (all('h1').length !== 1) bad.push(`has ${all('h1').length} main headings (h1): exactly one`);
  if (!find(root, (n) => n.attrs && 'data-main' in n.attrs).length && !find(root, (n) => n.attrs && 'data-no-main' in n.attrs).length) bad.push('marks no main action: put data-main on the one button people come for, or data-no-main on <body> when there is only something to read');
  const to = all('a').map((n) => n.attrs.href ?? '');
  for (const x of links) if (!to.some((h) => h.split(/[?#]/)[0] === `${x}.html`)) bad.push(`has no link to ${x}.html, but the plan says people go there from here`);
  return bad;
}
// Directions that differ only in colour give the owner nothing to choose.
const shape = (file) => { const out = []; const walk = (n) => { for (const k of n.kids ?? []) if (k.tag) { out.push(k.tag); walk(k); } }; walk(find(parse(fs.readFileSync(file, 'utf8')), 'body')[0] ?? {}); return out.join(' '); };
// Two main colours are alike when the eye sees one family: near each other, or both a colour of nearly the same hue.
const apart = (a, b) => { const [p, q] = [a, b].map((x) => { const [L, c, h] = toLch(x); return [L, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)]; }); return Math.hypot(...p.map((v, i) => v - q[i])); };
const alike = (a, b) => { const [p, q] = [a, b].map(toLch); const turn = Math.abs(p[2] - q[2]); return apart(a, b) < 0.1 || (p[1] > 0.04 && q[1] > 0.04 && Math.min(turn, 360 - turn) < 40); };
const mainColour = (dir, x) => { const f = path.join(dir, 'options', x.id, 'tokens.css'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').match(/--primary:\s*(#[0-9a-f]{6})\b/i)?.[1] : null; };
export function checkOptions(dir, d) {
  const bad = [...checkPlan({ ...d, screens: list(d.screens).map((s) => ({ opens: 'draft', ...s })) }), ...checkDirections(d)]; if (bad.length) return bad;
  for (const x of list(d.directions)) for (const id of d.samples) { const f = path.join(dir, 'options', x.id, `${id}.html`); for (const b of checkPage(f, { kit: true })) bad.push(`options/${x.id}/${id}.html ${b}`); }
  if (!bad.length) for (const id of d.samples) { const seen = new Map(); for (const x of d.directions) { const k = shape(path.join(dir, 'options', x.id, `${id}.html`)); if (seen.has(k)) bad.push(`${seen.get(k)} and ${x.id} have the same structure on ${id} and differ only in colour or type: change what comes first and how it is arranged`); seen.set(k, x.id); } }
  if (!say(d.brand, 10)) for (const [i, x] of d.directions.entries()) for (const y of d.directions.slice(i + 1)) { const [a, b] = [mainColour(dir, x), mainColour(dir, y)]; if (a && b && alike(a, b)) bad.push(`${x.id} (${a}) and ${y.id} (${b}) have almost the same main colour, and the owner picks a colour too: give one another theme or --primary, such as a green, a blue and a warm one. Only when the client's rules allow no other colour, say so in "brand"`); }
  return bad;
}
export function checkScreens(dir, d, musts = []) {
  const bad = checkPlan(d, musts); if (bad.length || d.noScreens) return bad;
  if (!say(d.look, 10) && !list(d.directions).some((x) => x.id === d.chosen)) bad.push('"chosen" must be the letter of the direction the owner picked');
  for (const { s, state, file } of allFiles(dir, d)) for (const b of checkPage(file, { links: state ? [] : list(s.goes), kit: !say(d.look, 10) })) bad.push(`screens/${path.basename(file)} ${b}`);
  return bad;
}

const sha = (...files) => { const h = createHash('sha256'); for (const f of files) h.update(fs.existsSync(f) ? fs.readFileSync(f) : 'none'); return h.digest('hex').slice(0, 16); };
// What a screen looked like: its own file, its states and the shared look.
export const prints = (dir, d) => Object.fromEntries(list(d.screens).map((s) => [s.id, sha(...['tokens.css', 'kit.css', 'kit.js'].map((f) => path.join(dir, 'screens', f)), fileOf(dir, s.id), ...list(s.states).map((x) => fileOf(dir, s.id, x.id)))]));
const shownFile = (dir) => path.join(dir, 'shown.json');
export const shown = (dir) => ({ options: [], one: [], screens: [], ...(fs.existsSync(shownFile(dir)) ? JSON.parse(fs.readFileSync(shownFile(dir), 'utf8')) : {}) });
export function markShown(dir, what, print) { const x = shown(dir); x[what].push({ at: new Date().toISOString(), print }); fs.writeFileSync(shownFile(dir), `${JSON.stringify(x, null, 1)}\n`); }

const YES = /^\W*(?:assumed:\s*)?(yes|ok|okay|approved?|all good|good|perfect|fine|build (?:it|these|them))\b(?!.*\b(but|except|change|however)\b)/i;
const last = (answers, id) => answers.findLast((a) => a.id === id || a.id.startsWith(`${id}-`));
function lookProblems(d, answers, x) {
  if (say(d.look, 10)) return [];
  const bad = []; const a = last(answers, 'Q-design-look'); const letter = a?.answer.match(/^\W*(?:assumed:\s*)?([ABC])\b(?!\s+(?:with|but|and)\b)/)?.[1];
  if (!x.options.length) bad.push('the owner has not seen the looks: make design-options.pdf with "design.mjs options"');
  if (!a) bad.push('the owner has not picked a look: ask the card Q-design-look');
  else if (letter && letter !== d.chosen) bad.push(`the owner picked ${letter}, but design.json says ${d.chosen}`);
  return bad;
}
// Which screens have the owner's yes. "Q-design-screens" covers all at once, after a change that touched every screen.
export function approvals(dir, d, answers) {
  const x = shown(dir); const now = prints(dir, d); const whole = last(answers, 'Q-design-screens'); const waiting = []; let assumed = false;
  for (const { id, name } of list(d.screens)) {
    const card = `Q-design-${id}`; const mine = last(answers, card);
    const tries = [[mine, x.one.filter((s) => s.print[id]), (s) => s.print[id]], [whole, x.screens, (s) => s.print[id]]].filter(([a]) => a).map(([a, all, of]) => { const seen = all.findLast((s) => s.at <= a.at); return { a, yes: YES.test(a.answer), same: seen && of(seen) === now[id] }; }).sort((p, q) => (p.a.at < q.a.at ? 1 : -1));
    const [t] = tries; const at = `${id} (${name})`;
    if (t?.yes && t.same) { assumed ||= /^assumed:/i.test(t.a.answer); continue; }
    if (!t) waiting.push({ id, had: false, why: x.one.some((s) => s.print[id]) ? `the owner has not said yes to ${at}: ask the card ${card}` : `the owner has not seen ${at}: draw it with "design.mjs screen ${dir} ${id}"` });
    else if (!t.yes) waiting.push({ id, had: false, why: `the owner's last word on ${at} is "${t.a.answer.slice(0, 80)}": make that change, run "design.mjs screen" again and ask once more (${card}-2)` });
    else waiting.push({ id, had: true, why: `${at} changed after the owner said yes: show it again and ask once more (${card}-2, or Q-design-screens when a change touched them all)` });
  }
  return { waiting, assumed };
}
// The next screen is drawn only after a yes to the one before it.
export function turnProblems(dir, d, id, answers) {
  const at = list(d.screens).findIndex((s) => s.id === id); if (at < 0) return [`${id} is not in design.json: ${list(d.screens).map((s) => s.id).join(', ')}`];
  const look = say(d.look, 10) || d.directions?.some((x) => x.id === d.chosen) ? [] : ['"chosen" must be the letter of the direction the owner picked']; if (!answers) return look;
  const before = new Set(d.screens.slice(0, at).map((s) => s.id));
  return [...new Set([...look, ...lookProblems(d, answers, shown(dir)), ...approvals(dir, d, answers).waiting.filter((w) => before.has(w.id) && !w.had).map((w) => `one screen at a time: ${w.why}`)])];
}
export function checkScreen(dir, d, id, musts = []) {
  const bad = checkPlan(d, musts); if (bad.length) return bad;
  return allFiles(dir, d).filter((x) => x.s.id === id).flatMap(({ s, state, file }) => checkPage(file, { links: state ? [] : list(s.goes), kit: !say(d.look, 10) }).map((b) => `screens/${path.basename(file)} ${b}`));
}
// The design is finished when the owner picked a look from pictures and said yes to the very screens that will be built.
// `answers` are the saved ones, oldest first: { id, answer, at }.
export function phaseProblems(idea, answers, musts = []) {
  const dir = designDir(idea); const d = readDesign(dir);
  if (!d) return { bad: ['design/design.json is missing: the plan of the screens (arc-design). A product without screens says why in "noScreens"'] };
  if (say(d.noScreens, 10)) return { bad: [], design: { screens: {}, none: d.noScreens } };
  const bad = checkScreens(dir, d, musts); const x = shown(dir); bad.push(...lookProblems(d, answers, x));
  // One screen at a time: each needs its own yes, to the very pictures that will be built.
  const { waiting, assumed } = approvals(dir, d, answers); bad.push(...waiting.map((w) => w.why));
  if (!waiting.length && JSON.stringify(x.screens.at(-1)?.print) !== JSON.stringify(prints(dir, d))) bad.push('every screen has its yes: make the whole set and the theme for the build with "design.mjs screens"');
  return { bad, design: { look: d.chosen ?? 'existing', assumed: assumed || undefined, screens: prints(dir, d) } };
}

// ---------- while building ----------
export const builtFile = (dir, id) => path.join(dir, 'built', `${id}.json`);
export const readBuilt = (dir, id) => { try { return JSON.parse(fs.readFileSync(builtFile(dir, id), 'utf8')); } catch { return null; } };
export const ticketScreens = (text) => text.match(/^screens:(.*)$/m)?.[1].match(/S\d+/g) ?? [];
// A ticket that finishes a screen closes only when the built screen was put beside the approved one.
export function ticketProblems(idea, text) {
  const dir = designDir(idea); const ids = ticketScreens(text); if (!ids.length) return []; const d = readDesign(dir); if (!d) return []; const now = prints(dir, d);
  return ids.flatMap((id) => {
    const b = readBuilt(dir, id);
    if (!b) return [`${id} was not compared with the approved design: "design.mjs compare ${dir} ${id} <address of the running screen>"`];
    if (b.print !== now[id]) return [`the design of ${id} changed after it was compared: compare it again`];
    return b.differences.length && !b.agreed ? [`${id} differs from the approved design: ${b.differences.slice(0, 4).join('; ')}. Fix it, or compare again with --agreed "<who agreed, and why>"`] : [];
  });
}
// The plan and the tickets must name the same screens, and nobody may change one quietly after the yes.
export function planProblems(idea, texts, approved) {
  const dir = designDir(idea); const d = readDesign(dir); if (!d || d.noScreens || !list(d.screens).length) return [];
  const ids = d.screens.map((s) => s.id); const named = texts.flatMap(ticketScreens); const bad = [];
  for (const x of new Set(named)) if (!ids.includes(x)) bad.push(`a ticket finishes ${x}, which is not in design/design.json`);
  for (const x of ids) if (!named.includes(x)) bad.push(`no ticket finishes screen ${x} (${d.screens.find((s) => s.id === x).name}): add it to "screens:" of the ticket that completes it`);
  return [...bad, ...changedSince(idea, approved)];
}
export function changedSince(idea, approved) {
  const dir = designDir(idea); const d = readDesign(dir); if (!d || !approved?.screens) return []; const now = prints(dir, d);
  const x = Object.keys(now).filter((id) => now[id] !== approved.screens[id]);
  return x.length ? [`${x.join(', ')} changed after the owner said yes: reopen design, show the new design-screens.pdf and ask again`] : [];
}
export function briefLines(idea, text) {
  const dir = designDir(idea); const ids = ticketScreens(text); const d = readDesign(dir); if (!ids.length || !d) return [];
  return ids.map((id) => { const s = d.screens.find((x) => x.id === id); return `${id} ${s?.name}: ${fileOf(dir, id)}${list(s?.states).length ? `; states: ${s.states.map((x) => `${x.id} (${path.basename(fileOf(dir, id, x.id))})`).join(', ')}` : ''}`; });
}
export const plainText = (html) => squash(textOf(parse(html)));
