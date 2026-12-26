// A small HTML reader: enough to see a page the way a crawler without JavaScript sees it. No dependencies.
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
const RAW = new Set(['script', 'style', 'textarea', 'title', 'template', 'noscript', 'svg']);
const BLOCK = new Set('address article aside blockquote body dd details div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section summary table tbody td tfoot th thead tr ul'.split(' '));
const CLOSES_P = new Set('address article aside blockquote details div dl fieldset figure footer form h1 h2 h3 h4 h5 h6 header hr main nav ol p pre section table ul'.split(' '));
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', copy: '©', reg: '®', trade: '™', rarr: '→', middot: '·', bull: '•', times: '×', eacute: 'é', pound: '£', euro: '€', deg: '°' };

export const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
  if (e[0] !== '#') return NAMED[e] ?? NAMED[e.toLowerCase()] ?? all;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  try { return String.fromCodePoint(n); } catch { return all; }
});
export const squash = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

function attributes(s) {
  const out = {};
  for (const m of s.matchAll(/([^\s=/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) out[m[1].toLowerCase()] ??= decode(m[2] ?? m[3] ?? m[4] ?? '');
  return out;
}

export function parse(html) {
  const root = { tag: '#root', attrs: {}, kids: [], parent: null };
  let at = root; // real pages nest a few dozen levels; a broken one may not overflow the stack
  let i = 0;
  const text = (s) => { if (s) at.kids.push({ text: decode(s) }); };
  const up = (tag) => { for (let n = at; n && n !== root; n = n.parent) if (n.tag === tag) { at = n.parent; return; } };
  const open = (tags, stop) => { for (let n = at; n && n !== root && !stop.includes(n.tag); n = n.parent) if (tags.includes(n.tag)) { at = n.parent; return; } };
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { text(html.slice(i)); break; }
    text(html.slice(i, lt));
    if (html.startsWith('<!--', lt)) { const e = html.indexOf('-->', lt + 4); i = e < 0 ? html.length : e + 3; continue; }
    const next = html[lt + 1] ?? '';
    if (next === '!' || next === '?') { const e = html.indexOf('>', lt); i = e < 0 ? html.length : e + 1; continue; }
    if (next === '/') {
      const e = html.indexOf('>', lt); const tag = html.slice(lt + 2, e < 0 ? undefined : e).trim().toLowerCase();
      up(tag); i = e < 0 ? html.length : e + 1; continue;
    }
    if (!/[a-z]/i.test(next)) { text('<'); i = lt + 1; continue; }
    let e = lt + 1; let quote = '';
    for (; e < html.length; e++) { const c = html[e]; if (quote) { if (c === quote) quote = ''; } else if ((c === '"' || c === "'") && html[e - 1] === '=') quote = c; else if (c === '>') break; }
    const body = html.slice(lt + 1, e);
    const tag = body.match(/^[^\s/>]+/)[0].toLowerCase();
    if (CLOSES_P.has(tag)) open(['p'], ['td', 'th', 'li', 'div', 'section', 'article', 'main']);
    if (tag === 'li') open(['li'], ['ul', 'ol']);
    if (tag === 'tr') open(['tr'], ['table']);
    if (tag === 'td' || tag === 'th') open(['td', 'th'], ['tr']);
    if (tag === 'dt' || tag === 'dd') open(['dt', 'dd'], ['dl']);
    if (tag === 'option') open(['option'], ['select']);
    const node = { tag, attrs: attributes(body.slice(tag.length)), kids: [], parent: at };
    node.deep = (at.deep ?? 0) + 1;
    at.kids.push(node);
    i = e + 1;
    if (RAW.has(tag) && !body.endsWith('/')) {
      const close = new RegExp(`</${tag}[\\s>]`, 'gi'); close.lastIndex = i;
      const m = close.exec(html); const end = m ? m.index : html.length;
      node.raw = html.slice(i, end); const gt = html.indexOf('>', end); i = !m || gt < 0 ? html.length : gt + 1;
    } else if (!VOID.has(tag) && !body.endsWith('/') && node.deep < 400) at = node;
  }
  return root;
}

export function find(node, test, out = []) {
  const ok = typeof test === 'string' ? (n) => n.tag === test : test;
  for (const k of node.kids ?? []) if (k.tag) { if (ok(k)) out.push(k); find(k, ok, out); }
  return out;
}
const hidden = (n) => 'hidden' in n.attrs || n.attrs['aria-hidden'] === 'true' || /display:\s*none/i.test(n.attrs.style ?? '');
export function textOf(node, skip = () => false) {
  if (node.text !== undefined) return node.text;
  if (node.raw !== undefined) return '';
  if (node.tag === 'br') return '\n';
  if (hidden(node) || skip(node)) return '';
  const inner = node.kids.map((k) => textOf(k, skip)).join('');
  return BLOCK.has(node.tag) ? `\n${inner}\n` : inner;
}

// Words, also for scripts written without spaces.
const cutter = new Intl.Segmenter(undefined, { granularity: 'word' });
export const words = (s) => { let n = 0; for (const w of cutter.segment(s)) if (w.isWordLike) n++; return n; };

const inside = (n, tags) => { for (let p = n.parent; p; p = p.parent) if (tags.includes(p.tag)) return true; return false; };
const unseen = (n) => { for (let p = n; p; p = p.parent) if (p.attrs && hidden(p)) return true; return false; };
const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?'; const DAY = '\\d{1,2}(?:st|nd|rd|th)?';
// A full date somebody can read: 6 Feb 2015, February 6th, 2015, 2015-02-06, 6.2.2015.
const DATE = new RegExp(`\\b(?:${DAY},?\\s+${MONTH},?\\s+|${MONTH}\\s+${DAY},?\\s+)(?:19|20)\\d\\d\\b|\\b20\\d\\d-[01]\\d-[0-3]\\d\\b|\\b\\d{1,2}[./]\\d{1,2}[./]20\\d\\d\\b`, 'i');
const FURNITURE = (n) => ['nav', 'footer', 'aside', 'form', 'button', 'dialog'].includes(n.tag) || (n.tag === 'header' && !inside(n, ['main', 'article'])) || ['navigation', 'banner', 'contentinfo', 'search'].includes(n.attrs?.role);

// Everything the checks need from one page.
export function readPage(url, html) {
  const root = parse(html);
  const one = (t) => find(root, t)[0];
  const meta = {};
  for (const m of find(root, 'meta')) { const k = (m.attrs.name ?? m.attrs.property ?? '').toLowerCase(); if (k) meta[k] ??= m.attrs.content ?? ''; }
  const links = find(root, 'link').map((l) => l.attrs);
  const rel = (r) => links.find((l) => (l.rel ?? '').toLowerCase().split(/\s+/).includes(r))?.href;
  const main = one('main') ?? find(root, (n) => n.attrs.role === 'main')[0] ?? (find(root, 'article').length === 1 ? one('article') : null) ?? one('body') ?? root;
  const text = textOf(main, FURNITURE).split('\n').map(squash).filter(Boolean).join('\n');

  const blocks = [];
  const visit = (n) => {
    if (!n.tag || n.raw !== undefined || hidden(n) || FURNITURE(n)) return;
    const h = n.tag.match(/^h([1-6])$/);
    if (h || ['p', 'li', 'blockquote', 'dt', 'dd', 'table', 'summary', 'pre', 'figcaption'].includes(n.tag)) {
      const t = squash(textOf(n));
      if (t) blocks.push({ kind: h ? 'h' : n.tag, level: h ? Number(h[1]) : undefined, text: t, words: words(t) });
      return;
    }
    // Text directly in a div counts as a paragraph: many sites write it that way.
    const own = squash(n.kids.filter((k) => k.text !== undefined || !BLOCK.has(k.tag)).map((k) => textOf(k)).join(''));
    if (own && ['div', 'section', 'article', 'main', 'td', 'body'].includes(n.tag) && words(own) >= 5) blocks.push({ kind: 'p', text: own, words: words(own) });
    n.kids.forEach(visit);
  };
  visit(main);

  const base = (() => { try { return new URL(one('base')?.attrs.href ?? url, url).href; } catch { return url; } })();
  const abs = (h) => { try { const u = new URL(h, base); return /^(https?|file):$/.test(u.protocol) ? u.href : null; } catch { return null; } };
  const schema = []; const schemaErrors = [];
  for (const s of find(root, 'script')) {
    if (!/ld\+json/i.test(s.attrs.type ?? '')) continue;
    try { collect(JSON.parse(s.raw), schema); } catch (e) { schemaErrors.push(e.message); }
  }
  return {
    url,
    title: squash(decode(one('title')?.raw ?? '')),
    lang: one('html')?.attrs.lang ?? '',
    description: squash(meta.description), meta, robots: [meta.robots, meta.googlebot].filter(Boolean).join(',').toLowerCase(),
    canonical: rel('canonical') ? abs(rel('canonical')) : null, icon: Boolean(rel('icon') ?? rel('shortcut')),
    viewport: meta.viewport ?? '',
    headings: find(root, (n) => /^h[1-6]$/.test(n.tag) && !hidden(n)).map((n) => ({ level: Number(n.tag[1]), text: squash(textOf(n)) })),
    images: find(root, 'img').map((n) => ({ src: n.attrs.src ?? '', alt: n.attrs.alt, sized: Boolean((n.attrs.width && n.attrs.height) || /aspect-ratio|height/.test(n.attrs.style ?? '')), decorative: n.attrs.role === 'presentation' || inside(n, ['button']) && !n.attrs.alt })),
    links: find(root, 'a').filter((n) => n.attrs.href && !unseen(n)).map((n) => ({ href: abs(n.attrs.href), text: squash(textOf(n)) || n.attrs['aria-label'] || squash(find(n, 'img').map((x) => x.attrs.alt ?? '').join(' ')) || squash(find(n, (x) => x.tag === 'svg' || x.attrs['aria-label']).map((x) => x.attrs['aria-label'] ?? decode(x.raw?.match(/<title[^>]*>([^<]*)/i)?.[1] ?? '')).join(' ')) || squash(n.attrs.title), inMain: !FURNITURE(n) && !inside(n, ['nav', 'footer', 'aside']) })).filter((l) => l.href),
    reach: find(root, 'a').some((n) => /^(?:mailto|tel|sms):/i.test(n.attrs.href ?? '')),
    schema, schemaErrors, blocks, text, words: words(text),
    dated: Boolean(meta['article:published_time'] || meta['article:modified_time'] || find(root, 'time').length || schema.some((s) => s.datePublished || s.dateModified)) || /\b(updated|published|last reviewed)\b.{0,20}\b(19|20)\d\d\b/i.test(squash(textOf(root))) || DATE.test(squash(textOf(root))),
    authored: Boolean(meta.author || schema.some((s) => s.author) || find(root, (n) => /author/.test(n.attrs.rel ?? '') || n.attrs.itemprop === 'author').length || /\b(written|reviewed) by\s+\p{Lu}/u.test(text) || /^by\s+\p{Lu}\p{L}+\s+\p{Lu}/mu.test(text)),
    scripts: find(root, 'script').filter((s) => /^(|module|(text|application)\/(java|ecma)script)$/i.test((s.attrs.type ?? '').trim())).length, // those that run, not data such as JSON-LD
    bytes: Buffer.byteLength(html),
  };
}

function collect(x, out) {
  if (Array.isArray(x)) return x.forEach((y) => collect(y, out));
  if (!x || typeof x !== 'object') return;
  if (x['@type']) out.push(x);
  for (const v of Object.values(x)) if (v && typeof v === 'object') collect(v, out);
}
export const types = (s) => [s['@type']].flat().filter((t) => typeof t === 'string').map((t) => t.replace(/^https?:\/\/schema\.org\//, ''));

// Drafts in Markdown are checked too.
export function fromMarkdown(md) {
  const inline = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, '<img alt="$1" src="$2">').replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, '<a href="$2">$1</a>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
  const front = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const head = Object.fromEntries((front?.[1] ?? '').split(/\r?\n/).map((l) => l.match(/^(\w+):\s*["']?(.*?)["']?$/)).filter(Boolean).map((m) => [m[1].toLowerCase(), m[2]]));
  const out = md.slice(front?.[0].length ?? 0).replace(/^```[\s\S]*?^```/gm, '').split(/\r?\n\s*\r?\n/).map((b) => b.trim()).filter(Boolean).flatMap((b) => {
    const h = b.match(/^(#{1,6})\s+(.+?)#*(?:\r?\n([\s\S]*))?$/);
    if (h) return [`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`, h[3] ? `<p>${inline(h[3])}</p>` : ''];
    if (/^\|.*\|/.test(b)) return `<table>${b.split('\n').filter((r) => !/^\|[\s:|-]+\|$/.test(r.trim())).map((r) => `<tr>${r.trim().replace(/^\||\|$/g, '').split('|').map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</table>`;
    if (/^([-*+]|\d+[.)])\s/.test(b)) return `<ul>${b.split(/\r?\n(?=\s*(?:[-*+]|\d+[.)])\s)/).map((l) => `<li>${inline(l.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, ''))}</li>`).join('')}</ul>`;
    if (b.startsWith('>')) return `<blockquote>${inline(b.replace(/^>\s?/gm, ''))}</blockquote>`;
    return `<p>${inline(b)}</p>`;
  }).join('\n');
  return `<html lang="${head.lang ?? ''}"><head><title>${inline(head.title ?? '')}</title><meta name="description" content="${(head.description ?? '').replace(/"/g, '&quot;')}">${head.author ? `<meta name="author" content="${head.author}">` : ''}${head.date ? `<meta name="article:published_time" content="${head.date}">` : ''}</head><body><main>${out}</main></body></html>`;
}
