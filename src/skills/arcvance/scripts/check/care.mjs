// The monthly look: is everything still running, up to date and paid for?
import dns from 'node:dns/promises';
import fs from 'node:fs';
import path from 'node:path';
import tls from 'node:tls';
import { spawnSync } from 'node:child_process';
import { kit, short, lab, behave, brokenIn, outside, get, isLocal, pick } from './web.mjs';
import { packages, listFiles } from '../secure/checks.mjs';
import { readText } from '../secure/history.mjs';

const { c, res, na, some } = kit;
export const title = 'Care'; export const goal = 'Whether the product still runs well, and what will break next if nobody looks.';
export const AREAS = { up: 'Up and reachable', pages: 'Pages', speed: 'Speed', parts: 'Packages', safe: 'If something goes wrong' };
export const CHECKS = [
  c('home', 'up', 10, 'The site answers, and quickly', 'Everything else depends on it.'),
  c('cert', 'up', 8, 'The certificate is not about to run out', 'On the day it does, every browser warns visitors away.'),
  c('domain', 'up', 7, 'The domain is not about to run out', 'A lost domain takes the site and all email with it, and can be bought by someone else.'),
  c('mail', 'up', 4, 'Nobody can easily send email in your name', 'Without SPF and DMARC, your own mail lands in spam and others can pretend to be you.', 'https://support.google.com/a/answer/81126'),
  c('broken', 'pages', 10, 'No link inside the site is broken', 'Each one is a visitor who gives up.'),
  c('outside', 'pages', 3, 'No link to another site is broken', 'Pages of others move without telling you.'),
  c('errors', 'pages', 8, 'No errors in the visitor’s browser', 'They are often a button that does nothing.'),
  c('found', 'pages', 6, 'Search engines may still list the site', 'One forgotten setting from a test version takes the whole site out of Google.'),
  c('speed', 'speed', 10, 'The page shows itself within 2.5 seconds on a phone', 'Slow pages lose visitors and places in search.', 'https://web.dev/articles/lcp'),
  c('weight', 'speed', 4, 'The home page is light', 'Not everybody has fast or free internet.'),
  c('known', 'parts', 12, 'No package with a known serious hole', 'New holes are found in old packages every week.'),
  c('old', 'parts', 5, 'Packages are not far behind', 'Small updates each month are easy. Three years at once is a project.'),
  c('runtime', 'parts', 6, 'The language version is still looked after', 'After its end date, holes in it are no longer closed.', 'https://endoflife.date'),
  c('backup', 'safe', 9, 'A backup was really brought back in the last 90 days', 'A backup nobody has tried is a hope.'),
  c('alarm', 'safe', 5, 'Someone is told when the site is down', 'Otherwise the first to notice is a customer.'),
  c('cost', 'safe', 4, 'The monthly cost has not jumped', 'A jump is often a mistake, or somebody misusing the service.'),
];

