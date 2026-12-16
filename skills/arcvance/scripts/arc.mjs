#!/usr/bin/env node
// Arcvance state engine: where each idea stands, and what each phase cost in tokens.
// No dependencies. Everything lives in <project>/.arcvance/.
import fs from 'node:fs';
import path from 'node:path';

export const PHASES = ['discover', 'reverse', 'market', 'verdict', 'brd', 'stack', 'system', 'design', 'tickets', 'implement'];
// These phases wait for the person's approval before the next one may start.
const GATED = new Set(['verdict', 'brd', 'stack', 'system', 'design', 'tickets']);
const SETTLED = new Set(['done', 'skipped']);
// How one person likes to be spoken to. Kept out of git, so a teammate who resumes is asked their own.
const WITH_REPORT = new Set(['discover', 'market']);
const PERSONAL = new Set(['language', 'script', 'style']);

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

export function findRoot(start) {
  for (let d = path.resolve(start); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, '.arcvance', 'config.json'))) return d;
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
      fs.writeFileSync(path.join(base, '.gitignore'), 'me.json\n');
    },
    ideas: () => fs.existsSync(base)
      ? fs.readdirSync(base).filter((n) => fs.existsSync(stateFile(n))).sort() : [],
    state: (slug) => readJson(stateFile(slug), null),
    saveState: (slug, s) => writeJson(stateFile(slug), s),
  };
}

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

export function measure(transcript, timeline) {
  const lines = parseLines(transcript);
  const start = arcStart(lines);
  if (!start) return null;
  const totals = {};
  // Setup happens before the idea has a name, so it is charged to the idea that follows.
  const at = (ts) => timeline.filter((e) => e.at <= ts).at(-1)
    ?? (timeline[0] && { slug: timeline[0].slug, phase: 'conductor' });
  const count = (msgs, forced) => {
    for (const m of msgs) {
      if (m.at < start) continue;
      const e = at(m.at);
      const key = `${e?.slug ?? '-'}/${forced ?? e?.phase ?? 'conductor'}`;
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
      const name = type.match(/^arcvance:([a-z]+)$/)?.[1] ?? prompt.match(/(?:arc-([a-z]+)\/SKILL|agents\/([a-z]+))\.md/)?.slice(1).find(Boolean);
      const phase = name === 'review' ? 'implement' : name;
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
      const slug = st.config().active;
      const s = slug && st.state(slug);
      const next = s && nextPhase(s);
      if (next) console.log(`Arcvance: "${slug}" is unfinished, next phase ${next}. If the user wants to continue it, use the arcvance skill.`);
      return;
    }
    const file = input.transcript_path;
    if (!file || !fs.existsSync(file)) return;
    const timeline = st.ideas()
      .flatMap((slug) => st.state(slug).events.map((e) => ({ ...e, slug })))
      .sort((a, b) => a.at.localeCompare(b.at));
    const totals = measure(file, timeline);
    // Rewritten whole each time, so running the hook twice never counts twice.
    if (totals) writeJson(path.join(st.base, 'usage', `${path.basename(file, '.jsonl')}.json`), totals);
  } catch { /* quiet on purpose */ }
}

