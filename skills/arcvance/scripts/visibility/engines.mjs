// Asks the assistants the questions a customer would ask, and counts who gets named and linked.
// Keys are read from the environment only: never printed, never saved, never sent anywhere but their own service.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ASSISTANTS } from './checks.mjs';

const TAIL = '\n\nSearch the web before you answer. Name the specific companies, products or sites you would suggest, and give the link of every page you used.';
const post = async (url, headers, body) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = null; }
  if (!r.ok || !j) throw new Error(`${r.status} ${String(j?.error?.message ?? j?.error ?? 'no readable answer').slice(0, 160)}`);
  return j;
};
const env = (...names) => names.map((n) => process.env[n]).find(Boolean);

// price: about what one question costs, from the search fee each service lists (December 2026), without the small text cost.
export const APIS = {
  chatgpt: { key: ['OPENAI_API_KEY'], model: 'gpt-5.4-mini', price: 0.02, async ask(q, key, model) {
    const j = await post(`${process.env.ARC_OPENAI_URL ?? 'https://api.openai.com'}/v1/responses`, { authorization: `Bearer ${key}` }, { model, input: q + TAIL, tools: [{ type: 'web_search' }], tool_choice: 'required', store: false });
    const parts = (j.output ?? []).flatMap((o) => o.content ?? []).filter((c) => c.type === 'output_text');
    return { answer: parts.map((c) => c.text).join('\n'), urls: parts.flatMap((c) => c.annotations ?? []).filter((a) => a.type === 'url_citation').map((a) => a.url) };
  } },
  claude: { key: ['ANTHROPIC_API_KEY'], model: 'claude-haiku-5-5', price: 0.02, async ask(q, key, model) {
    const j = await post(`${process.env.ARC_ANTHROPIC_URL ?? 'https://api.anthropic.com'}/v1/messages`, { 'x-api-key': key, 'anthropic-version': '2026-10-21' }, { model, max_tokens: 2048, messages: [{ role: 'user', content: q + TAIL }], tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }] });
    const parts = (j.content ?? []).filter((c) => c.type === 'text');
    return { answer: parts.map((c) => c.text).join(''), urls: parts.flatMap((c) => c.citations ?? []).map((x) => x.url).filter(Boolean) };
  } },
  gemini: { key: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'], model: 'gemini-3.8-flash', price: 0.03, async ask(q, key, model) {
    const j = await post(`${process.env.ARC_GEMINI_URL ?? 'https://generativelanguage.googleapis.com'}/v1beta/models/${encodeURIComponent(model)}:generateContent`, { 'x-goog-api-key': key }, { contents: [{ role: 'user', parts: [{ text: q + TAIL }] }], tools: [{ google_search: {} }] });
    const c = j.candidates?.[0] ?? {};
    // Google gives redirect addresses; the title holds the site's name.
    return { answer: (c.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join(''), urls: (c.groundingMetadata?.groundingChunks ?? []).map((g) => g.web).filter(Boolean).map((w) => (/^[\w-]+(\.[\w-]+)+$/.test(w.title ?? '') ? `https://${w.title}/` : w.uri)) };
  } },
  perplexity: { key: ['PERPLEXITY_API_KEY'], model: 'sonar', price: 0.01, async ask(q, key, model) {
    const j = await post(`${process.env.ARC_PERPLEXITY_URL ?? 'https://api.perplexity.ai'}/chat/completions`, { authorization: `Bearer ${key}` }, { model, messages: [{ role: 'user', content: q + TAIL }] });
    return { answer: j.choices?.[0]?.message?.content ?? '', urls: (j.search_results ?? []).map((s) => s.url).concat(j.citations ?? []) };
  } },
};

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
    return { answer: last.result, urls: [], model: Object.entries(last.modelUsage ?? {}).sort((a, b) => b[1].outputTokens - a[1].outputTokens)[0]?.[0] };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
export const hasClaudeCode = () => { try { return spawnSync(process.env.ARC_CLAUDE ?? 'claude', ['--version'], { encoding: 'utf8', timeout: 20000 }).status === 0; } catch { return false; } };

export function plan(questions, only) {
  const want = only ?? Object.keys(APIS);
  return want.filter((id) => APIS[id]).map((id) => {
    const key = env(...APIS[id].key);
    if (id === 'claude' && !key) return { id, name: ASSISTANTS[id].name, how: hasClaudeCode() ? 'claude-code' : null, need: 'Claude Code or ANTHROPIC_API_KEY', calls: questions.length, cost: 0 };
    return { id, name: ASSISTANTS[id].name, how: key ? 'api' : null, need: APIS[id].key.join(' or '), calls: questions.length, cost: +(APIS[id].price * questions.length).toFixed(2) };
  });
}
const today = () => new Date().toISOString().slice(0, 10);
export async function ask(id, how, questions, log = () => {}, names = []) {
  const a = APIS[id]; const model = process.env[`ARC_MODEL_${id.toUpperCase()}`] ?? a.model; const out = [];
  for (const [i, q] of questions.entries()) {
    try {
      const r = how === 'claude-code' ? claudeCode(q, names) : await a.ask(q, env(...a.key), model);
      if (!r.answer.trim()) throw new Error('empty answer');
      out.push({ engine: id, question: i + 1, how, model: how === 'api' ? model : r.model, date: today(), answer: r.answer, urls: links(r.answer, r.urls) });
      log(`${ASSISTANTS[id].name} answered question ${i + 1}`);
    } catch (e) { out.push({ engine: id, question: i + 1, how, date: today(), error: e.message }); log(`${ASSISTANTS[id].name}, question ${i + 1}: ${e.message}`); }
  }
  return out;
}
export const links = (answer, more = []) => [...new Set([...more, ...(answer.match(/https?:\/\/[^\s)\]>"'`]+/g) ?? [])].map((u) => u.replace(/[.,;:!?*_]+$/, '')))];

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
