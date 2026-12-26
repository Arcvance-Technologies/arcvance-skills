// Reads a site politely: same site only, few pages, two at a time, and it obeys robots.txt.
import { execFile, spawnSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readPage, fromMarkdown, decode } from './html.mjs';

const AGENT = 'ArcvanceAudit/1.0 (+https://skills.arcvance.in)';
const MAX = 3_000_000;
export const isLocal = (h) => /^(localhost|127\.|\[?::1|0\.0\.0\.0)/.test(h) || h.endsWith('.local');

// sitemap.xml.gz arrives packed.
const unpacked = (b) => { if (b[0] !== 0x1f || b[1] !== 0x8b) return b; try { return gunzipSync(b, { maxOutputLength: MAX * 10 }); } catch { return b; } };

// A firewall's "are you human?" page. It says nothing about the site, so it must never be rated.
export const wall = (r, p) => r.headers['cf-mitigated'] === 'challenge' || (p.words < 80 && /^(client challenge|just a moment|attention required|access denied|(please )?verify (you are|that you)|one more step|security (check|checkpoint)|robot check|are you (a robot|human)|checking your browser|pardon our interruption|human verification|ddos-guard|vercel security checkpoint|bot verification)/i.test(p.title));
const REFUSED = [401, 403, 429]; // asked to sign in, or not let in: that is no broken page
// Read last: nobody searches for them.
const LATE = /\/(log-?in|sign-?in|sign-?up|sign-?out|log-?out|register|cart|basket|checkout|account|my-account|password|search)(\/|\.\w+$|$)/i;

export async function get(url, { method = 'GET', hops = 5, headers = {} } = {}) {
  const chain = []; let at = url; const start = Date.now();
  for (let i = 0; i <= hops; i++) {
    const t = Date.now();
    let r;
    try { r = await fetch(at, { method, redirect: 'manual', headers: { 'user-agent': AGENT, accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', ...headers }, signal: AbortSignal.timeout(15000) }); }
    catch (e) { return { url: at, status: 0, error: e.cause?.code ?? e.name ?? 'failed', chain, headers: {}, body: '' }; }
    const h = Object.fromEntries(r.headers);
    if (r.status >= 300 && r.status < 400 && h.location) {
      chain.push({ from: at, status: r.status });
      await r.body?.cancel().catch(() => {});
      try { at = new URL(h.location, at).href; } catch { return { url: at, status: r.status, error: 'bad redirect', chain, headers: h, body: '' }; }
      continue;
    }
    const first = Date.now() - t;
    let body = '';
    if (method === 'GET') {
      try {
        const parts = []; let size = 0;
        for await (const c of r.body ?? []) { parts.push(c); size += c.length; if (size > MAX) break; }
        body = new TextDecoder(h['content-type']?.match(/charset=([\w-]+)/i)?.[1] ?? 'utf-8').decode(unpacked(Buffer.concat(parts)));
      } catch (e) { return { url: at, status: r.status, error: e.name, chain, headers: h, body: '' }; }
    }
    return { url: at, status: r.status, chain, headers: h, body, first, total: Date.now() - start };
  }
  return { url: at, status: 0, error: 'too many redirects', chain, headers: {}, body: '' };
}

// robots.txt: the group that names the bot, else "*"; the longest matching rule wins, and Allow wins a tie.
export function robots(text) {
  const groups = []; let g = null; let naming = false; const sitemaps = [];
  for (const raw of (text ?? '').split(/\r?\n/)) {
    const m = raw.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);
    if (!m) continue;
    const [key, value] = [m[1].toLowerCase(), m[2]];
    if (key === 'sitemap') { sitemaps.push(value); continue; }
    if (key === 'user-agent') { if (!naming) groups.push(g = { agents: [], rules: [] }); g.agents.push(value.toLowerCase()); naming = true; continue; }
    naming = false;
    if (g && (key === 'allow' || key === 'disallow') && value) g.rules.push({ allow: key === 'allow', path: value });
  }
  const match = (rule, p) => new RegExp(`^${rule.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*').replace(/\\\$$/, '$')}`).test(p);
  const pick = (bot) => { const own = groups.filter((x) => x.agents.includes(bot.toLowerCase())); return own.length ? own : groups.filter((x) => x.agents.includes('*')); };
  return {
    sitemaps,
    named: (bot) => groups.some((x) => x.agents.includes(bot.toLowerCase())),
    allows(bot, url) {
      let p; try { const u = new URL(url); p = u.pathname + u.search; } catch { p = url; }
      let best = null;
      for (const r of pick(bot).flatMap((x) => x.rules)) if (match(r.path, p) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
      return !best || best.allow;
    },
  };
}

const plain = (u) => { const x = new URL(u); x.hash = ''; for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/.test(k)) x.searchParams.delete(k); return x.href; };
const FILES = /\.(pdf|jpe?g|png|webp|gif|svg|ico|css|js|mjs|zip|mp4|webm|mp3|woff2?|xml|json|txt|docx?|xlsx?)$/i;

async function sitemap(urls, host) {
  const pages = []; const seen = new Set(); const files = []; const queue = [...urls];
  while (queue.length && files.length < 10) {
    const u = queue.shift(); if (seen.has(u)) continue; seen.add(u);
    const r = await get(u); const lines = r.body.trim().split(/\s*\n\s*/); const xml = /<(urlset|sitemapindex)[\s>]/.test(r.body);
    if (r.body.length > MAX) lines.pop(); // cut in the middle
    const plainText = !xml && r.status === 200 && lines.every((l) => /^https?:\/\/\S+$/.test(l)); // Google also takes a text file, one address per line
    const ok = r.status === 200 && (xml || plainText);
    files.push({ url: u, status: r.status, ok });
    if (!ok) continue;
    const locs = plainText ? lines : [...r.body.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]]+?)\s*(?:\]\]>)?\s*<\/loc>/g)].map((m) => decode(m[1]));
    if (/<sitemapindex/.test(r.body)) queue.push(...locs.slice(0, 10));
    else for (const l of locs) { try { if (new URL(l).host === host) pages.push(plain(l)); } catch { /* not an address */ } }
  }
  return { files, pages: [...new Set(pages)], dated: false };
}

