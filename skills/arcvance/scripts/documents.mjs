// Turns the saved state into files people can read: the full record of the idea, and the report for the client.
// Made again after every change, so they are never behind. No dependencies, no network, and no clock:
// the same state always writes the same bytes.
import fs from 'node:fs';
import path from 'node:path';

const FIELD = /^\s*(id|where|weight|question|why|options|other|recommend|default|needs)\s*:\s*(.*)$/i;
const flat = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

// A question card as grilling.md lays it out. A card that is only a sentence is its own question.
export function readCard(text) {
  const card = {};
  let key = null;
  let first = '';
  for (const line of String(text).split('\n')) {
    const m = line.match(FIELD);
    if (m) { key = m[1].toLowerCase(); card[key] = m[2]; } else if (key) card[key] += `\n${line}`;
    else first ||= line.trim();
  }
  const listed = String(card.options ?? '').trim();
  return {
    id: flat(card.id),
    question: flat(card.question || first).replace(/\s*(pick one,? )?or choose other\b[^.?!]*[.?!]?/i, '').trim(),
    why: flat(card.why),
    options: listed.split(listed.includes('\n') ? '\n' : '|')
      .map((o) => flat(o.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/\s*\(recommended\)/i, ''))).filter(Boolean),
    recommend: flat(card.recommend),
    assume: flat(card.default || card.recommend),
  };
}

export const waiting = (s) => (s.answers ?? []).map((a, i) => ({ ...a, n: i + 1 })).filter((a) => a.pending);

const day = (at) => String(at ?? '').slice(0, 10);
const cell = (t) => flat(t).replace(/\|/g, '\\|');
const table = (cols, rows) => [`| ${cols.join(' | ')} |`, `|${cols.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');

// ---------- the record: everything, for the person and their team ----------

function answered(a, n) {
  const c = readCard(a.question);
  const out = [`### ${n}. ${c.question}`, `- Phase: ${a.phase}${c.id ? ` · card ${c.id}` : ''}`];
  if (a.pending) {
    out.push(`- **Waiting for the client.** ${a.assumed ? `Assumed meanwhile: ${a.assumed}` : 'Nothing is assumed.'}`);
    out.push(`- ${a.pending.reason === 'skip' ? 'Skipped' : 'Not known'} by ${a.by} on ${day(a.at)}${a.pending.note ? `: "${flat(a.pending.note)}"` : ''}`);
  } else if (a.client) {
    out.push(`- **Answer from the client:** ${flat(a.answer)}${a.client.confirmed ? ' (confirmed what was assumed)' : ''}, recorded by ${a.client.by} on ${day(a.client.at)}`);
  } else out.push(`- **Answer:** ${flat(a.answer)} (${a.by}, ${day(a.at)})`);
  if (a.was?.length) out.push(`- Before: ${a.was.map(flat).join(' → ')}`);
  if (c.why) out.push(`- Why it was asked: ${c.why}`);
  if (c.options.length) out.push(`- Options: ${c.options.join(' · ')}`);
  if (c.recommend) out.push(`- Recommended: ${c.recommend}`);
  return out.join('\n');
}

// The questions asked before the idea had a name, in the same words as standard-questions.md.
const TRACK_WORDS = { product: 'A new product', client: 'A project for a client or our own team', feature: 'A feature in this codebase' };
const TRACKER_WORDS = { local: 'Files in this project', jira: 'Jira', github: 'GitHub Issues', linear: 'Linear' };
function setupPart(s) {
  const x = s.setup;
  const rows = [];
  if (x) {
    rows.push(['Where should tickets go?', x.tracker ? `${TRACKER_WORDS[x.tracker] ?? x.tracker}${x.trackerTarget && x.trackerTarget !== 'none' ? ` (${x.trackerTarget})` : ''}` : 'not chosen']);
    rows.push(['How should I explain things?', x.style ? `${x.style[0].toUpperCase()}${x.style.slice(1)}${/^(simple|technical)$/i.test(x.style) ? (x.style === 'simple' ? ' words' : ' detail') : ''}` : 'Simple words']);
  }
  rows.push(['Is this a new product, a project for a client or team, or a feature in this codebase?', TRACK_WORDS[s.track ?? 'product'] ?? s.track]);
  const reused = x?.reused?.length ? `\n\n_Setup answers given for ${x.reused.join(', ')} and reused for this idea._` : '';
  return table(['Question', 'Answer'], rows) + reused;
}

