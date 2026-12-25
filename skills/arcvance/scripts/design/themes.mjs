// Finished themes: light and dark, every pair of colours calculated until it can be read. The names are those of shadcn/ui,
// so what the owner approves is the theme file the product is built with.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); const gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export const rgbOf = (hex) => { const h = hex.replace('#', ''); const x = h.length === 3 ? [...h].map((c) => c + c).join('') : h; return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255); };
const hexOf = (rgb) => `#${rgb.map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('')}`;
export const light = (hex) => { const [r, g, b] = rgbOf(hex).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
export function toLch(hex) {
  const [r, g, b] = rgbOf(hex).map(lin); const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b); const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b); const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s; const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s; const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}
function raw(L, C, H) {
  const a = C * Math.cos((H * Math.PI) / 180); const b = C * Math.sin((H * Math.PI) / 180); const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3; const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3; const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
// Less colour until the screen can show it, never a different hue.
export function lch(L, C, H) { let c = C; while (c > 0.001 && raw(L, c, H).some((v) => v < -0.0005 || v > 1.0005)) c -= 0.002; return hexOf(raw(clamp(L), Math.max(0, c), H).map((v) => gam(clamp(v)))); }
// The nearest shade of a colour that can be read on every one of these backgrounds.
function readable(hex, on, ratio, down) { let [L, C, H] = toLch(hex); let out = hex; while (on.some((b) => contrast(out, b) < ratio) && L > 0 && L < 1) { L += down ? -0.01 : 0.01; out = lch(clamp(L), C, H); } return out; }

const CHART = { light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'], dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b'] };
const FACE = { sans: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif', serif: 'ui-serif, Georgia, serif', mono: 'ui-monospace, "SF Mono", Menlo, monospace' };
// base: text size in px. control: height of a button in px. tint: how much colour the greys carry.
export const THEMES = {
  meridian: { name: 'Meridian', for: 'Business software, dashboards, B2B', feel: 'Clear and confident, nothing in the way', hue: 262, tint: 0.008, primary: '#2350d2', highlight: '#e8ecfd', font: 'Inter', heading: 'Inter', weight: 650, tracking: '-0.022em', radius: 8, base: 15, control: 40, sidebar: 'light' },
  ledger: { name: 'Ledger', for: 'Finance, insurance, accounting, legal', feel: 'Precise and trustworthy', hue: 250, tint: 0.014, primary: '#0f4c75', highlight: '#dcecf5', font: 'IBM Plex Sans', heading: 'IBM Plex Sans', weight: 600, tracking: '-0.015em', radius: 5, base: 15, control: 40, sidebar: 'dark' },
  clinic: { name: 'Clinic', for: 'Health, wellbeing, care', feel: 'Calm, open, reassuring', hue: 200, tint: 0.007, primary: '#0b7a75', highlight: '#dcf3f0', font: 'Figtree', heading: 'Figtree', weight: 650, tracking: '-0.018em', radius: 12, base: 16, control: 44, sidebar: 'light' },
  hearth: { name: 'Hearth', for: 'Local services, salons, pets, home, food', feel: 'Friendly and well kept', hue: 110, tint: 0.008, primary: '#1f5b43', highlight: '#f3c969', font: 'Hanken Grotesk', heading: 'Hanken Grotesk', weight: 700, tracking: '-0.025em', radius: 14, base: 16, control: 48, sidebar: 'light' },
  storefront: { name: 'Storefront', for: 'Shops, marketplaces, delivery', feel: 'Products first, quick to buy', hue: 60, tint: 0.002, primary: '#18181b', highlight: '#ff6b35', font: 'Manrope', heading: 'Manrope', weight: 700, tracking: '-0.03em', radius: 10, base: 15, control: 46, sidebar: 'light' },
  atelier: { name: 'Atelier', for: 'Hotels, property, jewellery, high prices', feel: 'Quiet, generous, expensive', hue: 75, tint: 0.008, primary: '#2d2924', highlight: '#b08d57', font: 'Instrument Sans', heading: 'Newsreader', headingKind: 'serif', weight: 500, tracking: '-0.02em', radius: 2, base: 16, control: 48, sidebar: 'light' },
  console: { name: 'Console', for: 'Tools used all day: operations, support, developers', feel: 'Fast, dense, no decoration', hue: 265, tint: 0.01, primary: '#3a63f3', highlight: '#e3e9ff', font: 'Geist', heading: 'Geist', weight: 600, tracking: '-0.02em', radius: 6, base: 14, control: 34, sidebar: 'dark' },
  campus: { name: 'Campus', for: 'Learning, children, communities', feel: 'Bright and encouraging', hue: 255, tint: 0.012, primary: '#0b63ce', highlight: '#ffc83d', font: 'Plus Jakarta Sans', heading: 'Plus Jakarta Sans', weight: 750, tracking: '-0.028em', radius: 16, base: 16, control: 48, sidebar: 'light' },
  civic: { name: 'Civic', for: 'Public services, older people, long forms', feel: 'Plain, large, impossible to misread', hue: 245, tint: 0.006, primary: '#1a5a96', highlight: '#ffdd57', font: 'Public Sans', heading: 'Public Sans', weight: 700, tracking: '-0.015em', radius: 4, base: 18, control: 52, sidebar: 'light' },
  pulse: { name: 'Pulse', for: 'Sport, events, music, young brands', feel: 'Loud where it counts, quick everywhere', hue: 30, tint: 0.003, primary: '#d92d20', highlight: '#111111', font: 'Archivo', heading: 'Archivo', weight: 800, tracking: '-0.035em', radius: 6, base: 16, control: 48, sidebar: 'dark' },
};

function mode(t, dark) {
  const n = (L, k = 1) => lch(L, t.tint * k, t.hue); const v = {}; const D = dark;
  v.background = D ? n(0.165) : t.hue === 60 ? '#ffffff' : n(0.992, 0.4); v.foreground = D ? n(0.965, 0.5) : n(0.2, 1.4); v.card = D ? n(0.205) : '#ffffff'; v['card-foreground'] = v.foreground; v.popover = D ? n(0.225) : '#ffffff'; v['popover-foreground'] = v.foreground;
  v.muted = D ? n(0.25) : n(0.965, 0.8); v['muted-foreground'] = readable(D ? n(0.7) : n(0.52, 1.6), [v.background, v.card, v.muted], 4.6, !D);
  v.secondary = v.muted; v['secondary-foreground'] = v.foreground; v.border = D ? n(0.31) : n(0.915); v.input = readable(D ? n(0.42) : n(0.76), [v.background, v.card], 3.05, !D);
  // A brand colour keeps its hue. It only gets darker or lighter where text could not be read on it.
  const ink = lch(0.17, t.tint, t.hue); const on = (c) => (contrast(c, '#ffffff') >= 4.5 ? '#ffffff' : contrast(c, ink) >= 4.5 ? ink : null);
  const [L, C, H] = toLch(t.primary); let p = t.primary; if (D && L < 0.62) p = C < 0.03 ? n(0.94, 0.5) : lch(0.7, Math.min(C * 1.25, 0.17), H); if (!on(p)) p = readable(p, ['#ffffff'], 4.55, true);
  const [pl] = toLch(p); v.primary = p; v['primary-foreground'] = on(p); let h = lch(pl + (D ? 0.05 : pl < 0.3 ? 0.09 : -0.05), toLch(p)[1], toLch(p)[2]); if (contrast(h, on(p)) < 4.5) h = lch(pl + (on(p) === '#ffffff' ? -0.05 : 0.05), toLch(p)[1], toLch(p)[2]); v['primary-hover'] = h;
  v['primary-soft'] = C < 0.03 ? v.muted : D ? lch(0.29, Math.min(C, 0.06), H) : lch(0.957, Math.min(C, 0.02), H); v['primary-text'] = readable(p, [v.background, v.card, v.muted, v['primary-soft']], 4.6, !D); v.ring = v['primary-text'];
  v.accent = v['primary-soft']; v['accent-foreground'] = v['primary-text'];
  const [hl, hc, hh] = toLch(t.highlight); const x = D && hl > 0.92 ? lch(0.34, Math.max(hc, 0.05), hh) : D && hl < 0.3 ? n(0.94, 0.5) : t.highlight; v.highlight = on(x) ? x : readable(x, ['#ffffff'], 4.55, true); v['highlight-foreground'] = on(v.highlight);
  for (const [k, hue, c] of [['destructive', 27, 0.2], ['success', 153, 0.13], ['warning', 62, 0.13], ['info', 248, 0.14]]) { v[`${k}-soft`] = D ? lch(0.28, 0.05, hue) : lch(0.96, 0.025, hue); v[k] = readable(lch(D ? 0.72 : 0.55, c, hue), [v.background, v.card, v[`${k}-soft`]], 4.6, !D); v[`${k}-foreground`] = on(v[k]) ?? '#ffffff'; }
  CHART[D ? 'dark' : 'light'].forEach((c, i) => { v[`chart-${i + 1}`] = c; });
  const deep = t.sidebar === 'dark'; const s = deep ? lch(D ? 0.14 : 0.24, Math.min(Math.max(C, 0.02), 0.05), C < 0.03 ? t.hue : H) : D ? n(0.185) : n(0.978, 0.8);
  v.sidebar = s; v['sidebar-foreground'] = readable(deep || D ? n(0.82) : n(0.42, 1.4), [s], 4.8, !(deep || D)); v['sidebar-accent'] = deep ? lch(D ? 0.24 : 0.33, Math.min(Math.max(C, 0.02), 0.055), C < 0.03 ? t.hue : H) : D ? n(0.27) : n(0.935); v['sidebar-accent-foreground'] = deep || D ? '#ffffff' : v.foreground; v['sidebar-primary'] = v.primary; v['sidebar-primary-foreground'] = v['primary-foreground']; v['sidebar-border'] = deep ? v['sidebar-accent'] : v.border;
  return v;
}

const SIZES = { xs: 0.75, sm: 0.875, base: 1, lg: 1.125, xl: 1.25, '2xl': 1.5, '3xl': 1.875, '4xl': 2.375, '5xl': 3, '6xl': 3.75 };
export function makeTheme(id, own = {}) {
  const base = THEMES[id]; if (!base) throw new Error(`there is no theme "${id}". Choose from: ${Object.keys(THEMES).join(', ')}`);
  for (const k of ['primary', 'highlight']) if (own[k] && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(own[k])) throw new Error(`${k} must look like #1f5b43`);
  if (own.radius !== undefined && !(own.radius >= 0 && own.radius <= 24)) throw new Error('radius is a number of pixels from 0 to 24');
  const t = { ...base, ...Object.fromEntries(Object.entries(own).filter(([, v]) => v !== undefined)) };
  // A client's own colour also tints the greys a little, so the two belong together.
  if (own.primary) { const [, c, h] = toLch(own.primary); if (c > 0.03) t.hue = h; }
  if (own.primary && !own.highlight) t.highlight = lch(0.94, 0.035, toLch(own.primary)[2]);
  return { id, ...t, light: mode(t, false), dark: mode(t, true) };
}
const px = (n) => `${+(n / 16).toFixed(4)}rem`;
const face = (t, own, kind = 'sans') => `"${own}", ${FACE[kind]}`;
export const fontsUrl = (t) => { const w = [400, 500, 600, 700, 800].join(';'); const one = (f) => `family=${f.replace(/ /g, '+')}:wght@${w}`; return `https://fonts.googleapis.com/css2?${[...new Set([t.font, t.heading, 'Geist Mono'])].map(one).join('&')}&display=swap`; };
const shape = (t) => ({
  radius: px(t.radius), 'font-sans': face(t, t.font), 'font-heading': face(t, t.heading, t.headingKind), 'font-mono': `"Geist Mono", ${FACE.mono}`, 'heading-weight': t.weight, 'heading-tracking': t.tracking, 'body-size': px(t.base), control: px(t.control),
  ...Object.fromEntries(Object.entries(SIZES).map(([k, v]) => [`text-${k}`, `${v}rem`])), 'shadow-sm': '0 1px 2px rgb(15 18 25 / 0.06)', 'shadow-md': '0 1px 2px rgb(15 18 25 / 0.05), 0 6px 16px -4px rgb(15 18 25 / 0.09)', 'shadow-lg': '0 2px 6px rgb(15 18 25 / 0.06), 0 24px 48px -12px rgb(15 18 25 / 0.2)',
});
const lines = (o) => Object.entries(o).map(([k, v]) => `  --${k}: ${v};`).join('\n');
export const tokensCss = (t) => `/* ${t.name}${THEMES[t.id].primary === t.primary ? '' : ', in the brand colour'}. Made by "design.mjs theme"; change it there, not here. */\n@import url("${fontsUrl(t)}");\n\n:root {\n  color-scheme: light;\n${lines({ ...t.light, ...shape(t) })}\n}\n\n.dark {\n  color-scheme: dark;\n${lines({ ...t.dark, 'shadow-sm': 'none', 'shadow-md': '0 8px 20px -6px rgb(0 0 0 / 0.5)', 'shadow-lg': '0 24px 48px -12px rgb(0 0 0 / 0.7)' })}\n}\n`;

// The same theme as the files a product needs.
export function productFiles(css) {
  const block = (sel) => css.match(new RegExp(`(?:^|\\n)${sel.replace('.', '\\.')} \\{([\\s\\S]*?)\\n\\}`))?.[1] ?? ''; const vars = (b) => Object.fromEntries([...b.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]])); const a = vars(block(':root')); const d = vars(block('.dark'));
  const colours = Object.keys(a).filter((k) => /^#/.test(a[k])); const imports = css.match(/@import[^\n]+\n/)?.[0] ?? '';
  const inline = [...colours.map((k) => `  --color-${k}: var(--${k});`), '  --radius-sm: calc(var(--radius) - 4px);', '  --radius-md: calc(var(--radius) - 2px);', '  --radius-lg: var(--radius);', '  --radius-xl: calc(var(--radius) + 4px);', ...['sans', 'heading', 'mono'].map((k) => `  --font-${k}: var(--font-${k});`)].join('\n').replace(/--font-(\w+): var\(--font-\w+\);/g, (_, k) => `--font-${k}: ${a[`font-${k}`]};`);
  const globals = `/* The approved theme, for Tailwind CSS 4 and shadcn/ui. Load the fonts with the framework's own loader when it has one. */\n${imports}@import "tailwindcss";\n\n@custom-variant dark (&:is(.dark *));\n\n:root {${block(':root')}\n}\n\n.dark {${block('.dark')}\n}\n\n@theme inline {\n${inline}\n}\n\n@layer base {\n  * { @apply border-border outline-ring/50; }\n  body { @apply bg-background text-foreground font-sans antialiased; font-size: var(--body-size); }\n  h1, h2, h3 { font-family: var(--font-heading); font-weight: var(--heading-weight); letter-spacing: var(--heading-tracking); text-wrap: balance; }\n}\n`;
  const group = (o) => Object.fromEntries(colours.map((k) => [k, { $value: o[k] ?? a[k] }])); const rem = (k) => ({ $value: a[k] });
  const json = { $description: 'The approved design tokens (W3C format), for apps that do not use CSS, such as Flutter, Swift or React Native', color: { $type: 'color', light: group(a), dark: group(d) }, dimension: { $type: 'dimension', ...Object.fromEntries(Object.keys(a).filter((k) => /^(radius|control|body-size|text-)/.test(k)).map((k) => [k, rem(k)])) }, fontFamily: { $type: 'fontFamily', ...Object.fromEntries(['sans', 'heading', 'mono'].map((k) => [k, { $value: (a[`font-${k}`] ?? '').split(',').map((x) => x.trim().replace(/"/g, '')) }])) } };
  return { 'globals.css': globals, 'tokens.json': `${JSON.stringify(json, null, 2)}\n` };
}

const words = (n) => n.replace(/-/g, ' ');
// One page that shows a whole theme: type, colours and the parts people touch.
export function themeSheet(title, css) {
  const font = (k) => css.match(new RegExp(`--font-${k}:\\s*"([^"]+)"`))?.[1] ?? 'system'; const colour = (k) => css.match(new RegExp(`--${k}:\\s*(#[0-9a-f]+)`))?.[1];
  const sw = (k) => (colour(k) ? `<div class="stack" style="--gap:.35rem"><span style="display:block;height:2.75rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--${k})"></span><span class="xs muted">${words(k)}</span></div>` : '');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="kit.css"></head><body data-no-main><div class="stack" style="--gap:1.4rem;padding:1.75rem">
<div class="row between"><div><p class="muted small">Titles: ${font('heading')}. Text: ${font('sans')}</p><h1 class="section-title">Clear words, easy to read</h1></div><span class="display" aria-hidden="true">Aa</span></div>
<div class="grid" style="--min:5.4rem;--gap:.7rem">${['primary', 'primary-soft', 'highlight', 'foreground', 'muted', 'success', 'warning', 'destructive'].map(sw).join('')}</div>
<div class="row"><button class="btn"><i data-icon="calendar-check"></i>Main action</button><button class="btn outline">Second action</button><button class="btn ghost">Quiet</button><button class="btn" aria-busy="true">Saving</button><button class="btn" disabled>Not now</button></div>
<div class="grid" style="--min:17rem;--gap:1.25rem"><div class="stack"><div class="field"><label for="a">Email</label><input class="input" id="a" value="asha@example.com"></div><div class="field"><label for="b">Phone</label><input class="input" id="b" value="98250 1234" aria-invalid="true"><p class="error"><i data-icon="circle-alert"></i>One number is missing</p></div><label class="check"><input type="checkbox" checked><span>Send me a reminder</span></label></div>
<div class="card"><div class="card-head"><h2>Orders</h2><span class="badge primary">12 new</span></div><div class="list"><div><span class="avatar">AP</span><span class="grow"><span class="strong">Asha Patel</span><br><span class="small muted">Today, 11:30</span></span><span class="badge success dot">Paid</span></div><div><span class="avatar">RK</span><span class="grow"><span class="strong">Ravi Kumar</span><br><span class="small muted">Yesterday, 16:00</span></span><span class="badge warning dot">Waiting</span></div></div></div></div>
<div class="grid" style="--min:17rem;--gap:1.25rem"><p class="alert success"><i data-icon="circle-check"></i><span>Your changes are saved.</span></p><p class="alert danger"><i data-icon="triangle-alert"></i><span>The payment did not go through.</span></p></div>
</div><script src="kit.js"></script></body></html>\n`;
}