const days = (d) => Math.round((new Date(d) - Date.now()) / 86_400_000);
const until = (name, d, soon, late) => { const n = days(d); const on = new Date(d).toISOString().slice(0, 10); return n < 0 ? res('fail', `${name} ran out on ${on}`) : n <= late ? res('fail', `Runs out in ${some(n, 'day')}, on ${on}`) : n <= soon ? res('part', `Runs out in ${some(n, 'day')}, on ${on}`) : res('pass', `Good until ${on}`); };
function certificate(host, port) { return new Promise((ok) => { const s = tls.connect({ host, port, servername: host, timeout: 10_000, rejectUnauthorized: false }, () => { const k = s.getPeerCertificate(); ok({ to: k.valid_to, issuer: k.issuer?.O ?? '', bad: s.authorized ? null : String(s.authorizationError) }); s.end(); }); s.on('error', (e) => ok({ error: e.code ?? e.message })); s.on('timeout', () => { s.destroy(); ok({ error: 'no answer' }); }); }); }
// The address people buy is the last two parts, or three as in example.co.in.
export const bought = (h) => { const p = h.split('.'); return p.slice(/^(?:co|com|org|net|gov|ac|edu|firm|gen|ind|in|or|ne|go)$/.test(p.at(-2)) && p.at(-1).length === 2 && p.length > 2 ? -3 : -2).join('.'); };
async function domain(name) { const r = await get(`https://rdap.org/domain/${name}`, { headers: { accept: 'application/rdap+json' } }); try { return JSON.parse(r.body).events.find((e) => e.eventAction === 'expiration').eventDate; } catch { return null; } }
async function mail(name) {
  const ask = async (f, n) => { try { return await dns[f](n); } catch (e) { if (['ENODATA', 'ENOTFOUND'].includes(e.code)) return []; throw e; } };
  // Every domain has name servers. When even those are not found, the question never got out of this network.
  try { if (!(await ask('resolveNs', name)).length) return na('The name service cannot be asked from this network'); const [mx, txt, dm] = await Promise.all([ask('resolveMx', name), ask('resolveTxt', name), ask('resolveTxt', `_dmarc.${name}`)]); const spf = txt.map((t) => t.join('')).some((t) => /^v=spf1/i.test(t)); const dmarc = dm.map((t) => t.join('')).find((t) => /^v=DMARC1/i.test(t)); const bad = [!spf && `${name} has no SPF record`, !dmarc && `${name} has no DMARC record`, dmarc && /p=none/i.test(dmarc) && 'DMARC only watches (p=none), it does not refuse yet'].filter(Boolean); return !bad.length ? res('pass', 'SPF and DMARC are set') : res(!spf && !dmarc ? 'fail' : 'part', bad[0] + (bad.length > 1 ? ` and ${bad.length - 1} more` : ''), mx.length ? bad : [...bad, 'No mail server was found: a domain that sends no mail should say so (SPF “-all”)']); } catch (e) { return na(`The name service did not answer (${e.code ?? 'no reason given'})`); }
}
function outdated(root, files) {
  if (!files.includes('package.json')) return na(files.length ? 'Only npm projects are compared here' : 'The code is not here'); const r = spawnSync('npm', ['outdated', '--json'], { cwd: root, encoding: 'utf8', timeout: 60_000, shell: process.platform === 'win32', maxBuffer: 5e7 }); let j; try { j = JSON.parse(r.stdout || '{}'); } catch { j = null; } if (!j || j.error) return na('npm did not answer');
  const all = Object.entries(j).map(([n, v]) => ({ n, v: [v].flat()[0] })).filter((x) => x.v.latest); const now = (v) => v.current ?? v.wanted; const big = all.filter((x) => now(x.v) && Number(x.v.latest.split('.')[0]) - Number(now(x.v).replace(/^\D+/, '').split('.')[0]) >= 1); return !all.length ? res('pass', 'All up to date') : res(big.length > 5 ? 'fail' : big.length ? 'part' : 'pass', `${some(all.length, 'package')} behind, ${big.length} by a big version`, big.map((x) => `${x.n}: ${now(x.v)}, newest ${x.v.latest}`));
}
export async function runtime(root, files) {
  const t = (f) => (files.includes(f) ? (readText(root, f) ?? '').trim() : ''); let name; let v; let where;
  if ((v = t('.nvmrc').match(/\d+/)?.[0]) || (v = t('.node-version').match(/\d+/)?.[0])) { name = 'nodejs'; where = 'this project'; } else if ((v = t('.python-version').match(/\d+\.\d+/)?.[0])) { name = 'python'; where = 'this project'; } else if ((v = t('.ruby-version').match(/\d+\.\d+/)?.[0])) { name = 'ruby'; where = 'this project'; }
  else for (const f of files.filter((x) => /(?:^|\/)Dockerfile[\w.-]*$/.test(x))) { const m = (readText(root, f) ?? '').match(/^FROM\s+(?:\S+\/)?(node|python|ruby|php|golang):(\d+(?:\.\d+)?)/mi); if (m) { name = { node: 'nodejs', golang: 'go' }[m[1]] ?? m[1]; v = m[1] === 'node' ? m[2].split('.')[0] : m[2]; where = f; break; } }
  if (!name) return na('No fixed language version was found (.nvmrc, .python-version or a Dockerfile)'); const r = await get(`https://endoflife.date/api/${name}/${v}.json`); let j; try { j = JSON.parse(r.body); } catch { return na(`endoflife.date did not answer about ${name} ${v}`); } return j.eol === false ? res('pass', `${name} ${v} is looked after`) : j.eol === true ? res('fail', `${name} ${v} is no longer looked after (${where})`) : until(`${name} ${v}`, j.eol, 180, 0);
}