export function record(name, s, order) {
  const phases = order.filter((p) => s.phases[p]).map((p) => [p, s.phases[p].status, s.phases[p].file ?? '-', s.phases[p].summary ?? s.phases[p].note ?? '-', s.phases[p].approved ? `${s.phases[p].by}, ${day(s.phases[p].approved)}` : '-']);
  const part = (title, body) => (body ? `## ${title}\n\n${body}` : '');
  return [
    `# ${name}: intent and record`,
    '_Arcvance makes this file from its saved state after every change. Edits made here are lost._',
    part('Intent', [`- The request, word for word: "${flat(s.request)}"`, `- Asked by: ${s.owner ? `${s.owner.name} <${s.owner.id}>` : '-'} on ${day(s.created)}`, `- Track: ${s.track ?? 'product'}`,
      ...(s.intents ?? []).map((i) => `- ${day(i.at)}, ${i.by}: "${flat(i.text)}"`)].join('\n')),
    part('Setup', setupPart(s)),
    part('Where it stands', phases.length ? table(['Phase', 'Status', 'File', 'Summary', 'Approved'], phases) : ''),
    part('Questions and answers', (s.answers ?? []).map((a, i) => answered(a, i + 1)).join('\n\n')),
    part('Asked, not answered yet', (s.open ?? []).map((q) => { const c = readCard(q.text); return `- (${q.phase}) ${c.question}${c.options.length ? ` Options: ${c.options.join(' · ')}` : ''}`; }).join('\n')),
    part('Conflicts between answers', (s.conflicts ?? []).map((c) => `- ${day(c.at)}: answer ${c.newer} did not fit answer ${c.earlier}: ${flat(c.why)}. ${c.status === 'open' ? 'Waiting for the owner.' : `Settled ${day(c.resolved)}: ${c.how === 'earlier' ? `kept answer ${c.earlier}` : c.how === 'newer' ? `kept answer ${c.newer}` : 'changed both'}.`}`).join('\n')),
    part('Reviews', (s.reviews ?? []).map((r) => `- ${day(r.at)}, ${r.by}: Review of answers ${r.from ?? 1} to ${r.upTo}: ${r.note ? flat(r.note) : 'confirmed'}`).join('\n')),
    part('History', (s.history ?? []).map((h) => `- ${h.at.slice(0, 16).replace('T', ' ')} ${h.by}: ${flat(h.what)}`).join('\n')),
  ].filter(Boolean).join('\n\n') + '\n';
}

// ---------- the report for the client: only the request, the questions and the decisions ----------
// No e-mail addresses, models, tokens or file names: this is sent outside the team.

