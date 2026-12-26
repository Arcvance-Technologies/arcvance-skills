// Everything besides the history: files, packages, risky code, GitHub and its workflows, Docker and the live site.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { git, listFiles, readText } from './history.mjs';
import { inTests } from './secrets.mjs';
export { listFiles };

export const AREAS = { keys: 'Keys and passwords', packages: 'Packages', code: 'Code', github: 'GitHub', running: 'Docker and live site' };
const DOCS = {
  history: 'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository', push: 'https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection',
  actions: 'https://docs.github.com/en/actions/reference/security/secure-use', owasp: 'https://cheatsheetseries.owasp.org', headers: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP', docker: 'https://docs.docker.com/build/building/secrets/', npm: 'https://docs.npmjs.com/cli/commands/npm-audit',
};
const c = (id, area, weight, label, why, doc) => ({ id, area, weight, label, why, doc: DOCS[doc] ?? null });
export const CHECKS = [
  c('history', 'keys', 30, 'No key or password in any commit', 'Deleting a key in a later commit does not remove it: everyone with the repository can still read the old commit.', 'history'),
  c('now', 'keys', 15, 'No key or password in today’s files', 'A key in the code goes to everyone who gets the code, and to every copy of it.', 'owasp'),
  c('envfile', 'keys', 8, 'No .env or key file in any commit', 'These files exist to hold secrets. One commit is enough to publish all of them.', 'history'),
  c('ignore', 'keys', 5, '.gitignore keeps .env files out', 'Without it, one “git add .” publishes every key.', 'history'),
  c('guard', 'keys', 5, 'Commits are checked for keys', 'A key that never gets into a commit never has to be cancelled.', 'push'),
  c('browser', 'keys', 6, 'No secret has a name that sends it to the browser', 'Names that start with NEXT_PUBLIC_, VITE_ and the like are built into the page, where every visitor can read them.', 'owasp'),
  c('lock', 'packages', 4, 'Package versions are locked', 'Without a lock file, every install can bring in a different, unchecked version.', 'npm'),
  c('known', 'packages', 12, 'No package with a known serious hole', 'Known holes are attacked by programs that search the whole internet for them.', 'npm'),
  c('spots', 'code', 15, 'Risky places in the code are safe', 'The usual ways in: commands, database questions or pages built from what a visitor typed.', 'owasp'),
  c('workflow', 'github', 8, 'Workflows cannot be misused by strangers', 'A pull request’s title or code that runs with your keys hands them over.', 'actions'),
  c('rights', 'github', 4, 'Workflows have few rights and fixed versions', 'A changed action then cannot do more than its job, and cannot change without you.', 'actions'),
  c('pushguard', 'github', 4, 'GitHub itself blocks keys', 'Push protection stops a key even when someone skips the check on their computer.', 'push'),
  c('branch', 'github', 3, 'The main branch is protected', 'It stops a force push or an unchecked change to what you ship.', 'push'),
  c('docker', 'running', 4, 'The Docker image holds no secret and does not run as root', 'Everything set while building an image can be read by whoever gets the image.', 'docker'),
  c('exposed', 'running', 12, 'The site does not hand out private files', '/.env and /.git are the first addresses attackers try.', 'owasp'),
  c('headers', 'running', 5, 'The site sends the protective headers', 'They tell the browser to refuse the most common attacks on your visitors.', 'headers'),
];

