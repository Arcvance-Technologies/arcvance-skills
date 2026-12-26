#!/usr/bin/env node
// Arcvance state engine: where each idea stands, and what each phase cost in tokens.
// No dependencies. Everything lives in <project>/.arcvance/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';
import { briefLines, changedSince, designDir, phaseProblems, planProblems, ticketProblems, ticketScreens } from './design/check.mjs';
import { documentFiles, readCard, waiting, writeDocuments } from './documents.mjs';

export const PHASES = ['discover', 'reverse', 'market', 'ideas', 'brd', 'stack', 'system', 'design', 'tickets', 'implement'];
// These phases can wait for the person's approval before the next one may start. By default they don't:
// the run carries on by itself and the owner stops or changes it whenever they like. A "Don't build it" or
// "Change it" verdict always waits, and `config approvals ask` makes every one of them wait.
const GATED = new Set(['ideas', 'brd', 'stack', 'system', 'design', 'tickets']);
const waitsForApproval = (cfg, phase, text) => GATED.has(phase) && (cfg.approvals === 'ask' || (phase === 'ideas' && (dontBuild(text) || verdictOf(text) === 'change it')));
// The verdict's decision is its first line that says anything.
export const dontBuild = (text) => /^\W*don['’]?t build\b/i.test(String(text).split('\n').map((l) => l.trim()).find(Boolean) ?? '');
// Phases whose agent interviews the owner before writing.
const ASKS = new Set(['ideas', 'brd', 'stack', 'system', 'design', 'implement']);
// Answers between two reviews: every 15, the owner sees what they chose or typed and confirms it
// before the next question.
export const REVIEW_EVERY = 15;
const SETTLED = new Set(['done', 'skipped']);
// How one person likes to be spoken to. Kept out of git, so a teammate who resumes is asked their own.
const WITH_REPORT = new Set(['discover', 'market']);
// Which models a person can use depends on their own plan, so model choices are personal too.
const PERSONAL = new Set(['style', 'modelResearch', 'modelThink', 'modelBuild']);

// ---------- which model does what ----------
// Reading and summarising the web is cheap work; deciding what to build, how, and whether code is right is not.
const TIER = {
  discover: 'research', reverse: 'research', market: 'research',
  ideas: 'think', brd: 'think', stack: 'think', system: 'think', design: 'think', tickets: 'think',
  implement: 'build', review: 'think', spec: 'think', accept: 'think', security: 'think',
};
const DEFAULT_MODEL = { research: 'sonnet', think: 'opus', build: 'sonnet' };
export const models = (cfg) => ({
  research: cfg.modelResearch || DEFAULT_MODEL.research,
  think: cfg.modelThink || DEFAULT_MODEL.think,
  build: cfg.modelBuild || DEFAULT_MODEL.build,
});

// Tickets say exactly what to build, so the fast model builds them. Where a mistake is costly, the strong model reviews;
// it also builds a big risky ticket, or one that failed before.
const RISKY = [
  ['security', /\b(auth\w*|log ?in|sign ?in|password|permission|roles?|access control|encrypt\w*|secur\w*)\b/i],
  ['money', /\b(pay\w*|billing|invoice|refund|stripe|checkout|price|pricing|wallet|payout|commission)\b/i],
  ['data change', /\b(migrat\w*|schema change|backfill|delete account|data import|data export)\b/i],
  ['concurrency', /\b(concurren\w*|race|lock\w*|queue|real-?time|websocket|sync\w*|double[- ]book\w*|idempoten\w*)\b/i],
  ['personal data', /\b(privacy|gdpr|consent|safeguard\w*|dbs check\w*|personal data)\b/i],
];
export function ticketModel(text, m = models({})) {
  const head = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  const get = (key) => head.match(new RegExp(`^${key}:[ \\t]*(.*)$`, 'm'))?.[1].trim() ?? '';
  const forced = get('model');
  const why = [];
  if (get('size') === 'L') why.push('size L');
  // Title, area and what it does: the How section names tools for every ticket, so it would flag them all.
  const words = `${get('title')} ${get('area')} ${text.match(/^## What\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1] ?? ''}`;
  for (const [name, re] of RISKY) if (re.test(words)) why.push(name);
  const failed = /^- \S+ .* fail: /m.test(text);
  const hard = failed || (why[0] === 'size L' && why.length > 1);
  if (failed) why.push('it failed a QA case before');
  return { model: forced || (hard ? m.think : m.build), reviewer: why.length ? m.think : m.build, why: why.join(', ') || 'routine' };
}
const pickWords = (p) => `[developer model ${p.model}; reviewer model ${p.reviewer}: ${p.why}]`;

// ---------- tracks: not every request is a new product ----------
export const TRACKS = {
  product: {},
  feature: {
    market: 'a feature of an existing product: its market is the product\'s',
    ideas: 'a feature of an existing product: the product is already decided',
  },
  // Built for a known client or the owner's own team: nobody has to be won over, so there is no market to size.
  // Ideas still runs, with the short set of questions (arc-ideas).
  client: {
    market: 'a build for a known client or team: there is no market to size',
  },
};

// The phases in plain words, for what the state tool prints to the owner.
export const PHASE_WORDS = {
  discover: 'checking whether it already exists', reverse: 'taking apart the top-rated product', market: 'sizing the market',
  ideas: 'new ideas and the verdict', brd: 'the requirements interview', stack: 'the expected usage and the tech stack',
  system: 'the system design', design: 'the screens: three themes to pick from, then one screen at a time', tickets: 'writing the tickets', implement: 'building the tickets',
};
const VERDICT_WORDS = { 'build it': 'to build it as planned', 'change it': 'to change it first', "don't build it": 'not to build it', 'not proven': 'that it is not proven yet' };
export function verdictOf(text) {
  const first = (String(text).split('\n').map((l) => l.trim()).find(Boolean) ?? '').toLowerCase().replace(/[*_]/g, '').replace(/['’]/g, "'");
  return Object.keys(VERDICT_WORDS).find((v) => first.startsWith(v) || first.startsWith(v.replace("'", ''))) ?? null;
}

const readJson = (f, fallback) => {
  if (!fs.existsSync(f)) return fallback;
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); }
  catch { throw new Error(`${f} is not valid JSON. Fix or restore it; nothing was changed.`); }
};
const writeJson = (f, v) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(v, null, 2) + '\n');
  fs.renameSync(tmp, f);
};
const now = () => new Date().toISOString();

// Two agents may save at the same moment (discover and market run side by side), and every command reads the
// state, changes it and writes it whole. The lock makes them take turns, so neither erases what the other saved.
const LOCK_WAIT = 15000;
const LOCK_STALE = 60000; // no command takes this long: its process was killed, or ran on another machine
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
export function withLock(base, fn) {
  const file = path.join(base, '.lock');
  const token = `${process.pid} ${Math.random().toString(36).slice(2)}`;
  const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
  const abandoned = (held) => {
    try { if (Date.now() - fs.statSync(file).mtimeMs > LOCK_STALE) return true; } catch { return false; }
    const pid = Number(held?.split(' ')[0]);
    if (!pid) return false; // just made, its owner is still writing its name
    try { process.kill(pid, 0); return false; } catch (e) { return e.code === 'ESRCH'; }
  };
  for (const until = Date.now() + LOCK_WAIT; ;) {
    try { fs.writeFileSync(file, token, { flag: 'wx' }); break; } catch (e) { if (!['EEXIST', 'EPERM', 'EBUSY'].includes(e.code)) throw e; }
    const held = read(file);
    if (held !== null && abandoned(held)) {
      // Moved aside first and checked, so two waiting commands never both take it.
      const aside = `${file}.${process.pid}`;
      try {
        fs.renameSync(file, aside);
        if (read(aside) !== held) fs.linkSync(aside, file);
      } catch { /* someone else was faster */ }
      fs.rmSync(aside, { force: true });
      continue;
    }
    if (Date.now() > until) throw new Error('another Arcvance command is still saving. Nothing was changed; run this again');
    pause(20 + Math.random() * 30);
  }
  try { return fn(); } finally { if (read(file) === token) fs.rmSync(file, { force: true }); }
}

export function findRoot(start) {
  let repo = null; // the first repository crossed on the way up
  for (let d = path.resolve(start); ; d = path.dirname(d)) {
    const file = path.join(d, '.arcvance', 'config.json');
    if (fs.existsSync(file)) {
      if (!repo) return d;
      // A setup belongs to one project: a repository below it borrows it only when it is the code folder
      // the owner chose for it (I1, saved as codeFolder), such as ./app with its own git.
      let code = null;
      try { code = readJson(file, {}).codeFolder; } catch { return null; } // a broken setup above is not this project's
      const folder = code ? path.resolve(d, code) : null;
      return folder && folder !== d && (repo === folder || repo.startsWith(folder + path.sep)) ? d : null;
    }
    if (!repo && fs.existsSync(path.join(d, '.git'))) repo = d;
    if (d === path.dirname(d)) return null;
  }
}

function store(root) {
  const base = path.join(root, '.arcvance');
  const cfgFile = path.join(base, 'config.json');
  const meFile = path.join(base, 'me.json');
  const stateFile = (slug) => path.join(base, slug, 'state.json');
  return {
    base,
    config: () => ({ ...readJson(cfgFile, {}), ...readJson(meFile, {}) }),
    saveConfig: (c) => {
      const pick = (mine) => Object.fromEntries(Object.entries(c).filter(([key]) => PERSONAL.has(key) === mine));
      writeJson(cfgFile, pick(false));
      writeJson(meFile, pick(true));
      fs.writeFileSync(path.join(base, '.gitignore'), GITIGNORE);
    },
    ideas: () => fs.existsSync(base)
      ? fs.readdirSync(base).filter((n) => fs.existsSync(stateFile(n))).sort() : [],
    state: (slug) => upgrade(readJson(stateFile(slug), null)),
    saveState: (slug, s) => writeJson(stateFile(slug), s),
    // The owner's trail: what was asked, answered, run and decided, and when. Personal, so never committed.
    log: (slug, who, cmd, args) => {
      if (!slug || !fs.existsSync(path.join(base, slug))) return;
      const line = { at: now(), who: who?.id ?? '-', cmd, args: args.map((a) => String(a).slice(0, 300)) };
      fs.appendFileSync(path.join(base, slug, 'activity.jsonl'), `${JSON.stringify(line)}\n`);
    },
    activity: (slug, n) => {
      const f = path.join(base, slug, 'activity.jsonl');
      return fs.existsSync(f) ? parseLines(f).slice(-n) : [];
    },
  };
}

const GITIGNORE = 'me.json\n*/activity.jsonl\n.lock*\n';

// States written by older versions: the verdict became the ideas phase, and one open question became a list.
function upgrade(s) {
  if (!s) return s;
  if (s.phases.verdict && !s.phases.ideas) s.phases.ideas = s.phases.verdict;
  delete s.phases.verdict;
  for (const e of s.events ?? []) if (e.phase === 'verdict') e.phase = 'ideas';
  for (const e of s.events ?? []) if (e.phase === LEGACY_PILOT) e.phase = PILOT;
  for (const a of s.answers ?? []) if (a.phase === 'verdict') a.phase = 'ideas';
  s.open ??= s.question ? [{ ...s.question, phase: s.question.phase === 'verdict' ? 'ideas' : s.question.phase }] : [];
  delete s.question;
  // Answers given before reviews existed count as reviewed, so an old idea is not stopped for a review at once.
  s.reviewed ??= s.answers?.length ?? 0;
  s.intents ??= [];
  s.history ??= [];
  return s;
}

// Who is signed in: the git identity of this machine. It stops the wrong person answering by mistake;
// it is not a password, and anyone can change their git settings.
export function whoami(root) {
  const git = (key) => {
    try { return execFileSync('git', ['config', key], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
    catch { return ''; }
  };
  const id = git('user.email').toLowerCase();
  return id ? { id, name: git('user.name') || id } : null;
}
const label = (p) => (p ? `${p.name} <${p.id}>` : 'nobody yet (the first to answer or decide becomes the owner)');
const firstLine = (t) => String(t).trim().split('\n')[0].replace(/\s+/g, ' ').toLowerCase();

export const setupWords = (x) => `tickets go to ${x.tracker || 'not chosen'}${x.trackerTarget && x.trackerTarget !== 'none' ? ` (${x.trackerTarget})` : ''}; explanations in ${x.style || 'simple'} words`;

const nextPhase = (s) => PHASES.find((p) => !SETTLED.has(s.phases[p]?.status));

// ---------- tokens ----------

const emptyCount = () => ({ in: 0, out: 0, cacheRead: 0, cacheWrite: 0 });
const addCount = (a, b) => { for (const k of Object.keys(a)) a[k] += b[k] || 0; return a; };

function parseLines(file) {
  return fs.readFileSync(file, 'utf8').split('\n').flatMap((l) => {
    if (!l) return [];
    try { return [JSON.parse(l)]; } catch { return []; } // the last line can be half written
  });
}

// One message is written as several lines sharing an id; the last one has the final usage.
function messages(lines) {
  const byId = new Map();
  for (const l of lines) {
    if (l.type === 'assistant' && l.message?.usage && l.message.id) {
      byId.set(l.message.id, { at: byId.get(l.message.id)?.at ?? l.timestamp, model: l.message.model, u: l.message.usage });
    }
  }
  return [...byId.values()];
}

// Work in this project that never touched Arcvance must not be counted.
function arcStart(lines) {
  let prompt = null;
  for (const l of lines) {
    if (l.type === 'user' && !l.toolUseResult) prompt = l.timestamp;
    if (l.type === 'assistant' && Array.isArray(l.message?.content)
      && l.message.content.some((c) => c.type === 'tool_use' && /arc\.mjs/.test(c.input?.command ?? ''))) {
      return prompt ?? l.timestamp;
    }
  }
  return null;
}

// Arc Pilot's own tokens; token files from before the rename call it 'conductor'.
const PILOT = 'arc-pilot';
const LEGACY_PILOT = 'conductor';

export function measure(transcript, timeline) {
  const lines = parseLines(transcript);
  const start = arcStart(lines);
  if (!start) return null;
  const totals = {};
  // Setup happens before the idea has a name, so it is charged to the idea that follows.
  const at = (ts) => timeline.filter((e) => e.at <= ts).at(-1)
    ?? (timeline[0] && { slug: timeline[0].slug, phase: PILOT });
  const count = (msgs, forced) => {
    for (const m of msgs) {
      if (m.at < start) continue;
      const e = at(m.at);
      const key = `${e?.slug ?? '-'}/${forced ?? e?.phase ?? PILOT}`;
      const bucket = ((totals[key] ??= {})[m.model] ??= emptyCount());
      addCount(bucket, {
        in: m.u.input_tokens, out: m.u.output_tokens,
        cacheRead: m.u.cache_read_input_tokens, cacheWrite: m.u.cache_creation_input_tokens,
      });
    }
  };
  count(messages(lines));
  const subs = path.join(transcript.replace(/\.jsonl$/, ''), 'subagents');
  if (fs.existsSync(subs)) {
    for (const f of fs.readdirSync(subs).filter((n) => n.endsWith('.jsonl'))) {
      const sub = parseLines(path.join(subs, f));
      // Each phase has its own agent, so phases running side by side are told apart.
      const metaFile = path.join(subs, f.replace(/\.jsonl$/, '.meta.json'));
      const type = fs.existsSync(metaFile) ? readJson(metaFile, {}).agentType ?? '' : '';
      const prompt = JSON.stringify(sub.find((l) => l.type === 'user')?.message ?? '');
      const name = type.match(/^arcvance(?:-skills)?[:-]([a-z]+)$/)?.[1] ?? prompt.match(/(?:arc-([a-z]+)\/SKILL|agents\/(?:arcvance-)?([a-z]+))\.md/)?.slice(1).find(Boolean);
      const phase = name === 'review' ? 'implement' : name === 'verdict' ? 'ideas' : name;
      count(messages(sub), PHASES.includes(phase) ? phase : undefined);
    }
  }
  return totals;
}

function hook() {
  // A hook must never break the person's session, so any failure ends quietly.
  try {
    const input = JSON.parse(fs.readFileSync(0, 'utf8'));
    const root = findRoot(input.cwd ?? process.cwd());
    if (!root) return;
    const st = store(root);
    if (input.hook_event_name === 'SessionStart') {
      forgetSilence(st); // somebody is back
      const slug = st.config().active;
      const s = slug && st.state(slug);
      const next = s && nextPhase(s);
      if (next) console.log(`Arcvance: "${slug}" is unfinished, next phase ${next}${s.reviewDue ? ', a 15-answer review is due' : ''}${s.paused ? ', stopped by the owner' : ''}${s.open?.length ? `, ${s.open.length} question(s) open` : ''}${waiting(s).length ? `, ${waiting(s).length} waiting for the client` : ''}. If the user wants to continue it, use the arcvance skill.`);
      return;
    }
    const file = input.transcript_path;
    if (!file || !fs.existsSync(file)) return;
    if (input.hook_event_name === 'PostToolUse') return questionShown(st, input, file);
    const timeline = st.ideas()
      .flatMap((slug) => st.state(slug).events.map((e) => ({ ...e, slug })))
      .sort((a, b) => a.at.localeCompare(b.at));
    const totals = measure(file, timeline);
    // Rewritten whole each time, so running the hook twice never counts twice.
    if (totals) writeJson(path.join(st.base, 'usage', `${path.basename(file, '.jsonl')}.json`), totals);
    if (input.hook_event_name === 'Stop') {
      const reason = keepGoing(root, st, input, file);
      if (reason) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'Stop', additionalContext: reason } }));
    }
  } catch { /* quiet on purpose */ }
}