function tokenReport(st, slug) {
  const dir = path.join(st.base, 'usage');
  const rows = {};
  if (fs.existsSync(dir)) {
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json'))) {
      for (const [key, models] of Object.entries(readJson(path.join(dir, f), {}))) {
        const [idea, phase] = key.split('/');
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
  const order = [...PHASES, 'conductor'].filter((p) => rows[p]);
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
    const t = { file, id: Number(get('id')), title: get('title').replace(/^(['"])(.*)\1$/, '$2'), status: get('status'), needs: (get('needs').match(/\d+/g) ?? []).map(Number), external: get('external') };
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
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());

export function qaCases(text) {
  const part = text.match(/^## QA testing\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1] ?? '';
  return part.split('\n').filter((l) => /^\s*\|\s*QA-/.test(l)).map((line) => {
    const [id, type, start, steps, expected, run, result = ''] = cells(line);
    return { line, id, type, start, steps, expected, run, result };
  });
}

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
    for (const line of fs.readFileSync(brd, 'utf8').split('\n').filter((l) => l.trim().startsWith('|'))) {
      const row = cells(line);
      if (/^[A-Z]+\d+$/.test(row[0]) && row.some((c) => /^must$/i.test(c)) && !covered.has(row[0])) bad.push(`no ticket covers must requirement ${row[0]}`);
    }
  }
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
    '## All tickets', table(['ID', 'Title', 'Type', 'Priority', 'Size', 'Status', 'Needs', 'Connects', 'QA'], list.map((t) => [t.id, `[${t.title.replace(/[[\]|]/g, '\\$&')}](tickets/${t.file})`, t.type, t.priority, t.size, t.status, t.needs.join(', ') || '-', t.connects.join(', ') || '-', `${t.qa.filter((c) => c.result === 'pass').length}/${t.qa.length}`])),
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
function checkBrd(folder, file) {
  const text = fs.readFileSync(path.join(folder, file), 'utf8');
  const bad = [];
  for (let n = 1; n <= 14; n++) if (!new RegExp(`^##\\s+${n}\\.`, 'm').test(text)) bad.push(`section ${n} is missing (the 14 sections of arc-brd)`);
  if (!/^\|\s*F\d+\s*\|/m.test(text)) bad.push('no requirement row with an id like F1');
  if (!/\bR\d+\b/.test(text)) bad.push('no business rule with an id like R1');
  if (!/status:\s*(draft|approved)/i.test(text)) bad.push('no "Status: draft" or "Status: approved" line');
  if (!fs.existsSync(path.join(folder, '05-glossary.md'))) bad.push('05-glossary.md is missing: settle the product\'s words while asking');
  return bad;
}

function recordQa(dir, rawArgs) {
  // A pass is a claim that someone ran the case, so it must say what was run and what was seen.
  const at = rawArgs.indexOf('--evidence');
  const evidence = at >= 0 ? String(rawArgs[at + 1] ?? '').trim() : '';
  const [id, result, ...which] = at >= 0 ? rawArgs.filter((_, i) => i !== at && i !== at + 1) : rawArgs;
  const t = readTickets(dir).find((x) => x.id === Number(id));
  if (!t || !['pass', 'fail'].includes(result) || !which.length) throw new Error('usage: qa <ticket> <pass|fail> <QA-id> [<QA-id> ...] --evidence "<what was run and what was seen>"');
  if (result === 'pass' && evidence.length < 12) throw new Error('a pass needs --evidence "<the command or steps you ran and what you saw>"; a case nobody ran is not a pass');
  const file = path.join(dir, t.file);
  let text = fs.readFileSync(file, 'utf8');
  if (evidence) {
    const line = `- ${now().slice(0, 10)} ${which.join(', ')} ${result}: ${evidence.replace(/\s+/g, ' ')}`;
    text = text.includes('\n## QA evidence\n') ? `${text.trimEnd()}\n${line}\n` : `${text.trimEnd()}\n\n## QA evidence\n${line}\n`;
  }
  for (const w of which) {
    const c = qaCases(text).find((x) => x.id === w);
    if (!c) throw new Error(`ticket ${t.id} has no case ${w}`);
    const row = [c.id, c.type, c.start, c.steps, c.expected, c.run, result];
    // Replace the case's own line inside the QA table, never a look-alike elsewhere in the file.
    const lines = text.split('\n');
    const from = lines.findIndex((l) => /^## QA testing\s*$/.test(l));
    const at = lines.findIndex((l, i) => i > from && l === c.line);
    if (from < 0 || at < 0) throw new Error(`could not find ${w} in the QA testing table of ticket ${t.id}`);
    lines[at] = `| ${row.join(' | ')} |`;
    text = lines.join('\n');
  }
  fs.writeFileSync(file, text);
  writeIndex(path.dirname(dir));
  const left = qaCases(text).filter((c) => c.result !== 'pass');
  console.log(left.length ? `saved; not passed yet: ${left.map((c) => `${c.id} (${c.run})`).join(', ')}` : `saved; all QA cases of ticket ${t.id} passed`);
}

function tickets(dir, args) {
  const list = readTickets(dir);
  if (!list.length) throw new Error('no tickets yet');
  if (!args.length) {
    for (const t of list) console.log(`${t.id} | ${t.status}${t.status === 'todo' ? (t.waits.length ? ` (waits for ${t.waits.join(', ')})` : ' (ready)') : ''} | ${t.title} | ${t.file}${t.external ? ` | ${t.external}` : ''}`);
    const open = list.find((t) => ['doing', 'review'].includes(t.status));
    const next = open ?? list.find((t) => t.status === 'todo' && !t.waits.length);
    console.log(`finished: ${list.filter((t) => t.status === 'done').length}/${list.length}\nnext ticket: ${next ? `${next.id}${open ? ' (already begun, continue it)' : ''}` : 'none'}`);
    return;
  }
  const t = list.find((x) => x.id === Number(args[0]));
  const to = args[1];
  if (!t) throw new Error(`no ticket ${args[0]}`);
  if (!TICKET_STATES.includes(to)) throw new Error(`usage: ticket <id> <${TICKET_STATES.join('|')}>`);
  if (to === 'doing') {
    if (t.waits.length) throw new Error(`ticket ${t.id} waits for: ${t.waits.join(', ')}`);
    const other = list.find((x) => x !== t && ['doing', 'review'].includes(x.status));
    if (other) throw new Error(`finish or block ticket ${other.id} first`);
  }
  if (to === 'review' && t.status !== 'doing') throw new Error(`ticket ${t.id} was not started`);
  if (to === 'done' && t.status !== 'review') throw new Error(`ticket ${t.id} has not been reviewed`);
  const file = path.join(dir, t.file);
  if (to === 'done') {
    const left = qaCases(fs.readFileSync(file, 'utf8')).filter((c) => c.result !== 'pass');
    if (left.length) throw new Error(`QA not passed: ${left.map((c) => `${c.id} (${c.run})`).join(', ')}`);
  }
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^status:.*$/m, `status: ${to}`));
  writeIndex(path.dirname(dir));
  console.log(`ticket ${t.id}: ${to}`);
}

// ---------- commands ----------

function run(argv) {
  const [cmd, ...args] = argv;
  if (cmd === 'hook') return hook();
  const root = findRoot(process.cwd());
  const st = store(root ?? process.cwd());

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
  if (!root) return console.log('NO_SETUP');

  const cfg = st.config();
  if (cmd === 'new' || cmd === 'use') {
    const slug = args[0] ?? '';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug === 'usage') throw new Error('the name must be lowercase-kebab-case');
    if (cmd === 'new') {
      if (!args[1]) throw new Error('usage: new <name> "<request in the user\'s words>"');
      if (st.state(slug)) throw new Error(`"${slug}" already exists; run: use ${slug}`);
      st.saveState(slug, { request: args[1], created: now(), phases: {}, question: null, answers: [], events: [{ at: now(), phase: 'conductor' }] });
    } else if (!st.state(slug)) throw new Error(`no idea named "${slug}"`);
    st.saveConfig({ ...cfg, active: slug });
    return console.log(`active: ${slug}`);
  }

  const slug = cfg.active;
  const s = slug && st.state(slug);
  if (cmd === 'status') {
    const { active, ...prefs } = cfg;
    if (!cfg.language) console.log('NO_LANGUAGE');
    console.log(`prefs: ${JSON.stringify(prefs)}`);
    console.log(`ideas: ${st.ideas().map((i) => (i === active ? `${i}*` : i)).join(', ') || 'none'}`);
    if (!s) return;
    console.log(`folder: ${path.join(st.base, slug)}\nrequest: ${s.request}`);
    for (const p of PHASES) {
      const x = s.phases[p];
      if (x) console.log(`${p}: ${x.status}${x.file ? ` [${x.file}]` : ''}${x.summary ? ` ${x.summary}` : ''}`);
    }
    for (const p of PHASES) if (s.phases[p]?.status === 'doing') console.log(`UNFINISHED ${p}: ${s.phases[p].note ?? 'started, no note saved'}`);
    console.log(`next: ${nextPhase(s) ?? 'all phases finished'}`);
    if (s.question) console.log(`OPEN QUESTION (${s.question.phase}): ${s.question.text}`);
    const recent = s.answers.filter((a) => !SETTLED.has(s.phases[a.phase]?.status));
    for (const a of recent) console.log(`answered (${a.phase}): ${a.question} => ${a.answer}`);
    return;
  }
  if (!s) throw new Error('no active idea; run: new <name> "<request>"');
  if (cmd === 'tickets' && args[0] === 'check') {
    const r = checkTickets(path.join(st.base, slug));
    if (!r.count) throw new Error('no tickets yet');
    if (r.bad.length) throw new Error(`fix these:\n- ${r.bad.join('\n- ')}`);
    writeIndex(path.join(st.base, slug));
    return console.log(`${r.count} tickets with ${r.cases} QA cases: all complete`);
  }
  if (cmd === 'qa') return recordQa(path.join(st.base, slug, 'tickets'), args);
  if (cmd === 'tickets' || cmd === 'ticket') return tickets(path.join(st.base, slug, 'tickets'), args);
  if (cmd === 'tokens') return printTokens(st, slug);
  if (cmd === 'answer') {
    if (!s.question) throw new Error('no open question');
    if (!args[0]) throw new Error('usage: answer "<reply>"');
    s.answers.push({ phase: s.question.phase, question: s.question.text, answer: args[0], at: now() });
    s.question = null;
    st.saveState(slug, s);
    return console.log('saved');
  }

  const [phase, a, b] = args;
  if (!['start', 'done', 'approve', 'skip', 'reopen', 'ask', 'note'].includes(cmd)) {
    throw new Error('commands: status, config, new, use, start, done, approve, skip, reopen, note, ask, answer, tokens, tickets, tickets check, ticket, qa');
  }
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
    if (WITH_REPORT.has(phase) && !fs.existsSync(path.join(st.base, slug, a.replace(/\.md$/, '.html')))) {
      throw new Error(`the HTML report is missing; make ${a.replace(/\.md$/, '.html')} with report.mjs`);
    }
    if (phase === 'brd') {
      const bad = checkBrd(path.join(st.base, slug), a);
      if (bad.length) throw new Error(`the requirements are not ready:\n- ${bad.join('\n- ')}`);
    }
    if (phase === 'stack' && !/^##\s+.*Verification/mi.test(fs.readFileSync(path.join(st.base, slug, a), 'utf8'))) {
      throw new Error('the stack file needs a "## Verification" table: each package, version, licence, price, official URL, date read, verified or unverified');
    }
    if (phase === 'tickets') {
      const r = checkTickets(path.join(st.base, slug));
      if (!r.count || r.bad.length) throw new Error(`tickets are not ready:\n- ${r.bad.join('\n- ') || 'none written'}`);
    }
    if (phase === 'implement') {
      const open = readTickets(path.join(st.base, slug, 'tickets')).filter((t) => ['doing', 'review'].includes(t.status));
      if (open.length) throw new Error(`still in progress: ${open.map((t) => t.id).join(', ')}`);
    }
    s.phases[phase] = { status: GATED.has(phase) ? 'review' : 'done', file: a, summary: b, at: now() };
    s.events.push({ at: now(), phase: 'conductor' });
    if (GATED.has(phase)) out = ' (waits for the user to approve)';
  } else if (cmd === 'approve') {
    if (cur.status !== 'review') throw new Error(`${phase} is not waiting for approval`);
    s.phases[phase] = { ...cur, status: 'done', approved: now() };
  } else if (cmd === 'skip') {
    if (!a) throw new Error('usage: skip <phase> "<reason>"');
    s.phases[phase] = { status: 'skipped', summary: a, at: now() };
    s.events.push({ at: now(), phase: 'conductor' });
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
    if (!a) throw new Error('usage: ask <phase> "<question>"');
    if (s.question) throw new Error(`a question is already open: ${s.question.text}`);
    s.question = { phase, text: a, at: now() };
  }
  st.saveState(slug, s);
  console.log(`${cmd} ${phase}: saved${out}`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url))) {
  try { run(process.argv.slice(2)); } catch (e) { console.error(`error: ${e.message}`); process.exitCode = 1; }
}