const VENDOR = /(?:^|\/)(?:node_modules|vendor|dist|build|out|\.next|coverage|\.claude|\.arcvance|third[_-]party)\/|\.min\.(?:js|css)$|(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|composer\.lock|Cargo\.lock|poetry\.lock)$/;
const CODE_FILE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|py|rb|php|go|java|kt|cs|rs|swift|dart|ex|exs|erb|ejs|hbs|twig|sh)$/i;
const SPOTS = [
  ['tls', 'Certificate check switched off', /rejectUnauthorized\s*:\s*false|\bverify\s*=\s*False\b|NODE_TLS_REJECT_UNAUTHORIZED\W+0|InsecureSkipVerify\s*:\s*true|VERIFYPEER\s*,\s*(?:false|0)/],
  ['sql', 'Database question built from pieces of text', /(?:query|execute|raw|Unsafe|prepare)\w*\(\s*(?:`[^`]*\$\{|["'][^"']*["']\s*(?:\+|%|\.\s*\$)|f["'])|\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^;"'`]*["'`]?\s*(?:\+\s*(?:req|request|params|input)|\$\{\s*(?:req|request|params|input))/i],
  ['command', 'Command built from pieces of text', /\bexec(?:Sync)?\(\s*(?:`[^`]*\$\{|["'][^"']*["']\s*\+)|shell\s*[:=]\s*[Tt]rue|os\.system\(|\bshell_exec\(|\bpassthru\(/],
  ['eval', 'Text that is run as code', /(?<![\w.])eval\(|new Function\(|pickle\.loads?\(|yaml\.load\((?!.*Safe)|\bunserialize\(|Marshal\.load/],
  ['html', 'Text put into a page as HTML', /dangerouslySetInnerHTML|\.(?:inner|outer)HTML\s*\+?=(?!=)|\bv-html\b|document\.write\(|\{@html|\{!!|\|\s*safe\b|\bhtml_safe\b/],
  ['input', 'File, address or redirect chosen by the visitor', /(?:readFile\w*|createReadStream|sendFile|unlink\w*|open|fetch|axios(?:\.\w+)?|redirect)\(\s*[^)\n]*\b(?:req|request)\.(?:query|body|params|args|GET|POST)/],
  ['token', 'Sign-in token not checked, or signed with a fixed text', /jwt\.decode\(|algorithms?\W{1,6}none\b|jwt\.(?:sign|verify)\([^,]+,\s*["'`]/i],
  ['random', 'Guessable random number for something secret', /(?:token|secret|passw|otp|session|code|reset|invite)\w*\W.{0,60}(?:Math\.random|random\.(?:random|randint|choice)|\brand\()/i],
  ['hash', 'Weak hash', /createHash\(\s*["'](?:md5|sha1)["']|hashlib\.(?:md5|sha1)\(|\bmd5\(/i],
  ['cors', 'Every website may call this', /Access-Control-Allow-Origin["'\s,:]+\*|\bcors\(\s*\)|origin\s*:\s*(?:true|["']\*["'])/],
  ['cookie', 'Cookie without its protection', /httpOnly\s*:\s*false|(?<!in)secure\s*:\s*false/i],
  ['log', 'Password or token written to a log', /(?:console\.\w+|logger?\.\w+|print(?:ln)?)\([^)]*\b(?:password|passwd|secret|token|authorization)\b(?!["'\w ])/i],
  ['debug', 'Debug mode', /\bDEBUG\s*=\s*True\b|app\.run\([^)]*debug\s*=\s*True|APP_DEBUG\s*=\s*true/],
];
const PER_KIND = 8;
export function findSpots(root, files) {
  const out = []; const n = {}; const more = {};
  for (const f of files) {
    if (!CODE_FILE.test(f) || VENDOR.test(f) || inTests(f)) continue;
    const t = readText(root, f, 800_000); if (t === null) continue;
    t.split(/\r?\n/).forEach((l, i) => {
      if (l.length > 2000 || /^\s*(?:\/\/|#|\*|<!--)/.test(l)) return;
      const hit = SPOTS.find(([, , re]) => re.test(l)); if (!hit) return;
      if ((n[hit[0]] = (n[hit[0]] ?? 0) + 1) > PER_KIND) { more[hit[0]] = (more[hit[0]] ?? 0) + 1; return; }
      out.push({ id: `S${out.length + 1}`, kind: hit[0], label: hit[1], file: f, line: i + 1 });
    });
  }
  return { spots: out, more };
}

const res = (status, found, bad = []) => ({ status, found, bad });
const na = (why) => res('na', why);
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const tool = (cmd, args, cwd, ms = 90_000) => spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout: ms, maxBuffer: 128 * 1024 * 1024, shell: process.platform === 'win32' });
const SECRETISH = /SECRET|PRIVATE|SERVICE_ROLE|PASSWORD|PASSWD|_TOKEN|ADMIN_KEY/;

export function packages(root, files) {
  const own = files.filter((f) => !VENDOR.test(f.replace(/[^/]+$/, '')));
  const manifests = own.filter((f) => /(?:^|\/)(?:package\.json|requirements[\w.-]*\.txt|pyproject\.toml|Gemfile|composer\.json|go\.mod|Cargo\.toml)$/.test(f) && !inTests(f));
  if (!manifests.length) return { lock: na('No package list was found'), known: na('No package list was found') };
  const hasDeps = (f) => { if (!f.endsWith('package.json')) return true; const j = json(readText(root, f) ?? ''); return !!j && Object.keys({ ...j.dependencies, ...j.devDependencies }).length > 0; };
  const needing = manifests.filter(hasDeps);
  if (!needing.length) return { lock: res('pass', 'The project uses no packages'), known: res('pass', 'The project uses no packages') };
  const LOCK = { 'package.json': ['package-lock.json', 'npm-shrinkwrap.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb'], 'pyproject.toml': ['poetry.lock', 'uv.lock', 'pdm.lock'], Gemfile: ['Gemfile.lock'], 'composer.json': ['composer.lock'], 'go.mod': ['go.sum'], 'Cargo.toml': ['Cargo.lock'] };
  const upward = (f, names) => { let d = path.posix.dirname(f); for (;;) { const hit = names.map((n) => (d === '.' ? n : `${d}/${n}`)).find((x) => own.includes(x)); if (hit) return hit; if (d === '.') return null; d = path.posix.dirname(d); } };
  const loose = []; const locks = new Set();
  for (const f of needing) {
    const name = path.posix.basename(f);
    if (LOCK[name]) { const k = upward(f, LOCK[name]); if (k) locks.add(k); else loose.push(f); } else if (/^requirements/.test(name)) { if ((readText(root, f) ?? '').split('\n').some((l) => /^\s*[A-Za-z]/.test(l) && !/==|@/.test(l))) loose.push(f); locks.add(f); }
  }
  const lock = loose.length ? res(locks.size ? 'part' : 'fail', `${loose.length} package ${loose.length === 1 ? 'list has' : 'lists have'} no fixed versions`, loose) : res('pass', 'Every package list has its lock file');
  const bad = []; const notes = []; let done = 0; let worst = 0;
  for (const k of [...locks].slice(0, 6)) {
    const base = path.posix.basename(k); const dir = path.join(root, path.posix.dirname(k));
    if (base === 'package-lock.json' || base === 'npm-shrinkwrap.json' || base === 'pnpm-lock.yaml') {
      const pnpm = base === 'pnpm-lock.yaml'; const r = pnpm ? tool('pnpm', ['audit', '--json'], dir) : tool('npm', ['audit', '--json', '--package-lock-only'], dir); const j = json(r.stdout);
      const v = j?.metadata?.vulnerabilities; if (!v) { notes.push(`${k}: ${r.error?.code === 'ENOENT' ? `${pnpm ? 'pnpm' : 'npm'} is not installed` : 'the package service did not answer'}`); continue; }
      done++; worst += (v.high ?? 0) + (v.critical ?? 0);
      const list = pnpm ? Object.values(j.advisories ?? {}).map((a) => ({ name: a.module_name, severity: a.severity, title: a.title, fix: a.patched_versions })) : Object.values(j.vulnerabilities ?? {}).map((a) => ({ name: a.name, severity: a.severity, title: a.via?.find((x) => x.title)?.title ?? 'through another package', fix: a.fixAvailable }));
      for (const a of list.filter((x) => ['high', 'critical'].includes(x.severity))) bad.push(`${a.name} (${a.severity}): ${a.title}${a.fix ? '' : ', no fix yet'}`);
      const low = (v.moderate ?? 0) + (v.low ?? 0); if (low) notes.push(`${k}: ${low} less serious`);
    } else if (/^requirements/.test(base)) {
      const r = tool('pip-audit', ['-r', path.join(root, k), '-f', 'json', '--progress-spinner', 'off'], dir, 180_000); const j = json(r.stdout);
      if (!j) { notes.push(`${k}: install pip-audit to check it`); continue; }
      done++; for (const d of j.dependencies ?? []) for (const x of d.vulns ?? []) { worst++; bad.push(`${d.name} ${d.version}: ${x.id}${x.fix_versions?.length ? `, fixed in ${x.fix_versions[0]}` : ', no fix yet'}`); }
    } else notes.push(`${k}: not checked here. Use ${{ 'yarn.lock': 'yarn npm audit', 'Gemfile.lock': 'bundler-audit', 'composer.lock': 'composer audit', 'go.sum': 'govulncheck', 'Cargo.lock': 'cargo audit' }[base] ?? 'the audit tool of that language'}`);
  }
  if (locks.size > 6) notes.push(`${locks.size - 6} more lock files were not checked`);
  const known = !done ? na(notes.join('; ') || 'There is no lock file to check') : worst ? res('fail', `${worst} serious${notes.length ? `; ${notes.join('; ')}` : ''}`, bad) : res(notes.some((x) => /not checked|did not|install/.test(x)) ? 'part' : 'pass', `None serious${notes.length ? `; ${notes.join('; ')}` : ''}`);
  return { lock, known };
}

const UNTRUSTED = /\$\{\{[^}]*(?:github\.event\.(?:issue|pull_request|comment|review|review_comment|discussion|pages|commits|head_commit)\b[^}]*\.(?:title|body|ref|label|message|name|email|page_name)|github\.head_ref)[^}]*\}\}/;
function workflows(root, files) {
  const list = files.filter((f) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(f)); if (!list.length) return { workflow: na('There are no workflows'), rights: na('There are no workflows') };
  const bad = []; const soft = [];
  for (const f of list) {
    const lines = (readText(root, f) ?? '').split(/\r?\n/); const text = lines.join('\n'); let run = -1; let pinned = true;
    lines.forEach((l, i) => {
      const indent = l.search(/\S/); if (indent < 0) return;
      if (run >= 0 && indent <= run) run = -1;
      const r = l.match(/^(\s*(?:-\s+)?)run\s*:/); if (r) run = r[1].length;
      if (run >= 0 && UNTRUSTED.test(l)) bad.push(`${f}:${i + 1} runs text that a stranger can write`);
      const u = l.match(/uses\s*:\s*["']?([\w.-]+)\/([\w./-]+)@([\w./-]+)/); if (u && !['actions', 'github'].includes(u[1]) && !/^[0-9a-f]{40}$/.test(u[3])) { soft.push(`${f}:${i + 1} ${u[1]}/${u[2]}@${u[3]} is not fixed to a commit`); pinned = false; }
    });
    if (/pull_request_target/.test(text) && /ref\s*:.*(?:head\.(?:sha|ref)|head_ref)/.test(text)) bad.push(`${f} runs a stranger’s pull request with your keys (pull_request_target)`);
    if (!/^\s*permissions\s*:/m.test(text)) soft.push(`${f} does not say which rights it needs (permissions)`);
  }
  return { workflow: bad.length ? res('fail', `${bad.length} dangerous ${bad.length === 1 ? 'place' : 'places'}`, bad) : res('pass', `${list.length} ${list.length === 1 ? 'workflow' : 'workflows'} read, none runs text from strangers`), rights: soft.length ? res('part', `${soft.length} to tighten`, soft) : res('pass', 'Rights are limited and versions are fixed') };
}

function github(name) {
  const no = (w) => ({ pushguard: na(w), branch: na(w) }); if (!name) return no('The repository is not on GitHub');
  const api = (p) => { const r = tool('gh', ['api', `repos/${name}${p}`], undefined, 30_000); return { ok: r.status === 0, j: json(r.stdout), err: r.stderr ?? '', missing: r.error?.code === 'ENOENT' }; };
  const repo = api(''); if (repo.missing) return no('Install GitHub’s own tool, gh, to check this'); if (!repo.ok) return no('GitHub did not let us read the settings. Run gh auth login');
  const s = repo.j.security_and_analysis; const on = (k) => s?.[k]?.status === 'enabled';
  const pushguard = !s ? na('Only an admin of the repository can see this setting') : on('secret_scanning_push_protection') ? res('pass', 'Push protection is on') : res(on('secret_scanning') ? 'part' : 'fail', on('secret_scanning') ? 'GitHub looks for keys but does not block them' : repo.j.private ? 'Off. On a private repository it may need a paid plan' : 'Off, and it is free for a public repository');
  const rules = api(`/rules/branches/${encodeURIComponent(repo.j.default_branch)}`); const old = api(`/branches/${encodeURIComponent(repo.j.default_branch)}`);
  const protectedNow = (rules.ok && rules.j?.length > 0) || old.j?.protected === true;
  return { public: !repo.j.private, pushguard, branch: !rules.ok && !old.ok ? na('GitHub did not let us read the rules') : protectedNow ? res('pass', `${repo.j.default_branch} is protected`) : res('fail', `${repo.j.default_branch} has no protection`) };
}

function docker(root, files) {
  const list = files.filter((f) => /(?:^|\/)(?:[\w.-]*\.)?Dockerfile(?:\.[\w-]+)?$/i.test(f) && !inTests(f)); if (!list.length) return na('There is no Dockerfile');
  const bad = []; let hard = false; const ignore = (readText(root, '.dockerignore') ?? '').split(/\r?\n/).some((l) => /^\*?\*?\/?\.env/.test(l.trim()));
  for (const f of list) { const t = readText(root, f) ?? ''; t.split(/\r?\n/).forEach((l, i) => { if (/^\s*(?:ENV|ARG)\s+\w*(?:SECRET|TOKEN|PASSWORD|PRIVATE_KEY|API_KEY)\w*(?:=|\s+)\S+/i.test(l)) { bad.push(`${f}:${i + 1} puts a secret into the image`); hard = true; } });
    if (!/^\s*USER\s+(?!root\b|0\b)/mi.test(t)) bad.push(`${f} runs as root (no USER line)`); if (/^\s*(?:COPY|ADD)\s+(?:--\S+\s+)*\.\/?\s/mi.test(t) && !ignore) bad.push(`${f} copies everything, and .dockerignore does not keep .env out`); }
  return bad.length ? res(hard ? 'fail' : 'part', `${bad.length} to fix`, bad) : res('pass', 'Nothing found');
}

export async function site(address) {
  if (!address) return { exposed: na('No website address was given'), headers: na('No website address was given') };
  const at = (p, o = {}) => fetch(new URL(p, address), { redirect: 'follow', signal: AbortSignal.timeout(15_000), headers: { 'user-agent': 'arcvance-skills security check' }, ...o });
  let home; try { home = await at('/'); } catch (e) { const w = `The site did not answer (${e.cause?.code ?? e.name})`; return { exposed: na(w), headers: na(w) }; }
  const open = []; let failed = 0;
  // Only whether the file is there: what is in it is not kept.
  for (const [p, re] of [['/.env', /^\s*(?:export\s+)?[A-Z][A-Z0-9_]*\s*=/m], ['/.git/HEAD', /^(?:ref:\s|[0-9a-f]{40})/], ['/.env.production', /^\s*(?:export\s+)?[A-Z][A-Z0-9_]*\s*=/m]]) { try { const r = await at(p, { redirect: 'manual' }); const t = r.status === 200 ? (await r.text()).slice(0, 4000) : ''; if (t && !/<html|<!doctype/i.test(t) && re.test(t)) open.push(`${p} can be downloaded by anyone`); } catch { failed++; } }
  const h = home.headers; const lack = []; const local = /^(?:localhost|127\.|\[::1)/.test(new URL(address).hostname);
  if (!local && !home.url.startsWith('https:')) lack.push('The site opens without https'); if (!local && !h.get('strict-transport-security')) lack.push('Strict-Transport-Security is missing');
  if (!h.get('content-security-policy')) lack.push('Content-Security-Policy is missing'); if (!/nosniff/i.test(h.get('x-content-type-options') ?? '')) lack.push('X-Content-Type-Options: nosniff is missing');
  if (!h.get('x-frame-options') && !/frame-ancestors/.test(h.get('content-security-policy') ?? '')) lack.push('Nothing stops other sites from showing yours in a frame');
  return { exposed: open.length ? res('fail', `${open.length} private ${open.length === 1 ? 'file is' : 'files are'} open to everyone`, open) : failed === 3 ? na('The site did not answer') : res('pass', '/.env and /.git are not reachable'), headers: lack.length ? res(lack.length > 2 ? 'fail' : 'part', `${lack.length} missing`, lack) : res('pass', 'All there') };
}

export async function runChecks({ root, name, address, bare }) {
  const files = listFiles(root); const at = {};
  // Would git keep a .env file out? Asked of git itself, so nested and global rules count.
  const probe = ['.env', '.env.local', '.env.production'].filter((f) => !git(root, ['check-ignore', '-q', '--no-index', f]).ok);
  at.ignore = !probe.length ? res('pass', '.env, .env.local and .env.production are ignored') : res(probe.includes('.env') ? 'fail' : 'part', `Not ignored: ${probe.join(', ')}`);
  const hook = git(root, ['rev-parse', '--git-path', 'hooks/pre-commit']).out; const hookText = hook && !bare ? (() => { try { return fs.readFileSync(path.resolve(root, hook), 'utf8'); } catch { return ''; } })() : '';
  const SCAN = /secure\.mjs|gitleaks|trufflehog|detect-secrets|ggshield|git-secrets|secretlint|talisman/i;
  const cfg = files.filter((f) => /^\.github\/workflows\/|^\.gitlab-ci|^\.husky\/|^\.pre-commit-config|^lefthook/.test(f)).filter((f) => SCAN.test(readText(root, f) ?? ''));
  const gh = github(name);
  at.guard = SCAN.test(hookText) || cfg.length ? res('pass', cfg[0] ? `Checked by ${cfg[0]}` : 'Checked before every commit on this computer') : gh.pushguard.status === 'pass' ? res('part', 'Only by GitHub, when it is pushed') : res('fail', 'Nothing checks a commit for keys');
  const pub = [];
  for (const f of files) { if (VENDOR.test(f) || inTests(f) || !(CODE_FILE.test(f) || /(?:^|\/)\.env|\.(?:json|ya?ml|toml)$/.test(f))) continue; const t = readText(root, f, 800_000); if (t && /PUBLIC_|VITE_|REACT_APP_/.test(t)) t.split(/\r?\n/).forEach((l, i) => { const m = l.match(/\b(?:(?:NEXT|EXPO|NUXT|GATSBY)_PUBLIC_|PUBLIC_|VITE_|REACT_APP_)\w+/); if (m && SECRETISH.test(m[0]) && !/PUBLISHABLE|ANON|PUBLIC_KEY|MAPBOX/.test(m[0]) && pub.length < 20) pub.push(`${m[0]} in ${f}:${i + 1}`); }); }
  at.browser = pub.length ? res('fail', `${new Set(pub.map((x) => x.split(' ')[0])).size} found`, pub) : res('pass', 'None found');
  Object.assign(at, packages(root, files), workflows(root, files), { pushguard: gh.pushguard, branch: gh.branch, docker: docker(root, files) }, await site(address));
  return { at, files, public: gh.public ?? null, ...findSpots(root, files) };
}

export const WORDS = [[90, 'Strong'], [75, 'Good'], [55, 'Fair'], [41, 'Weak'], [0, 'Act now']];
export const grade = (n) => WORDS.find(([min]) => n >= min)[1];
const VALUE = { pass: 1, part: 0.5, fail: 0 };
// A working key that others can read outweighs everything that is right.
export function score(checks, open) {
  const t = checks.filter((x) => x.status !== 'na'); const all = t.reduce((a, x) => a + x.weight, 0); if (!all) return { score: 0, tested: 0, all: checks.length, capped: false };
  const n = Math.round((100 * t.reduce((a, x) => a + x.weight * VALUE[x.status], 0)) / all); const capped = open && n > 40;
  return { score: capped ? 40 : n, tested: t.length, all: checks.length, capped, areas: Object.entries(AREAS).map(([id, label]) => { const g = t.filter((x) => x.area === id); const w = g.reduce((a, x) => a + x.weight, 0); return { id, label, score: w ? Math.round((100 * g.reduce((a, x) => a + x.weight * VALUE[x.status], 0)) / w) : null }; }) };
}