// Claude Code can close a question nobody answered, after a wait, and tells Claude to use its best judgment.
// In a run that would turn a guess into the owner's decision. So the silence is saved here, and every command
// that decides something refuses (see DECIDES) until a person writes or answers a question.
const silence = (st) => path.join(os.tmpdir(), `arcvance-unanswered-${createHash('sha256').update(realBase(st)).digest('hex').slice(0, 16)}.json`); // about this computer's session, never for git
// The hook and the commands may reach the same project by different paths, one of them through a link.
const realBase = (st) => { try { return path.join(fs.realpathSync(path.dirname(st.base)), path.basename(st.base)); } catch { return path.resolve(st.base); } };
const forgetSilence = (st) => fs.rmSync(silence(st), { force: true });
const NOBODY = 'nobody answered the question on screen, so there is no answer to save and nothing to decide. Do not guess, do not use the recommended option or the default, and do not record @skip';

function questionShown(st, input, file) {
  if (input.tool_name !== 'AskUserQuestion') return;
  if (!input.tool_response?.afkTimeoutMs) return forgetSilence(st);
  const lines = parseLines(file);
  if (!ranArc(lines) && !usedArcPilot(lines)) return; // this session never worked on an idea
  writeJson(silence(st), { at: now(), transcript: file });
  if (usedArcPilot(lines)) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: `Arcvance: ${NOBODY}. This replaces "use your best judgment". Say in one line that the run waits for their answer, repeat the question with its options, and end the turn.` } }));
}

// Is a question still without a reply? A message the person typed after it, in the same session, counts as one.
export function unanswered(st) {
  const q = readJson(silence(st), null);
  if (!q) return false;
  if (!fs.existsSync(q.transcript ?? '')) return false;
  const replied = parseLines(q.transcript).some((l) => String(l.timestamp) > q.at && (typedByPerson(l) || (l.attachment?.type === 'queued_command' && l.attachment.origin?.kind === 'human')));
  if (replied) forgetSilence(st);
  return !replied;
}

// Did the turn that is ending use Arc Pilot? Only what came after the person's last message counts, so an
// unrelated question later in the same session is answered and left alone. Messages Claude Code writes itself
// (hook feedback, a finished agent, a summary) do not start a new turn. Looking something up is not running it.
const LOOKUPS = /arc\.mjs\\?["']?\s+(status|why|impact|doctor|log|tokens|documents|stop|hook)\b/;
const said = (l) => { const c = l.message?.content; return typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x.text ?? '').join('\n') : ''; };
const typedByPerson = (l) => l.type === 'user' && !l.toolUseResult && !l.isMeta && !l.isCompactSummary && !l.isSidechain
  && !(l.origin?.kind && l.origin.kind !== 'human')
  && !(Array.isArray(l.message?.content) && l.message.content.some((c) => c.type === 'tool_result'))
  && !/^\s*(<task-notification|<local-command|Stop hook feedback)/.test(said(l));
const ranArc = (lines) => lines.some((l) => l.type === 'assistant' && Array.isArray(l.message?.content) && l.message.content.some((c) => {
    const cmd = c.type === 'tool_use' ? c.input?.command ?? '' : '';
    return /arc\.mjs["']?\s+[a-z]/.test(cmd) && !LOOKUPS.test(cmd);
  }));
export function usedArcPilot(lines) {
  let from = 0;
  lines.forEach((l, i) => { if (typedByPerson(l)) from = i; });
  const turn = lines.slice(from);
  if (typedByPerson(turn[0] ?? {}) && /<command-name>\/?arcvance<\/command-name>/.test(said(turn[0]))) return true;
  return ranArc(turn);
}

// Arc Pilot runs until the owner says stop. When Claude is about to end a turn that used
// Arc Pilot, and the next step needs nobody, it is sent back to work. It may stop when a question
// or an approval waits for the owner, when nobody answered the last question, when everything is finished,
// when the owner said stop (ARC stop), or when nothing changed since the last time it was sent back. Small
// progress (a note, a check) buys at most STEPS more tries, so it can never loop.
const STEPS = 4;
export function keepGoing(root, st, input, transcript) {
  const slug = st.config().active;
  const s = slug && st.state(slug);
  if (!s || s.paused || unanswered(st)) return null;
  // An agent is still working in the background: Claude is waiting for it, not stopping, and is woken when it ends.
  if (input.background_tasks?.some?.((t) => t?.type === 'subagent' && t.status === 'running')) return null;
  const me = whoami(root);
  if (!me || (s.owner && s.owner.id !== me.id)) return null;
  if (!usedArcPilot(parseLines(transcript))) return null;
  if (s.open?.length || s.reviewDue || openConflict(s) || !nextPhase(s)) return null; // a question, a conflict or the 15-answer review waits for the owner
  const at = (status) => PHASES.find((p) => s.phases[p]?.status === status);
  if (at('review')) return null;
  if (at('doing') === 'implement' && buildState(path.join(st.base, slug))?.stuck) return null; // only the owner can unblock it
  const step = at('doing') ? `phase ${at('doing')}, which is unfinished` : at('stale') ? `rechecking ${at('stale')}` : `phase ${nextPhase(s)}`;
  const mark = JSON.stringify([slug, Object.entries(s.phases).map(([p, x]) => [p, x.status]), s.answers.length, s.reviewed, readTickets(path.join(st.base, slug, 'tickets')).map((t) => t.status)]);
  const memo = path.join(os.tmpdir(), `arcvance-keepgoing-${String(input.session_id ?? 'x').replace(/[^\w-]/g, '')}.json`);
  const last = readJson(memo, {});
  const small = s.history?.length ?? 0;
  const tries = input.stop_hook_active && last.mark === mark ? (last.tries ?? 1) + 1 : 1;
  if (tries > 1 && (last.small === small || tries > STEPS)) return null; // sent back already, and nothing moved
  writeJson(memo, { mark, small, tries });
  return `Arcvance is not finished: next is ${step}. Run Arc Pilot's state tool with next and carry on in this turn, without asking whether to continue. If the owner must answer something first, never answer it for them: ask it with AskUserQuestion and wait. If the owner said stop, run its stop command.`;
}

function tokenReport(st, slug) {
  const dir = path.join(st.base, 'usage');
  const rows = {};
  if (fs.existsSync(dir)) {
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json'))) {
      for (const [key, models] of Object.entries(readJson(path.join(dir, f), {}))) {
        const [idea, saved] = key.split('/');
        const phase = saved === LEGACY_PILOT ? PILOT : saved;
        if (idea !== slug) continue;
        for (const [model, c] of Object.entries(models)) addCount(((rows[phase] ??= {})[model] ??= emptyCount()), c);
      }
    }
  }
  return rows;
}

const k = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${n}`);

function printTokens(st, slug) {
  const rows = tokenReport(st, slug);
  const order = [...PHASES, PILOT].filter((p) => rows[p]);
  if (!order.length) return console.log('No tokens recorded yet. They are written when a turn ends.');
  const total = emptyCount();
  console.log('phase | model | input | output | cache read | cache write');
  for (const p of order) {
    for (const [m, c] of Object.entries(rows[p])) {
      addCount(total, c);
      console.log(`${p} | ${m} | ${k(c.in)} | ${k(c.out)} | ${k(c.cacheRead)} | ${k(c.cacheWrite)}`);
    }
  }
  console.log(`total | | ${k(total.in)} | ${k(total.out)} | ${k(total.cacheRead)} | ${k(total.cacheWrite)}`);
}

// ---------- tickets ----------

const TICKET_STATES = ['todo', 'doing', 'review', 'done', 'blocked'];

export function readTickets(dir) {
  if (!fs.existsSync(dir)) return [];
  const list = fs.readdirSync(dir).filter((n) => n.endsWith('.md')).sort().map((file) => {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    const head = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
    if (!head) throw new Error(`tickets/${file} has no header between --- lines`);
    const get = (key) => head.match(new RegExp(`^${key}:[ \\t]*(.*)$`, 'm'))?.[1].trim() ?? '';
    const t = { file, id: Number(get('id')), title: get('title').replace(/^(['"])(.*)\1$/, '$2'), status: get('status'), needs: (get('needs').match(/\d+/g) ?? []).map(Number), external: get('external'), priority: get('priority').toLowerCase(), blocked: get('blocked') };
    if (!Number.isInteger(t.id) || t.id < 1) throw new Error(`tickets/${file}: id must be a number`);
    if (!TICKET_STATES.includes(t.status)) throw new Error(`tickets/${file}: status must be ${TICKET_STATES.join(', ')}`);
    return t;
  }).sort((a, b) => a.id - b.id);
  const byId = new Map(list.map((t) => [t.id, t]));
  if (byId.size !== list.length) throw new Error('two tickets share an id');
  for (const t of list) for (const n of t.needs) if (!byId.has(n)) throw new Error(`tickets/${t.file} needs ${n}, which does not exist`);
  const visit = (t, trail) => {
    if (trail.includes(t.id)) throw new Error(`tickets wait for each other in a circle: ${[...trail, t.id].join(' > ')}`);
    for (const n of t.needs) visit(byId.get(n), [...trail, t.id]);
  };
  for (const t of list) visit(t, []);
  for (const t of list) t.waits = t.needs.filter((n) => byId.get(n).status !== 'done');
  return list;
}

const SECTIONS = ['Why', 'What', 'Done when', 'Connected areas', 'How', 'QA testing', 'Not included'];
const cells = (line) => line.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());

export function qaCases(text) {
  const part = text.match(/^## QA testing\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1] ?? '';
  return part.split('\n').filter((l) => /^\s*\|\s*QA-/.test(l)).map((line) => {
    const [id, type, start, steps, expected, run, result = ''] = cells(line);
    return { line, id, type, start, steps, expected, run, result };
  });
}

// How big the owner wants version one, from their answer to card Q-brd-size (standard question B1).
export const SMALL = { tickets: 6, musts: 8, words: 750, feature: 4 };
// A small feature of an existing product: at most 8 must requirements.
export const smallFeature = (folder, s) => { const f = path.join(folder, '05-brd.md'); return s?.track === 'feature' && fs.existsSync(f) && mustIds(fs.readFileSync(f, 'utf8')).length <= SMALL.musts; };
export const isSmall = (s) => /^(assumed:\s*)?smallest useful\b/i.test((s?.answers ?? []).findLast((a) => readCard(a.question).id === 'Q-brd-size')?.answer ?? '');

// Every ticket must be ready for a developer and a tester before the team sees the list.
export function checkTickets(folder) {
  const dir = path.join(folder, 'tickets');
  const list = readTickets(dir);
  const bad = [];
  const covered = new Set();
  let cases = 0;
  for (const t of list) {
    const text = fs.readFileSync(path.join(dir, t.file), 'utf8');
    const head = text.split(/^---\s*$/m)[1];
    const get = (key) => head.match(new RegExp(`^${key}:[ \\t]*(.*)$`, 'm'))?.[1].trim() ?? '';
    const say = (m) => bad.push(`tickets/${t.file}: ${m}`);
    const area = get('area');
    if (!area || !t.title.startsWith(`[${area}] `) || t.title.length > 90 || t.title.length < area.length + 12) say(`title must look like "[${area || 'Area'}] Who can do what", up to 90 characters`);
    for (const [key, allowed] of [['type', ['feature', 'setup', 'task', 'qa']], ['priority', ['must', 'should', 'could']], ['size', ['S', 'M', 'L']]]) {
      if (!allowed.includes(get(key))) say(`${key} must be ${allowed.join(', ')}`);
    }
    if (!/^\d+$/.test(get('milestone'))) say('milestone must be a number');
    const connects = (get('connects').match(/\d+/g) ?? []).map(Number);
    for (const n of connects) if (n === t.id || !list.some((x) => x.id === n)) say(`connects to ${n}, which is not another ticket`);
    for (const n of t.needs) if (n > t.id) say(`needs ${n}, which comes later`);
    for (const id of get('covers').match(/[A-Z]+\d+/g) ?? []) covered.add(id);
    for (const s of SECTIONS) {
      const body = text.match(new RegExp(`^## ${s}\\s*$([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm'))?.[1];
      if (!body?.trim()) say(`"## ${s}" is missing or empty`);
    }
    const qa = qaCases(text);
    cases += qa.length;
    if (!qa.length) say('QA testing has no cases (| QA-' + t.id + '.1 | ...)');
    const ids = new Set();
    for (const c of qa) {
      if (!new RegExp(`^QA-${t.id}\\.\\d+$`).test(c.id) || ids.has(c.id)) say(`${c.id}: ids must be QA-${t.id}.1, QA-${t.id}.2, each used once`);
      ids.add(c.id);
      if (!['normal', 'failure', 'edge', 'regression'].includes(c.type)) say(`${c.id}: type must be normal, failure, edge or regression`);
      if (!c.start || !c.steps || !c.expected) say(`${c.id}: start, steps and expected are all needed`);
      if (!['auto', 'manual'].includes(c.run)) say(`${c.id}: run must be auto or manual`);
    }
    const has = (type) => qa.some((c) => c.type === type);
    if (get('type') === 'feature' && !(has('normal') && has('failure'))) say('a feature needs a normal and a failure case');
    if (get('type') === 'feature' && (t.needs.length || connects.length) && !has('regression')) say('it touches other tickets, so it needs a regression case');
  }
  const brd = path.join(folder, '05-brd.md');
  if (fs.existsSync(brd)) {
    for (const id of mustIds(fs.readFileSync(brd, 'utf8'))) if (!covered.has(id)) bad.push(`no ticket covers must requirement ${id}`);
  }
  // A small feature of an existing product needs few, short tickets: the developer and the reviewer read each one.
  const state = readJson(path.join(folder, 'state.json'), {});
  // The owner said yes to pictures of these screens: each belongs to a ticket.
  if (list.length) bad.push(...planProblems(folder, list.map((t) => fs.readFileSync(path.join(dir, t.file), 'utf8')), state.design));
  const small = smallFeature(folder, state);
  if (list.every((t) => t.status === 'todo') && (small || isSmall(state))) {
    for (const t of list) {
      const words = fs.readFileSync(path.join(dir, t.file), 'utf8').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
      if (words > SMALL.words) bad.push(`tickets/${t.file}: ${words} words; a small plan has about 600 a ticket. Cut what the code or another section already says`);
    }
    if (small && list.length > SMALL.feature) bad.push(`${list.length} tickets for a small feature (${SMALL.musts} must requirements or fewer): at most ${SMALL.feature}. Tests of today's behaviour go into the first ticket, and the milestone's checks replace a separate qa ticket`);
  }
  // Only before building starts: a fix or a wish that comes later may add tickets.
  if (list.length > SMALL.tickets && list.every((t) => t.status === 'todo') && isSmall(state)) bad.push(`${list.length} tickets, but the owner chose the smallest useful version one: at most ${SMALL.tickets}. Merge small ones, or move a requirement to version two`);
  return { bad, count: list.length, cases };
}