async function pool(items, n, work) { const q = [...items]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await work(q.shift()); })); }

export async function crawl(target, { pages: limit = 20, log = () => {} } = {}) {
  const first = await get(/^https?:/.test(target) ? target : `https://${target}`);
  if (!first.status) throw new Error(`${target} could not be opened (${first.error}). Check the address, your connection, or a proxy.`);
  if (first.status >= 400) throw new Error(`${first.url} answers with error ${first.status}. If the site blocks unknown visitors, run it on your computer and check the localhost address.`);
  const atHome = readPage(first.url, first.body);
  if (wall(first, atHome)) throw new Error(`${first.url} answers with a bot check (“${atHome.title}”) instead of its page, so there is nothing to rate. AI crawlers may meet the same wall: look at the bot settings of your firewall or CDN. To rate the pages, run the site on your computer and give the localhost address.`);
  const home = new URL(first.url); const origin = home.origin; const local = isLocal(home.hostname);
  const [rob, llms, lost] = await Promise.all([get(`${origin}/robots.txt`), get(`${origin}/llms.txt`), get(`${origin}/arcvance-check-${Date.now().toString(36)}`)]);
  const robotsOk = rob.status === 200 && !/^\s*</.test(rob.body);
  const rules = robots(robotsOk ? rob.body : '');
  const map = await sitemap(rules.sitemaps.length ? rules.sitemaps : [`${origin}/sitemap.xml`], home.host);
  const pages = []; const blocked = []; const walled = []; const failed = []; const seen = new Set(); const from = new Map();
  let queue = [plain(first.url)]; const drawn = { left: 20 };
  const add = (u, parent) => { if (seen.has(u) || queue.includes(u)) return; queue.push(u); if (parent) from.set(u, parent); };
  const start = plain(origin + '/'); if (start !== queue[0]) queue.push(start);
  const take = async (u) => {
    if (seen.has(u) || pages.length >= limit || walled.length >= 5) return; seen.add(u);
    if (!rules.allows('ArcvanceAudit', u)) { blocked.push(u); return; }
    const r = u === plain(first.url) ? first : await get(u);
    if (r.status !== 200) { failed.push({ url: u, status: r.status, error: r.error, from: from.get(u) ?? 'sitemap' }); return; }
    if (!/html/.test(r.headers['content-type'] ?? 'html') || new URL(r.url).host !== home.host) return;
    const at = plain(r.url); if (at !== u && seen.has(at) && pages.some((p) => p.url === at)) return; seen.add(at);
    let read = readPage(at, r.body); if (wall(r, read)) { walled.push(at); return; }
    if (read.words < 40 && read.scripts && drawn.left > 0) { drawn.left--; log(`opening ${at} in a browser: its HTML is almost empty`); read = await painted(read); }
    if (pages.length >= limit || pages.some((p) => p.url === at)) return; // two addresses can lead to one page while both are on their way
    const p = { ...read, asked: u, chain: r.chain, first: r.first, encoding: r.headers['content-encoding'] ?? '', headerRobots: (r.headers['x-robots-tag'] ?? '').toLowerCase(), raw: r.body.length };
    pages.push(p); log(`read ${pages.length}: ${at}`);
    for (const l of p.links) { const x = new URL(l.href); if (x.host === home.host && !FILES.test(x.pathname)) add(plain(l.href), at); }
  };
  // The first page, then what it links to, then the sitemap, then the rest. Sign-in pages and the like come last.
  const go = async () => { while (queue.length && pages.length < limit) { const now = queue.filter((u) => !LATE.test(new URL(u).pathname)); const batch = now.length ? now : queue; queue = now.length ? queue.filter((u) => !now.includes(u)) : []; await pool(batch, 2, take); } };
  const rest = queue.splice(1); await pool(queue.splice(0), 1, take); rest.forEach((u) => add(u));
  map.pages.slice(0, limit * 2).forEach((u) => add(u)); await go();
  // A site can stumble for a moment, for example while a new version goes out: ask a second time before calling a page broken.
  if (failed.length && pages.length < limit) {
    const again = failed.splice(0); await new Promise((ok) => setTimeout(ok, local ? 50 : 5000));
    for (const f of again) seen.delete(f.url);
    await pool(again.map((f) => f.url), 2, take);
    await go();
  }
  const refused = failed.filter((f) => REFUSED.includes(f.status)); const broken = failed.filter((f) => !REFUSED.includes(f.status));

  // Links inside the site that go nowhere: only the ones not read yet, and at most 60.
  const known = new Map([...pages.flatMap((p) => [[p.url, 200], [p.asked, 200]]), ...failed.map((f) => [f.url, f.status])]);
  const check = [...new Set(pages.flatMap((p) => p.links.filter((l) => new URL(l.href).host === home.host).map((l) => plain(l.href))))].filter((u) => !known.has(u) && rules.allows('ArcvanceAudit', u)).slice(0, 60);
  await pool(check, 4, async (u) => { let r = await get(u, { method: 'HEAD' }); if ([403, 405, 501, 0].includes(r.status)) r = await get(u); known.set(u, r.status); });
  const variants = local ? null : await Promise.all([`http://${home.host}/`, `https://${home.host.startsWith('www.') ? home.host.slice(4) : `www.${home.host}`}/`].map(async (u) => { const r = await get(u); return { asked: u, status: r.status, ends: r.url, error: r.error }; }));
  return {
    target, origin, host: home.host, local, first: first.url, pages, blocked, walled, refused, failed: broken, known: Object.fromEntries([...known].filter(([, st]) => !REFUSED.includes(st))),
    robots: { ok: robotsOk, status: rob.status, text: robotsOk ? rob.body.slice(0, 20000) : '' }, sitemap: map, llms: llms.status === 200 && !/^\s*</.test(llms.body),
    lost: lost.status, variants, https: home.protocol === 'https:', more: map.pages.length > limit || (pages.length >= limit && check.some((u) => !FILES.test(new URL(u).pathname))),
  };
}