export async function measure(ctx) {
  const at = {}; const { site: s, view, root, facts, log } = ctx; const files = root ? listFiles(root) : []; const unread = []; const nums = {};
  if (s) {
    const host = new URL(s.origin).hostname; const times = [s.pages[0]?.first].concat((await Promise.all([1, 2].map(() => get(s.first)))).map((r) => r.first)).filter((x) => x > 0).sort((a, b) => a - b); const ms = times[Math.floor(times.length / 2)]; nums.answer = Math.round(ms ?? 0);
    at.home = !s.pages.length ? res('fail', 'No page could be read') : ms > 1800 ? res('fail', `Answers after ${(ms / 1000).toFixed(1)} seconds`) : ms > 800 ? res('part', `Answers after ${(ms / 1000).toFixed(1)} seconds; 0.8 is good`) : res('pass', `Answers in ${(ms / 1000).toFixed(2)} seconds`);
    if (s.local || !s.https) { at.cert = s.local ? na('This is a site on your own computer') : res('fail', 'The site has no https'); } else { log('checking the certificate and the domain'); const k = await certificate(host, Number(new URL(s.origin).port) || 443); const mitm = /Egress|Proxy|Zscaler|Netskope|Anthropic|Fortinet/i.test(k.issuer ?? ''); at.cert = k.error || !k.to || mitm ? na(mitm ? 'A company filter sits between this computer and the site' : `Could not be read from here (${k.error ?? 'no certificate'})`) : k.bad && !/ISSUER|VERIFY|SELF_SIGNED_CERT_IN_CHAIN/.test(k.bad) ? res('fail', `Browsers refuse it: ${k.bad}`) : until('The certificate', k.to, 21, 7); }
    if (s.local) { at.domain = na('This is a site on your own computer'); at.mail = at.domain; } else { const d = facts.domain?.date ?? await domain(bought(host)); at.domain = d ? until('The domain', d, 60, 21) : na(`The register did not say when ${bought(host)} runs out. Look it up where you bought it`); at.mail = await mail(bought(host)); }
    const b = brokenIn(s); at.broken = b.length ? res(b.length > 2 ? 'fail' : 'part', some(b.length, 'broken link'), b) : res('pass', `None on ${some(s.pages.length, 'page')}`); nums.broken = b.length;
    log('checking links to other sites'); const o = await outside(s); at.outside = !o.total ? na('There are no links to other sites') : !o.asked ? na('Other sites could not be reached from here') : o.bad.length ? res('part', some(o.bad.length, 'broken link'), o.bad) : res('pass', `None in ${o.asked} that answered`);
    const home = s.pages.find((p) => p.url === s.first) ?? s.pages[0]; const shut = home && /noindex/.test(`${home.robots},${home.headerRobots}`); const no = /^\s*disallow:\s*\/\s*$/im.test(s.robots.text) && /^\s*user-agent:\s*\*/im.test(s.robots.text) && !/^\s*allow:/im.test(s.robots.text); at.found = s.local ? na('This is a site on your own computer') : shut || no ? res('fail', shut ? 'The home page tells search engines to stay away (noindex)' : 'robots.txt shuts everyone out') : res('pass', 'Nothing keeps them out');
    if (view) { log('opening pages in a browser'); const e = await behave(view, pick(s.pages.map((p) => p.url), 6), s.host); at.errors = e.errors.length ? res(e.errors.length > 2 ? 'fail' : 'part', some(e.errors.length, 'error'), e.errors) : res('pass', 'None'); if (e.others.length) unread.push(`parts from ${e.others.slice(0, 4).join(', ')}, which did not load in this check`); log('measuring speed as on a phone, three times'); const l = await lab(view, s.first); nums.lcp = Math.round(l.lcp); nums.bytes = l.bytes; at.speed = !l.lcp ? na('The browser gave no number') : res(l.lcp <= 2500 ? 'pass' : l.lcp <= 4000 ? 'part' : 'fail', `${(l.lcp / 1000).toFixed(1)} seconds, the middle of three tries`); const mb = l.bytes / 1e6; at.weight = res(mb <= 1.6 ? 'pass' : mb <= 4 ? 'part' : 'fail', `${mb.toFixed(1)} MB in ${l.files} files`); } else for (const k of ['errors', 'speed', 'weight']) at[k] = na('Needs Chrome, Edge, Brave or Chromium on this computer');
  } else for (const k of ['home', 'cert', 'domain', 'mail', 'broken', 'outside', 'errors', 'found', 'speed', 'weight']) at[k] = na('No website address was given');
  if (root) { log('checking packages'); at.known = packages(root, files).known; at.old = outdated(root, files); at.runtime = await runtime(root, files); } else for (const k of ['known', 'old', 'runtime']) at[k] = na('The code is not here');
  const f = facts; const ask = (k) => `Not known. When it is true, save it: fact ${k}`;
  at.backup = !f.backup ? na(ask('backup <date> "<what was brought back>"')) : days(f.backup.date) >= -90 ? res('pass', `${f.backup.date}: ${f.backup.text}`) : res('fail', `Last tried on ${f.backup.date}, ${some(-days(f.backup.date), 'day')} ago`);
  at.alarm = !f.alarm ? na(ask('alarm <date> "<who is told, and how>"')) : res('pass', f.alarm.text);
  const cost = f.cost ?? []; const [a, b] = [cost.at(-2), cost.at(-1)]; if (!b) at.cost = na(ask('cost <date> <amount> <currency>')); else if (!a || a.currency !== b.currency) at.cost = res('pass', `${b.amount} ${b.currency} on ${b.date}. Next time it is compared`); else { const up = Math.round((b.amount / a.amount - 1) * 100); at.cost = res(up > 50 ? 'fail' : up > 20 ? 'part' : 'pass', `${b.amount} ${b.currency}, ${up > 0 ? `${up}% more than` : up < 0 ? `${-up}% less than` : 'the same as'} on ${a.date}`); }
  return { at, nums, unread: ['whether orders, payments and emails really work: try the most important journey once by hand', ...unread] };
}