const MARK = ['<!-- made from tickets/ by the state tool; edits here are lost -->', '<!-- end of made part -->'];

// The index is built from the ticket files, so the two can never disagree.
export function writeIndex(folder) {
  const dir = path.join(folder, 'tickets');
  const list = readTickets(dir).map((t) => {
    const text = fs.readFileSync(path.join(dir, t.file), 'utf8');
    const head = text.split(/^---\s*$/m)[1];
    const get = (key) => head.match(new RegExp(`^${key}:[ \\t]*(.*)$`, 'm'))?.[1].trim() ?? '';
    return { ...t, type: get('type'), priority: get('priority'), size: get('size'), area: get('area'), milestone: get('milestone'), connects: get('connects').match(/\d+/g) ?? [], covers: get('covers').match(/[A-Z]+\d+/g) ?? [], qa: qaCases(text) };
  });
  const table = (cols, rows) => [`| ${cols.join(' | ')} |`, `|${cols.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
  const group = (keys) => {
    const m = new Map();
    for (const t of list) for (const key of keys(t)) m.set(key, [...(m.get(key) ?? []), t]);
    return [...m].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }));
  };
  const total = (name, ts) => [name, ts.length, ts.filter((t) => t.status === 'done').length, ts.reduce((n, t) => n + t.qa.length, 0), ts.reduce((n, t) => n + t.qa.filter((c) => c.result === 'pass').length, 0)];
  const milestones = group((t) => [t.milestone || '-']);
  const made = [MARK[0],
    '## Progress', table(['Milestone', 'Tickets', 'Done', 'QA cases', 'QA passed'], [...milestones.map(([m, ts]) => total(m, ts)), total('**All**', list)]),
    '## All tickets', table(['ID', 'Title', 'Type', 'Priority', 'Size', 'Status', 'Needs', 'Connects', 'QA'], list.map((t) => [t.id, `[${t.title.replace(/[[\]|]/g, '\\$&')}](tickets/${t.file})`, t.type, t.priority, t.size, t.status, t.needs.join(', ') || '-', t.connects.join(', ') || '-', `${t.qa.filter((c) => c.result === 'pass').length}/${t.qa.length}${t.qa.some((c) => c.result === 'deferred') ? ` (${t.qa.filter((c) => c.result === 'deferred').length} deferred)` : ''}`])),
    '## Order', ['```mermaid', 'graph LR', ...list.map((t) => `  T${t.id}["${t.id} ${t.area.replace(/["[\]]/g, '')}"]`), ...list.flatMap((t) => t.needs.map((n) => `  T${n} --> T${t.id}`)), '```'].join('\n'),
    '## Requirements covered', table(['Requirement', 'Tickets'], group((t) => t.covers).map(([id, ts]) => [id, ts.map((t) => t.id).join(', ')])),
    '## Areas', table(['Area', 'Own tickets', 'Connected tickets'], group((t) => [t.area || '-']).map(([a, ts]) => [a, ts.map((t) => t.id).join(', '), [...new Set(ts.flatMap((t) => [...t.needs, ...t.connects.map(Number)]))].filter((n) => !ts.some((t) => t.id === n)).sort((x, y) => x - y).join(', ') || '-'])),
    MARK[1]].join('\n\n');
  const file = path.join(folder, '09-tickets.md');
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '# Tickets\n';
  const [from, to] = MARK.map((m) => old.indexOf(m));
  fs.writeFileSync(file, from >= 0 && to > from ? old.slice(0, from) + made + old.slice(to + MARK[1].length) : `${old.trimEnd()}\n\n${made}\n`);
}

// The requirements phase is an interview and a document: the file must be complete, and the words settled.
function checkBrd(folder, file, m) {
  const text = fs.readFileSync(path.join(folder, file), 'utf8');
  const bad = [];
  for (let n = 1; n <= 15; n++) if (!new RegExp(`^##\\s+${n}\\.`, 'm').test(text)) bad.push(`section ${n} is missing (the 15 sections of arc-brd${n === 15 ? ': 15 is the future sweep' : ''})`);
  if (!requirements(text).some((x) => /^F\d+$/.test(x.id))) bad.push('no requirement row with an id like F1');
  if (!/\bR\d+\b/.test(text)) bad.push('no business rule with an id like R1');
  if (!/status:\s*(draft|approved)/i.test(text)) bad.push('no "Status: draft" or "Status: approved" line');
  if (!fs.existsSync(path.join(folder, '05-glossary.md'))) bad.push('05-glossary.md is missing: settle the product\'s words while asking');
  const musts = mustIds(text).length;
  // Once there are tickets, version one is under way and later wishes are welcome.
  if (musts > SMALL.musts && !readTickets(path.join(folder, 'tickets')).length && isSmall(readJson(path.join(folder, 'state.json'), {}))) bad.push(`${musts} must requirements, but the owner chose the smallest useful version one: at most ${SMALL.musts}. Move the rest to "later" with the reason, or ask the owner to choose the fuller version (revise that answer)`);
  if (!bad.length) bad.push(...checkSpec(folder, mustIds(text), m));
  return bad;
}

// ---------- reading tables: one reader for every file, so no two checks can disagree ----------

const plain = (c) => String(c ?? '').replace(/[*_`~]/g, '').trim();
const isDivider = (row) => row.length > 0 && row.every((c) => /^:?-{2,}:?$/.test(c));
// Every line of a file in order: { cells, head } for a table row (head: its column names, or null), { line } for the rest.
export function tableRows(text) {
  const out = [];
  let block = [];
  const flush = () => {
    let head = null;
    block.forEach((row, i) => {
      if (isDivider(row)) return;
      if ((block[i + 1] && isDivider(block[i + 1])) || (!head && row.some((c) => /^(result|priority)$/i.test(plain(c))))) { head = row.map(plain); return; }
      out.push({ cells: row, head });
    });
    block = [];
  };
  for (const line of String(text).split(/\r?\n/)) {
    if (/^\s*\|/.test(line)) block.push(cells(line));
    else { flush(); out.push({ line }); }
  }
  flush();
  return out;
}

const PRIORITY = /^(must|should|could|won['’]?t)([ -]have)?$/i;
// Every requirement row: "| F3 | text | must | done when | from |". The columns are found by their names when there
// are names, so bold text, an escaped "|" or an extra column never hides a requirement.
// Everything a developer or reviewer needs for one ticket in one read, so nobody opens the whole requirements for five rows.
function brief(folder, id) {
  const dir = path.join(folder, 'tickets');
  const list = readTickets(dir);
  const t = list.find((x) => x.id === id);
  if (!t) throw new Error(`usage: brief <ticket number>${list.length ? ` (${list.map((x) => x.id).join(', ')})` : ''}`);
  const text = fs.readFileSync(path.join(dir, t.file), 'utf8');
  console.log(`TICKET ${path.join(dir, t.file)}\n${text.trimEnd()}`);
  const read = (f) => { const p = path.join(folder, f); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''; };
  const lines = read('05-brd.md').split('\n');
  const ids = text.match(/^covers:(.*)$/m)?.[1].match(/[A-Z]+\d+/g) ?? [];
  const rows = ids.map((x) => lines.find((l) => new RegExp(`^[|\\s*-]*${x}\\b`).test(l)) ?? `${x}: not found in 05-brd.md`);
  if (rows.length) console.log(`\nREQUIREMENTS AND RULES IT COVERS (05-brd.md)\n${rows.join('\n')}`);
  const drawn = briefLines(folder, text);
  if (drawn.length) {
    const d = designDir(folder); const tool = `node "${fileURLToPath(new URL('./design.mjs', import.meta.url))}"`;
    console.log(`\nSCREENS IT FINISHES: the owner picked and approved these pictures. Build exactly them: the same words, order, colours, type and spacing\n${drawn.join('\n')}\nThe theme: ${fs.existsSync(path.join(d, 'theme')) ? `${path.join(d, 'theme')}: globals.css for Tailwind 4 and shadcn/ui, tokens.json for other apps` : path.join(d, 'screens', 'tokens.css')} (put it in the project once, unchanged; never type a colour in a screen). kit.css in design/screens says how each component looks; its class names are the shadcn/ui parts\nPictures: ${path.join(d, 'pictures')}\nCompare each one before you return: ${tool} compare "${d}" ${ticketScreens(text)[0]} <address of the running screen> [--first <address> --do "<js that signs in the demo user>"]\nA design that cannot be built as drawn is a question for the owner, not a change you make`);
    for (const x of changedSince(folder, readJson(path.join(folder, 'state.json'), {}).design)) console.log(`WARNING ${x}`);
  }
  const before = t.needs.map((n) => list.find((x) => x.id === n)).filter(Boolean);
  if (before.length) console.log(`\nBUILT BEFORE IT\n${before.map((x) => `${x.id} ${x.title} (${x.status})`).join('\n')}`);
  const proof = read('06-stack.md').match(/^##\s+.*Verification.*$([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1] ?? '';
  const packages = proof.split('\n').filter((l) => l.startsWith('|')).slice(2).map((l) => cells(l).slice(0, 2).map((c) => c.replace(/[*`]/g, '')).join(' ')).filter((c) => c.trim());
  if (packages.length) console.log(`\nTHE STACK (06-stack.md); anything else needs the owner's yes\n${packages.join('; ')}`);
  console.log(`\nTHE REST, only for what is still unclear, the named section only: ${['07-system.md', '08-design.md', '05-glossary.md'].filter((f) => fs.existsSync(path.join(folder, f))).join(', ') || 'none'} in ${folder}`);
}

export function requirements(text) {
  const out = [];
  for (const { cells: row, head } of tableRows(text)) {
    const id = plain(row?.[0]);
    if (!row || row.length < 2 || !/^([A-Z]+|[a-z])\d+$/.test(id)) continue;
    const col = (re) => (head ? head.findIndex((h) => re.test(h)) : -1);
    const at = col(/^(priority|moscow)\b/i);
    const from = col(/^(from|source)\b/i);
    const priority = at >= 0 ? plain(row[at]) : row.slice(1).map(plain).find((c) => PRIORITY.test(c)) ?? '';
    out.push({ id: id.toUpperCase(), text: row[1], priority: priority.toLowerCase(), from: row[from >= 0 ? from : row.length - 1] ?? '' });
  }
  return out;
}
export const mustIds = (text) => [...new Set(requirements(text).filter((x) => /^must\b/.test(x.priority)).map((x) => x.id))];
const mentions = (text, id) => new RegExp(`\\b${id}\\b`).test(text);

// Spec check: an independent reader turned every must requirement into a story with a pass rule, and found nothing vague left.
function checkSpec(folder, musts, m) {
  const f = path.join(folder, '05-spec-check.md');
  const how = `start the arcvance-skills:spec agent on 05-brd.md (arc-spec) with model ${m[TIER.spec]}, fix what it flags, then run it again`;
  if (!fs.existsSync(f)) return [`05-spec-check.md is missing: ${how}`];
  const text = fs.readFileSync(f, 'utf8');
  const bad = [];
  // The newest result is the first one in the file.
  if (!/^clear\b/i.test(text.match(/^[*_\s]*Result[*_\s]*:[*_\s]*(.*)$/im)?.[1] ?? '')) bad.push(`05-spec-check.md does not say "Result: clear": ${how}`);
  const lost = musts.filter((id) => !mentions(text, id));
  if (lost.length) bad.push(`the spec check has no story for ${lost.join(', ')}: every must requirement needs one`);
  return bad;
}

// What a Result cell says, as one of the allowed words, or null when it says anything else. A pass must be the bare
// word: "pass, but refunds fail" is not one. Any other known word may carry its reason ("fail: refund made").
const SAME_WORD = { passed: 'pass', failed: 'fail', fails: 'fail' };
export function resultWord(cell, words) {
  const said = plain(cell).toLowerCase().replace(/^[✅✔☑\uFE0F\s]+/u, '').replace(/[.!\s]+$/, '');
  const known = (w) => { const x = SAME_WORD[w] ?? w; return words.includes(x) ? x : null; };
  const first = known(said.match(/^\p{L}+/u)?.[0]);
  return known(said) ?? (first === 'pass' ? null : first);
}

