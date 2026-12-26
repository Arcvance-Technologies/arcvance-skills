// The part a script cannot judge is written by the agent, and checked here: a quote must be on the page,
// and a suggested text may not contain a number the site does not have.
import { squash } from './html.mjs';

export const RATINGS = {
  seo: { useful: 'Answers what the searcher came for', original: 'Offers something other pages do not', trust: 'Shows who wrote it and why to trust them', clear: 'Easy to read' },
  aeo: { direct: 'Answers come first and are short', complete: 'Covers the questions people really ask', alone: 'Passages make sense on their own', clear: 'Easy to read' },
  geo: { facts: 'Gives facts worth repeating', proof: 'Backs its claims', identity: 'Says clearly who this is and for whom', original: 'Offers something other pages do not' },
};
const norm = (s) => squash(s).toLowerCase().replace(/[“”„]/g, '"').replace(/[’‘]/g, "'").replace(/[–—]/g, '-').replace(/…$|\.\.\.$/, '');
const digits = (s) => (s.replace(/\[[^\]]*\]/g, '').match(/\d[\d,.]*\d|\d/g) ?? []).map((n) => n.replace(/,/g, ''));

export function checkReview(r, kind, audit) {
  const bad = []; const say = (where, what) => bad.push(`${where}: ${what}`);
  const page = (u) => audit.pages.find((p) => p.url === u);
  const everything = audit.pages.map((p) => [p.title, p.description, ...p.headings.map((h) => h.text), p.text, ...p.blocks.map((b) => b.text)].join('\n')).join('\n');
  const known = new Set(digits(everything)); const all = norm(everything);
  const on = (u, t) => { const p = page(u); return p && norm([p.title, p.description, ...p.headings.map((h) => h.text), ...p.blocks.map((b) => b.text), p.text].join('\n')).includes(norm(t)); };
  const quote = (where, x) => { if (!page(x.page)) return say(where, `page ${x.page} was not read; use an address from the audit`); if (!x.quote || !on(x.page, x.quote)) say(where, 'the quote is not on that page, word for word'); };
  const honest = (where, t) => { const made = digits(t).filter((n) => !known.has(n)); if (made.length) say(where, `${made.join(', ')} is not on the site; write [ADD: your real number]`); };
  if (!Array.isArray(r.summary) || r.summary.length < 2 || r.summary.length > 5) say('summary', 'needs two to five findings');
  for (const [id] of Object.entries(RATINGS[kind])) {
    const x = r.ratings?.find((y) => y.id === id);
    if (!x) { say(`ratings ${id}`, 'missing'); continue; }
    if (!(Number.isInteger(x.score) && x.score >= 0 && x.score <= 10)) say(`ratings ${id}`, 'score must be a whole number from 0 to 10');
    if (!x.why) say(`ratings ${id}`, 'why missing');
    quote(`ratings ${id}`, x);
  }
  const list = (k, min) => { if (!Array.isArray(r[k]) || r[k].length < min) { say(k, `needs at least ${min}`); return []; } return r[k]; };
  list('rewrites', 3).forEach((x, i) => { const w = `rewrites ${i + 1}`; quote(w, { page: x.page, quote: x.before }); if (!x.after || norm(x.after) === norm(x.before)) say(w, 'after missing or the same'); else honest(w, x.after); if (!x.why) say(w, 'why missing'); });
  list('questions', kind === 'seo' ? 3 : 8).forEach((x, i) => {
    const w = `questions ${i + 1}`; if (!x.question) say(w, 'question missing');
    if (!['yes', 'partly', 'no'].includes(x.answered)) say(w, 'answered must be yes, partly or no');
    if (x.answered !== 'no') quote(w, x);
    if (x.answered !== 'yes') { if (!x.suggest) say(w, 'suggest missing: the answer to add, in 20 to 60 words'); else honest(w, x.suggest); }
  });
  if (all.length < 50) say('pages', 'almost no text was read; report that instead of a review');
  return bad;
}
export const reviewScore = (r) => Math.round((r.ratings.reduce((a, x) => a + x.score, 0) / (r.ratings.length * 10)) * 100);