// A folder of built HTML, one HTML file, or a draft in Markdown or plain text.
export function readFiles(target, { pages: limit = 20 } = {}) {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') || e.name === 'node_modules' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : /\.html?$/i.test(e.name) ? [path.join(d, e.name)] : []));
  const all = fs.statSync(target).isDirectory() ? walk(target) : [target];
  if (!all.length) throw new Error(`No .html files in ${target}. Build the site first, or start it and check the localhost address.`);
  const pages = all.slice(0, limit).map((f) => { const s = fs.readFileSync(f, 'utf8'); return { ...readPage(pathToFileURL(f).href, /\.html?$/i.test(f) ? s : fromMarkdown(s)), url: path.relative(process.cwd(), f) || f, chain: [], headerRobots: '', draft: !/\.html?$/i.test(f) }; });
  return { target, files: true, host: path.basename(path.resolve(target)), pages, blocked: [], failed: [], known: {}, more: all.length > limit };
}

// Chrome, Edge, Brave or Chromium: used to print the PDF and to see a page after its JavaScript ran.
export function browser() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const pf = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const places = process.platform === 'darwin'
    ? ['Google Chrome', 'Microsoft Edge', 'Brave Browser', 'Chromium'].flatMap((n) => [`/Applications/${n}.app/Contents/MacOS/${n}`, `${os.homedir()}/Applications/${n}.app/Contents/MacOS/${n}`])
    : process.platform === 'win32' ? pf.flatMap((d) => ['Google\\Chrome\\Application\\chrome.exe', 'Microsoft\\Edge\\Application\\msedge.exe', 'BraveSoftware\\Brave-Browser\\Application\\brave.exe'].map((x) => path.join(d, x)))
      : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser'].flatMap((n) => (process.env.PATH ?? '').split(':').concat('/usr/bin', '/snap/bin').map((d) => path.join(d, n)));
  const found = places.find((f) => fs.existsSync(f));
  if (found) return found;
  const cache = [process.env.PLAYWRIGHT_BROWSERS_PATH, path.join(os.homedir(), '.cache/ms-playwright'), path.join(os.homedir(), 'Library/Caches/ms-playwright'), path.join(process.env.LOCALAPPDATA ?? '', 'ms-playwright')].filter((d) => d && fs.existsSync(d));
  for (const d of cache) for (const v of fs.readdirSync(d).filter((n) => /^chromium-\d+$/.test(n)).sort().reverse()) for (const f of ['chrome-linux/chrome', 'chrome-linux64/chrome', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-win/chrome.exe', 'chrome-win64/chrome.exe']) if (fs.existsSync(path.join(d, v, f))) return path.join(d, v, f);
  return null;
}
const FLAGS = (dir) => ['--headless', '--disable-gpu', '--no-first-run', '--disable-extensions', `--user-data-dir=${dir}`, ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])];
export function chrome(args, { timeout = 60000 } = {}) {
  const exe = browser(); if (!exe) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arcvance-chrome-'));
  try { return spawnSync(exe, [...FLAGS(dir), ...args], { encoding: 'utf8', timeout, maxBuffer: 50_000_000 }); }
  finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); }
}
// A page whose own HTML holds almost no text, read again after its JavaScript ran, as Google does.
// `html` keeps what a crawler without JavaScript got: that is all most AI crawlers see.
export async function painted(p) {
  const exe = browser(); if (!exe) return p;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arcvance-chrome-'));
  const out = await new Promise((ok) => { execFile(exe, [...FLAGS(dir), '--virtual-time-budget=8000', '--dump-dom', p.url], { timeout: 40_000, maxBuffer: 50_000_000 }, (e, text) => ok(e ? '' : text)); });
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch { /* a left over folder in the system's temp must not cost the audit */ }
  if (!out) return p;
  const after = readPage(p.url, out); p.shown = after.words;
  return after.words >= 40 && p.words < after.words / 2 ? { ...after, scripts: p.scripts, bytes: p.bytes, shown: after.words, html: { words: p.words, title: p.title, description: p.description } } : p;
}