const WORDS = {
  en: { code: 'en', title: 'questions for you', building: 'What we are building', ask: 'Please answer these', intro: 'We have carried on with the assumption shown under each question. Tell us where it is wrong.', why: 'Why it matters', options: 'Options', assumed: 'For now we have assumed', nothing: 'We have not assumed anything yet', right: 'The assumption is right', else: 'Something else', yours: 'Your answer', decided: 'Already decided (correct anything that is wrong)', q: 'Question', a: 'Answer', none: 'Nothing is waiting for your answer. Thank you.', how: 'Reply with the number and your answer, for example "3: Parents". Write "yes" if the assumption is right.', copy: 'Copy my answers', copied: 'Copied. Paste it into your reply.', yes: 'yes' },
  hi: { code: 'hi', title: 'आपके लिए सवाल', building: 'हम क्या बना रहे हैं', ask: 'कृपया इनका जवाब दें', intro: 'हर सवाल के नीचे लिखी धारणा के साथ हमने काम आगे बढ़ाया है। जहाँ वह गलत हो, बताइए।', why: 'यह क्यों ज़रूरी है', options: 'विकल्प', assumed: 'अभी हमने यह माना है', nothing: 'अभी हमने कुछ नहीं माना है', right: 'यह धारणा सही है', else: 'कुछ और', yours: 'आपका जवाब', decided: 'तय हो चुका (कुछ गलत हो तो बताइए)', q: 'सवाल', a: 'जवाब', none: 'आपके जवाब का कोई सवाल बाकी नहीं है। धन्यवाद।', how: 'नंबर और अपना जवाब लिखकर भेजें, जैसे "3: Parents"। धारणा सही हो तो "yes" लिखें।', copy: 'मेरे जवाब कॉपी करें', copied: 'कॉपी हो गया। अपने जवाब में पेस्ट करें।', yes: 'yes' },
  gu: { code: 'gu', title: 'તમારા માટે પ્રશ્નો', building: 'અમે શું બનાવી રહ્યા છીએ', ask: 'કૃપા કરીને આના જવાબ આપો', intro: 'દરેક પ્રશ્ન નીચે લખેલી ધારણા સાથે અમે કામ આગળ વધાર્યું છે. જ્યાં તે ખોટી હોય ત્યાં જણાવો.', why: 'આ કેમ મહત્વનું છે', options: 'વિકલ્પો', assumed: 'હાલ અમે આ ધાર્યું છે', nothing: 'હાલ અમે કંઈ ધાર્યું નથી', right: 'ધારણા સાચી છે', else: 'બીજું કંઈક', yours: 'તમારો જવાબ', decided: 'નક્કી થઈ ગયું (કંઈ ખોટું હોય તો જણાવો)', q: 'પ્રશ્ન', a: 'જવાબ', none: 'તમારા જવાબનો કોઈ પ્રશ્ન બાકી નથી. આભાર.', how: 'નંબર અને તમારો જવાબ લખીને મોકલો, જેમ કે "3: Parents". ધારણા સાચી હોય તો "yes" લખો.', copy: 'મારા જવાબ કૉપિ કરો', copied: 'કૉપિ થઈ ગયું. તમારા જવાબમાં પેસ્ટ કરો.', yes: 'yes' },
};
export const words = (docs) => WORDS[/hindi|हिन्दी|हिंदी/i.test(docs ?? '') ? 'hi' : /gujarati|ગુજરાતી/i.test(docs ?? '') ? 'gu' : 'en'];

function clientParts(s) {
  const all = (s.answers ?? []).map((a, i) => ({ ...a, n: i + 1, card: readCard(a.question) }));
  return { open: all.filter((a) => a.pending), decided: all.filter((a) => !a.pending) };
}

