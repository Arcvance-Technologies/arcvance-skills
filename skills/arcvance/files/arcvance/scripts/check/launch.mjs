// Is it ready for real people? The live address is tried; the rest needs the owner's evidence.
import fs from 'node:fs';
import { kit, short, lab, behave, brokenIn, pick, get } from './web.mjs';
import { site as doors } from '../secure/checks.mjs';

const { c, res, na, some } = kit;
export const title = 'Launch'; export const goal = 'Whether the product is ready for real people, and what to do when something goes wrong.';
export const AREAS = { address: 'Address', pages: 'What visitors see', safe: 'Safety', back: 'When something goes wrong' };
export const CHECKS = [
  c('https', 'address', 8, 'Always https, always one address', 'Two addresses are two sites to a search engine, and one without https is marked as not safe.', null, true),
  c('open', 'address', 7, 'Search engines may find it', 'Test versions are hidden on purpose, and that setting is often forgotten.'),
  c('lost', 'address', 4, 'A wrong address says so', 'Otherwise broken links are never noticed.'),
  c('broken', 'pages', 8, 'No broken links', 'The first visitors decide in seconds.', null, true),
  c('errors', 'pages', 8, 'No errors in the browser', 'They are often a button that does nothing.', null, true),
  c('phone', 'pages', 7, 'It fits a phone', 'Most first visits come from one.'),
  c('leftovers', 'pages', 8, 'No test texts or test addresses are left', 'Lorem ipsum, localhost and example.com show that nobody looked.', null, true),
  c('speed', 'pages', 5, 'It shows itself within 2.5 seconds on a phone', 'Slow pages lose visitors.', 'https://web.dev/articles/lcp'),
  c('card', 'pages', 3, 'It looks right in a tab and when shared', 'A link in a chat without picture and title looks like spam.'),
  c('legal', 'pages', 6, 'Privacy and contact can be found', 'Most countries require both as soon as you collect a name or an email.'),
  c('exposed', 'safe', 12, 'No private file is open to everyone', '/.env and /.git are the first addresses attackers try.', null, true),
  c('headers', 'safe', 4, 'The protective headers are sent', 'They stop the most common attacks on your visitors.', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP'),
  c('secrets', 'safe', 6, 'Live keys are in the hosting’s settings, and test keys are out', 'A test key in the live product takes no money. A live key in the code gives it away.', null, true),
  c('journey', 'safe', 8, 'The most important journey was done once, live, by a person', 'Payments, emails and sign-in behave differently with real keys.', null, true),
  c('backup', 'back', 8, 'A backup was brought back once', 'A backup nobody has tried is a hope.', null, true),
  c('undo', 'back', 8, 'Going back to the last version was tried', 'On a bad evening nobody wants to find out how.', null, true),
  c('alarm', 'back', 6, 'Someone is told when it breaks', 'Otherwise the first to notice is a customer.', null, true),
  c('owner', 'back', 4, 'Domain, hosting and payments belong to the owner', 'Accounts in a developer’s name are how products get lost.'),
];
export const FACTS = { secrets: 'where the live keys are kept, and how you know that no test key is used', journey: 'which journey, who did it, and what arrived', backup: 'what was brought back, and where', undo: 'which version you went back to, and how long it took', alarm: 'who is told, how, and that a test alarm arrived', owner: 'in whose name the domain, hosting and payment accounts are, and when the domain runs out' };
const LEFT = /lorem ipsum|dolor sit amet|\b(?:TODO|FIXME|TBD)\b|\[(?:ADD|INSERT|YOUR)\b[:\s]*[\p{L}\p{N}][^\]]*\]|\{\{\s*\w+\s*\}\}|\byour (?:company|text|title) here\b|\bplaceholder text\b|\btest(?:ing)? 123\b|\bundefined\b|\[object Object\]|\bNaN\b/iu;

