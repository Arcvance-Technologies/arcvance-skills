// The rules behind the rating. Every rule says what it found, how sure the advice is, and how to fix it.
// basis: official = the search engine or assistant says so; research = measured in a published study;
// practice = common experience, our judgement, so it weighs little.
import { types, words } from './html.mjs';
import { robots } from './crawl.mjs';

export const SOURCES = {
  essentials: ['Google Search Essentials', 'https://developers.google.com/search/docs/essentials'],
  title: ['Google: title links', 'https://developers.google.com/search/docs/appearance/title-link'],
  snippet: ['Google: snippets and meta descriptions', 'https://developers.google.com/search/docs/appearance/snippet'],
  robotsmeta: ['Google: robots meta tag', 'https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag'],
  aiguide: ['Google: optimizing for generative AI features', 'https://developers.google.com/search/docs/fundamentals/ai-optimization-guide'],
  extended: ['Google: the Google-Extended token', 'https://developers.google.com/crawling/docs/google-extended'],
  vitals: ['web.dev: Web Vitals', 'https://web.dev/articles/vitals'],
  bing: ['Bing Webmaster Guidelines', 'https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a'],
  openai: ['OpenAI: crawlers', 'https://developers.openai.com/api/docs/bots'],
  claude: ['Anthropic: crawlers', 'https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler'],
  perplexity: ['Perplexity: crawlers', 'https://docs.perplexity.ai/docs/resources/perplexity-crawlers'],
  geo: ['GEO: Generative Engine Optimization (KDD 2024)', 'https://arxiv.org/abs/2311.09735'],
  faq: ['Search Engine Land: Google ends FAQ rich results', 'https://searchengineland.com/google-to-no-longer-support-faq-rich-results-476957'],
};

// Who reads the web for whom. `must`: needed to be shown or cited. Training bots are the owner's choice and never cost points.
export const ASSISTANTS = {
  chatgpt: { name: 'ChatGPT', must: ['OAI-SearchBot', 'ChatGPT-User'], training: ['GPTBot'], src: 'openai' },
  claude: { name: 'Claude', must: ['Claude-SearchBot', 'Claude-User'], training: ['ClaudeBot'], src: 'claude' },
  gemini: { name: 'Gemini', must: ['Googlebot', 'Google-Extended'], training: [], src: 'extended' },
  perplexity: { name: 'Perplexity', must: ['PerplexityBot', 'Perplexity-User'], training: [], src: 'perplexity' },
  copilot: { name: 'Copilot (Bing)', must: ['Bingbot'], training: [], src: 'bing' },
  google: { name: 'Google AI Overviews and AI Mode', must: ['Googlebot'], training: [], src: 'aiguide' },
};
export const AREAS = { reach: 'Can it be reached', results: 'How it looks in results', content: 'Content', answers: 'Ready to be the answer', cite: 'Worth citing', entity: 'Who you are', speed: 'Speed and phones' };

const share = (list, ok, note = () => '') => {
  const bad = list.filter((p) => !ok(p));
  return { v: list.length ? (list.length - bad.length) / list.length : null, bad: bad.map((p) => ({ url: p.url, note: note(p) })), n: list.length };
};
const of = (r, good) => `${r.n - r.bad.length} of ${r.n} pages ${good}`;
const directives = (p) => `${p.robots},${p.headerRobots}`;
const noindex = (p) => /\b(noindex|none)\b/.test(directives(p));
const muted = (p) => /nosnippet|max-snippet:\s*0\b/.test(directives(p));
const QUESTION = /^(how (to|much|many|long|often|far|fast|big|old|soon|can|could|do|does|did|is|are|was|will|would|should)|(what|why|when|where|who|which)( (?!(it|they|we|you|he|she|this|that|there|i) )\p{L}+)? (is|are|was|were|do|does|did|can|could|will|would|should|has|have|to)|(can|could|do|does|did|is|are|will|would|should|may|has|have) (i|you|we|they|it|he|she|there|this|that|the|an?|my|your|our)) /iu;
// "How to wash a dog" asks; "Who it is for" and "When everything is made by AI, ..." do not.
const isQuestion = (s) => /[?？؟]\s*$/.test(s) || (QUESTION.test(s) && s.split(' ').length > 2 && !/[.,:;!]/.test(s));
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const cut = (s, n = 90) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const site = (c) => c.first ?? c.target;

// Each heading that is a question, with what comes straight after it.
export function answers(p) {
  const out = [];
  p.blocks.forEach((b, i) => {
    const q = b.kind === 'h' || b.kind === 'dt' || b.kind === 'summary';
    if (!q || !isQuestion(b.text)) return;
    const next = p.blocks[i + 1];
    out.push({ question: b.text, answer: next && !['h', 'dt', 'summary'].includes(next.kind) ? next : null });
  });
  return out;
}
const numbers = (p) => (p.text.match(/(?:[₹$€£]\s?\d[\d,.]*|\d[\d,.]*\s?(?:%|percent|km|kg|cm|mm|gb|mb|hours?|hrs?|minutes?|mins?|days?|weeks?|months?|years?|users?|customers?|people|projects?|clients?|countries|million|billion|lakh|crore|x)\b)/gi) ?? []).length;
// "This is why" points back; "This independent package covers" names what it is about.
const LOOSE = /^(it|they|he|she|here|there|such|as mentioned|as above|(this|that|these|those)(?! \p{L}+ \p{L}+ (is|are|has|have|covers?|helps?|works?|shows?|lets?|gives?|makes?)\b))\b/iu;

// The text is in the HTML itself. A short page without scripts is only short.
const inHtml = (p) => !p.html && (p.words >= 40 || !p.scripts || (p.shown !== undefined && (p.shown < 40 || p.words >= p.shown / 2)));

