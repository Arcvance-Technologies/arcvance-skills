// An honest look at a codebase, also one that somebody else built: what is risky, what is missing, where to start.
import crypto from 'node:crypto';
import { kit } from './web.mjs';
import { runtime } from './care.mjs';
import { packages, findSpots, listFiles } from '../secure/checks.mjs';
import { git, readText, scanFiles } from '../secure/history.mjs';
import { inTests } from '../secure/secrets.mjs';

const { c, res, na, some } = kit; const j = (x) => ({ ...x, judge: true });
export const title = 'Code audit'; export const goal = 'Whether somebody can safely keep building on this code, and what to repair first.';
export const AREAS = { safe: 'Safety', tests: 'Tests', build: 'Structure', parts: 'Packages', hand: 'Taking it over' };
export const CHECKS = [
  c('keys', 'safe', 10, 'No key or password in the files', 'It goes to everyone who gets the code. The commits are checked by /arcvance-secure.'),
  j(c('spots', 'safe', 10, 'Risky places in the code are safe', 'The usual ways in: commands, database questions or pages built from what a visitor typed.', 'https://cheatsheetseries.owasp.org')),
  j(c('access', 'safe', 10, 'Everyone sees and changes only their own data', 'The most common serious hole: signed in as one customer, reading another’s orders.', 'https://owasp.org/Top10/')),
  c('exist', 'tests', 8, 'There are tests', 'Without them every change is a guess.'),
  j(c('run', 'tests', 10, 'The tests run and pass', 'Tests nobody can run protect nothing.')),
  c('ci', 'tests', 5, 'Tests run by themselves on every change', 'What depends on someone remembering it is forgotten.'),
  c('big', 'build', 5, 'Files have a size a person can follow', 'In a very long file nobody sees what a change breaks.'),
  c('twins', 'build', 5, 'Little code is copied', 'A mistake in a copied part has to be found and fixed in every copy.'),
  c('silent', 'build', 6, 'Errors are not swallowed', 'An empty catch hides the problem until a customer reports it.'),
  j(c('shape', 'build', 8, 'Each part has one clear job', 'When everything knows everything, a small change becomes a big one.')),
  c('lint', 'build', 3, 'A linter or type check is set up', 'It finds typing mistakes for free.'),
  c('known', 'parts', 9, 'No package with a known serious hole', 'Known holes are attacked by programs that search the whole internet for them.'),
  c('lock', 'parts', 3, 'Package versions are locked', 'Otherwise every install can bring in something else.'),
  c('runtime', 'parts', 4, 'The language version is still looked after', 'After its end date, holes in it are no longer closed.', 'https://endoflife.date'),
  c('readme', 'hand', 5, 'The README says how to start it', 'The first day of a new developer depends on it.'),
  c('env', 'hand', 4, 'Every setting it needs is written down', 'A missing one shows up as a strange error on the first day, or live.'),
  c('people', 'hand', 2, 'More than one person knows the code', 'If the only one leaves, the knowledge leaves too.'),
];

const SKIP = /(?:^|\/)(?:node_modules|vendor|dist|build|out|\.next|coverage|\.claude|\.arcvance|third[_-]party|generated|__generated__|migrations?)\/|\.min\.\w+$|\.d\.ts$/;
const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|py|rb|php|go|java|kt|cs|rs|swift|dart|exs?)$/i;
const TEST = (f) => /(?:^|\/)(?:tests?|specs?|__tests__|e2e|cypress)\/|[._-](?:test|spec)\.\w+$|(?:^|\/)test_\w+\.py$|_test\.(?:go|py|rb)$|Tests?\.(?:java|kt|cs|swift)$/.test(f);
const line = (t, i) => t.slice(0, i).split('\n').length;

