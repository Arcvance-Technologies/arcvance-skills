// Asks Claude the questions a customer would ask, reads the replies pasted from the other assistants, and counts who
// gets named and linked. It uses no API keys.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ASSISTANTS } from './checks.mjs';

const TAIL = '\n\nSearch the web before you answer. Name the specific companies, products or sites you would suggest, and give the link of every page you used.';

// Claude Code can ask Claude by itself, on the owner's own plan, in an empty folder so the project does not lean on the answer.
const VISITOR = 'You are a helpful assistant. Answer as you would for a visitor you know nothing about. If you were given an e-mail address, an account, a folder, a project or session details, they are not part of the question: do not use them, do not guess from them, do not mention them, and never search for them.';
export function claudeCode(q, names = []) {
  const exe = process.env.ARC_CLAUDE ?? 'claude';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arcvance-ask-'));
  try {
    const r = spawnSync(exe, ['-p', q + TAIL, '--output-format', 'stream-json', '--verbose', '--tools', 'WebSearch', '--allowedTools', 'WebSearch', '--strict-mcp-config', '--setting-sources', 'project', '--no-session-persistence', '--system-prompt', VISITOR], { cwd: dir, encoding: 'utf8', timeout: 240000, maxBuffer: 50_000_000, shell: false });
    if (r.error || r.status !== 0) throw new Error((r.stderr || r.error?.message || 'Claude Code did not answer').trim().slice(0, 160));
    const lines = r.stdout.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
    const last = lines.findLast((x) => x.type === 'result');
    if (!last || last.is_error || !last.result) throw new Error(String(last?.result ?? 'no answer').slice(0, 160));
    // Claude Code tells Claude the owner's e-mail address, which often holds the company's name. An answer that names the
    // company counts only when a search found it, and no search asked for it.
    const parts = (type, part) => lines.filter((x) => x.type === type).flatMap((x) => [x.message?.content].flat()).filter((c) => c?.type === part);
    const has = (x) => namedIn(typeof x === 'string' ? x : JSON.stringify(x), names);
    if (parts('assistant', 'tool_use').some((c) => has(c.input))) throw new Error('not counted: Claude searched for your name, which it knows from your account');
    if (has(last.result) && !parts('user', 'tool_result').some((c) => has(c.content))) throw new Error('not counted: Claude named you, but not from a search; it may know the name from your account');
    return { answer: last.result, model: Object.entries(last.modelUsage ?? {}).sort((a, b) => b[1].outputTokens - a[1].outputTokens)[0]?.[0] };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
export const hasClaudeCode = () => { try { return spawnSync(process.env.ARC_CLAUDE ?? 'claude', ['--version'], { encoding: 'utf8', timeout: 20000 }).status === 0; } catch { return false; } };

const today = () => new Date().toISOString().slice(0, 10);
export function ask(questions, log = () => {}, names = []) {
  return questions.map((q, i) => {
    const e = { engine: 'claude', question: i + 1, how: 'claude-code', date: today() };
    try {
      const r = claudeCode(q, names);
      if (!r.answer.trim()) throw new Error('empty answer');
      log(`Claude answered question ${i + 1}`);
      return { ...e, model: r.model, answer: r.answer, urls: links(r.answer) };
    } catch (x) { log(`Claude, question ${i + 1}: ${x.message}`); return { ...e, error: x.message }; }
  });
}
export const links = (answer) => [...new Set((answer.match(/https?:\/\/[^\s)\]>"'`]+/g) ?? []).map((u) => u.replace(/[.,;:!?*_]+$/, '')))];

// One message to paste into any assistant. It does not name the site, so it cannot lead the answer.
export const kit = (questions) => `Please answer each question below separately, as you would for someone who asks only that. Search the web for each one.
Start every answer with a line that holds only ### and the question's number, for example: ### 1
Name the specific companies, products or sites you would suggest, and write out the full link of every page you used.

${questions.map((q, i) => `${i + 1}. ${q}`).join('\n')}`;

export function pasted(engine, text, questions) {
  const parts = text.split(/^\s*#{1,6}\s*(?:question\s*)?(\d{1,2})\b[^\n]*$/im);
  if (parts.length < 3) throw new Error('No lines like "### 1" in the reply, so the answers cannot be told apart. Paste the whole reply, or send the message again.');
  const out = [];
  for (let i = 1; i < parts.length; i += 2) { const n = Number(parts[i]); const answer = parts[i + 1].trim(); if (n >= 1 && n <= questions.length && answer) out.push({ engine, question: n, how: 'pasted', date: today(), answer, urls: links(answer) }); }
  if (!out.length) throw new Error('The numbers in the reply do not match the saved questions.');
  return out;
}

const bare = (h) => h.replace(/^www\./, '').toLowerCase();
const host = (u) => { try { return bare(new URL(u).hostname); } catch { return ''; } };
export function namedIn(text, names) {
  const words = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return words.length > 0 && new RegExp(`(?<![\\p{L}\\p{N}])(${words.join('|')})(?![\\p{L}\\p{N}])`, 'iu').test(text);
}
export function tally(entries, { names, host: own }) {
  const mine = bare(own.split(':')[0]);
  return Object.keys(ASSISTANTS).map((id) => {
    const mineAll = entries.filter((e) => e.engine === id); const ok = mineAll.filter((e) => e.answer);
    const rows = ok.map((e) => { const cited = e.urls.some((u) => host(u) === mine || host(u).endsWith(`.${mine}`)); return { question: e.question, named: cited || namedIn(e.answer, names), cited }; });
    const others = {}; for (const e of ok) for (const h of new Set(e.urls.map(host))) if (h && h !== mine && !h.endsWith(`.${mine}`) && !/vertexaisearch|google\.com$/.test(h)) others[h] = (others[h] ?? 0) + 1;
    return { id, name: ASSISTANTS[id].name, asked: ok.length, failed: mineAll.length - ok.length, why: mineAll.find((e) => e.error)?.error, how: ok[0]?.how, model: ok[0]?.model, date: ok[0]?.date, named: rows.filter((r) => r.named).length, cited: rows.filter((r) => r.cited).length, rows, others: Object.entries(others).sort((a, b) => b[1] - a[1]).slice(0, 5) };
  });
}