// Every check in a file with its newest result: newest section at the top (arc-accept, arc-security), so the first row
// with the same name counts and older ones are history. A row whose result is not understood is kept as null: it blocks.
// Returns [{ name: the cells that say what was checked, first: its first cell, result, said }].
function checks(text, words) {
  const seen = new Map();
  const add = (name, first, result, said) => {
    const key = name.toLowerCase().replace(/\s+/g, ' ') || `row ${seen.size}`;
    if (!seen.has(key)) seen.set(key, { name: name || 'a row with no name', first, result, said });
  };
  for (const { cells: row, head, line } of tableRows(text)) {
    if (line !== undefined) {
      // A result written as a list line, such as "- No secret in the repository: fail, API key in config.js".
      const m = line.match(/^\s*[-*]\s+(.+?):\s*\**(\p{L}+)\b/iu);
      const w = m && (SAME_WORD[m[2].toLowerCase()] ?? m[2].toLowerCase());
      if (w && words.includes(w)) add(plain(m[1]), plain(m[1]), w, m[2]);
      continue;
    }
    let at = head ? head.findIndex((h) => /^(result|outcome|status|verdict)\b/i.test(h)) : -1;
    if (at < 0) {
      // No Result column: a row counts when a cell is exactly a result word, and the worst one wins.
      const hits = row.map((c, i) => [resultWord(c, words), i]).filter(([w, i]) => i > 0 && w && plain(row[i]).split(/\s+/).length === 1);
      at = (hits.find(([w]) => w !== 'pass') ?? hits[0])?.[1] ?? (head ? -1 : 2);
      if (at < 0) continue; // another table, such as a list of proposed tickets
    }
    const expected = head ? head.findIndex((h) => /^expected\b/i.test(h)) : 1;
    const name = row.slice(0, at).filter((_, i) => i !== expected || (!head && at < 2)).map(plain).filter(Boolean).join(' / ');
    add(name, plain(row[0]), resultWord(row[at], words), plain(row[at]));
  }
  return [...seen.values()];
}
const notWord = (c, words) => `"${c.name}" has ${c.said ? `the result "${c.said.slice(0, 40)}"` : 'no result'}; the Result column must say ${words.join(' or ')}, with the reason in the last column`;

const ACCEPT_WORDS = ['pass', 'partial', 'missing', 'deferred'];
const SECURITY_WORDS = ['pass', 'fail'];
// Each story of each requirement, from the acceptance review.
export function stories(folder) {
  const f = path.join(folder, '11-acceptance.md');
  if (!fs.existsSync(f)) return null;
  return checks(fs.readFileSync(f, 'utf8'), ACCEPT_WORDS).map((c) => ({ ...c, ids: /^[A-Z]+\d+([\s,/&+]+[A-Z]+\d+)*$/i.test(c.first) ? c.first.toUpperCase().match(/[A-Z]+\d+/g) : [] })).filter((c) => c.ids.length);
}

// Acceptance and security, before the build is called finished: the running product against the spec and the permissions.
export function checkFinish(folder, s, m = models({})) {
  const bad = [];
  const brd = s.phases.brd?.file && fs.existsSync(path.join(folder, s.phases.brd.file)) ? fs.readFileSync(path.join(folder, s.phases.brd.file), 'utf8') : '';
  const seen = stories(folder);
  if (!seen) bad.push(`11-acceptance.md is missing: start the arcvance-skills:accept agent (arc-accept) with model ${m[TIER.accept]} on the running product`);
  else {
    const lost = mustIds(brd).filter((id) => !seen.some((c) => c.ids.includes(id)));
    if (lost.length) bad.push(`the acceptance review does not check ${lost.join(', ')}: each needs its own row with a result`);
    const gaps = [...new Set(seen.filter((c) => c.result === 'missing' || c.result === 'partial').flatMap((c) => c.ids))];
    if (gaps.length) bad.push(`the acceptance review found ${gaps.join(', ')} missing or partial: build or fix them first. A newer row with the same story clears the old one`);
    for (const c of seen) if (!c.result) bad.push(`11-acceptance.md: ${notWord(c, ACCEPT_WORDS)}`);
  }
  const sec = path.join(folder, '12-security.md');
  if (!fs.existsSync(sec)) bad.push(`12-security.md is missing: start the arcvance-skills:security agent (arc-security) with model ${m[TIER.security]} on the running product`);
  else {
    const tested = checks(fs.readFileSync(sec, 'utf8'), SECURITY_WORDS);
    if (!tested.length) bad.push('12-security.md has no tested row: every role against every action in the permissions table, and the basics');
    const failed = tested.filter((c) => c.result === 'fail').map((c) => c.name);
    if (failed.length) bad.push(`the security check failed for: ${failed.join('; ')}`);
    for (const c of tested) if (!c.result) bad.push(`12-security.md: ${notWord(c, SECURITY_WORDS)}`);
  }
  return bad;
}