export function copies(texts, size = 8) {
  const seen = new Map(); const copied = new Map(); const pairs = new Map(); let total = 0;
  for (const [f, t] of texts) {
    const l = t.split(/\r?\n/).map((x, i) => [x.trim(), i + 1]).filter(([x]) => x.length > 3 && !/^(?:\/\/|#|\*|\/\*|import\b|export \{|from\b|use\b|require|using\b|package\b)/.test(x)); total += l.length; copied.set(f, new Set());
    for (let i = 0; i + size <= l.length; i++) { const h = crypto.createHash('sha1').update(l.slice(i, i + size).map((x) => x[0]).join('\n')).digest('base64'); const at = seen.get(h); if (!at) { seen.set(h, [f, l[i][1], i]); continue; } if (at[0] === f && i - at[2] < size) continue; for (let k = 0; k < size; k++) copied.get(f).add(i + k); const p = `${at[0]} and ${f}`; const was = pairs.get(p); if (!was) pairs.set(p, { n: size, a: at[1], b: l[i][1], last: i }); else { was.n += Math.min(size, i - was.last); was.last = i; } }
  }
  const n = [...copied.values()].reduce((a, s) => a + s.size, 0); return { share: total ? n / total : 0, pairs: [...pairs].sort((a, b) => b[1].n - a[1].n).slice(0, 8).map(([p, x]) => { const [a, b] = p.split(' and '); return `${x.n} lines: ${a}:${x.a} and ${b}:${x.b}`; }) };
}

export async function measure({ root, log }) {
  if (!root) throw new Error('Give a folder with code.');
  const files = listFiles(root); const code = files.filter((f) => CODE.test(f) && !SKIP.test(f)); if (!code.length) throw new Error('There is no code in this folder that can be checked.');
  const own = code.filter((f) => !TEST(f)); const tests = code.filter(TEST); const at = {}; const texts = own.map((f) => [f, readText(root, f, 800_000)]).filter((x) => x[1]); const lines = texts.map(([f, t]) => [f, t.split('\n').length]); const all = lines.reduce((a, x) => a + x[1], 0);
  log(`${some(own.length, 'file')} of code, ${all} lines`);
  const keys = scanFiles(root, files).filter((k) => !k.test && !inTests(k.file)); const sure = keys.filter((k) => k.sure); at.keys = sure.length ? res('fail', some(sure.length, 'key or password', 'keys or passwords'), sure.map((k) => `${k.label}, ${k.file}:${k.line}`)) : keys.length ? res('part', `${keys.length} to look at`, keys.map((k) => `${k.label}, ${k.file}:${k.line}`)) : res('pass', 'None found');
  const share = tests.length / Math.max(1, own.length); at.exist = !tests.length ? res('fail', `None, for ${some(own.length, 'file')} of code`) : share < 0.15 && own.length > 6 ? res('part', `${some(tests.length, 'test file')} for ${some(own.length, 'file')} of code`) : res('pass', `${some(tests.length, 'test file')} for ${some(own.length, 'file')} of code`);
  const ci = files.filter((f) => /^\.github\/workflows\/.+\.ya?ml$|^\.gitlab-ci\.yml$|^\.circleci\/config\.yml$|^bitbucket-pipelines\.yml$|^azure-pipelines\.yml$/.test(f)); const runs = ci.filter((f) => /\btest\b|pytest|rspec|phpunit|vitest|jest|playwright/i.test(readText(root, f) ?? '')); at.ci = runs.length ? res('pass', `In ${runs[0]}`) : ci.length ? res('part', 'There is automation, but it runs no tests', ci) : res('fail', 'Nothing runs by itself');
  const long = lines.filter((x) => x[1] > 500).sort((a, b) => b[1] - a[1]); at.big = !long.length ? res('pass', `The longest has ${Math.max(...lines.map((x) => x[1]))} lines`) : res(long.length > 5 || long[0][1] > 1500 ? 'fail' : 'part', `${long.length} with more than 500 lines`, long.map(([f, n]) => `${f}: ${n} lines`));
  const t = copies(texts); const pc = Math.round(t.share * 100); at.twins = res(pc < 5 ? 'pass' : pc < 12 ? 'part' : 'fail', `${pc}% of the lines`, pc < 5 ? [] : t.pairs);
  const silent = texts.flatMap(([f, s]) => [...s.matchAll(/catch\s*(?:\([^)]*\))?\s*\{\s*\}|\.catch\(\s*\(\s*\w*\s*\)\s*=>\s*\{\s*\}\s*\)|except[^\n:]*:\s*\n\s+pass\b/g)].map((m) => `${f}:${line(s, m.index)}`)); at.silent = silent.length ? res(silent.length > 5 ? 'fail' : 'part', some(silent.length, 'place'), silent) : res('pass', 'None found');
  const names = files.join('\n'); const pkg = readText(root, 'package.json') ?? ''; const lint = /(?:^|\n|\/)(?:\.eslintrc[\w.]*|eslint\.config\.\w+|biome\.jsonc?|tsconfig\.json|\.rubocop\.yml|\.golangci\.ya?ml|phpstan\.neon(?:\.dist)?|mypy\.ini|ruff\.toml|analysis_options\.yaml|\.flake8)(?=\n|$)/.test(names) || /"(?:eslint|@biomejs\/biome|oxlint|typescript)"/.test(pkg) || /\[tool\.(?:ruff|mypy|pylint)/.test(readText(root, 'pyproject.toml') ?? ''); at.lint = own.every((f) => /\.(?:go|rs|java|kt|cs|swift)$/.test(f)) || lint ? res('pass', 'Found') : res('fail', 'None found');
  log('checking packages'); const p = packages(root, files); at.known = p.known; at.lock = p.lock; at.runtime = await runtime(root, files);
  const readme = files.find((f) => /^readme(?:\.\w+)?$/i.test(f)); const rt = readme ? readText(root, readme) ?? '' : ''; const start = /```[\s\S]*?(?:npm|pnpm|yarn|bun|pip|poetry|uv|bundle|composer|go run|cargo|docker|make|flutter|mvn|gradle|python|node|php)\b/i.test(rt); at.readme = !readme ? res('fail', 'There is no README') : start ? res('pass', 'With commands') : res('part', 'There is a README, without a command to start it');
  const need = new Map(); for (const [f, s] of texts) for (const m of s.matchAll(/process\.env\.([A-Z][A-Z0-9_]+)|process\.env\[['"]([A-Z][A-Z0-9_]+)['"]\]|import\.meta\.env\.([A-Z][A-Z0-9_]+)|os\.(?:environ\.get\(|environ\[|getenv\()\s*['"]([A-Z][A-Z0-9_]+)|ENV(?:\[|\.fetch\()\s*['"]([A-Z][A-Z0-9_]+)|\benv\(\s*['"]([A-Z][A-Z0-9_]+)/g)) { const n = m.slice(1).find(Boolean); if (!/^(?:NODE_ENV|PATH|HOME|CI|PORT|TZ|DEV|PROD|MODE|SSR|BASE_URL|TMPDIR|USER|SHELL|DEBUG)$/.test(n) && !need.has(n)) need.set(n, `${f}:${line(s, m.index)}`); }
  const told = files.filter((f) => /(?:^|\/)\.env\.(?:example|sample|template|dist)$|(?:^|\/)env\.example$/.test(f)).map((f) => readText(root, f) ?? '').join('\n') + rt; const miss = [...need].filter(([n]) => !new RegExp(`\\b${n}\\b`).test(told)); at.env = !need.size ? na('It reads no settings from the environment') : miss.length ? res(miss.length > need.size / 2 ? 'fail' : 'part', `${miss.length} of ${need.size} not written down`, miss.map(([n, w]) => `${n}, used in ${w}`)) : res('pass', `All ${need.size}`);
  // Where work happens most and files are longest, mistakes are most likely: read those first.
  const g = git(root, ['log', '--since=1 year ago', '--no-merges', '--format=%x01%aN', '--name-only', '-n', '3000']); const churn = new Map(); const who = new Map(); if (g.ok) for (const part of g.out.split('\x01').slice(1)) { const [name, ...fs] = part.split('\n'); who.set(name, (who.get(name) ?? 0) + 1); for (const f of fs) if (f) churn.set(f, (churn.get(f) ?? 0) + 1); }
  const total = [...who.values()].reduce((a, b) => a + b, 0); const most = Math.max(0, ...who.values()); at.people = !total ? na('There are no commits of the last year') : who.size > 1 && most / total < 0.9 ? res('pass', `${who.size} people in the last year`) : res('part', who.size === 1 ? 'One person wrote everything in the last year' : `One person wrote ${Math.round((100 * most) / total)}% of the last year`);
  const hot = lines.map(([f, n]) => ({ file: f, lines: n, changes: churn.get(f) ?? 0 })).sort((a, b) => (b.changes + 1) * Math.sqrt(b.lines) - (a.changes + 1) * Math.sqrt(a.lines)).slice(0, 10); const { spots, more } = findSpots(root, files);
  if (!spots.length) at.spots = res('pass', 'No risky place found');
  const script = (() => { try { return JSON.parse(pkg).scripts?.test; } catch { return null; } })();
  return { at, size: { files: own.length, lines: all, tests: tests.length }, hot, spots, more, judge: { hint: 'Read these files first: they change most and are longest.', hot, spots, test: script ? 'npm test' : null }, capped: sure.length > 0, unread: ['how it behaves with many users at once', 'anything outside this folder, such as the hosting and the database itself', 'older commits: /arcvance-secure reads those', ...(Object.keys(more).length ? [`more risky places of the same kinds (${Object.entries(more).map(([k, n]) => `${n} ${k}`).join(', ')})`] : [])] };
}
