// The security check: planted keys in every corner of a history must be found, and never shown.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { scanLine, mask, secretFile, isEnvFile } from '../src/skills/arcvance/scripts/secure/secrets.mjs';
import { score, CHECKS, findSpots } from '../src/skills/arcvance/scripts/secure/checks.mjs';
import { cleanUrl, githubName } from '../src/skills/arcvance/scripts/secure/history.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEC = path.join(repo, 'src/skills/arcvance/scripts/secure.mjs');
// Made up here, piece by piece, so that this file itself holds nothing that looks like a key.
const chars = 'Zk7Qw2Rt9Yb4Nm6Vc3Xs8Lp5Hj1Gf0DqTzWuEiAoSdPkBvMnCx';
const some = (n, from = 0) => Array.from({ length: n }, (_, i) => chars[(from * 7 + i * 3 + ((i / 17) | 0)) % chars.length]).join('');
const GH = (k) => ['gh', 'p_', some(36, k)].join(''); const AWS = ['AK', 'IA', 'Q7RT2YB4NM6VC3XS'].join(''); const LIVE = ['sk', '_live_', some(24, 3)].join('');
const PEM = ['-----BEGIN RSA ', 'PRIVATE KEY-----'].join('');
const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.com', NODE_NO_WARNINGS: '1', PATH: process.env.PATH };
const g = (d, ...a) => { const r = spawnSync('git', a, { cwd: d, encoding: 'utf8', env }); assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
const sec = (d, ...a) => spawnSync(process.execPath, [SEC, ...a], { cwd: d, encoding: 'utf8', env });
const put = (d, f, t) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); };
const commit = (d, m, files = {}) => { for (const [f, t] of Object.entries(files)) put(d, f, t); g(d, 'add', '-A'); g(d, 'commit', '-qm', m); };
const fresh = () => { const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'arc-sec-'))); g(d, 'init', '-q', '-b', 'main'); return d; };
const dirOf = (d, r) => path.join(d, r.stdout.match(/^dir: (.*)$/m)[1]);
const everything = (dir) => fs.readdirSync(dir).filter((f) => !f.endsWith('.pdf')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');

test('keys of known services are recognised, and look-alikes are left alone', () => {
  const hit = (l, f = 'src/a.js') => scanLine(l, f);
  for (const [line, rule] of [[`const t = "${GH(1)}"`, 'github'], [`id: ${AWS}`, 'aws'], [`stripe("${LIVE}")`, 'stripe'], [PEM, 'private-key'], [`"postgres://app:${some(14, 2)}@db.shop.in/x"`, 'url'], [`dbPassword: "${some(16, 4)}"`, 'named'], [`//registry.npmjs.org/:_authToken=${some(30, 5)}`, 'npmrc']]) assert.equal(hit(line)[0]?.rule, rule, rule);
  for (const line of ['const token = process.env.API_TOKEN', 'password: "your-password-here"', 'apiKey: "<YOUR_KEY>"', 'token = "${{ secrets.NPM_TOKEN }}"', 'const passwordLabel = "Password must have 8 letters"', 'href="https://user:pass@example.com"', 'postgres://postgres:postgres@localhost:5432/app', 'const tokenType = "bearer"', 'publicKey: "abc12345def67890"', 'AKIAIOSFODNN7EXAMPLE', 'integrity: "sha512-abc123def456ghi789"', 'secretName: "app-secret"']) assert.deepEqual(hit(line).filter((x) => x.sure), [], line);
  assert.deepEqual(hit(`"scripts/secrets.mjs": "${'3f9a1c7e'.repeat(8)}",`, '.claude/arcvance-skills.json'), [], 'a checksum next to a file name is no key'); assert.equal(hit(`"api_key": "${'3f9a1c7e'.repeat(8)}"`).length, 1);
  assert.deepEqual(hit('password: "changeme123"'), []); assert.deepEqual(hit('const token = process.env.API_TOKEN'), []);
  const role = (r) => ['ey', 'JhbGciOiJIUzI1NiJ9.', Buffer.from(JSON.stringify({ role: r, iss: 'supabase' })).toString('base64url'), '.', some(43, 6)].join('');
  assert.equal(hit(`key="${role('service_role')}"`)[0].sure, true); assert.deepEqual(hit(`key="${role('anon')}"`), [], 'the public Supabase key is meant to be public');
});

test('a value in a .env file counts without quotes, and a sample file is only looked at', () => {
  assert.equal(scanLine(`DB_PASSWORD=${some(18, 1)}`, '.env')[0].sure, true); assert.equal(scanLine(`DB_PASSWORD=${some(18, 1)}`, 'api/.env.production')[0].sure, true);
  assert.equal(scanLine(`DB_PASSWORD=${some(18, 1)}`, '.env.example')[0].sure, false); assert.deepEqual(scanLine('DB_PASSWORD=', '.env.example'), []); assert.deepEqual(scanLine('PORT=3000', '.env'), []);
  assert.ok(isEnvFile('web/.env.local')); assert.ok(!isEnvFile('.env.example')); assert.ok(!isEnvFile('src/env.js'));
  assert.ok(secretFile('deploy/id_rsa')); assert.ok(secretFile('app.keystore')); assert.equal(secretFile('id_rsa.pub'), null);
});

test('a mask never helps to guess the value', () => {
  assert.doesNotMatch(mask('hunter2Z9'), /hunter|Z9/); assert.equal(mask(GH(1)).includes(GH(1).slice(0, 8)), false); assert.match(mask(GH(1)), /^ghp_•••• \(40 characters/);
  assert.equal(cleanUrl('https://x:abc@github.com/a/b.git'), 'https://github.com/a/b.git'); assert.equal(githubName('git@github.com:a/b.git'), 'a/b'); assert.equal(githubName('https://gitlab.com/a/b'), null);
});

test('every commit is read: deleted files, branches, tags, pull requests, merges, messages, and what is not online yet', () => {
  const d = fresh(); const online = `${d}-online.git`; const keys = Object.fromEntries(['deleted', 'branch', 'tag', 'pull', 'merge', 'message', 'local', 'stash', 'spaced'].map((k, i) => [k, GH(i + 1)]));
  assert.equal(new Set(Object.values(keys)).size, 9);
  commit(d, 'start', { 'README.md': 'x\n', '.gitignore': '.env\n', 'src/a.js': `const t = "${keys.deleted}";\n` });
  commit(d, 'take it out', { 'src/a.js': 'const t = process.env.T;\n' });
  g(d, 'checkout', '-qb', 'old'); commit(d, 'on a branch', { 'b.js': `x("${keys.branch}")\n`, 'my file ü.js': `y("${keys.spaced}")\n` });
  g(d, 'checkout', '-q', 'main'); g(d, 'checkout', '-q', '--detach'); commit(d, 'tagged', { 'c.js': `x("${keys.tag}")\n` }); g(d, 'tag', 'v1');
  g(d, 'checkout', '-q', '--detach', 'main'); commit(d, 'from a fork', { 'd.js': `x("${keys.pull}")\n` }); const pull = g(d, 'rev-parse', 'HEAD');
  g(d, 'checkout', '-q', 'main'); commit(d, 'side a', { 'e.js': 'a\n' }); g(d, 'merge', '-q', '--no-commit', '--no-ff', 'old'); put(d, 'f.js', `only in the merge ${keys.merge}\n`); g(d, 'add', '-A'); g(d, 'commit', '-qm', 'merge');
  commit(d, `deploy\n\nused ${keys.message} for this`, { 'g.js': 'g\n' });
  g(d, 'clone', '-q', '--bare', d, online); g(online, 'fetch', '-q', d, `+${pull}:refs/pull/1/head`); g(d, 'remote', 'add', 'origin', online);
  commit(d, 'not pushed', { 'h.js': `x("${keys.local}")\n` }); put(d, 'g.js', `x("${keys.stash}")\n`); g(d, 'stash', '-q');
  const r = sec(d, 'audit'); assert.equal(r.status, 0, r.stderr); const dir = dirOf(d, r); const f = JSON.parse(fs.readFileSync(path.join(dir, 'findings.json'), 'utf8'));
  const place = (file) => f.secrets.find((s) => s.places.some((p) => p.file === file));
  for (const file of ['src/a.js', 'b.js', 'c.js', 'd.js', 'f.js', 'commit message', 'my file ü.js']) { assert.ok(place(file), file); assert.equal(place(file).online, true, file); }
  for (const file of ['h.js', 'g.js']) assert.equal(place(file)?.online, false, file);
  assert.equal(f.secrets.length, 9); assert.equal(place('src/a.js').places[0].line, 1);
  // Nothing of any value may come out, in the chat or in a file.
  for (const [k, v] of Object.entries(keys)) { assert.ok(!(r.stdout + r.stderr + everything(dir)).includes(v), k); assert.ok(!(r.stdout + everything(dir)).includes(v.slice(4, 14)), k); }
  assert.ok(f.final <= 40, 'an open key caps the rating'); assert.match(r.stdout, /CANCEL FIRST:[\s\S]*not online yet/);
  assert.equal(fs.readFileSync(path.join(d, '.arcvance/security/.gitignore'), 'utf8'), '*\n', 'the findings never get committed');
  assert.equal(g(d, 'for-each-ref', 'refs/arc-local'), '', 'the project is only read'); assert.equal(g(d, 'stash', 'list').split('\n').length, 1);
});

test('a .env file in any commit is reported, even after it was deleted', () => {
  const d = fresh(); commit(d, 'oops', { 'api/.env': `DB_PASSWORD=${some(20, 2)}\nPORT=1\n`, 'a.js': 'a\n' }); fs.rmSync(path.join(d, 'api/.env')); commit(d, 'gone');
  const r = sec(d, 'audit'); assert.match(r.stdout, /\[envfile\][^\n]*1 file\n\s+api\/\.env, commit/); assert.match(r.stdout, /\[ignore\][^\n]*Not ignored: \.env/);
  const id = r.stdout.match(/^ {2}([0-9a-f]{12}) Password/m)[1];
  assert.notEqual(sec(d, 'mark', id, 'revoked').status, 0, 'a reason is needed'); assert.equal(sec(d, 'mark', id, 'revoked', 'cancelled on 24 December').status, 0);
  const again = sec(d, 'audit'); assert.doesNotMatch(again.stdout, /CANCEL FIRST/); assert.match(again.stdout, /\[envfile\][^\n]*without a key in it/);
});

test('a clean repository gets a clean result, and a cut history is never called clean', () => {
  const d = fresh(); commit(d, 'a', { '.gitignore': '.env\n.env.*\n!.env.example\n', '.env.example': 'DB_PASSWORD=\n', 'a.js': 'const k = process.env.KEY;\n' }); commit(d, 'b', { 'b.js': 'b\n' });
  const r = sec(d, 'audit', '--local'); assert.match(r.stdout, /2 commits read, from this computer only/); assert.doesNotMatch(r.stdout, /\[(history|now|envfile|ignore)\]/);
  const cut = `${d}-cut`; g(path.dirname(d), 'clone', '-q', '--depth', '1', `file://${d}`, cut); g(cut, 'remote', 'remove', 'origin');
  assert.match(sec(cut, 'audit').stdout, /\[history\][^\n]*Not every commit could be read/);
  g(d, 'remote', 'add', 'origin', path.join(d, 'nowhere.git')); const off = sec(d, 'audit'); assert.match(off.stdout, /NOTE The repository online could not be read/); assert.match(off.stdout, /\[history\][^\n]*Not every commit/);
});

test('the guard stops a commit with a key or a .env file, and lets the rest pass', () => {
  const d = fresh(); commit(d, 'a', { 'a.js': 'a\n' }); assert.match(sec(d, 'guard', 'on').stdout, /guard is on/);
  const attempt = (f, t) => { put(d, f, t); g(d, 'add', '-f', f); const r = spawnSync('git', ['commit', '-qm', 'x'], { cwd: d, encoding: 'utf8', env }); return r; };
  const no = attempt('b.js', `x("${GH(1)}")\n`); assert.notEqual(no.status, 0); assert.match(no.stderr, /GitHub token: b\.js:1/); assert.ok(!no.stderr.includes(GH(1)));
  g(d, 'rm', '-q', '--cached', 'b.js'); fs.rmSync(path.join(d, 'b.js'));
  const e = attempt('.env', 'PORT=3000\n'); assert.notEqual(e.status, 0); assert.match(e.stderr, /Environment file/); g(d, 'rm', '-q', '--cached', '.env'); fs.rmSync(path.join(d, '.env'));
  assert.equal(attempt('.env.example', 'API_KEY=\n').status, 0); assert.equal(attempt('c.js', 'const k = process.env.K;\n').status, 0);
  const pw = `const dbPassword = "${some(16, 4)}";\n`; const p = attempt('d.js', pw); assert.notEqual(p.status, 0); const id = p.stderr.match(/id ([0-9a-f]{12})/)[1];
  assert.equal(sec(d, 'mark', id, 'not-a-secret', 'a made-up value for the demo').status, 0); assert.equal(attempt('d.js', pw).status, 0, 'the owner’s word counts');
  assert.match(sec(d, 'guard', 'off').stdout, /off/); assert.ok(!fs.existsSync(path.join(d, '.git/hooks/pre-commit')));
  fs.writeFileSync(path.join(d, '.git/hooks/pre-commit'), '#!/bin/sh\necho mine\n'); const own = sec(d, 'guard', 'on'); assert.notEqual(own.status, 0); assert.match(own.stderr, /left alone[\s\S]*staged \|\| exit 1/); assert.match(fs.readFileSync(path.join(d, '.git/hooks/pre-commit'), 'utf8'), /echo mine/);
});

test('risky code, workflows, Docker and browser names are found', () => {
  const d = fresh();
  commit(d, 'a', { 'src/db.js': 'db.query(`SELECT * FROM t WHERE id = ${req.params.id}`);\nconst ok = db.query("SELECT 1 WHERE id = ?", [id]);\n', 'src/run.js': 'exec("ls " + req.query.dir);\nconst m = /a/.exec(text);\n', 'src/web.js': 'const k = process.env.NEXT_PUBLIC_STRIPE_SECRET;\nconst p = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;\n',
    'tests/x.test.js': 'eval("1")\n', Dockerfile: 'FROM node\nENV API_KEY=abc\nCOPY . .\n',
    '.github/workflows/a.yml': 'on: issues\njobs:\n  a:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: someone/thing@v1\n      - run: |\n          echo "${{ github.event.issue.title }}"\n', '.github/workflows/b.yml': 'on: issues\npermissions: {}\njobs:\n  a:\n    steps:\n      - env:\n          T: ${{ github.event.issue.title }}\n        run: echo "$T"\n' });
  const r = sec(d, 'audit', '--local').stdout;
  assert.match(r, /Database question[^\n]*src\/db\.js:1\n/); assert.doesNotMatch(r, /src\/db\.js:2/); assert.match(r, /Command[^\n]*src\/run\.js:1\n/); assert.doesNotMatch(r, /src\/run\.js:2|x\.test\.js/);
  assert.match(r, /\[browser\][^\n]*1 found\n\s+NEXT_PUBLIC_STRIPE_SECRET/); assert.match(r, /a\.yml:8 runs text that a stranger/); assert.doesNotMatch(r, /b\.yml/); assert.match(r, /someone\/thing@v1 is not fixed/); assert.match(r, /Dockerfile:2 puts a secret/);
  assert.equal(findSpots(d, ['src/db.js']).spots.length, 1);
});

test('the review must judge every open point, and cannot wave a certain key away', () => {
  const d = fresh(); commit(d, 'a', { 'src/a.js': `const t = "${GH(1)}";\nconst adminPassword = "${some(16, 4)}";\nel.innerHTML = name;\n` });
  const r = sec(d, 'audit', '--local'); const dir = dirOf(d, r); const sure = r.stdout.match(/([0-9a-f]{12}) GitHub token/)[1]; const ask = r.stdout.match(/([0-9a-f]{12}) Password or key/)[1]; const rel = path.relative(d, dir);
  const save = (x) => { fs.writeFileSync(path.join(dir, 'review.json'), JSON.stringify(x)); return sec(d, 'report', rel); };
  const good = { summary: ['A GitHub token is open. Cancel it first.'], secrets: { [ask]: { verdict: 'real', why: 'It signs the admin in.' } }, spots: { S1: { verdict: 'problem', level: 'high', why: 'The name comes from a visitor.', fix: 'Use textContent.' } } };
  assert.match(save({ ...good, secrets: {} }).stderr, new RegExp(`secrets\\.${ask}`)); assert.match(save({ ...good, spots: {} }).stderr, /spots\.S1/);
  assert.match(save({ ...good, secrets: { ...good.secrets, [sure]: { verdict: 'not-a-secret', why: 'looks fine to me' } } }).stderr, /only the owner/);
  assert.match(save({ ...good, extra: [{ title: 'Made up', file: 'src/a.js', line: 1, level: 'low', why: 'because of this', fix: 'do that then', quote: 'not in the file' }] }).stderr, /quote must be copied/);
  const ok = save(good); assert.equal(ok.status, 0, ok.stderr); assert.match(ok.stdout, /2 keys or passwords in 1 commit|\[spots\]/);
  const html = fs.readFileSync(ok.stdout.match(/^report: (.*)$/m)[1].replace(/^(?!\/)/, `${d}/`), 'utf8'); assert.match(html, /Use textContent\./); assert.match(html, /Not checked:/); assert.ok(!everything(dir).includes(GH(1)));
  assert.match(fs.readFileSync(path.join(dir, 'fix-prompts.md'), 'utf8'), /I cancel each one[\s\S]*only after my yes/);
  if (/^pdf: (?!not made)/m.test(ok.stdout)) assert.ok(fs.readdirSync(dir).some((f) => f.endsWith('.pdf')));
});

test('a live site that hands out .env or .git is caught, and the content is not kept', async () => {
  const s = http.createServer((q, a) => { if (q.url === '/.env') return a.end(`KEY=${GH(2)}`); if (q.url === '/') { a.setHeader('x-content-type-options', 'nosniff'); return a.end('<html>hi</html>'); } if (q.url === '/.git/HEAD') return a.end('<html>app shell</html>'); a.statusCode = 404; a.end(); });
  await new Promise((r) => s.listen(0, '127.0.0.1', r)); const d = fresh(); commit(d, 'a', { 'a.js': 'a\n' });
  const { spawn } = await import('node:child_process'); const p = spawn(process.execPath, [SEC, 'audit', '--local', '--site', `http://127.0.0.1:${s.address().port}`], { cwd: d, env: { ...env, NO_PROXY: '127.0.0.1' } }); let out = ''; p.stdout.on('data', (x) => { out += x; }); await new Promise((r) => p.on('close', r)); s.close();
  assert.match(out, /\[exposed\][^\n]*1 private file is open[^\n]*\n\s+\/\.env can be downloaded/); assert.doesNotMatch(out, /\.git\/HEAD can/); assert.match(out, /\[headers\]/); assert.match(out, /: 40\/100|: [0-3]?\d\/100/); assert.ok(!out.includes(GH(2)) && !everything(dirOf(d, { stdout: out })).includes(GH(2)));
});

test('a file can be checked before it is shared, and the rating is plain arithmetic', () => {
  const d = fresh(); put(d, 'note.md', `the key is ${GH(1)}\n`); const r = sec(d, 'file', 'note.md'); assert.equal(r.status, 1); assert.ok(!(r.stdout + r.stderr).includes(GH(1))); put(d, 'note.md', 'all good\n'); assert.equal(sec(d, 'file', 'note.md').status, 0);
  const all = (s) => CHECKS.map((c) => ({ ...c, status: s })); assert.equal(score(all('pass')).score, 100); assert.equal(score(all('fail')).score, 0); assert.equal(score(all('pass'), true).score, 40); assert.equal(score([...all('pass').slice(1), { ...CHECKS[0], status: 'na' }]).score, 100);
});