// Weaknesses the product had before this feature, from the newest section: they don't hold it up, but the owner always hears them.
export function alreadyThere(text) {
  const part = text.match(/^#+\s+Already there\b.*$([\s\S]*?)(?=^#+ |(?![\s\S]))/mi)?.[1] ?? '';
  return part.split('\n').filter((l) => /^\s*(?:[-*]|\d+\.)\s+\S/.test(l)).map((l) => l.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').trim());
}

// Finished means built: no ticket left open unless the owner agreed to leave it, and no QA case failed since.
export function checkBuilt(folder, leave = []) {
  const dir = path.join(folder, 'tickets');
  const list = readTickets(dir);
  const bad = [];
  const say = (t) => `${t.id} ${t.title} [${t.status}${t.blocked ? `: ${t.blocked}` : ''}]`;
  const optional = (t) => ['should', 'could'].includes(t.priority);
  const open = list.filter((t) => t.status !== 'done');
  for (const id of leave) if (!open.some((t) => t.id === id)) bad.push(`--leave ${id}: that is not an open ticket`);
  const must = open.filter((t) => !optional(t));
  if (must.length) bad.push(`must tickets are not built: ${must.map(say).join('; ')}`);
  const rest = open.filter((t) => optional(t) && !leave.includes(t.id));
  if (rest.length) bad.push(`tickets are not built: ${rest.map(say).join('; ')}. Build them, or ask the owner; only if they agree to leave them for later, add --leave "${rest.map((t) => t.id).join(',')}"`);
  for (const t of list.filter((x) => x.status === 'done')) {
    const left = qaCases(fs.readFileSync(path.join(dir, t.file), 'utf8')).filter((c) => !settledCase(c));
    if (left.length) bad.push(`ticket ${t.id} is closed, but QA is not passed: ${left.map((c) => c.id).join(', ')}`);
    for (const x of ticketProblems(folder, fs.readFileSync(path.join(dir, t.file), 'utf8'))) bad.push(`ticket ${t.id}: ${x}`);
  }
  return bad;
}

// Where the build stands when no ticket can simply go on: everything is done, or only the owner can unblock it.
export function buildState(folder) {
  let list;
  try { list = readTickets(path.join(folder, 'tickets')); } catch { return null; }
  if (!list.length || list.some((t) => ['doing', 'review'].includes(t.status) || (t.status === 'todo' && !t.waits.length))) return null;
  const blocked = list.filter((t) => t.status === 'blocked');
  return { stuck: blocked.length > 0, blocked, waiting: list.filter((t) => t.status === 'todo') };
}

function recordQa(dir, rawArgs) {
  // A pass is a claim that someone ran the case, so it must say what was run and what was seen.
  const at = rawArgs.indexOf('--evidence');
  const evidence = at >= 0 ? String(rawArgs[at + 1] ?? '').trim() : '';
  const [id, verb, ...which] = at >= 0 ? rawArgs.filter((_, i) => i !== at && i !== at + 1) : rawArgs;
  const t = readTickets(dir).find((x) => x.id === Number(id));
  if (!t || !['pass', 'fail', 'defer'].includes(verb) || !which.length) throw new Error('usage: qa <ticket> <pass|fail|defer> <QA-id> [<QA-id> ...] --evidence "<what was run and what was seen, or for defer: what it needs and who runs it>"');
  if (verb === 'pass' && evidence.length < 12) throw new Error('a pass needs --evidence "<the command or steps you ran and what you saw>"; a case nobody ran is not a pass');
  if (verb === 'defer' && evidence.length < 12) throw new Error('a deferred check needs --evidence "<what it needs, such as a real phone, and who will run it>"');
  const result = verb === 'defer' ? 'deferred' : verb;
  const file = path.join(dir, t.file);
  let text = fs.readFileSync(file, 'utf8');
  if (evidence) {
    const line = `- ${now().slice(0, 10)} ${which.join(', ')} ${result}: ${evidence.replace(/\s+/g, ' ')}`;
    text = text.includes('\n## QA evidence\n') ? `${text.trimEnd()}\n${line}\n` : `${text.trimEnd()}\n\n## QA evidence\n${line}\n`;
  }
  for (const w of which) {
    const c = qaCases(text).find((x) => x.id === w);
    if (!c) throw new Error(`ticket ${t.id} has no case ${w}`);
    // Only a check a person must do can wait; an automatic test that cannot run is a problem to fix, not to defer.
    if (result === 'deferred' && c.run !== 'manual') throw new Error(`${w} runs automatically; only a manual check can be deferred`);
    const row = [c.id, c.type, c.start, c.steps, c.expected, c.run, result];
    // Replace the case's own line inside the QA table, never a look-alike elsewhere in the file.
    const lines = text.split('\n');
    const from = lines.findIndex((l) => /^## QA testing\s*$/.test(l));
    const at = lines.findIndex((l, i) => i > from && l === c.line);
    if (from < 0 || at < 0) throw new Error(`could not find ${w} in the QA testing table of ticket ${t.id}`);
    lines[at] = `| ${row.join(' | ')} |`;
    text = lines.join('\n');
  }
  // A closed ticket that fails a check is open again: the build cannot be called finished on it.
  const reopened = result === 'fail' && t.status === 'done';
  if (reopened) text = text.replace(/^status:.*$/m, 'status: todo');
  fs.writeFileSync(file, text);
  writeIndex(path.dirname(dir));
  const left = qaCases(text).filter((c) => !settledCase(c));
  const later = qaCases(text).filter((c) => c.result === 'deferred');
  console.log(left.length ? `saved; not passed yet: ${left.map((c) => `${c.id} (${c.run})`).join(', ')}` : `saved; all QA cases of ticket ${t.id} ${later.length ? `passed or deferred (a person still checks ${later.map((c) => c.id).join(', ')})` : 'passed'}`);
  if (reopened) console.log(`ticket ${t.id} was closed and is open again (todo): fix it, then review it again`);
  return reopened;
}

// A manual check deferred to a person does not hold up the ticket, or the tickets that wait for it.
const settledCase = (c) => c.result === 'pass' || (c.result === 'deferred' && c.run === 'manual');
export function deferredChecks(dir) {
  return readTickets(dir).flatMap((t) => qaCases(fs.readFileSync(path.join(dir, t.file), 'utf8')).filter((c) => c.result === 'deferred').map((c) => `${c.id} (ticket ${t.id})`));
}

function tickets(dir, args, m = models({}), group = []) {
  const list = readTickets(dir);
  if (!list.length) throw new Error('no tickets yet');
  if (!args.length) {
    for (const t of list) console.log(`${t.id} | ${t.status}${t.status === 'todo' ? (t.waits.length ? ` (waits for ${t.waits.join(', ')})` : ' (ready)') : ''}${t.status === 'blocked' && t.blocked ? ` (${t.blocked})` : ''} | ${t.title} | ${t.file}${t.external ? ` | ${t.external}` : ''}`);
    const open = list.find((t) => ['doing', 'review'].includes(t.status));
    const next = open ?? list.find((t) => t.status === 'todo' && !t.waits.length);
    const pick = next && ticketModel(fs.readFileSync(path.join(dir, next.file), 'utf8'), m);
    const left = list.filter((t) => ['todo', 'doing', 'review'].includes(t.status));
    if (left.length > 1 && left.length + list.filter((t) => t.status === 'done').length === list.length && smallFeature(path.dirname(dir), readJson(path.join(path.dirname(dir), 'state.json'), {}))) {
      const picks = left.map((t) => ticketModel(fs.readFileSync(path.join(dir, t.file), 'utf8'), m));
      const risky = picks.filter((p) => p.reviewer === m.think);
      return console.log(`finished: ${list.length - left.length}/${list.length}\nnext together: ${left.map((t) => t.id).join(',')} ${pickWords({ model: picks.some((p) => p.model === m.think) ? m.think : m.build, reviewer: risky.length ? m.think : m.build, why: `small feature; ${risky.map((p) => p.why).join(', ') || 'routine'}` })}. One developer builds them all, one reviewer checks them all`);
    }
    console.log(`finished: ${list.filter((t) => t.status === 'done').length}/${list.length}\nnext ticket: ${next ? `${next.id}${open ? ' (already begun, continue it)' : ''} ${pickWords(pick)}` : 'none'}`);
    return;
  }
  const flag = (name) => {
    const r = args.indexOf(name);
    if (r < 0) return '';
    const value = String(args[r + 1] ?? '').replace(/\s+/g, ' ').trim();
    args = args.filter((_, i) => i !== r && i !== r + 1);
    return value;
  };
  const review = flag('--review');
  const needsWhat = flag('--needs');
  // The tickets of a small feature move together: ticket 1,2,3 doing.
  const ids = String(args[0]).split(',').map(Number);
  if (ids.length > 1) {
    if (!smallFeature(path.dirname(dir), readJson(path.join(path.dirname(dir), 'state.json'), {}))) throw new Error('only the tickets of a small feature go together; here, one ticket at a time');
    if (args[1] === 'doing') for (const id of ids) { const x = list.find((y) => y.id === id); const w = (x?.waits ?? []).filter((n) => !ids.includes(n)); if (w.length) throw new Error(`ticket ${id} waits for: ${w.join(', ')}`); }
    for (const id of ids) tickets(dir, [String(id), ...args.slice(1), ...(review ? ['--review', review] : []), ...(needsWhat ? ['--needs', needsWhat] : [])], m, ids);
    return;
  }
  const t = list.find((x) => x.id === Number(args[0]));
  const to = args[1];
  if (!t) throw new Error(`no ticket ${args[0]}`);
  if (!TICKET_STATES.includes(to)) throw new Error(`usage: ticket <id> <${TICKET_STATES.join('|')}> [--needs "<what the owner must do, for blocked>"]`);
  if (to === 'doing') {
    const waits = t.waits.filter((n) => !group.includes(n));
    if (waits.length) throw new Error(`ticket ${t.id} waits for: ${waits.join(', ')}`);
    const other = list.find((x) => x !== t && !group.includes(x.id) && ['doing', 'review'].includes(x.status));
    if (other) throw new Error(`finish or block ticket ${other.id} first`);
  }
  if (to === 'review' && t.status !== 'doing') throw new Error(`ticket ${t.id} was not started`);
  if (to === 'done' && t.status !== 'review') throw new Error(`ticket ${t.id} has not been reviewed`);
  const file = path.join(dir, t.file);
  let later = [];
  if (to === 'done') {
    // The reviewer is a separate agent: its verdict is recorded, so "reviewed" is never only declared.
    const cases = qaCases(fs.readFileSync(file, 'utf8'));
    const left = cases.filter((c) => !settledCase(c));
    if (left.length) throw new Error(`QA not passed: ${left.map((c) => `${c.id} (${c.run})`).join(', ')}`);
    if (!/\bPASS\b/.test(review) || review.length < 20) throw new Error(`ticket ${t.id} needs the independent reviewer's verdict: ticket ${t.id} done --review "PASS: <reviewer agent and model, what it ran and checked>"`);
    const off = ticketProblems(path.dirname(dir), fs.readFileSync(file, 'utf8'));
    if (off.length) throw new Error(`ticket ${t.id} is not what the owner approved yet:\n- ${off.join('\n- ')}`);
    later = cases.filter((c) => c.result === 'deferred').map((c) => c.id);
  }
  let text = fs.readFileSync(file, 'utf8').replace(/^---\r?\n[\s\S]*?\r?\n---/, (head) => head.replace(/\r?\nblocked:.*/, '')
    .replace(/^status:.*$/m, () => `status: ${to}${to === 'blocked' && needsWhat ? `\nblocked: ${needsWhat}` : ''}`));
  if (review) {
    const line = `- ${now().slice(0, 10)} ${review}`;
    text = text.includes('\n## Review\n') ? text.replace('\n## Review\n', () => `\n## Review\n${line}\n`) : `${text.trimEnd()}\n\n## Review\n${line}\n`;
  }
  fs.writeFileSync(file, text);
  writeIndex(path.dirname(dir));
  const pick = ticketModel(fs.readFileSync(file, 'utf8'), m);
  console.log(`ticket ${t.id}: ${to}${to === 'doing' ? ` ${pickWords(pick)}` : ''}${later.length ? `; a person still checks ${later.join(', ')} (deferred, does not hold up later tickets)` : ''}`);
}

// ---------- discover facts the flow needs ----------

// Discover answers "does this exist anywhere?" in two lines, so the next step can be chosen without reading the file.
const STORE = /\b(apps\.apple\.com|itunes\.apple\.com|play\.google\.com)\b/i;
export function discoverFacts(text) {
  const exists = text.match(/^\**exists:?\**:?\s*(yes|partly|no)\b/im)?.[1].toLowerCase() ?? null;
  const top = text.match(/^\**top rated:?\**:?\s*(.+)$/im)?.[1].trim() ?? null;
  return { exists, top };
}

// ---------- the owner's questions ----------

function guardOwner(s, me, cmd) {
  if (!me) throw new Error('nobody is signed in: set your git identity first (git config user.email "<you>"), so only you answer your questions');
  if (!s.owner) { s.owner = { ...me, since: now() }; return; }
  if (s.owner.id !== me.id) {
    throw new Error(`only ${label(s.owner)} answers and decides for this idea; you are signed in as ${label(me)}. You can read it (status, next). The owner can hand it over with: owner <email>  (refused: ${cmd})`);
  }
}

// Opens the drawn page on the owner's screen. In the cloud or over ssh there is none, so it only says where the files are.
function show(dir, what) {
  const name = { look: 'design-options', screens: 'design-screens' }[what] ?? `design-${what}`; const file = (x) => path.join(dir, `${name}.${x}`); const f = ['pdf', 'html'].map(file).find((x) => fs.existsSync(x));
  if (!f) throw new Error(`${file('pdf')} does not exist: the design agent draws it first`);
  const far = process.env.ARCVANCE_NO_OPEN || process.env.CI || process.env.CLAUDE_CODE_REMOTE || process.env.SSH_CONNECTION || (process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY);
  if (!far) { const [c, a] = process.platform === 'darwin' ? ['open', [f]] : process.platform === 'win32' ? ['explorer.exe', [f]] : ['xdg-open', [f]]; const p = spawn(c, a, { detached: true, stdio: 'ignore' }); p.on('error', () => {}); p.unref(); }
  console.log(`${far ? 'no screen here to open it on: send the picture, or give the path' : 'opened on their screen'}\npdf: ${f}${fs.existsSync(file('png')) ? `\npicture: ${file('png')}` : ''}`);
}
// A yes to a picture is its own confirmation: it never brings the 15-answer review closer.
const PICTURE = /^Q-design-(look|screens|S\d+)\b/;
const onPicture = (a) => PICTURE.test(readCard(a.question).id ?? '');
function sinceReview(s) { return s.answers.slice(s.reviewed).filter((a) => !onPicture(a)).length; }
// The design tool draws the next screen only after a yes to the one before. Null outside an idea.
const answersOf = (s) => (s.answers ?? []).map((x) => ({ id: readCard(x.question).id, answer: x.answer, at: x.revised ?? x.at }));
export const designAnswers = (folder) => { const s = readJson(path.join(folder, 'state.json'), null); return s && answersOf(s); };

// The review shows the question as the owner saw it, never the card's id line.
function printReview(s) {
  const from = s.reviewed;
  const list = s.answers.slice(from);
  if (!list.length) return console.log('nothing answered since the last review');
  console.log(`answers ${from + 1} to ${s.answers.length} (fix one with: revise <number> "<new answer>")`);
  list.forEach((a, i) => onPicture(a) || console.log(`${from + i + 1}. (${a.phase}) ${readCard(a.question).question || a.question.split('\n')[0]} => ${a.answer}${a.was ? `  [was: ${a.was.at(-1)}]` : ''}`));
  if (s.open.length) console.log(`after the review: ${s.open.length} question(s) of this round still to ask`);
}

// ---------- rounds of questions: calls of at most four, cut so the review comes after exactly 15 answers ----------

export const PER_CALL = 4; // AskUserQuestion shows at most four questions, each with at most four options
export function callPlan(since, count) {
  const calls = [];
  let left = since;
  for (let i = 0; i < count;) {
    const size = Math.min(PER_CALL, REVIEW_EVERY - left, count - i);
    calls.push({ from: i + 1, to: i + size, review: left + size >= REVIEW_EVERY });
    left = left + size >= REVIEW_EVERY ? 0 : left + size;
    i += size;
  }
  return calls;
}
const callWords = (c) => (c.from === c.to ? `question ${c.from}` : `questions ${c.from}-${c.to}`);

// Does a reply pick this option? Typed answers (the tool's Other) match none, and that is allowed.
// exact: the reply is the option's label or whole text, as the question tool returns a pick, and nothing more.
const key = (t) => String(t ?? '').toLowerCase().replace(/\(recommended\)/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function picks(reply, option, exact = false) {
  const r = key(reply);
  const o = key(option);
  const head = key(String(option).split(/:|\s\(|\s[-–—]\s|;/)[0]);
  if (!r || !o) return false;
  if (r === o || r === head) return true;
  return !exact && ((head && r.startsWith(`${head} `)) || o.startsWith(`${r} `));
}

// A reply that is exactly another question's option, and none of its own, was given out of order.
// A typed reply that only starts like another question's option ("Yes, but web first") is the owner's own words.
export function checkOrder(cards, replies) {
  const opts = cards.map((c) => readCard(c.text).options.filter((o) => !/^not sure/i.test(o)));
  const notes = [];
  replies.forEach((reply, i) => {
    if (PENDING.test(String(reply).trim()) || !opts[i].length) return;
    if (opts[i].some((o) => picks(reply, o))) return;
    const other = opts.findIndex((list, j) => j !== i && list.some((o) => picks(reply, o, true)));
    if (other >= 0) throw new Error(`reply ${i + 1} ("${String(reply).slice(0, 60)}") is an option of question ${other + 1}, not of question ${i + 1} ("${readCard(cards[i].text).question}"). Give the replies in the order of the questions; nothing was saved`);
    notes.push(i);
  });
  return notes;
}

// Questions the owner could not answer: the work carries on, and the client is asked.
function printWaiting(folder, s) {
  const list = waiting(s);
  if (list.length) console.log(`waiting for the client: answer ${list.map((a) => a.n).join(', ')}; report to send: ${documentFiles(folder).report}`);
}

// One directive for Arc Pilot: what to do now, worked out from what is saved, never from memory.
// ---------- conflicts between answers ----------
// A later answer can undo an earlier one (answer 15 against answer 1). It is caught when it is given,
// put to the owner at once, and settled in the record, so no later phase is built on both.
const conflictRefusal = (s) => { const c = openConflict(s); return `conflict ${c.id} is open: answer ${c.newer} against answer ${c.earlier}. Ask the owner which holds and resolve ${c.id} before any other question (run next to see it)`; };
const openConflict = (s) => (s.conflicts ?? []).find((c) => c.status === 'open');
const STOP_WORDS = new Set('about after again also because been before being between both could does each from have here into just more most much must only other over same should some such than that their them then there these they this those through under very want what when where which while will with would your yours choose other type pick recommended client sure'.split(' '));
const words = (t) => new Set(String(t).toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)?.filter((w) => !STOP_WORDS.has(w)) ?? []);
const answerText = (a) => `${readCard(a.question).question || a.question} ${a.answer}`;
// Earlier answers on the same subject as answer n: shared words in their questions and answers. A hint, not a verdict.
export function related(s, n, limit = 3) {
  const mine = words(answerText(s.answers[n - 1]));
  return s.answers.slice(0, n - 1).map((a, i) => ({ n: i + 1, a, hits: [...words(answerText(a))].filter((w) => mine.has(w)).length }))
    .filter((x) => x.hits >= 2).sort((x, y) => y.hits - x.hits || x.n - y.n).slice(0, limit);
}
const quote = (a, n) => `answer ${n} (${a.phase}): "${readCard(a.question).question || a.question.split('\n')[0]}" => "${a.answer}"`;
function conflictPrompt(s, c) {
  const e = s.answers[c.earlier - 1];
  const l = s.answers[c.newer - 1];
  return [`CONFLICT ${c.id}: answer ${c.newer} does not fit answer ${c.earlier}: ${c.why}`,
    'Ask the owner now, before any other question, quoting both:',
    `  Earlier, ${quote(e, c.earlier)}`,
    `  Now, ${quote(l, c.newer)}`,
    `  Options: Keep answer ${c.earlier} (change answer ${c.newer} to fit) | Switch to answer ${c.newer} (change answer ${c.earlier}) | Change both, plus Other`,
    `Then: resolve ${c.id} earlier "<answer ${c.newer}, reworded to fit>" | resolve ${c.id} newer "<answer ${c.earlier}, reworded to fit>" | resolve ${c.id} both "<answer ${c.earlier}>" "<answer ${c.newer}>"`].join('\n');
}

function next(st, slug, s, me, m, short = false) {
  const folder = path.join(st.base, slug);
  // The tickets of a small feature follow from its requirements, so the building model writes them.
  const model = (p) => ` [model ${p === 'tickets' && smallFeature(folder, s) ? m.build : m[TIER[p]]}]`;
  if (!short) console.log(`idea: ${slug}\nrequest: ${s.request}\nowner: ${label(s.owner)}${me && s.owner?.id === me.id ? ' (you)' : ''}\nyou: ${label(me)}`);
  if (!short) console.log(`track: ${s.track ?? 'product'}\nanswers: ${s.answers.length}, ${sinceReview(s)} since the last review (review every ${REVIEW_EVERY})`);
  const recent = short ? [] : st.activity(slug, 5);
  if (recent.length) console.log(`recent: ${recent.map((e) => `${e.at.slice(0, 16)} ${e.cmd} ${e.args.join(' ').slice(0, 60)}`).join(' | ')}`);
  if (!short) printWaiting(folder, s);
  const say = (d) => console.log(`NEXT ${d}`);
  if (!me) return say('identity: nobody is signed in. Ask the user to set git config user.email, then run next again.');
  if (s.owner && s.owner.id !== me.id) return say(`read-only: ${label(s.owner)} owns this idea. Show where it stands; ask nothing and change nothing.`);
  const clash = openConflict(s);
  if (clash) { say(`conflict ${clash.id}: answer ${clash.newer} against answer ${clash.earlier}; ask the owner which holds, then resolve ${clash.id}`); return console.log(conflictPrompt(s, clash)); }
  if (s.reviewDue) return say(`review: ${sinceReview(s)} answers since the last review. Run review, show them to the owner with any conflicts you found, ask them to confirm or change, then review done.`);
  if (s.open.length) {
    say(`ask: ${s.open.length} open question(s) of ${s.open[0].phase}; put them again, then answer`);
    s.open.forEach((q, i) => console.log(`OPEN QUESTION ${i + 1} (${q.phase}): ${q.text}`));
    return;
  }
  const at = (status) => PHASES.find((p) => s.phases[p]?.status === status);
  const build = at('doing') === 'implement' ? buildState(folder) : null;
  if (build?.stuck) return say(`unblock implement: no ticket can go on until the owner acts. Tell them exactly what is needed: ${build.blocked.map((t) => `ticket ${t.id} ${t.title}: ${t.blocked || 'no reason saved, read its file'}`).join('; ')}${build.waiting.length ? `. Waiting for them: ${build.waiting.map((t) => t.id).join(', ')}` : ''}. When it is done: ticket <id> todo`);
  if (build) return say(`finish implement: every ticket is done. Run the accept and security agents on the running product, build what they find, then done implement [model ${smallFeature(folder, s) ? m.build : m[TIER.accept]}]`);
  if (at('doing')) return say(`continue ${at('doing')}: ${s.phases[at('doing')].note ?? 'started, no note saved'}${model(at('doing'))}`);
  if (at('review')) return say(`approve ${at('review')}: ${at('review') === 'ideas' && s.phases.ideas.verdict === 'dont-build' ? 'the verdict is don\'t build; say so plainly and ask Build anyway / Change the idea / Stop here' : at('review') === 'ideas' && s.phases.ideas.verdict === 'change-it' ? 'the verdict is to change it first; say what the change is and why, then ask Take the change / Keep the original idea / Stop here, and save it with: approve ideas "<what they chose>"' : 'ask Approve / Change something / Stop here'} [${s.phases[at('review')].file}]`);
  if (at('stale')) return say(`recheck ${at('stale')}: an earlier phase changed; redo only what the change breaks`);
  const p = nextPhase(s);
  if (!p) return say('finished: every phase is done');
  const skip = TRACKS[s.track ?? 'product']?.[p];
  if (skip) return say(`skip ${p} "${skip}"`);
  if (p === 'reverse') {
    const file = s.phases.discover?.file;
    const facts = file && fs.existsSync(path.join(folder, file)) ? discoverFacts(fs.readFileSync(path.join(folder, file), 'utf8')) : {};
    if (facts.exists === 'no') return say('skip reverse "discover found nothing like it to take apart"');
    // An App Store or Play Store page cannot be opened from here: take apart the product's website or web app instead.
    if (facts.top && STORE.test(facts.top)) return say(`run reverse: target ${facts.top}. That is an app-store page, which cannot be opened here: take apart the product's own website or web app; with neither, skip reverse "only a store app, no device to open it"${model(p)}`);
    if (facts.top) return say(`run reverse: target ${facts.top}${model(p)}`);
  }
  say(`run ${p}${ASKS.has(p) ? ': asks first' : ''}${model(p)}`);
}

// ---------- why-chain: from a line of code back to the evidence, and forward to what a change breaks ----------
// Links already written by the phases: a commit names its ticket (T5), a ticket covers requirements (F4, R2),
// a requirement's From names the question (Q-brd-3) or idea (idea 1) it came from, and a saved card keeps its why line.

const QID = /\bQ-[a-z]+-\d+\b/gi;
// "T5 ..." or "feat: T5, T6 ..." at the start, or "ticket 5" anywhere. Never "t3 instance" or "create-t3-app".
export const ticketIdsIn = (msg) => {
  const start = String(msg).match(/^\s*(?:\w+(?:\([^)]*\))?!?:\s*)?\[?(T\d+(?:\s*(?:,|&|\+|and)\s*T\d+)*)\b/)?.[1] ?? '';
  return [...new Set([...start.matchAll(/T(\d+)/g), ...String(msg).matchAll(/\bticket[ #-]{0,2}(\d+)\b/gi)].map((m) => Number(m[1])))];
};

function git(cwd, args) {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 }).trim(); }
  catch { return null; }
}

export function graph(folder, s) {
  const read = (f) => (fs.existsSync(path.join(folder, f)) ? fs.readFileSync(path.join(folder, f), 'utf8') : '');
  const reqs = new Map();
  // The row that gives the priority is the requirement; the same id in a later table (a plan, a risk) is a mention.
  for (const x of requirements(read('05-brd.md'))) if (!reqs.has(x.id) || (x.priority && !reqs.get(x.id).priority)) reqs.set(x.id, x);
  for (const line of read('05-brd.md').split('\n')) {
    const rule = line.match(/^\s*(?:[-*]\s*)?\**(R\d+)\**[:.)\s]\s*(.+)$/);
    if (rule && !reqs.has(rule[1])) reqs.set(rule[1], { id: rule[1], text: rule[2], priority: 'rule', from: rule[2] });
  }
  const ideas = new Map();
  const part = read('04-ideas.md').match(/^##\s+.*new ideas.*$([\s\S]*?)(?=^## |(?![\s\S]))/im)?.[1] ?? '';
  let cur = null;
  for (const line of part.split('\n')) {
    const m = line.match(/^\s*(\d+)\.\s+(.+)$/);
    if (m) { cur = { n: Number(m[1]), text: m[2].replace(/\*\*/g, ''), from: '' }; ideas.set(cur.n, cur); continue; }
    const f = line.match(/^\s*[-*]\s*\**from\**:?\**\s*(.+)$/i);
    if (cur && f && !cur.from) cur.from = f[1];
  }
  const tickets = new Map();
  const dir = path.join(folder, 'tickets');
  if (fs.existsSync(dir)) {
    for (const file of fs.readdirSync(dir).filter((n) => n.endsWith('.md'))) {
      const head = fs.readFileSync(path.join(dir, file), 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
      const get = (k) => head.match(new RegExp(`^${k}:[ \\t]*(.*)$`, 'm'))?.[1].trim() ?? '';
      const id = Number(get('id'));
      if (id) tickets.set(id, { id, file, title: get('title').replace(/^(['"])(.*)\1$/, '$2'), status: get('status'), covers: get('covers').match(/[A-Z]+\d+/g) ?? [] });
    }
  }
  const answers = (s.answers ?? []).map((a, i) => ({ ...a, n: i + 1, ids: [...new Set((a.question.match(QID) ?? []).map((q) => q.toUpperCase()))], why: a.question.match(/^why:\s*(.+)$/im)?.[1] ?? '' }));
  return { reqs, ideas, tickets, answers };
}

// The question itself, not the card's id line.
const qText = (a) => (a.question.split('\n').find((l) => /^question:|\?/.test(l.trim())) ?? a.question.split('\n')[0]).replace(/^\s*question:\s*/, '');

// Where a requirement came from: answers by question id, ideas by number, and any other source as written.
function origins(g, from) {
  const out = [];
  for (const q of new Set((String(from).match(QID) ?? []).map((x) => x.toUpperCase()))) {
    const a = g.answers.find((x) => x.ids.includes(q));
    out.push(a ? { kind: 'answer', a } : { kind: 'text', text: `${q} (not answered yet)` });
  }
  for (const m of String(from).matchAll(/\bidea\s*#?(\d+)\b/gi)) {
    const i = g.ideas.get(Number(m[1]));
    out.push(i ? { kind: 'idea', i } : { kind: 'text', text: `idea ${m[1]} (not in 04-ideas.md)` });
  }
  if (!out.length && from) out.push({ kind: 'text', text: from });
  return out;
}

function printReq(g, id, pad) {
  const r = g.reqs.get(id);
  if (!r) return console.log(`${pad}└ ${id}: not found in 05-brd.md`);
  console.log(`${pad}└ ${r.id} ${r.text}${r.priority ? `  (${r.priority})` : ''}`);
  for (const o of origins(g, r.from)) {
    if (o.kind === 'answer') {
      console.log(`${pad}  └ answer ${o.a.n} (${o.a.phase}${o.a.by ? `, ${o.a.by}` : ''}, ${String(o.a.at).slice(0, 10)}): ${qText(o.a)} => ${o.a.answer}`);
      if (o.a.why) console.log(`${pad}    └ evidence: ${o.a.why}`);
    } else if (o.kind === 'idea') {
      console.log(`${pad}  └ idea ${o.i.n}: ${o.i.text}`);
      if (o.i.from) console.log(`${pad}    └ from: ${o.i.from}`);
    } else console.log(`${pad}  └ from: ${o.text}`);
  }
}

function printTicket(g, id, pad) {
  const t = g.tickets.get(id);
  if (!t) return console.log(`${pad}└ ticket ${id}: no file in tickets/`);
  console.log(`${pad}└ ticket ${t.id} ${t.title} [${t.status}] (tickets/${t.file})`);
  if (!t.covers.length) console.log(`${pad}  └ covers no requirement: add "covers: [F1]" to its header`);
  for (const r of t.covers) printReq(g, r, `${pad}  `);
}

function why(folder, s, cfg, target) {
  const g = graph(folder, s);
  if (!target) throw new Error('usage: why <file>[:<line>] | <ticket number> | F1 | R1 | Q-brd-3 | idea 2');
  if (/^[A-Z]+\d+$/.test(target) && !/^T\d+$/.test(target)) return printReq(g, target, '');
  if (/^(T|ticket-?)?\d+$/i.test(target) && !fs.existsSync(target)) return printTicket(g, Number(target.match(/\d+/)[0]), '');
  if (/^idea-?\d+$/i.test(target)) return printReq({ ...g, reqs: new Map([['X', { id: target, text: '', priority: '', from: `idea ${target.match(/\d+/)[0]}` }]]) }, 'X', '');
  if (/^Q-[a-z]+-\d+$/i.test(target)) {
    const a = g.answers.find((x) => x.ids.includes(target.toUpperCase()));
    if (!a) throw new Error(`no answer saved for ${target}`);
    return console.log(`answer ${a.n} (${a.phase}): ${qText(a)} => ${a.answer}${a.why ? `\n└ evidence: ${a.why}` : ''}`);
  }
  const [file, line] = target.split(/:(?=\d+$)/);
  const abs = path.resolve(file);
  if (!fs.existsSync(abs)) throw new Error(`${file} does not exist`);
  const cwd = path.dirname(abs);
  let commits;
  if (line) {
    const sha = git(cwd, ['blame', '-L', `${line},${line}`, '--porcelain', '--', path.basename(abs)])?.split(' ')[0];
    if (!sha || /^0+$/.test(sha)) return console.log(`${target}\n└ not committed yet: no ticket can be traced until it is`);
    commits = [sha];
  } else commits = (git(cwd, ['log', '--format=%H', '--', path.basename(abs)]) ?? '').split('\n').filter(Boolean);
  if (!commits.length) return console.log(`${target}\n└ no commits touch it`);
  console.log(target);
  const seen = new Set();
  for (const sha of commits) {
    const [subject, date, who] = (git(cwd, ['show', '-s', '--format=%s%x09%as%x09%an', sha]) ?? '').split('\t');
    const ids = ticketIdsIn(subject);
    console.log(`└ commit ${sha.slice(0, 7)} "${subject}" (${date}, ${who})`);
    if (!ids.length) console.log('  └ names no ticket. Arcvance commits start with "T<id> ", so this one came from elsewhere');
    for (const id of ids) {
      if (seen.has(id)) { console.log(`  └ ticket ${id} (shown above)`); continue; }
      seen.add(id);
      printTicket(g, id, '  ');
    }
  }
}

// A ticket built on an assumption may need rework, so say so before it starts. It does not block.
function warnAssumed(folder, s, id) {
  const g = graph(folder, s);
  const hit = new Set();
  for (const r of g.tickets.get(id)?.covers ?? []) {
    for (const o of origins(g, g.reqs.get(r)?.from ?? '')) if (o.kind === 'answer' && o.a.pending) hit.add(o.a.n);
  }
  if (hit.size) console.log(`note: ticket ${id} rests on answer ${[...hit].join(', ')}, still waiting for the client. Say so before building.`);
}

// What a change to one answer, idea or requirement reaches: requirements, tickets, and the code their commits touched.
function impact(folder, s, cfg, root, target) {
  const g = graph(folder, s);
  if (!target) throw new Error('usage: impact <answer number> | Q-brd-3 | idea 2 | F1 | R1');
  let start;
  let reqIds;
  if (/^\d+$/.test(target)) {
    const a = g.answers[Number(target) - 1];
    if (!a) throw new Error(`no answer ${target}; there are ${g.answers.length}`);
    start = `answer ${a.n} (${a.phase}): ${qText(a)} => ${a.answer}`;
    reqIds = [...g.reqs.values()].filter((r) => origins(g, r.from).some((o) => o.kind === 'answer' && o.a.n === a.n)).map((r) => r.id);
    if (!a.ids.length) console.log('note: this answer\'s card had no Q- id, so only requirements that name it can be found');
  } else if (/^Q-[a-z]+-\d+$/i.test(target)) {
    const a = g.answers.find((x) => x.ids.includes(target.toUpperCase()));
    return impact(folder, s, cfg, root, a ? String(a.n) : (() => { throw new Error(`no answer saved for ${target}`); })());
  } else if (/^idea-?\s*\d+$/i.test(target)) {
    const n = Number(target.match(/\d+/)[0]);
    start = `idea ${n}: ${g.ideas.get(n)?.text ?? 'not in 04-ideas.md'}`;
    reqIds = [...g.reqs.values()].filter((r) => origins(g, r.from).some((o) => o.kind === 'idea' && o.i.n === n)).map((r) => r.id);
  } else if (g.reqs.has(target)) {
    start = `${target} ${g.reqs.get(target).text}`;
    reqIds = [target];
  } else throw new Error(`nothing called ${target}`);
  const tix = [...g.tickets.values()].filter((t) => t.covers.some((c) => reqIds.includes(c)));
  const chosen = cfg.codeFolder ? path.resolve(root, cfg.codeFolder) : root; // the same folder wherever this is run from
  const code = fs.existsSync(chosen) ? chosen : root;
  const files = new Map();
  const log = git(code, ['log', '--all', '--format=%H%x09%s']) ?? '';
  for (const [sha, subject] of log.split('\n').filter(Boolean).map((l) => l.split('\t'))) {
    const hit = ticketIdsIn(subject).filter((id) => tix.some((t) => t.id === id));
    if (!hit.length) continue;
    for (const f of (git(code, ['show', '--name-only', '--format=', sha]) ?? '').split('\n').filter(Boolean)) files.set(f, [...new Set([...(files.get(f) ?? []), ...hit])]);
  }
  const answerPhase = /^answer/.test(start) ? g.answers[Number(target) - 1]?.phase : null;
  const written = answerPhase ? PHASES.slice(PHASES.indexOf(answerPhase)).filter((p) => ['done', 'review'].includes(s.phases[p]?.status)) : [];
  console.log(start);
  console.log(`requirements: ${reqIds.join(', ') || 'none name it'}`);
  console.log(`tickets: ${tix.map((t) => `${t.id} ${t.title} [${t.status}]`).join('; ') || 'none'}`);
  console.log(`code: ${files.size ? [...files].map(([f, ids]) => `${f} (T${ids.join(', T')})`).join(', ') : 'no commits yet'}`);
  if (written.length) console.log(`phases written after it: ${written.join(', ')}`);
  if (/^answer/.test(start)) console.log(`to change it: ${g.answers[Number(target) - 1]?.pending ? `client ${target} "<the client's answer>"` : `revise ${target} "<new answer>"`}, then reopen ${answerPhase}; recheck only what is listed above`);
}

// ---------- doctor: is this machine and folder ready? ----------

const CODE_MARKERS = ['package.json', 'pyproject.toml', 'requirements.txt', 'go.mod', 'Cargo.toml', 'pom.xml', 'build.gradle', 'build.gradle.kts', 'Gemfile', 'composer.json', 'pubspec.yaml', 'mix.exs', 'Package.swift', 'CMakeLists.txt'];
export function existingCode(dir) {
  const names = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  return names.filter((n) => CODE_MARKERS.includes(n) || /\.(csproj|sln)$/.test(n));
}

function doctor(dir, st) {
  const line = (good, what, fix) => console.log(`${good ? 'ok     ' : 'MISSING'} ${what}${good || !fix ? '' : `: ${fix}`}`);
  const major = Number(process.versions.node.split('.')[0]);
  line(major >= 18, `Node.js ${process.versions.node}`, 'install Node.js 18 or newer from nodejs.org');
  const me = whoami(dir);
  line(Boolean(me), `signed in as ${label(me)}`, 'git config user.name "<name>" and git config user.email "<email>"');
  const cfg = st.config();
  line(fs.existsSync(path.join(st.base, 'config.json')), 'project set up', 'run /arcvance; setup takes under a minute');
  const m = models(cfg);
  console.log(`info    models: research ${m.research}, thinking ${m.think}, building ${m.build}. No access to ${m.think}? config modelThink sonnet`);
  if (me && !/noreply/i.test(me.id)) console.log('info    your name and e-mail are saved in .arcvance/<idea>/ (state.json, documents/record.md). In a public repository, keep .arcvance out of git or use a no-reply address');
  const code = existingCode(dir);
  console.log(code.length ? `info    existing code found (${code.join(', ')}): a request here is usually a feature, so track feature is suggested` : 'info    no code here yet: track product is suggested');
}

// ---------- commands ----------

let afterSuccess = null;
// Commands that only read, so they never wait for one that is saving.
const LOOK = new Set(['hook', 'show', 'status', 'brief', 'why', 'impact', 'doctor', 'log', 'tokens']);
// Commands that save a decision or move on from one. While nobody has answered, they refuse.
const DECIDES = new Set(['config', 'new', 'owner', 'track', 'start', 'done', 'approve', 'skip', 'reopen', 'answer', 'client', 'review', 'revise', 'resolve']);
const COMMANDS = 'status, next, stop, show, why, impact, doctor, documents, config, new, use, owner, track, intent, start, done, approve, skip, reopen, note, ask, answer, client, review, revise, log, tokens, tickets, tickets check, ticket, brief, qa, conflict, resolve';

// After a change: add it to the idea's history, then write the documents again from the new state.
function keep(st, slug, me, cmd, args) {
  st.log(slug, me, cmd, args);
  if (cmd === 'use' || (cmd === 'review' && args[0] !== 'done')) return;
  const s = st.state(slug);
  const unsure = cmd === 'answer' ? args.filter((a) => PENDING.test(a)).length : 0;
  const what = cmd === 'new' ? `started the idea: "${args[1]}"`
    : cmd === 'ask' ? `asked ${args.length - 1} question(s) of ${args[0]}`
      : cmd === 'answer' ? `answered ${args.length - unsure} question(s)${unsure ? `, left ${unsure} for the client` : ''}`
        : `${cmd} ${args.join(' ')}`.slice(0, 300);
  s.history.push({ at: now(), by: me?.id ?? '-', what });
  st.saveState(slug, s);
  writeDocuments(path.join(st.base, slug), slug, s, { order: PHASES });
}

// A reply the owner could not give: "@unsure" or "@skip", optionally with their words after a colon.
const PENDING = /^@(skip|unsure)(?::\s*([\s\S]*))?$/i;

function savedAnswer(q, reply, by) {
  const a = { phase: q.phase, question: q.text, answer: reply, at: now(), by };
  const m = String(reply).trim().match(PENDING);
  if (!m) return a;
  const assumed = readCard(q.text).assume;
  return { ...a, answer: assumed ? `assumed: ${assumed} (waiting for the client)` : 'not answered (waiting for the client)', assumed, pending: { reason: m[1].toLowerCase(), note: m[2]?.trim() ?? '' } };
}

const written = (s, phase) => SETTLED.has(s.phases[phase]?.status) || s.phases[phase]?.status === 'review';

// What the client sent back, one pair per answer. "@yes" means the assumption was right.
function clientReplies(s, args, by) {
  if (!args.length || args.length % 2) throw new Error('usage: client <answer number> "<their answer, or @yes>" [<number> "<answer>" ...]');
  const changes = [];
  for (let i = 0; i < args.length; i += 2) {
    const n = Number(args[i]);
    const a = s.answers[n - 1];
    const reply = String(args[i + 1]).trim();
    if (!a) throw new Error(`no answer ${args[i]}; there are ${s.answers.length}`);
    const confirmed = reply.toLowerCase() === '@yes';
    if (!reply || (confirmed && !a.assumed)) throw new Error(`answer ${n} has nothing assumed to confirm: give the client's answer in words`);
    changes.push({ n, a, reply, confirmed });
  }
  return changes.map(({ n, a, reply, confirmed }) => {
    a.was = [...(a.was ?? []), a.answer];
    a.answer = confirmed ? a.assumed : reply;
    delete a.pending;
    a.client = { at: now(), by, confirmed };
    if (confirmed) return `answer ${n}: the client confirmed what was assumed`;
    return `answer ${n}: saved from the client${written(s, a.phase) ? `; ${a.phase} was already written: run impact ${n}, then reopen ${a.phase} if it differs from what was assumed` : ''}`;
  });
}

function run(argv) {
  const [cmd, ...args] = argv;
  if (cmd === 'hook') return hook();
  const root = findRoot(process.cwd());
  const st = store(root ?? process.cwd());
  if (DECIDES.has(cmd) && !(cmd === 'review' && args[0] !== 'done') && unanswered(st)) throw new Error(`${NOBODY}. End the turn with the question; it goes on when they reply`);

  if (cmd === 'config') {
    if (!args.length || args.length % 2) throw new Error('usage: config <key> <value> [<key> <value> ...]');
    const c = st.config();
    for (let i = 0; i < args.length; i += 2) {
      if (!/^[a-z][a-zA-Z]*$/.test(args[i])) throw new Error(`bad key: ${args[i]}`);
      c[args[i]] = args[i + 1];
    }
    st.saveConfig(c);
    return console.log('saved');
  }
  if (cmd === 'doctor') return doctor(root ?? process.cwd(), st);
  if (!root) return console.log('NO_SETUP');

  const cfg = st.config();
  const me = whoami(root);
  if (cmd === 'new' || cmd === 'use') {
    let afterNew = '';
    const slug = args[0] ?? '';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug === 'usage') throw new Error('the name must be lowercase-kebab-case');
    if (cmd === 'new') {
      const t = args.indexOf('--track');
      const track = t >= 0 ? args[t + 1] : 'product';
      if (t >= 0) args.splice(t, 2);
      if (!TRACKS[track]) throw new Error(`--track must be ${Object.keys(TRACKS).join(' or ')}`);
      if (!args[1]) throw new Error('usage: new <name> "<request in the user\'s words>"');
      if (st.state(slug)) throw new Error(`"${slug}" already exists; run: use ${slug}`);
      if (!me) throw new Error('nobody is signed in: set your git identity first (git config user.email "<you>"); the idea belongs to the person who starts it');
      const earlier = st.ideas();
      // The setup answers are part of the record too, and a second idea says plainly that it reuses them.
      const setup = { tracker: cfg.tracker ?? '', trackerTarget: cfg.trackerTarget ?? '', style: cfg.style ?? '', reused: earlier.length ? earlier : undefined };
      st.saveState(slug, { request: args[1], created: now(), owner: { ...me, since: now() }, track, setup, phases: {}, open: [], answers: [], reviewed: 0, events: [{ at: now(), phase: PILOT }] });
      afterNew = `\nsetup: ${setupWords(setup)}${earlier.length ? `\nREUSED SETUP: these answers were given for ${earlier.join(', ')}. Tell the owner in one line, and change any with config before the first question` : ''}`;
    } else if (!st.state(slug)) throw new Error(`no idea named "${slug}"`);
    st.saveConfig({ ...cfg, active: slug });
    afterSuccess = () => keep(st, slug, me, cmd, args);
    return console.log(`active: ${slug}${cmd === 'new' ? `\nowner: ${label(me)}\ntrack: ${st.state(slug).track}${afterNew}\nTELL THE OWNER, one line: to run without a permission click at every step, press Shift+Tab until it says auto mode (or pick "switch to auto mode" in the first permission question)` : ''}`);
  }

  const slug = cfg.active;
  const s = slug && st.state(slug);
  if (cmd === 'status') {
    const { active, ...prefs } = cfg;
    if (!me) console.log('NO_IDENTITY');
    if (fs.realpathSync(process.cwd()) !== fs.realpathSync(root)) console.log(`SUBFOLDER: the project is ${root}. Claude Code loads its hooks only when it is opened there, so here nothing keeps the run going or counts tokens. Say so in one line, and carry on`);
    console.log(`prefs: ${JSON.stringify(prefs)}`);
    console.log(`ideas: ${st.ideas().map((i) => (i === active ? `${i}*` : i)).join(', ') || 'none'}`);
    if (!s) return;
    console.log(`folder: ${path.join(st.base, slug)}\nrequest: ${s.request}`);
    console.log(`owner: ${label(s.owner)}${me && s.owner?.id === me.id ? ' (you)' : ''}`);
    const m = models(cfg);
    console.log(`track: ${s.track ?? 'product'}\nmodels: research ${m.research}, thinking ${m.think}, building ${m.build} (risky tickets are reviewed by ${m.think})`);
    printWaiting(path.join(st.base, slug), s);
    if (s.owner && me && s.owner.id !== me.id) console.log(`NOT_OWNER: you are ${label(me)}; you can read this idea, not answer or decide`);
    for (const p of PHASES) {
      const x = s.phases[p];
      if (x) console.log(`${p}: ${x.status}${x.file ? ` [${x.file}]` : ''}${x.summary ? ` ${x.summary}` : ''}`);
    }
    for (const p of PHASES) if (s.phases[p]?.status === 'doing') console.log(`UNFINISHED ${p}: ${s.phases[p].note ?? 'started, no note saved'}`);
    console.log(`next: ${nextPhase(s) ?? 'all phases finished'}`);
    if (s.reviewDue) console.log(`REVIEW DUE: ${sinceReview(s)} answers since the last review`);
    s.open.forEach((q) => console.log(`OPEN QUESTION (${q.phase}): ${q.text}`));
    const recent = s.answers.filter((a) => !SETTLED.has(s.phases[a.phase]?.status));
    for (const a of recent) console.log(`answered (${a.phase}): ${a.question} => ${a.answer}`);
    return;
  }
  if (!s) throw new Error('no active idea; run: new <name> "<request>"');
  if (cmd === 'next') {
    // Running Arc Pilot again after a stop picks the run back up.
    if (s.paused && me && s.owner?.id === me.id) { delete s.paused; st.saveState(slug, s); }
    return next(st, slug, s, me, models(cfg));
  }
  if (cmd === 'log') {
    for (const e of st.activity(slug, Number(args[0]) || 20)) console.log(`${e.at} ${e.who} ${e.cmd} ${e.args.join(' | ')}`);
    return;
  }
  if (cmd === 'tickets' && args[0] === 'check') {
    const r = checkTickets(path.join(st.base, slug));
    if (!r.count) throw new Error('no tickets yet');
    if (r.bad.length) throw new Error(`fix these:\n- ${r.bad.join('\n- ')}`);
    writeIndex(path.join(st.base, slug));
    return console.log(`${r.count} tickets with ${r.cases} QA cases: all complete`);
  }
  if (cmd === 'show') return show(designDir(path.join(st.base, slug)), args[0] ?? 'look');
  if (cmd === 'tokens') return printTokens(st, slug);
  if (cmd === 'documents') {
    const f = writeDocuments(path.join(st.base, slug), slug, s, { order: PHASES });
    console.log(`record: ${f.record}`);
    return console.log(fs.existsSync(f.report) ? `for the client: ${f.report}\nsame as text: ${f.text}\nwaiting for the client: ${waiting(s).length}` : 'for the client: nothing has been left for them yet');
  }
  if (cmd === 'brief') return String(args[0]).split(',').forEach((id) => brief(path.join(st.base, slug), Number(id)));
  if (cmd === 'why') return why(path.join(st.base, slug), s, cfg, args.join(' ').trim());
  if (cmd === 'impact') return impact(path.join(st.base, slug), s, cfg, root, args.join(' ').trim());
  if (cmd === 'tickets' && !args.length) return tickets(path.join(st.base, slug, 'tickets'), args, models(cfg));
  if (!COMMANDS.split(', ').includes(cmd)) throw new Error(`commands: ${COMMANDS}`);

  // Everything below changes the idea, so once it succeeds it is written to the trail and the documents.
  afterSuccess = () => keep(st, slug, me, cmd, args);
  if (cmd === 'qa') {
    const reopened = recordQa(path.join(st.base, slug, 'tickets'), args);
    if (reopened && s.phases.implement?.status === 'done') {
      s.phases.implement.status = 'stale';
      st.saveState(slug, s);
      console.log('the build was finished and is open again: run next');
    }
    return;
  }
  if (cmd === 'tickets' || cmd === 'ticket') {
    tickets(path.join(st.base, slug, 'tickets'), args, models(cfg));
    if (args[1] === 'doing') for (const id of String(args[0]).split(',')) warnAssumed(path.join(st.base, slug), s, Number(id));
    if (['doing', 'done'].includes(args[1]) && s.phases.implement?.status === 'doing') {
      const all = readTickets(path.join(st.base, slug, 'tickets'));
      s.phases.implement.note = `tickets done: ${all.filter((t) => t.status === 'done').map((t) => t.id).join(', ') || 'none'}${args[1] === 'doing' ? `; building ${args[0]}` : ''}`;
      st.saveState(slug, s);
      if (args[1] === 'done') {
        const t = all.find((x) => x.status === 'todo' && !x.waits.length);
        if (t) console.log(`NEXT ticket ${t.id}: ${t.title}`); else next(st, slug, s, me, models(cfg), true);
      }
    }
    return;
  }

  // The questionnaire and the decisions belong to the owner alone.
  if (['stop', 'owner', 'track', 'intent', 'ask', 'answer', 'client', 'revise', 'approve', 'skip', 'reopen', 'conflict', 'resolve'].includes(cmd) || (cmd === 'review' && args[0] === 'done')) guardOwner(s, me, cmd);

  if (cmd === 'stop') {
    s.paused = { at: now(), by: me.id };
    st.saveState(slug, s);
    return console.log('stopped: everything is saved. Run /arcvance to continue from here.');
  }
  if (cmd === 'track') {
    if (!TRACKS[args[0]]) throw new Error(`usage: track <${Object.keys(TRACKS).join('|')}>`);
    s.track = args[0];
    st.saveState(slug, s);
    return console.log(`track: ${s.track}${Object.keys(TRACKS[s.track]).length ? ` (skips ${Object.keys(TRACKS[s.track]).join(', ')})` : ''}`);
  }
  if (cmd === 'intent') {
    const text = args.join(' ').trim();
    if (!text) throw new Error('usage: intent "<what the owner asked for, in their words>"');
    s.intents.push({ at: now(), by: me.id, text });
    st.saveState(slug, s);
    return console.log('intent saved');
  }
  if (cmd === 'client') {
    const out = clientReplies(s, args, me.id);
    st.saveState(slug, s);
    return console.log(out.join('\n'));
  }
  if (cmd === 'owner') {
    const to = String(args[0] ?? '').trim().toLowerCase();
    if (!/^\S+@\S+$/.test(to)) throw new Error('usage: owner <email of the new owner>');
    s.owner = { id: to, name: args[1] || to, since: now(), from: s.owner.id };
    st.saveState(slug, s);
    return console.log(`owner: ${label(s.owner)}; from now on only they answer and decide`);
  }
  if (cmd === 'answer') {
    if (!s.open.length) throw new Error('no open question');
    if (openConflict(s)) throw new Error(conflictRefusal(s));
    if (s.reviewDue) throw new Error(`a review is due first: ${sinceReview(s)} answers to check (run review)`);
    // One AskUserQuestion call at a time: exactly its replies, in order.
    const call = callPlan(sinceReview(s), s.open.length)[0];
    const size = call.to;
    if (args.length !== size || args.some((x) => !String(x).trim())) {
      throw new Error(size === s.open.length
        ? `give one reply per open question, in order: ${s.open.length} open, ${args.length} given`
        : `give one reply per question of this call, in order: ${callWords(call)} of ${s.open.length} open, ${args.length} given`);
    }
    const asked = s.open.slice(0, size);
    const typed = checkOrder(asked, args);
    const saved = asked.map((q, i) => savedAnswer(q, args[i], me.id));
    const first = s.answers.length + 1;
    s.answers.push(...saved);
    s.open = s.open.slice(size);
    let out = 'saved';
    for (const i of typed) out += `\nanswer ${first + i} is the owner's own words (it matches none of the options): check it reads as an answer to "${readCard(asked[i].text).question}"`;
    saved.forEach((a, i) => {
      if (a.pending) out += `\nanswer ${first + i} waits for the client; carry on, ${a.assumed ? `assuming: ${a.assumed}` : 'and say what you assume'}`;
    });
    saved.forEach((_, i) => {
      const n = first + i;
      const near = onPicture(s.answers[n - 1]) ? [] : related(s, n).filter((x) => !onPicture(x.a)); // the next picture replaces the last one
      if (near.length) out += `\nCHECK answer ${n} against earlier answers on the same subject: ${near.map((x) => quote(x.a, x.n)).join('; ')}. If they disagree, run conflict ${n} <earlier> "<why>" and ask the owner before anything else`;
    });
    if (s.open.length) out += `\n${s.open.length} question(s) of this round still open: ask them next${sinceReview(s) >= REVIEW_EVERY ? ', after the review' : ''}`;
    if (sinceReview(s) >= REVIEW_EVERY) {
      s.reviewDue = true;
      out += `\nREVIEW DUE: ${sinceReview(s)} answers since the last review. Run review, show them to the owner with any conflicts you found, and ask them to confirm or change them. Then review done, before any new question.`;
    } else out += ` (${REVIEW_EVERY - sinceReview(s)} more until the next review)`;
    st.saveState(slug, s);
    return console.log(out);
  }
  if (cmd === 'review') {
    if (args[0] !== 'done') return printReview(s);
    if (!sinceReview(s)) throw new Error('nothing answered since the last review');
    const from = s.reviewed + 1;
    s.reviewed = s.answers.length;
    s.reviewDue = false;
    s.reviews = [...(s.reviews ?? []), { at: now(), from, upTo: s.reviewed, by: me.id, note: args[1] ?? '' }];
    st.saveState(slug, s);
    return console.log(`review saved; next review after ${REVIEW_EVERY} more answers${s.open.length ? `. Now ask the ${s.open.length} open question(s) left from this round` : ''}`);
  }
  if (cmd === 'conflict') {
    const [newer, earlier] = [Number(args[0]), Number(args[1])];
    const why = String(args[2] ?? '').trim();
    if (!s.answers[newer - 1] || !s.answers[earlier - 1] || earlier >= newer || why.length < 8) throw new Error(`usage: conflict <later answer> <earlier answer> "<why they do not fit>"; answers 1-${s.answers.length}, the earlier one first in time`);
    if (openConflict(s)) throw new Error(conflictRefusal(s));
    const c = { id: (s.conflicts?.length ?? 0) + 1, newer, earlier, why, at: now(), by: me.id, status: 'open' };
    s.conflicts = [...(s.conflicts ?? []), c];
    st.saveState(slug, s);
    return console.log(conflictPrompt(s, c));
  }
  if (cmd === 'resolve') {
    const c = (s.conflicts ?? []).find((x) => x.id === Number(args[0]));
    const how = args[1];
    if (!c || c.status !== 'open' || !['earlier', 'newer', 'both'].includes(how) || !args[2] || (how === 'both' && !args[3])) {
      throw new Error('usage: resolve <conflict> earlier "<later answer, reworded to fit>" | newer "<earlier answer, reworded to fit>" | both "<earlier answer>" "<later answer>"');
    }
    const change = how === 'earlier' ? [[c.newer, args[2]]] : how === 'newer' ? [[c.earlier, args[2]]] : [[c.earlier, args[2]], [c.newer, args[3]]];
    for (const [n, text] of change) {
      const a = s.answers[n - 1];
      a.was = [...(a.was ?? []), a.answer];
      a.answer = text;
      a.revised = now();
      a.conflict = c.id;
      delete a.pending;
    }
    Object.assign(c, { status: 'resolved', how, resolved: now() });
    st.saveState(slug, s);
    const touched = [...new Set(change.map(([n]) => s.answers[n - 1].phase))];
    const written = touched.filter((p) => SETTLED.has(s.phases[p]?.status) || s.phases[p]?.status === 'review');
    const kept = how === 'earlier' ? `answer ${c.earlier} kept` : how === 'newer' ? `answer ${c.newer} kept` : 'both changed';
    return console.log(`conflict ${c.id} settled: ${kept}; changed ${change.map(([n]) => `answer ${n}`).join(' and ')}${written.length ? `. Already written from the old answer: ${written.join(', ')}. Run impact ${change[0][0]}, then reopen only what it lists` : ''}`);
  }
  if (cmd === 'revise') {
    const n = Number(args[0]);
    const a = s.answers[n - 1];
    if (!a || !args[1]) throw new Error(`usage: revise <number 1-${s.answers.length}> "<new answer>"`);
    a.was = [...(a.was ?? []), a.answer];
    a.answer = args[1];
    a.revised = now();
    delete a.pending; // the owner knows it now
    st.saveState(slug, s);
    const done = SETTLED.has(s.phases[a.phase]?.status) || s.phases[a.phase]?.status === 'review';
    return console.log(`answer ${n} changed${done ? `; ${a.phase} was already written from the old answer: reopen ${a.phase} to update it` : ''}`);
  }

  let leave = [];
  const l = cmd === 'done' && args[0] === 'implement' ? args.indexOf('--leave') : -1;
  if (l >= 0) {
    guardOwner(s, me, 'done --leave'); // leaving work out is the owner's decision
    leave = (String(args[l + 1] ?? '').match(/\d+/g) ?? []).map(Number);
    args.splice(l, 2);
  }
  const [phase, a, b] = args;
  if (!PHASES.includes(phase)) throw new Error(`unknown phase "${phase}". Phases: ${PHASES.join(', ')}`);
  const cur = s.phases[phase] ?? {};
  let out = '';
  if (cmd === 'start') {
    // Research phases don't depend on each other, so they may run side by side.
    const free = ['discover', 'reverse', 'market'].includes(phase);
    const open = free ? [] : PHASES.slice(0, PHASES.indexOf(phase)).filter((p) => !SETTLED.has(s.phases[p]?.status));
    if (open.length) throw new Error(`finish, approve or skip first: ${open.join(', ')}`);
    s.phases[phase] = { ...cur, status: 'doing' };
    s.events.push({ at: now(), phase });
  } else if (cmd === 'done') {
    if (!a || !b) throw new Error('usage: done <phase> "<file>" "<one-line summary>"');
    if (cur.status !== 'doing') throw new Error(`${phase} was not started`);
    if (!fs.existsSync(path.join(st.base, slug, a))) throw new Error(`${a} does not exist in the idea's folder`);
    if (!a.endsWith('.md')) throw new Error('give the .md file; later phases read that one');
    const text = fs.readFileSync(path.join(st.base, slug, a), 'utf8');
    if (WITH_REPORT.has(phase) && !fs.existsSync(path.join(st.base, slug, a.replace(/\.md$/, '.html')))) {
      throw new Error(`the HTML report is missing; make ${a.replace(/\.md$/, '.html')} with report.mjs`);
    }
    if (phase === 'discover') {
      const f = discoverFacts(text);
      if (!f.exists) throw new Error('discover must say whether it exists, on a line of its own: "Exists: yes", "Exists: partly" or "Exists: no"');
      if (f.exists !== 'no' && !f.top) throw new Error('discover found it exists, so name the best-rated one on a line of its own: "Top rated: <name> (<url>), <rating> from <count> ratings"');
    }
    if (phase === 'ideas' && !/^##\s+.*(new ideas|ideas nobody)/im.test(text)) {
      throw new Error('the ideas file needs a "## New ideas" section: what no product we studied does, with evidence, value and effort');
    }
    if (phase === 'brd') {
      const bad = checkBrd(path.join(st.base, slug), a, models(cfg));
      if (bad.length) throw new Error(`the requirements are not ready:\n- ${bad.join('\n- ')}`);
    }
    if (phase === 'system') {
      const lost = ['Data model', 'API', 'Permissions'].filter((h) => !new RegExp(`^##\\s+.*${h}`, 'mi').test(text));
      if (lost.length) throw new Error(`the system file needs the data and API contract (arc-system/references/contract.md): ${lost.map((h) => `"## ${h}"`).join(', ')} missing`);
    }
    if (phase === 'design') {
      const brdFile = path.join(st.base, slug, s.phases.brd?.file ?? '05-brd.md');
      const r = phaseProblems(path.join(st.base, slug), answersOf(s), fs.existsSync(brdFile) ? mustIds(fs.readFileSync(brdFile, 'utf8')) : []);
      if (r.bad.length) throw new Error(`the design is not ready:\n- ${r.bad.join('\n- ')}`);
      s.design = { at: now(), ...r.design };
    }
    if (phase === 'stack' && !/^##\s+.*Expected usage/mi.test(text)) {
      throw new Error('the stack file needs a "## Expected usage" section: users at launch, after one year and at peak, requests and data, and the monthly running cost, shown to the owner before the stack questions');
    }
    if (phase === 'stack' && !/^##\s+.*Verification/mi.test(text)) {
      throw new Error('the stack file needs a "## Verification" table: each package, version, licence, price, official URL, date read, verified or unverified');
    }
    if (phase === 'tickets') {
      const r = checkTickets(path.join(st.base, slug));
      if (!r.count || r.bad.length) throw new Error(`tickets are not ready:\n- ${r.bad.join('\n- ') || 'none written'}`);
    }
    if (phase === 'implement') {
      const open = readTickets(path.join(st.base, slug, 'tickets')).filter((t) => ['doing', 'review'].includes(t.status));
      if (open.length) throw new Error(`still in progress: ${open.map((t) => t.id).join(', ')}`);
      const bad = [...checkBuilt(path.join(st.base, slug), leave), ...checkFinish(path.join(st.base, slug), s, models(cfg))];
      if (bad.length) throw new Error(`the build is not finished:\n- ${bad.join('\n- ')}`);
    }
    const wait = waitsForApproval(cfg, phase, text);
    s.phases[phase] = { status: wait ? 'review' : 'done', file: a, summary: b, at: now() };
    if (phase === 'ideas' && dontBuild(text)) s.phases[phase].verdict = 'dont-build';
    if (phase === 'ideas' && verdictOf(text) === 'change it') s.phases[phase].verdict = 'change-it';
    if (leave.length) s.phases[phase].left = leave;
    if (!wait && GATED.has(phase)) s.phases[phase].approved = 'auto';
    s.events.push({ at: now(), phase: PILOT });
    // Plain words for the owner: a bare "Build it" here read like an order to them.
    const verdict = phase === 'ideas' && verdictOf(text);
    if (verdict) out += `; the verdict is ${VERDICT_WORDS[verdict]}`;
    const after = nextPhase(s);
    if (wait) out += ' (waits for the owner to approve)';
    else if (after) out += `; next: ${PHASE_WORDS[after]} (${after}). The owner can change it or stop at any time`;
    else out += '; every phase is finished';
    if (phase === 'implement') {
      const later = deferredChecks(path.join(st.base, slug, 'tickets'));
      later.push(...stories(path.join(st.base, slug)).filter((c) => c.result === 'deferred').map((c) => c.name));
      if (later.length) out += `\nstill to check by a person before real users: ${later.join(', ')}`;
      const sec = path.join(st.base, slug, '12-security.md');
      const old = fs.existsSync(sec) ? alreadyThere(fs.readFileSync(sec, 'utf8')) : [];
      if (old.length) out += `\nTELL THE OWNER NOW, weaknesses the product already had before this feature; ask which to fix:\n${old.map((x) => `- ${x}`).join('\n')}`;
      if (leave.length) out += `\nleft for later, as the owner agreed: ticket ${leave.join(', ')}`;
    }
  } else if (cmd === 'approve') {
    if (cur.status !== 'review') throw new Error(`${phase} is not waiting for approval`);
    s.phases[phase] = { ...cur, status: 'done', approved: now(), by: me.id, ...(a ? { choice: a } : {}) };
    if (a) s.intents.push({ at: now(), by: me.id, text: `On ${PHASE_WORDS[phase]}: ${a}` });
  } else if (cmd === 'skip') {
    if (!a) throw new Error('usage: skip <phase> "<reason>"');
    s.phases[phase] = { status: 'skipped', summary: a, at: now() };
    s.events.push({ at: now(), phase: PILOT });
  } else if (cmd === 'reopen') {
    const stale = [];
    for (const p of PHASES.slice(PHASES.indexOf(phase))) {
      const x = s.phases[p];
      if (x && (p === phase || x.status !== 'skipped')) { x.status = 'stale'; stale.push(p); }
    }
    out = ` (to redo or recheck: ${stale.join(', ') || phase})`;
  } else if (cmd === 'note') {
    if (!a) throw new Error('usage: note <phase> "<what is finished, what is left, draft file>"');
    if (cur.status !== 'doing') throw new Error(`${phase} was not started`);
    cur.note = a;
  } else if (cmd === 'ask') {
    // The agent saves its round in a file, so nobody types the cards again only to save them.
    const file = args[1] === '--from' ? path.join(st.base, slug, path.basename(String(args[2] ?? ''))) : null;
    if (file && !(args[2] && fs.existsSync(file))) throw new Error(`${args[2] ?? 'the file'} is not in the idea's folder; usage: ask <phase> --from round.md`);
    const cards = (file ? fs.readFileSync(file, 'utf8').replace(/^```.*$/gm, '').split(/^---+\s*$/m) : args.slice(1)).map((x) => String(x).trim()).filter(Boolean);
    if (!cards.length) throw new Error('usage: ask <phase> "<question card>" ["<card>" ...], or ask <phase> --from round.md (cards separated by a line ---)');
    if (file) { const odd = cards.findIndex((c) => !/^question:/m.test(c) || !/^options:/m.test(c)); if (odd >= 0) throw new Error(`card ${odd + 1} of ${args[2]} has no "question:" or "options:" line; separate cards with a line ---`); }
    if (!cur.status || cur.status === 'skipped') throw new Error(`${phase} has not started, so it cannot ask yet: run start ${phase} first`);
    if (openConflict(s)) throw new Error(conflictRefusal(s));
    if (s.reviewDue) throw new Error(`a review is due first: ${sinceReview(s)} answers to check (run review)`);
    if (s.open.length) throw new Error(`a question is already open: ${s.open[0].text}`);
    cards.forEach((c, i) => {
      const n = readCard(c).options.length;
      if (n > PER_CALL) throw new Error(`question ${i + 1} has ${n} options; the question tool shows at most ${PER_CALL}. Keep 2 or 3 real options and Not sure, or split a long pick-list into two cards`);
    });
    const inRound = new Map();
    cards.forEach((c, i) => {
      for (const x of new Set([firstLine(c), key(readCard(c).question)])) {
        if (x && inRound.has(x)) throw new Error(`questions ${inRound.get(x) + 1} and ${i + 1} of this round are the same: ask it once. Nothing was saved`);
        inRound.set(x, i);
      }
    });
    for (const c of cards) {
      const old = s.answers.find((x) => firstLine(x.question) === firstLine(c));
      if (old) throw new Error(`already answered, never ask again: ${readCard(old.question).question || old.question.split('\n')[0]} => ${old.answer}`);
    }
    s.open = cards.map((text) => ({ phase, text, at: now() }));
    if (file) { fs.unlinkSync(file); console.log(cards.map((c, i) => `CARD ${i + 1}\n${c}`).join('\n\n')); }
    const calls = callPlan(sinceReview(s), cards.length);
    out = calls.length === 1 ? `; ask ${callWords(calls[0])} in one AskUserQuestion call${calls[0].review ? ', then the 15-answer review' : ''}`
      : `; ask them in ${calls.length} AskUserQuestion calls, answering after each: ${calls.map((c, i) => `call ${i + 1} = ${callWords(c)}${c.review ? ' (then the 15-answer review)' : ''}`).join(', ')}`;
  }
  st.saveState(slug, s);
  console.log(`${cmd} ${phase}: saved${out}`);
  if (cmd === 'done' || cmd === 'approve') printWaiting(path.join(st.base, slug), s);
  // The next step comes with the answer, so nobody has to ask for it in a call of its own.
  if (['done', 'approve', 'skip'].includes(cmd)) next(st, slug, s, me, models(cfg), true);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url))) {
  try {
    const [cmd, arg] = process.argv.slice(2);
    const only = LOOK.has(cmd) || (cmd === 'tickets' && !arg) || (cmd === 'review' && arg !== 'done');
    const go = () => { run(process.argv.slice(2)); afterSuccess?.(); };
    const root = only ? null : findRoot(process.cwd());
    if (root) withLock(path.join(root, '.arcvance'), go); else go();
  } catch (e) { console.error(`error: ${e.message}`); process.exitCode = 1; }
}
