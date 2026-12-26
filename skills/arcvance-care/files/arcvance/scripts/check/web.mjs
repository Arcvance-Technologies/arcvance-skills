// What the checks share: small helpers, reading a site, and how it behaves in a real browser.
import { crawl, get, isLocal } from '../visibility/crawl.mjs';

export const some = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const kit = {
  c: (id, area, weight, label, why, doc = null, must = false) => ({ id, area, weight, label, why, doc, must }),
  res: (status, found, bad = []) => ({ status, found, bad }), na: (why) => ({ status: 'na', found: why, bad: [] }), some,
};
export const short = (u) => { try { const x = new URL(u); return x.protocol.startsWith('http') ? (x.pathname + x.search).replace(/^\/$/, 'the home page') : u.split('/').pop(); } catch { return u; } };

// One page of each kind says more than twenty articles made from one mould.
export function pick(pages, n) {
  const kind = (u) => { const p = new URL(u).pathname.split('/').filter(Boolean); return p.length < 2 ? u : `${p.length}:${p.slice(0, -1).join('/')}`; };
  const first = []; const rest = []; const seen = new Set(); for (const u of pages) { const k = kind(u); (seen.has(k) ? rest : first).push(u); seen.add(k); } return [...first, ...rest].slice(0, n);
}

// Largest paint, size and script errors, on an ordinary phone and line. The middle one of three tries.
export async function lab(view, url, tries = 3) {
  const runs = [];
  for (let i = 0; i < tries; i++) {
    const p = await view.page({ width: 390, height: 844, phone: true, slow: true });
    try {
      await p.goto(url, { before: () => { window.__lcp = 0; window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } });
      const m = await p.evaluate(() => ({ lcp: window.__lcp, cls: window.__cls })); runs.push({ ...m, bytes: p.requests.reduce((a, r) => a + (r.bytes || 0), 0), files: p.requests.length });
    } finally { await p.close(); }
  }
  const mid = (k) => runs.map((r) => r[k]).sort((a, b) => a - b)[Math.floor(runs.length / 2)]; return { lcp: mid('lcp'), cls: mid('cls'), bytes: mid('bytes'), files: mid('files'), tries };
}

// Errors a visitor's browser meets. What other companies' scripts do is told apart: it is often only blocked here.
export async function behave(view, pages, host) {
  const bad = []; const others = new Set(); const p = await view.page({ width: 390, height: 844, phone: true }); const wide = []; const own = (u) => { try { return new URL(u).host.replace(/^www\./, '') === host.replace(/^www\./, ''); } catch { return false; } };
  for (const u of pages) {
    try { await p.goto(u); } catch (e) { bad.push(`${short(u)}: ${e.message}`); continue; }
    for (const e of p.errors) bad.push(`${short(u)}: ${e.text}`);
    for (const r of p.requests) if (r.failed || r.status >= 400) { if (own(r.url)) bad.push(`${short(u)}: ${short(r.url)} ${r.status >= 400 ? `answers ${r.status}` : 'does not load'}`); else others.add(new URL(r.url).host); }
    const w = await p.evaluate(() => (['hidden', 'clip'].includes(getComputedStyle(document.documentElement).overflowX) ? 0 : document.documentElement.scrollWidth)); if (w > 395) wide.push(`${short(u)} is ${w} pixels wide on a 390 pixel phone`);
  }
  await p.close(); return { errors: [...new Set(bad)], others: [...others], wide };
}

export async function read(target, { pages = 20, log }) { const c = await crawl(target, { pages, log }); return c; }
export const brokenIn = (c) => { const from = (u) => c.pages.find((p) => p.links.some((l) => l.href.split('#')[0] === u))?.url; const bad = []; for (const [u, s] of Object.entries(c.known)) if (s !== 200 && (s >= 400 || s === 0) && ![401, 403, 429].includes(s)) bad.push(`${short(u)} answers ${s || 'nothing'}${from(u) ? `, linked from ${short(from(u))}` : ''}`); return bad; };
export async function outside(c, max = 40) {
  const urls = [...new Set(c.pages.flatMap((p) => p.links.map((l) => l.href)).filter((u) => /^https?:/.test(u) && new URL(u).host !== c.host).map((u) => u.split('#')[0]))]; const bad = []; let asked = 0; const q = urls.slice(0, max);
  await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) { const u = q.shift(); let r = await get(u, { method: 'HEAD' }); if (![404, 410].includes(r.status) && r.status !== 0) { asked++; continue; } r = await get(u); if ([404, 410].includes(r.status)) bad.push(`${u} answers ${r.status}`); else if (r.status) asked++; } })); return { bad, asked: asked + bad.length, total: urls.length };
}
export { get, isLocal };