export function clientMarkdown(name, s, t) {
  const { open, decided } = clientParts(s);
  const out = [`# ${name}: ${t.title}`, `**${t.building}:** ${flat(s.request)}`];
  if (!open.length) out.push(t.none);
  else {
    out.push(`## ${t.ask}`, t.intro);
    for (const a of open) {
      out.push([`### ${a.n}. ${a.card.question}`, a.card.why && `${t.why}: ${a.card.why}`,
        a.card.options.length && `${t.options}:\n${a.card.options.map((o) => `- [ ] ${o}`).join('\n')}`,
        a.assumed ? `**${t.assumed}:** ${a.assumed}` : t.nothing, `**${t.yours}:** ______________________`].filter(Boolean).join('\n\n'));
    }
    out.push(`_${t.how}_`);
  }
  if (decided.length) out.push(`## ${t.decided}`, table(['#', t.q, t.a], decided.map((a) => [a.n, a.card.question, a.answer])));
  return `${out.join('\n\n')}\n`;
}

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function clientHtml(name, s, t) {
  const { open, decided } = clientParts(s);
  const choice = (n, value, label) => `<label><input type="radio" name="q${n}" value="${esc(value)}"> ${esc(label)}</label>`;
  const card = (a) => `<fieldset data-n="${a.n}"><legend>${a.n}. ${esc(a.card.question)}</legend>
${a.card.why ? `<p class="soft">${t.why}: ${esc(a.card.why)}</p>` : ''}<p class="now">${a.assumed ? `<b>${t.assumed}:</b> ${esc(a.assumed)}` : t.nothing}</p>
${a.assumed ? choice(a.n, t.yes, t.right) : ''}${a.card.options.map((o) => choice(a.n, o, o)).join('')}
<label class="else">${t.else}: <input type="text" aria-label="${a.n}. ${t.else}"></label></fieldset>`;
  return `<!doctype html>
<html lang="${t.code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(name)}: ${t.title}</title>
<style>
body{margin:0;background:#f7f8fb;color:#15203a;font:16px/1.55 system-ui,-apple-system,"Segoe UI","Noto Sans Devanagari","Noto Sans Gujarati",sans-serif}
main{max-width:720px;margin:auto;padding:32px 16px 64px}h1{font-size:26px;line-height:1.25;margin:0 0 6px}h2{font-size:19px;margin:28px 0 6px}
fieldset{background:#fff;border:1px solid #dde1ec;border-radius:12px;margin:14px 0;padding:14px 16px}legend{font-weight:600;padding:0 4px}
label{display:block;padding:5px 0}input[type=text]{font:inherit;width:100%;box-sizing:border-box;padding:8px;border:1px solid #c6cbdb;border-radius:8px}
.soft{color:#5a647d;margin:0 0 8px}.now{background:#fff4e6;border-radius:8px;padding:8px 10px;margin:0 0 8px}
table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;vertical-align:top;padding:7px 10px 7px 0;border-bottom:1px solid #dde1ec}
button{font:inherit;font-weight:600;background:#0a2463;color:#fff;border:0;border-radius:8px;padding:10px 16px;cursor:pointer}
textarea{width:100%;box-sizing:border-box;font:14px/1.5 ui-monospace,monospace;margin-top:10px;padding:8px}
@media print{button,textarea{display:none}fieldset{break-inside:avoid}}
</style></head><body><main>
<h1>${esc(name)}: ${t.title}</h1><p><b>${t.building}:</b> ${esc(flat(s.request))}</p>
${open.length ? `<h2>${t.ask}</h2><p>${t.intro}</p>${open.map(card).join('\n')}<p class="soft">${t.how}</p>
<button type="button" id="copy">${t.copy}</button> <span id="done" class="soft" role="status"></span><textarea id="reply" rows="5" hidden readonly></textarea>` : `<p>${t.none}</p>`}
${decided.length ? `<h2>${t.decided}</h2><table><thead><tr><th>#</th><th>${t.q}</th><th>${t.a}</th></tr></thead><tbody>${decided.map((a) => `<tr><td>${a.n}</td><td>${esc(a.card.question)}</td><td>${esc(a.answer)}</td></tr>`).join('')}</tbody></table>` : ''}
</main>
<script>
document.getElementById('copy')?.addEventListener('click', () => {
  const lines = [...document.querySelectorAll('fieldset')].flatMap((f) => {
    const v = f.querySelector('input[type=text]').value.trim() || f.querySelector('input[type=radio]:checked')?.value;
    return v ? [f.dataset.n + ': ' + v] : [];
  });
  const box = document.getElementById('reply');
  box.value = lines.join('\\n'); box.hidden = false; box.select();
  navigator.clipboard?.writeText(box.value).then(() => { document.getElementById('done').textContent = ${JSON.stringify(t.copied).replace(/</g, '\\u003c')}; }, () => {});
});
</script></body></html>
`;
}

// ---------- writing ----------

export function documentFiles(folder) {
  const dir = path.join(folder, 'documents');
  return { dir, record: path.join(dir, 'record.md'), report: path.join(dir, 'client-report.html'), text: path.join(dir, 'client-report.md') };
}

export function writeDocuments(folder, name, s, { order, docs }) {
  const f = documentFiles(folder);
  fs.mkdirSync(f.dir, { recursive: true });
  fs.writeFileSync(f.record, record(name, s, order));
  // The client report appears once something has waited for the client, and then stays up to date.
  if ((s.answers ?? []).some((a) => a.pending || a.client)) {
    const t = words(docs);
    fs.writeFileSync(f.report, clientHtml(name, s, t));
    fs.writeFileSync(f.text, clientMarkdown(name, s, t));
  }
  return f;
}