export async function measure(ctx) {
  const at = {}; const { site: s, view, facts, log } = ctx; if (!s) throw new Error('Give the address where it runs: the live one, or the test address of the hosting.'); const test = s.local; const home = s.pages.find((p) => p.url === s.first) ?? s.pages[0]; const all = pick(s.pages.map((p) => p.url), 8);
  const v = s.variants ?? []; const h = new URL(s.origin).host; const two = v.filter((x) => x.status === 200 && new URL(x.ends).host !== h); const plain = v.find((x) => x.asked.startsWith('http:')); at.https = test ? na('This is a site on your own computer') : !s.https ? res('fail', 'The site opens without https') : plain?.status === 200 && plain.ends.startsWith('http:') ? res('fail', 'http does not lead to https', [plain.ends]) : two.length ? res('part', 'Two addresses show the site', two.map((x) => x.ends)) : res('pass', `Everything leads to ${s.origin}`);
  const hidden = s.pages.filter((p) => /noindex/.test(`${p.robots},${p.headerRobots}`)); const shut = /^\s*disallow:\s*\/\s*$/im.test(s.robots.text) && !/^\s*allow:/im.test(s.robots.text); at.open = test ? na('This is a site on your own computer') : shut || (home && hidden.includes(home)) ? res('fail', shut ? 'robots.txt shuts everyone out' : 'The home page says noindex') : hidden.length ? res('part', `${some(hidden.length, 'page')} hidden: is that meant?`, hidden.map((p) => short(p.url))) : res('pass', 'Nothing keeps them out');
  at.lost = s.lost === 404 || s.lost === 410 ? res('pass', `A made-up address answers ${s.lost}`) : res('fail', `A made-up address answers ${s.lost || 'nothing'} instead of 404`);
  const b = brokenIn(s); at.broken = b.length ? res('fail', some(b.length, 'broken link'), b) : res('pass', `None on ${some(s.pages.length, 'page')}`);
  const left = []; for (const p of s.pages) { const t = [p.title, p.description, p.text].join('\n'); const m = t.match(LEFT); if (m) left.push(`${short(p.url)}: “${t.slice(Math.max(0, m.index - 15), m.index + m[0].length + 25).replace(/\s+/g, ' ').trim()}”`); for (const l of p.links) if (/^https?:\/\/(?:localhost|127\.0\.0\.1|(?:[\w-]+\.)*example\.(?:com|org))\b/.test(l.href) && !(test && new URL(l.href).host === s.host)) left.push(`${short(p.url)} links to ${l.href}`); } at.leftovers = left.length ? res('fail', some(left.length, 'place'), [...new Set(left)]) : res('pass', 'None found');
  if (view) { log('opening pages in a browser'); const e = await behave(view, all, s.host); at.errors = e.errors.length ? res('fail', some(e.errors.length, 'error'), e.errors) : res('pass', `None on ${some(all.length, 'page')}`); at.phone = e.wide.length ? res('fail', some(e.wide.length, 'page does not fit', 'pages do not fit'), e.wide) : res('pass', 'Every page fits'); log('measuring speed as on a phone, three times'); const l = await lab(view, s.first); at.speed = l.lcp ? res(l.lcp <= 2500 ? 'pass' : l.lcp <= 4000 ? 'part' : 'fail', `${(l.lcp / 1000).toFixed(1)} seconds, the middle of three tries`) : na('The browser gave no number'); } else for (const k of ['errors', 'phone', 'speed']) at[k] = na('Needs Chrome, Edge, Brave or Chromium on this computer');
  const lack = [!home?.icon && 'no icon', !home?.meta['og:image'] && 'no picture for sharing (og:image)', !home?.meta['og:title'] && !home?.title && 'no title', !home?.description && 'no description'].filter(Boolean); at.card = lack.length ? res(lack.length > 2 ? 'fail' : 'part', lack.join(', ')) : res('pass', 'Icon, title, text and picture are set');
  const links = s.pages.flatMap((p) => p.links.map((l) => `${l.text} ${l.href}`)); const privacy = links.some((l) => /privacy|datenschutz|privacidad|confidentialit|गोपनीयता/i.test(l)); const contact = s.pages.some((p) => p.reach) || links.some((l) => /contact|support|impressum|imprint|wa\.me/i.test(l)); at.legal = privacy && contact ? res('pass', 'Both are linked') : res(privacy || contact ? 'part' : 'fail', `${[!privacy && 'No privacy page', !contact && 'No way to contact you'].filter(Boolean).join('. ')} was found`);
  const d = await doors(s.origin); at.exposed = d.exposed; at.headers = d.headers;
  // Nobody but the owner can know these, so a claim needs a date and what was seen.
  for (const [k, what] of Object.entries(FACTS)) { const f = facts[k]; const age = f ? Math.round((Date.now() - new Date(f.date)) / 86_400_000) : 0; at[k] = !f ? res('fail', `Not shown yet. Needed: ${what}`) : ['backup', 'undo', 'alarm', 'journey'].includes(k) && age > 90 ? res('part', `Shown ${age} days ago: do it once more`, [`${f.date}: ${f.text}`]) : res('pass', `${f.date}: ${f.text}`); }
  return { at, unread: ['pages behind a sign-in', 'how many visitors it can take at once', 'the laws of your country: this is not legal advice'] };
}
// Ready means that no must is open. What could not be checked is not ready either.
export const verdict = (checks, serious = []) => {
  const open = checks.filter((k) => k.must && (k.status === 'fail' || k.status === 'na')).concat(serious.map((x) => ({ id: x.title, label: x.title, found: x.why })));
  return { ready: !open.length, open };
};
