// Reads every commit git knows: all branches, tags and pull requests on GitHub, and what is only on this computer.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { scanLine, secretFile, print, mask, inTests } from './secrets.mjs';

const ENV = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: 'true', GCM_INTERACTIVE: 'never', LC_ALL: 'C' };
if (!ENV.GIT_SSH_COMMAND) ENV.GIT_SSH_COMMAND = 'ssh -o BatchMode=yes';
export const git = (cwd, args, o = {}) => { const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: ENV, maxBuffer: 512 * 1024 * 1024, timeout: 20 * 60_000, ...o }); return { ok: r.status === 0, out: (r.stdout ?? '').trim(), err: (r.stderr ?? r.error?.message ?? '').trim() }; };
// An address may hold a token: never show that part.
export const cleanUrl = (u) => String(u).replace(/(\w+:\/\/)[^/@\s]+@/g, '$1');
export const githubName = (u) => String(u ?? '').match(/github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/i)?.[1] ?? null;

// A private copy with everything in it. The project itself is only read.
export function collect({ root, url, log }) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-secure-')); const all = path.join(tmp, 'all.git'); const notes = []; let remote = false; let local = false;
  if (url) {
    log(`copying every commit from ${cleanUrl(url)}`);
    const r = git(tmp, ['clone', '--quiet', '--mirror', '--', url, all]);
    if (r.ok) remote = true; else { fs.rmSync(all, { recursive: true, force: true }); notes.push(`The repository online could not be read (${cleanUrl(r.err).split('\n').filter(Boolean).pop()?.slice(0, 160) ?? 'no reason given'}). Only this computer was checked`); }
  }
  if (root) {
    if (!remote) git(tmp, ['init', '--quiet', '--bare', all]);
    const shallow = git(root, ['rev-parse', '--is-shallow-repository']).out === 'true';
    const r = git(all, ['fetch', '--quiet', '--no-tags', '--update-shallow', path.resolve(root), '+refs/*:refs/arc-local/*']);
    git(all, ['fetch', '--quiet', '--no-tags', '--update-shallow', path.resolve(root), '+HEAD:refs/arc-local/HEAD']); // a commit on no branch
    local = r.ok; if (!r.ok) notes.push('The commits on this computer that are not online could not be read');
    if (shallow && !remote) notes.push('This copy holds only the newest commits (a shallow clone). Run git fetch --unshallow, then check again');
    if (shallow && !remote) local = 'shallow';
  }
  return { tmp, all, remote, local, notes, done: () => fs.rmSync(tmp, { recursive: true, force: true }) };
}

// The line around a find, so it can be judged without its value: the value and anything else that looks like a key is covered.
export const covered = (text, hits) => { let t = text; for (const h of hits) if (h.rule !== 'private-key') t = t.split(h.value).join('••••'); return t.replace(/[A-Za-z0-9+/_=.-]{20,}/g, (w) => (/\d/.test(w) && /[A-Za-z]/.test(w) && !w.includes('/') ? '••••' : w)).trim().slice(0, 160); };