export const CHECKS = [
  // ── Reach ──
  { id: 'opens', area: 'reach', w: [5, 3, 3], basis: 'official', src: 'essentials', label: 'Pages open without an error', why: 'A page that answers with an error cannot be shown or cited.', site: true,
    run: (c) => { const n = c.pages.length + c.failed.length; return { v: c.pages.length / n, bad: c.failed.map((f) => ({ url: f.url, note: f.status ? `error ${f.status}` : f.error })), found: `${c.pages.length} of ${n} pages opened` }; },
    fix: 'Repair the page, or redirect its address to the closest working one and remove it from the sitemap.' },
  { id: 'search-bots', area: 'reach', w: [8, 5, 4], basis: 'official', src: 'essentials', label: 'robots.txt lets Google and Bing in', why: 'A page blocked in robots.txt is not read, so its content cannot rank.', site: true,
    run: (c) => { const r = robots(c.robots.text); const bad = c.pages.map((p) => p.url).concat(c.blocked).map((u) => ({ url: u, note: ['Googlebot', 'Bingbot'].filter((b) => !r.allows(b, u)).join(' and ') })).filter((x) => x.note); const n = c.pages.length + c.blocked.length; return { v: 1 - bad.length / n, bad: bad.map((x) => ({ ...x, note: `blocked for ${x.note}` })), found: c.robots.ok ? `${n - bad.length} of ${n} pages allowed` : `No robots.txt (answer ${c.robots.status}), so everything is allowed` }; },
    fix: 'Remove the Disallow rules that cover pages people should find.' },
  { id: 'indexable', area: 'reach', w: [8, 7, 6], basis: 'official', src: 'robotsmeta', label: 'Pages may be indexed', why: 'A noindex tag or header keeps the page out of search, and out of Google’s AI answers too.',
    run: (c) => { const r = share(c.pages, (p) => !noindex(p), () => 'noindex'); return { ...r, found: of(r, 'may be indexed') }; },
    fix: 'Remove noindex from pages that should be found. Keep it on private, duplicate or thank-you pages.' },
  { id: 'quotable', area: 'reach', w: [2, 7, 6], basis: 'official', src: 'robotsmeta', label: 'Text may be quoted', why: 'nosnippet and max-snippet:0 stop Google from quoting the page. Bing says nocache limits Copilot to the address, title and snippet.',
    run: (c) => { const r = share(c.pages, (p) => !muted(p) && !/nocache|noarchive/.test(directives(p)), (p) => directives(p).split(',').filter((x) => /snippet|cache|archive/.test(x)).join(' ').trim()); return { ...r, found: of(r, 'may be quoted') }; },
    fix: 'Remove nosnippet, max-snippet:0, nocache and noarchive from pages you want quoted.' },
  { id: 'no-js', area: 'reach', w: [6, 8, 10], basis: 'practice', src: 'essentials', label: 'The text is there without JavaScript', why: 'Google can run JavaScript, later than it reads HTML. Do not count on AI crawlers to run it: a page whose text arrives by script may look empty to them.',
    run: (c) => { const r = share(c.pages, inHtml, (p) => (p.shown !== undefined ? `${p.html?.words ?? p.words} words in the HTML, ${p.shown} after JavaScript` : `only ${p.words} words in the HTML`)); return { ...r, found: of(r, 'show their text in the HTML') }; },
    fix: 'Render the page on the server or at build time, so its headings and text are in the HTML that is sent.' },
  { id: 'assistant-bots', area: 'reach', w: [0, 4, 12], basis: 'official', src: 'openai', label: 'AI search crawlers are allowed', why: 'ChatGPT, Claude and Perplexity each use their own search crawler. Blocked there, you are not shown in their search answers.', site: true,
    run: (c) => { const r = robots(c.robots.text); const bots = ['chatgpt', 'claude', 'perplexity'].flatMap((a) => ASSISTANTS[a].must.map((b) => [b, ASSISTANTS[a].name])); const bad = bots.filter(([b]) => !r.allows(b, `${c.origin}/`)); return { v: 1 - bad.length / bots.length, bad: bad.map(([b, a]) => ({ url: `${c.origin}/robots.txt`, note: `${b} (${a}) is blocked` })), found: `${bots.length - bad.length} of ${bots.length} allowed in robots.txt. ${c.walled?.length ? `${count(c.walled.length, 'page')} answered us with a bot check, so your firewall may stop them too` : 'A firewall can still block them; that cannot be seen from outside'}` }; },
    fix: 'Allow OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot and Perplexity-User in robots.txt, and check the bot settings of your firewall or CDN. Training crawlers (GPTBot, ClaudeBot) are a separate choice.' },
  { id: 'google-extended', area: 'reach', w: [0, 1, 4], basis: 'official', src: 'extended', label: 'Gemini may use the site for its answers', why: 'Google-Extended also decides whether the Gemini app may look things up on your site. It does not change Google Search.', site: true,
    run: (c) => { const ok = robots(c.robots.text).allows('Google-Extended', `${c.origin}/`); return { v: ok ? 1 : 0, bad: ok ? [] : [{ url: `${c.origin}/robots.txt`, note: 'Google-Extended is blocked' }], found: ok ? 'Allowed' : 'Blocked' }; },
    fix: 'Remove the Google-Extended block, unless you chose it on purpose to keep your text out of Gemini.' },
  { id: 'sitemap', area: 'reach', w: [4, 1, 2], basis: 'official', src: 'essentials', label: 'A working sitemap', why: 'It tells crawlers which pages exist, which matters most for new sites and pages with few links.', site: true,
    run: (c) => { const ok = c.sitemap.files.filter((f) => f.ok); const bad = c.sitemap.files.filter((f) => !f.ok); return { v: ok.length ? (bad.length ? 0.6 : 1) : 0, bad: bad.map((f) => ({ url: f.url, note: f.status === 200 ? 'not a sitemap' : `answer ${f.status}` })), found: ok.length ? count(c.sitemap.pages.length, 'page') + ' listed' : 'No sitemap found' }; },
    fix: 'Publish /sitemap.xml with every page people should find, and name it in robots.txt with a Sitemap: line.' },
  { id: 'canonical', area: 'reach', w: [3, 0, 1], basis: 'official', src: 'essentials', label: 'Each page names its main address', why: 'A canonical link tells search engines which address to show when a page can be opened at several.', live: true,
    run: (c) => { const r = share(c.pages, (p) => p.canonical && new URL(p.canonical).pathname.replace(/\/$/, '') === new URL(p.url).pathname.replace(/\/$/, ''), (p) => (p.canonical ? `points to ${p.canonical}` : 'none')); return { ...r, found: of(r, 'name themselves') }; },
    fix: 'Add <link rel="canonical"> with the page’s own full address. A page that points elsewhere asks not to be shown, so check those are meant.' },
  { id: 'one-address', area: 'reach', w: [3, 1, 1], basis: 'official', src: 'essentials', label: 'One address, always secure', why: 'http, www and non-www should all lead to one https address, or they count as separate sites.', site: true, public: true,
    run: (c) => { const bad = []; if (!c.https) bad.push({ url: c.origin, note: 'not https' }); for (const x of c.variants ?? []) if (x.status && x.status < 400 && new URL(x.ends).origin !== c.origin) bad.push({ url: x.asked, note: `stays at ${new URL(x.ends).origin}` }); return { v: !c.https ? 0 : bad.length ? 0.5 : 1, bad, found: bad.length ? 'More than one address answers' : 'Every variant that answers leads to one https address' }; },
    fix: 'Redirect every variant to one https address with a permanent (301 or 308) redirect.' },
  { id: 'lost', area: 'reach', w: [2, 0, 0], basis: 'official', src: 'essentials', label: 'A missing page says it is missing', why: 'If unknown addresses answer 200, search engines index empty pages.', site: true,
    run: (c) => ({ v: [404, 410].includes(c.lost) ? 1 : [0, 401, 403, 429].includes(c.lost) ? null : 0, bad: [404, 410].includes(c.lost) ? [] : [{ url: `${c.origin}/(made-up address)`, note: `answers ${c.lost}` }], found: `A made-up address answers ${c.lost}` }),
    fix: 'Return status 404 for pages that do not exist, with a helpful page.' },
  { id: 'links-work', area: 'reach', w: [4, 1, 1], basis: 'official', src: 'essentials', label: 'Links inside the site work', why: 'Broken links waste visitors and crawlers.', live: true,
    run: (c) => { const dead = Object.entries(c.known).filter(([, s]) => s === 0 || s >= 400); const from = (u) => c.pages.find((p) => p.links.some((l) => l.href.split('#')[0] === u))?.url; const n = Object.keys(c.known).length; return { v: dead.length ? Math.max(0, 1 - (dead.length / n) * 5) : 1, bad: dead.map(([u, s]) => ({ url: u, note: `answer ${s || 'none'}${from(u) ? `, linked from ${from(u)}` : ''}` })), found: dead.length ? `${count(dead.length, 'broken link')} among ${n} addresses` : `All ${n} addresses work` }; },
    fix: 'Correct or remove each broken link.' },

  // ── Results ──
  { id: 'title', area: 'results', w: [7, 3, 3], basis: 'official', src: 'title', label: 'Every page has its own title', why: 'The title is the headline in search results. Google asks for a short, descriptive one, different on each page.',
    run: (c) => { const seen = {}; c.pages.forEach((p) => { (seen[p.title] ??= []).push(p.url); }); const r = share(c.pages, (p) => p.title && seen[p.title].length === 1, (p) => (p.title ? `same as ${count(seen[p.title].length - 1, 'other page')}: “${cut(p.title, 60)}”` : 'no title')); return { ...r, found: of(r, 'have their own title') }; },
    fix: 'Write one title per page: what the page is about first, then the brand.' },
  { id: 'title-length', area: 'results', w: [2, 0, 0], basis: 'practice', src: 'title', label: 'Titles fit', why: 'Very long titles are cut off in results, and very short ones say too little. Google sets no limit; 15 to 65 characters is our rule of thumb.',
    run: (c) => { const list = c.pages.filter((p) => p.title); const r = share(list, (p) => p.title.length >= 15 && p.title.length <= 65, (p) => `${p.title.length} characters: “${cut(p.title)}”`); return { ...r, found: of(r, 'have a title that fits') }; },
    fix: 'Shorten long titles and make short ones say what the page offers.' },
  { id: 'description', area: 'results', w: [3, 2, 1], basis: 'official', src: 'snippet', label: 'Every page has its own description', why: 'Google often shows it under the title. It does not raise the ranking, but it helps people choose you.',
    run: (c) => { const seen = {}; c.pages.forEach((p) => { (seen[p.description] ??= []).push(p.url); }); const r = share(c.pages, (p) => p.description.length >= 50 && seen[p.description].length === 1, (p) => (!p.description ? 'none' : p.description.length < 50 ? `very short: “${p.description}”` : `same as ${count(seen[p.description].length - 1, 'other page')}`)); return { ...r, found: of(r, 'have their own description') }; },
    fix: 'Write one or two sentences per page that say what a visitor gets there.' },
  { id: 'main-heading', area: 'results', w: [3, 2, 2], basis: 'official', src: 'title', label: 'One clear main heading', why: 'Google also reads the most prominent heading to name the page.',
    run: (c) => { const r = share(c.pages, (p) => p.headings.filter((h) => h.level === 1 && h.text).length === 1, (p) => `${p.headings.filter((h) => h.level === 1).length || 'no'} main headings (h1)`); return { ...r, found: of(r, 'have one main heading') }; },
    fix: 'Use exactly one h1 per page and make it say what the page is about.' },
  { id: 'heading-order', area: 'results', w: [1, 2, 2], basis: 'practice', src: 'bing', label: 'Headings in order', why: 'Headings that go h1, h2, h3 let people, screen readers and AI tools see how the page is built.',
    run: (c) => { const r = share(c.pages.filter((p) => p.headings.length > 1), (p) => p.headings.every((h, i) => !i || h.level <= p.headings[i - 1].level + 1), (p) => { const i = p.headings.findIndex((h, k) => k && h.level > p.headings[k - 1].level + 1); return `h${p.headings[i - 1].level} jumps to h${p.headings[i].level} at “${cut(p.headings[i].text, 50)}”`; }); return { ...r, found: of(r, 'keep the order') }; },
    fix: 'Do not skip heading levels. Pick the level by structure, not by size.' },
  { id: 'share-card', area: 'results', w: [1, 0, 0], basis: 'practice', src: 'essentials', label: 'Links look good when shared', why: 'og:title and og:image make the preview in WhatsApp, LinkedIn and X. This is for people, not ranking.', live: true,
    run: (c) => { const r = share(c.pages, (p) => p.meta['og:title'] && p.meta['og:image'], (p) => `missing ${['og:title', 'og:image'].filter((k) => !p.meta[k]).join(' and ')}`); return { ...r, found: of(r, 'have a preview') }; },
    fix: 'Add og:title, og:description and og:image (1200 × 630) to every page.' },
  { id: 'language', area: 'results', w: [1, 1, 1], basis: 'practice', src: 'essentials', label: 'The language is stated', why: 'It helps browsers, translators and screen readers.', live: true,
    run: (c) => { const r = share(c.pages, (p) => p.lang, () => 'no lang on <html>'); return { ...r, found: of(r, 'state it') }; }, fix: 'Add lang to the <html> tag, for example lang="en".' },

  // ── Content ──
  { id: 'enough-text', area: 'content', w: [3, 2, 2], basis: 'practice', src: 'essentials', label: 'Pages say something', why: 'Google has no target word count. Under 100 words there is rarely enough to answer a visitor.',
    run: (c) => { const r = share(c.pages.filter((p) => !noindex(p)), (p) => p.words >= 100, (p) => `${p.words} words`); return { ...r, found: of(r, 'have 100 words or more') }; },
    fix: 'Add what a visitor would ask next, or merge the page into a fuller one. Never pad.' },
  { id: 'own-text', area: 'content', w: [3, 1, 2], basis: 'official', src: 'essentials', label: 'No copied pages', why: 'Pages with the same text compete with each other, and only one is normally shown.',
    run: (c) => { const seen = {}; const list = c.pages.filter((p) => p.words >= 60); list.forEach((p) => { (seen[p.text] ??= []).push(p); }); const r = share(list, (p) => seen[p.text].length === 1 || (p.canonical && seen[p.text].some((q) => q !== p && q.url === p.canonical)), (p) => `same text as ${seen[p.text].find((q) => q !== p).url}`); return { ...r, found: of(r, 'have their own text') }; },
    fix: 'Keep one, and redirect the others to it or point their canonical link at it.' },
  { id: 'image-text', area: 'content', w: [3, 1, 1], basis: 'official', src: 'essentials', label: 'Images are described', why: 'Alt text is how search engines and blind visitors know what a picture shows.',
    run: (c) => { const imgs = c.pages.flatMap((p) => p.images.filter((x) => !x.decorative).map((x) => ({ url: p.url, x }))); const bad = imgs.filter((i) => i.x.alt === undefined); return { v: imgs.length ? 1 - bad.length / imgs.length : null, bad: bad.map((b) => ({ url: b.url, note: cut(b.x.src.split('/').pop() || 'image', 60) })), found: imgs.length ? `${imgs.length - bad.length} of ${imgs.length} images have alt text` : 'No images' }; },
    fix: 'Describe what each picture shows in a few words. Use alt="" for pure decoration.' },
  { id: 'link-words', area: 'content', w: [2, 1, 0], basis: 'official', src: 'essentials', label: 'Links say where they go', why: '“Click here” tells neither people nor search engines what is behind it.', live: true,
    run: (c) => { const all = c.pages.flatMap((p) => p.links.filter((l) => l.inMain && (l.text || l.href.split('#')[0] !== p.url)).map((l) => ({ url: p.url, l }))); const bad = all.filter(({ l }) => !l.text || /^(click here|here|read more|learn more|more|this|link|details|view)[\s.>→…]*$/i.test(l.text)); return { v: all.length ? Math.max(0, 1 - bad.length / all.length) : null, bad: bad.map((b) => ({ url: b.url, note: `“${b.l.text || 'no text'}” to ${cut(b.l.href, 60)}` })), found: all.length ? `${all.length - bad.length} of ${all.length} links are clear` : 'No links in the text' }; },
    fix: 'Use the name of the page behind the link as its text.' },
  { id: 'found-by-links', area: 'content', w: [2, 0, 1], basis: 'official', src: 'essentials', label: 'Every page is linked', why: 'Search engines find pages through links. A page only in the sitemap looks unimportant.', live: true,
    run: (c) => { if (c.pages.length < 2) return { v: null, bad: [], found: 'One page only' }; if (c.more) return { v: null, bad: [], found: `Only ${c.pages.length} pages of a larger site were read, so a missing link proves nothing` }; const linked = new Set(c.pages.flatMap((p) => p.links.filter((l) => l.href.split('#')[0] !== p.url).map((l) => l.href.split('#')[0]))); const r = share(c.pages.filter((p) => p.url !== c.first && p.url !== `${c.origin}/`), (p) => linked.has(p.url) || linked.has(p.asked), () => 'no read page links here'); return { ...r, found: of(r, 'are linked from another page') }; },
    fix: 'Link to it from a related page or the menu.' },

  // ── Answers ──
  { id: 'question-headings', area: 'answers', w: [0, 5, 2], basis: 'practice', src: 'bing', label: 'Headings ask what people ask', why: 'A heading in the visitor’s own words, with the answer under it, is easy to find and quote.', texts: true,
    run: (c, t) => { const q = t.flatMap((p) => answers(p)); const need = Math.max(3, Math.min(10, t.length)); return { v: Math.min(1, q.length / need), bad: q.length >= need ? [] : t.filter((p) => !answers(p).length).map((p) => ({ url: p.url, note: 'no question as a heading' })), found: `${count(q.length, 'question')} used as headings` }; },
    fix: 'Take the questions customers really ask and use them as headings, answered straight below.' },
  { id: 'direct-answer', area: 'answers', w: [1, 10, 5], basis: 'practice', src: 'bing', label: 'The answer comes first', why: 'Under a question, the first paragraph should answer it by itself, in about 10 to 70 words. Details come after.', texts: true,
    run: (c, t) => { const q = t.flatMap((p) => answers(p).map((a) => ({ ...a, url: p.url }))); const bad = q.filter((a) => !a.answer || (a.answer.kind === 'p' && (a.answer.words > 70 || a.answer.words < 10))); return { v: q.length ? 1 - bad.length / q.length : 0, bad: bad.map((a) => ({ url: a.url, note: `“${cut(a.question, 70)}”: ${a.answer ? `first paragraph has ${a.answer.words} words` : 'no text right below'}` })), found: q.length ? `${q.length - bad.length} of ${q.length} questions are answered straight away` : 'No question is asked and answered on the pages read' }; },
    fix: 'Start each answer with one short paragraph that would make sense if it were read out alone.' },
  { id: 'says-what-it-is', area: 'answers', w: [1, 5, 5], basis: 'practice', src: 'bing', label: 'The start says what this is', why: 'An assistant needs one plain sentence such as “X is a … for …” to describe you correctly.', site: 'home', english: true,
    run: (c) => { const h = home(c); const start = h.blocks.filter((b) => b.kind !== 'h').slice(0, 6).map((b) => b.text).concat(h.description); const s = start.find((x) => /^(an?|the)\s+(\p{L}[\p{L}-]*\s+){1,6}(for|that|which|to)\b/iu.test(x) || /^(\S+\s+){1,7}(is|are)\s+(an?|the|one of|your)\s+\w+/i.test(x) || /^(\S+\s+){0,6}(we|\p{Lu}[\w&.-]+)\s+(help|helps|build|builds|make|makes|offer|offers|provide|provides|sell|sells|design|designs|develop|develops)\b/u.test(x)); return { v: s ? 1 : 0, bad: s ? [] : [{ url: h.url, note: 'no sentence near the top says what this is and who it is for' }], found: s ? `“${cut(s, 140)}”` : 'Not found near the top of the first page' }; },
    fix: 'Put one sentence near the top: “<Name> is a <kind of thing> that <does what> for <whom>.”' },
  { id: 'lists-tables', area: 'answers', w: [0, 4, 2], basis: 'practice', src: 'bing', label: 'Lists and tables where they help', why: 'Steps, prices and comparisons are easier to lift from a list or a table than from a paragraph.', texts: true,
    run: (c, t) => { const r = share(t.filter((p) => p.words >= 300), (p) => p.blocks.some((b) => b.kind === 'table') || p.blocks.filter((b) => b.kind === 'li').length >= 3 || answers(p).length >= 3, () => 'long text with no list or table'); return { ...r, found: r.n ? of(r, 'of 300 words or more use one') : 'No long pages' }; },
    fix: 'Turn steps into a numbered list and comparisons or prices into a table.' },
  { id: 'short-paragraphs', area: 'answers', w: [1, 3, 1], basis: 'practice', src: 'bing', label: 'Short paragraphs', why: 'One idea per paragraph is easier to read and to quote. Over 100 words usually hides several.', texts: true,
    run: (c, t) => { const all = t.flatMap((p) => p.blocks.filter((b) => b.kind === 'p').map((b) => ({ url: p.url, b }))); const bad = all.filter((x) => x.b.words > 100); return { v: all.length ? Math.max(0, 1 - (bad.length / all.length) * 3) : null, bad: bad.map((x) => ({ url: x.url, note: `${x.b.words} words: “${cut(x.b.text, 60)}”` })), found: `${all.length - bad.length} of ${all.length} paragraphs are 100 words or less` }; },
    fix: 'Split long paragraphs, one idea each, with the point in the first sentence.' },
  { id: 'stands-alone', area: 'answers', w: [0, 3, 3], basis: 'practice', src: 'bing', label: 'Answers make sense alone', why: 'An assistant lifts one passage. “It does this too” means nothing without the paragraph before.', texts: true, english: true,
    run: (c, t) => { const list = t.flatMap((p) => p.blocks.filter((b, i) => b.kind === 'p' && p.blocks[i - 1]?.kind === 'h').map((b) => ({ url: p.url, b }))); const bad = list.filter((x) => LOOSE.test(x.b.text)); return { v: list.length ? 1 - bad.length / list.length : null, bad: bad.map((x) => ({ url: x.url, note: `“${cut(x.b.text, 80)}”` })), found: list.length ? `${list.length - bad.length} of ${list.length} sections open with a clear subject` : 'No sections' }; },
    fix: 'Begin the first sentence under a heading with the name of the thing, not with it, this or they.' },

  // ── Cite ──
  { id: 'facts', area: 'cite', w: [0, 2, 7], basis: 'research', src: 'geo', label: 'Concrete numbers', why: 'In the GEO study, adding statistics was one of the changes that most raised how often a source was used. Effects differ by topic.', texts: true,
    run: (c, t) => { const r = share(t, (p) => numbers(p) >= 3, (p) => `${count(numbers(p), 'number')} with a unit`); return { ...r, found: of(r, 'give at least three facts with a number') }; },
    fix: 'Replace vague claims with your own true numbers: price, time, size, how many. Never invent one.' },
  { id: 'sources', area: 'cite', w: [1, 2, 7], basis: 'research', src: 'geo', label: 'Claims link to their source', why: 'Citing sources also raised visibility in the GEO study, and lets a reader check you.', texts: true, live: true,
    run: (c, t) => { const social = /(facebook|instagram|linkedin|twitter|x|youtube|whatsapp|wa|t|pinterest|tiktok)\.(com|me|co)$/; const r = share(t, (p) => p.links.some((l) => { const h = new URL(l.href).hostname.replace(/^www\./, ''); return l.inMain && h !== c.host.replace(/^www\./, '').split(':')[0] && !social.test(h); }), () => 'no link to an outside source'); return { ...r, v: r.v === null ? null : Math.min(1, r.v / 0.5), found: of(r, 'link to an outside source') }; },
    fix: 'Where you state a fact you did not measure yourself, link to the original: an official page, a study, the law.' },
  { id: 'quotes', area: 'cite', w: [0, 0, 4], basis: 'research', src: 'geo', label: 'Real people are quoted', why: 'Quotations were the third change that worked in the GEO study. They only help if they are real and named.', texts: true,
    run: (c, t) => { const has = (p) => p.blocks.some((b) => b.kind === 'blockquote') || /[“"][^”"]{40,}[”"]/.test(p.text); const n = t.filter(has).length; return { v: t.length ? Math.min(1, n / Math.max(1, t.length * 0.2)) : null, bad: n ? [] : [{ url: site(c), note: 'no quotation on the pages read' }], found: `${count(n, 'page')} with a quotation` }; },
    fix: 'Add a real sentence from a customer or expert, with their name and role and their permission.' },
  { id: 'dates', area: 'cite', w: [1, 3, 4], basis: 'practice', src: 'bing', label: 'Pages show their date', why: 'A visible date lets people and assistants judge whether the text is still true.', texts: true,
    run: (c, t) => { const h = home(c); const list = t.length > 1 ? t.filter((p) => p !== h) : t; const r = share(list, (p) => p.dated, () => 'no date'); return { ...r, v: r.v === null ? null : Math.min(1, r.v / 0.6), found: of(r, 'show when they were written or updated') }; },
    fix: 'Show “Updated <date>” on articles, guides, prices and policies, and change it only when the text really changes.' },

  // ── Entity ──
  { id: 'schema-valid', area: 'entity', w: [2, 2, 2], basis: 'official', src: 'aiguide', label: 'Structured data can be read', why: 'Broken JSON-LD is ignored. It helps with rich results; Google says AI answers need no special markup.', live: true,
    run: (c) => { const n = c.pages.filter((p) => p.schema.length || p.schemaErrors.length); const bad = n.filter((p) => p.schemaErrors.length); return { v: n.length ? 1 - bad.length / n.length : 0, bad: n.length ? bad.map((p) => ({ url: p.url, note: cut(p.schemaErrors[0], 80) })) : [{ url: site(c), note: 'no structured data at all' }], found: n.length ? `${n.length} of ${c.pages.length} pages carry it, ${bad.length ? count(bad.length, 'page') + ' with an error' : 'all readable'}` : 'None found' }; },
    fix: 'Add JSON-LD that matches what the page shows, and test it with validator.schema.org.' },
  { id: 'organisation', area: 'entity', w: [2, 4, 6], basis: 'practice', src: 'aiguide', label: 'The organisation is described', why: 'One block with your name, address on the web, logo and profiles ties your pages to one company.', live: true,
    run: (c) => { const o = org(c); const miss = o ? ['name', 'url', 'logo', 'sameAs'].filter((k) => !o[k] || (Array.isArray(o[k]) && !o[k].length)) : []; return { v: o ? 1 - miss.length / 4 : 0, bad: o && !miss.length ? [] : [{ url: site(c), note: o ? `missing ${miss.join(', ')}` : 'no Organization, LocalBusiness or Person block' }], found: o ? `${o.name}${miss.length ? `, but ${miss.join(', ').replace('sameAs', 'links to your profiles (sameAs)')} missing` : ', complete'}` : 'Not found' }; },
    fix: 'Add an Organization (or LocalBusiness) block on the home page with name, url, logo and sameAs links to profiles you own.' },
  { id: 'authors', area: 'entity', w: [1, 3, 4], basis: 'practice', src: 'essentials', label: 'Articles name their author', why: 'Google asks “who created this?”. A named person with a reason to know is easier to trust.', texts: true,
    run: (c, t) => { const list = t.filter((p) => p.draft || /\/(blog|news|articles?|guides?|posts?|insights|learn|resources)\/[^/]+/.test(p.url) || p.schema.filter((s) => types(s).some((x) => /Article|BlogPosting/.test(x))).length === 1); const r = share(list, (p) => p.authored, () => 'no author'); return { ...r, found: r.n ? of(r, 'name an author') : 'No articles among the pages read' }; },
    fix: 'Show the author’s name and why they know the subject, and add it to the Article block.' },
  { id: 'about-contact', area: 'entity', w: [1, 3, 4], basis: 'practice', src: 'essentials', label: 'It is clear who is behind it', why: 'An about page and a way to reach you show that a real organisation stands behind the text.', site: true,
    run: (c) => { const all = c.pages.flatMap((p) => p.links.map((l) => `${l.href} ${l.text}`)).concat(c.pages.map((p) => p.url)).join('\n'); const about = /about|company|who-we-are|\bteam\b|our-story/i.test(all); const contact = /contact|support|get-in-touch/i.test(all) || c.pages.some((p) => /[\w.+-]+@[\w-]+\.\w{2,}|\+\d[\d\s-]{8,}/.test(p.text)); return { v: (about + contact) / 2, bad: [!about && 'no about page linked', !contact && 'no contact page, e-mail or phone found'].filter(Boolean).map((note) => ({ url: site(c), note })), found: [about ? 'about page' : 'no about page', contact ? 'contact' : 'no contact'].join(', ') }; },
    fix: 'Add an about page (who, where, since when, why trust you) and a contact page, linked from every page.' },

  // ── Speed ──
  { id: 'phone', area: 'speed', w: [3, 1, 0], basis: 'official', src: 'essentials', label: 'Made for phones', why: 'Google reads the phone version of a site.', live: true,
    run: (c) => { const r = share(c.pages, (p) => /width\s*=\s*device-width/.test(p.viewport), () => 'no viewport tag'); return { ...r, found: of(r, 'fit a phone screen') }; }, fix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> and check the page on a phone.' },
  { id: 'answers-fast', area: 'speed', w: [3, 1, 1], basis: 'official', src: 'vitals', label: 'The server answers fast', why: 'web.dev suggests a first answer within 0.8 seconds. Measured once from this computer, so read it as a hint.', live: true, public: true,
    run: (c) => { const r = share(c.pages, (p) => p.first <= 800, (p) => `${(p.first / 1000).toFixed(1)} s`); const mid = c.pages.map((p) => p.first).sort((a, b) => a - b)[Math.floor(c.pages.length / 2)]; return { ...r, found: `Middle value ${(mid / 1000).toFixed(2)} s` }; },
    fix: 'Cache pages close to visitors (a CDN) and avoid slow work before the page is sent.' },
  { id: 'image-size', area: 'speed', w: [2, 0, 0], basis: 'official', src: 'vitals', label: 'Images keep their place', why: 'Without a width and height the page jumps while it loads, which hurts the layout shift score (CLS).', live: true,
    run: (c) => { const all = c.pages.flatMap((p) => p.images.map((x) => ({ url: p.url, x }))); const bad = all.filter((i) => !i.x.sized); return { v: all.length ? 1 - bad.length / all.length : null, bad: bad.map((b) => ({ url: b.url, note: cut(b.x.src.split('/').pop() || 'image', 60) })), found: all.length ? `${all.length - bad.length} of ${all.length} images state their size` : 'No images' }; },
    fix: 'Set width and height on every image.' },
  { id: 'vitals', area: 'speed', w: [5, 0, 0], basis: 'official', src: 'vitals', label: 'Core Web Vitals of real visitors', why: 'Good is: main content within 2.5 s (LCP), reaction within 200 ms (INP), layout shift up to 0.1 (CLS), for 75% of visits.', site: true, public: true,
    run: (c) => { const m = c.vitals?.metrics; if (!m) return { v: null, bad: [], found: c.vitals?.why ?? 'Not measured. Add --speed to ask Google PageSpeed Insights', next: `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(site(c))}` }; const ok = Object.values(m).filter((x) => x.good).length; return { v: ok / Object.keys(m).length, bad: Object.entries(m).filter(([, x]) => !x.good).map(([k, x]) => ({ url: site(c), note: `${k} ${x.text}` })), found: Object.entries(m).map(([k, x]) => `${k} ${x.text}`).join(', ') }; },
    fix: 'Open the PageSpeed Insights report and start with the largest item it names.' },
];

const org = (c) => c.pages.flatMap((p) => p.schema).filter((s) => types(s).some((t) => /Organization|LocalBusiness|Corporation|Store|Restaurant|Person|Business$/.test(t)) && s.name).sort((a, b) => types(a).includes('Person') - types(b).includes('Person') || Object.keys(b).length - Object.keys(a).length)[0];
const home = (c) => c.pages.find((p) => p.url === `${c.origin}/`) ?? c.pages[0];
export const brandOf = (c) => {
  const h = home(c); const o = org(c); if (o) return o.name; if (h.meta['og:site_name']) return h.meta['og:site_name'];
  // Of "RubyGems.org | your community gem host", the part that is also in the address is the name.
  const parts = h.title.split(/\s+[|–—·-]\s+|:\s+/).map((x) => x.trim()).filter(Boolean); const flat = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const label = c.files ? '' : flat(c.host.split(':')[0].replace(/^www\./, '').split('.')[0]);
  const own = parts.find((x) => label.length > 2 && x.split(/\s+/).length <= 5 && (flat(x).includes(label) || (flat(x).length > 2 && label.includes(flat(x)))));
  const last = parts.at(-1) ?? ''; return own ?? (last && last.split(/\s+/).length <= 4 ? last : c.host);
};

// The names an answer may use for the site: "Acme Technologies Pvt Ltd" is also "Acme Technologies", and "Acme" when the address is acme.com.
export const namesOf = (d) => {
  const short = d.brand.replace(/[,.]?\s+(inc|llc|ltd|limited|pvt|private|gmbh|corp|corporation|co|plc)\.?(?=\s|$)/gi, '').trim();
  const label = d.audit.files ? '' : d.audit.host.split(':')[0].replace(/^www\./, '').split('.').slice(-3, -1).find((x) => x.length > 3 && d.brand.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').includes(x.replace(/-/g, ''))) ?? '';
  const called = d.audit.files || !d.audit.pages?.length ? '' : home(d.audit)?.meta?.['og:site_name'] ?? '';
  return [...new Set([d.brand, short, label, called, ...d.also])].filter((n) => n.length > 2);
};

export const KINDS = { seo: 'SEO', aeo: 'AEO', geo: 'GEO' };
const slot = { seo: 0, aeo: 1, geo: 2 };
export const grade = (n) => (n >= 85 ? 'Strong' : n >= 70 ? 'Good' : n >= 50 ? 'Needs work' : 'Weak');
export const status = (v) => (v === null ? 'na' : v >= 0.95 ? 'pass' : v >= 0.5 ? 'part' : 'fail');

export function measure(kind, c) {
  const texts = c.pages.filter((p) => p.words >= 150 && !noindex(p));
  const english = c.pages.every((p) => !p.lang || /^en/i.test(p.lang));
  return CHECKS.filter((k) => k.w[slot[kind]] > 0).map((k) => {
    const w = k.w[slot[kind]];
    let r;
    if (c.files && (k.site === true || k.live)) r = { v: null, bad: [], found: 'Needs the site running, not files' };
    else if (k.public && c.local) r = { v: null, bad: [], found: 'Not tested on this computer: check the public address' };
    else if (k.english && !english) r = { v: null, bad: [], found: 'This rule only knows English' };
    else if (k.texts && !texts.length) r = { v: null, bad: [], found: 'No page read has 150 words or more' };
    else r = k.run(c, texts);
    const v = r.v === null || Number.isNaN(r.v) ? null : Math.max(0, Math.min(1, r.v));
    return { id: k.id, area: k.area, label: k.label, why: k.why, basis: k.basis, src: k.src, weight: w, v, status: status(v), found: r.found, bad: r.bad ?? [], fix: k.fix, next: r.next };
  });
}
// Most AI crawlers do not run JavaScript. Where they get an empty page, good headings help nobody, so the rating is held down.
export function score(checks, kind) {
  const t = checks.filter((k) => k.v !== null); const total = t.reduce((a, k) => a + k.weight, 0);
  const n = total ? (t.reduce((a, k) => a + k.weight * k.v, 0) / total) * 100 : 0;
  const areas = Object.entries(AREAS).map(([id, label]) => { const l = t.filter((k) => k.area === id); const w = l.reduce((a, k) => a + k.weight, 0); return l.length ? { id, label, score: Math.round((l.reduce((a, k) => a + k.weight * k.v, 0) / w) * 100), weight: Math.round((w / total) * 100) } : null; }).filter(Boolean);
  for (const k of checks) k.gain = k.v === null ? 0 : +(((k.weight * (1 - k.v)) / total) * 100).toFixed(1);
  const js = checks.find((k) => k.id === 'no-js'); const cap = kind === 'geo' && js && js.v !== null && js.v < 0.5 && n > 40 ? { max: 40, why: 'most pages are empty without JavaScript, and most AI crawlers do not run it' } : undefined;
  if (cap) js.gain = +Math.max(js.gain, n + js.gain - cap.max).toFixed(1);
  return { score: cap ? cap.max : Math.round(n), cap, areas, tested: t.length, all: checks.length };
}

// What each assistant can reach, from robots.txt and the pages themselves.
export function access(c) {
  const r = robots(c.robots?.text ?? '');
  // Google also reads what appears after JavaScript ran; the others mostly do not.
  const readable = (id) => c.pages.filter((p) => p.words && (inHtml(p) || (p.html && ['google', 'gemini'].includes(id))) && !noindex(p)).length;
  return Object.entries(ASSISTANTS).map(([id, a]) => ({
    id, name: a.name, src: a.src,
    bots: a.must.map((b) => ({ bot: b, ok: c.files ? null : r.allows(b, `${c.origin}/`) })), training: a.training.map((b) => ({ bot: b, ok: c.files ? null : r.allows(b, `${c.origin}/`) })),
    readable: readable(id), pages: c.pages.length, quotable: c.pages.filter((p) => !(id === 'copilot' ? /nocache|noarchive|nosnippet/.test(directives(p)) : ['google', 'gemini'].includes(id) && muted(p))).length,
  }));
}

// A prompt the owner can paste into Claude Code, or any assistant, to fix one thing.
export function prompt(k, c, kind) {
  const where = [...new Set(k.bad.map((b) => `- ${b.url}${b.note ? `: ${b.note}` : ''}`))];
  return [
    `Fix this on ${c.files ? c.target : site(c)}: ${k.label.toLowerCase()}.`,
    `Why it matters: ${k.why}`,
    `Found now: ${k.found}.`,
    where.length ? `Where:\n${where.slice(0, 15).join('\n')}${where.length > 15 ? `\n- and ${where.length - 15} more; find them the same way` : ''}` : '',
    `What to do: ${k.fix}`,
    `Rules: find the shared template or component first, so one change fixes every page. Keep the meaning and the design. Do not invent facts, numbers, reviews, names or dates: where one is missing, write [ADD: what is needed] and list it for me. Show me the change before you publish it.`,
    `Done when: /arcvance-${kind} on the same address shows “${k.label}” as passed.`,
  ].filter(Boolean).join('\n');
}
export { words, noindex };