export async function scanHistory(repo, { marks = {}, log = () => {} } = {}) {
  const online = new Set(repo.remote ? git(repo.all, ['rev-list', '--exclude=refs/arc-local/*', '--all']).out.split('\n').filter(Boolean) : []);
  const found = new Map(); const files = new Map(); let commits = 0; let when = ''; let id = ''; let file = ''; let line = 0; let parents = 1; let message = false; let inHunk = false;
  const see = (where, text, no) => {
    const hits = scanLine(text, where);
    for (const s of hits) {
      const fp = print(s.value); const old = found.get(fp);
      const at = { commit: id.slice(0, 10), date: when, file: where, line: no, online: online.has(id), text: covered(text, hits) };
      if (!old) found.set(fp, { fp, rule: s.rule, label: s.label, revoke: s.revoke, sure: s.sure, mask: s.rule === 'private-key' ? 'key block' : mask(s.value), places: [at], count: 1, online: at.online, test: inTests(where) });
      else { old.count++; old.online ||= at.online; old.sure ||= s.sure; old.test &&= inTests(where); if (old.places.length < 8 && !old.places.some((p) => p.file === where)) old.places.push(at); else if (at.date < old.places[0].date) old.places[0] = at; }
    }
  };
  const touch = () => { const kind = file && secretFile(file); if (kind) { const o = files.get(file); if (!o) files.set(file, { file, kind, commit: id.slice(0, 10), date: when, online: online.has(id) }); else { o.online ||= online.has(id); if (when <= o.date) { o.date = when; o.commit = id.slice(0, 10); } } } };
  const p = spawn('git', ['-c', 'core.quotePath=false', '-c', 'log.showRoot=true', '-c', 'diff.noprefix=false', 'log', '--all', '-c', '-p', '-U0', '--no-color', '--no-ext-diff', '--no-textconv', '--no-renames', '--no-show-signature', '--date=short', '--format=%x01%H %cd%n%B%x02'], { cwd: repo.all, env: ENV, stdio: ['ignore', 'pipe', 'ignore'] });
  const ended = new Promise((ok) => p.on('close', ok));
  for await (const l of readline.createInterface({ input: p.stdout, crlfDelay: Infinity })) {
    if (l[0] === '\x01') { [id, when] = l.slice(1).split(' '); commits++; file = ''; line = 0; message = true; inHunk = false; if (commits % 2000 === 0) log(`${commits} commits read`); continue; }
    if (message) { if (l.endsWith('\x02')) message = false; see('commit message', l.replace('\x02', ''), ++line); continue; }
    if (l.startsWith('diff --')) { inHunk = false; file = l.match(/^diff --(?:cc|combined) (.*)$/)?.[1] ?? l.match(/ b\/(.*)$/)?.[1] ?? ''; continue; }
    if (!inHunk && l.startsWith('deleted file')) { file = ''; continue; }
    if (!inHunk && l.startsWith('+++ ')) { file = l === '+++ /dev/null' ? '' : l.slice(4).replace(/^b\//, '').replace(/\t$/, ''); touch(); continue; }
    if (!inHunk && l.startsWith('Binary files')) { touch(); continue; }
    if (l.startsWith('@@')) { inHunk = true; parents = l.match(/^@+/)[0].length - 1; line = Number(l.match(/\+(\d+)(?:,\d+)? @/)?.[1] ?? 1); continue; }
    if (inHunk && file && l.slice(0, parents) === '+'.repeat(parents)) { see(file, l.slice(parents), line); line++; }
  }
  const code = await ended;
  if (code !== 0) throw new Error('git could not read the history to its end, so this check is not complete. Try: git fsck');
  // A merge can bring a file in without a patch; the names of all files ever stored settle it.
  for (const f of files.values()) f.marked = marks[print(f.file)] ?? null;
  return { commits, online: online.size, secrets: [...found.values()].map((s) => ({ ...s, marked: marks[s.fp] ?? null })), files: [...files.values()] };
}

// The files as they are now.
const SKIP = /\.(?:png|jpe?g|gif|webp|avif|ico|pdf|zip|gz|tgz|br|woff2?|ttf|otf|eot|mp[34]|mov|webm|wasm|jar|so|dll|dylib|exe|bin|sqlite3?|db)$/i;
export function listFiles(root) { const r = git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']); return (r.ok ? r.out.split('\0') : []).filter(Boolean); }
export function readText(root, f, max = 5_000_000) {
  const p = path.join(root, f); let st; try { st = fs.lstatSync(p); } catch { return null; }
  if (!st.isFile() || st.size > max || SKIP.test(f)) return null;
  const b = fs.readFileSync(p); return b.subarray(0, 8000).includes(0) ? null : b.toString('utf8');
}
export function scanFiles(root, files) {
  const out = [];
  for (const f of files) { const t = readText(root, f); if (t === null) continue; t.split(/\r?\n/).forEach((l, i) => { const hits = scanLine(l, f); for (const s of hits) out.push({ fp: print(s.value), rule: s.rule, label: s.label, revoke: s.revoke, sure: s.sure, mask: s.rule === 'private-key' ? 'key block' : mask(s.value), file: f, line: i + 1, test: inTests(f), text: covered(l, hits) }); }); }
  return out;
}
export function scanStaged(root) {
  const r = spawnSync('git', ['-c', 'core.quotePath=false', '-c', 'diff.noprefix=false', 'diff', '--cached', '-U0', '--no-color', '--no-ext-diff', '--no-textconv', '--no-renames', '--diff-filter=ACM'], { cwd: root, encoding: 'utf8', env: ENV, maxBuffer: 512 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git diff failed: ${r.stderr}`);
  const out = []; const names = git(root, ['-c', 'core.quotePath=false', 'diff', '--cached', '--name-only', '--no-renames', '--diff-filter=ACM']).out.split('\n').filter(Boolean);
  let file = ''; let line = 0; let hunk = false;
  for (const l of r.stdout.split(/\r?\n/)) {
    if (l.startsWith('diff --')) { hunk = false; continue; }
    if (!hunk && l.startsWith('+++ ')) { file = l.slice(4).replace(/^b\//, '').replace(/\t$/, ''); continue; }
    if (l.startsWith('@@')) { hunk = true; line = Number(l.match(/\+(\d+)/)?.[1] ?? 1); continue; }
    if (hunk && l[0] === '+') { for (const s of scanLine(l.slice(1), file)) out.push({ fp: print(s.value), label: s.label, sure: s.sure, mask: s.rule === 'private-key' ? 'key block' : mask(s.value), file, line, test: inTests(file) }); line++; }
  }
  return { secrets: out, files: names.map((f) => ({ file: f, kind: secretFile(f), fp: print(f) })).filter((x) => x.kind) };
}
