#!/usr/bin/env node
// Turns checked research data into one self-contained HTML report with charts.
// usage: node report.mjs <data.json> <out.html>     No dependencies, no network.
import fs from 'node:fs';

// Every report of a kind must answer these, with a chart or a stated reason why not.
export const REQUIRED = {
  discover: { features: 'matrix', ratings: 'bar', complaints: 'bar', ideas: 'scatter', journey: 'bar' },
  market: { users: 'bar', revenue: 'bar', growth: 'line', share: 'stacked', payments: 'stacked', sale: 'waterfall', size: 'product', countries: 'table' },
};
const UI = {
  en: { notFound: 'not found', fact: 'Sourced', seen: 'Observed', guess: 'Estimate', table: 'Show the numbers', sources: 'Sources', summary: 'Main findings', yes: 'Yes', partly: 'Partly', no: 'No', coverage: 'Have it', other: 'Unknown', left: 'What is left', result: 'Result', source: 'Source', read: 'read', basis: 'Basis', missing: 'No reliable data', effort: 'Effort', value: 'Value to users' },
  hi: { notFound: 'नहीं मिला', fact: 'स्रोत सहित', seen: 'खुद देखा', guess: 'अनुमान', table: 'आंकड़े देखें', sources: 'स्रोत', summary: 'मुख्य बातें', yes: 'हाँ', partly: 'आंशिक', no: 'नहीं', coverage: 'कितनों में है', other: 'अज्ञात', left: 'बचा हुआ', result: 'परिणाम', source: 'स्रोत', read: 'पढ़ा', basis: 'आधार', missing: 'भरोसेमंद डेटा नहीं मिला', effort: 'मेहनत', value: 'उपयोगकर्ता को लाभ' },
  gu: { notFound: 'મળ્યું નથી', fact: 'સ્ત્રોત સાથે', seen: 'જાતે જોયું', guess: 'અંદાજ', table: 'આંકડા જુઓ', sources: 'સ્ત્રોતો', summary: 'મુખ્ય તારણો', yes: 'હા', partly: 'આંશિક', no: 'ના', coverage: 'કેટલામાં છે', other: 'અજ્ઞાત', left: 'બાકી રહે', result: 'પરિણામ', source: 'સ્ત્રોત', read: 'વાંચ્યું', basis: 'આધાર', missing: 'વિશ્વસનીય ડેટા મળ્યો નથી', effort: 'મહેનત', value: 'વપરાશકર્તાને લાભ' },
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const fmt = (n) => {
  const a = Math.abs(n);
  for (const [s, u] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e4, 'K']]) if (a >= s) return `${+(n / (u === 'K' ? 1e3 : s)).toFixed(1)}${u}`;
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
};

export function check(d) {
  const bad = [];
  const say = (where, what) => bad.push(`${where}: ${what}`);
  if (!REQUIRED[d.kind]) return [`kind must be one of ${Object.keys(REQUIRED).join(', ')}`];
  for (const key of ['title', 'date']) if (!d[key]) say(key, 'missing');
  if (!Array.isArray(d.summary) || !d.summary.length) say('summary', 'needs at least one finding');
  const ids = new Set();
  for (const s of d.sources ?? []) {
    if (!/^https?:\/\//.test(s.url ?? '')) say(`source ${s.id}`, 'url must start with http');
    if (!s.read) say(`source ${s.id}`, 'needs the date it was read');
    if (ids.has(s.id)) say(`source ${s.id}`, 'used twice');
    ids.add(s.id);
  }
  // A number may be missing, but it may never pretend: a fact has a source, and an estimate says so.
  const claim = (where, x, empty) => {
    for (const id of x.src ?? []) if (!ids.has(id)) say(where, `unknown source ${id}`);
    if (empty) return;
    if (!['fact', 'seen', 'guess'].includes(x.basis)) say(where, 'basis must be fact, seen or guess');
    if (x.basis === 'fact' && !x.src?.length) say(where, 'a fact needs src');
    if (x.basis !== 'fact' && !x.note && !x.src?.length) say(where, 'needs a note saying where it was seen or how it was estimated');
  };
  const number = (where, x, v = x.value) => {
    if (v === undefined || (v !== null && !isNum(v))) say(where, 'value must be a number, or null when not found');
    claim(where, x, v === null || v === undefined);
  };
  const seen = new Map();
  for (const c of d.charts ?? []) {
    const w = `chart ${c.id}`;
    if (seen.has(c.id)) say(w, 'used twice');
    seen.set(c.id, c);
    if (!c.title) say(w, 'title missing');
    if (c.missing) continue;
    if (!c.takeaway) say(w, 'takeaway missing: one sentence on what the reader should learn');
    const list = (k) => { if (!Array.isArray(c[k]) || !c[k].length) { say(w, `${k} missing`); return []; } return c[k]; };
    if (c.type === 'bar') {
      if (!c.unit) say(w, 'unit missing');
      for (const r of list('rows')) { number(`${w} / ${r.label}`, r); if (r.value < 0) say(`${w} / ${r.label}`, 'bars must not be negative'); }
    } else if (c.type === 'line') {
      if (!c.unit) say(w, 'unit missing');
      const x = list('x');
      if (x.length < 2) say(w, 'needs at least two points in time');
      if (list('series').length > 5) say(w, 'at most 5 lines; keep the most important');
      for (const s of c.series ?? []) {
        if (s.values?.length !== x.length) say(`${w} / ${s.label}`, 'needs one value per x');
        for (const v of s.values ?? []) if (v !== null && !isNum(v)) say(`${w} / ${s.label}`, 'values must be numbers or null');
        claim(`${w} / ${s.label}`, s, (s.values ?? []).every((v) => v === null));
      }
    } else if (c.type === 'stacked') {
      if (list('parts').length > 8) say(w, 'at most 8 parts; group the rest as Other');
      for (const r of list('rows')) {
        if (r.values?.length !== c.parts?.length) say(`${w} / ${r.label}`, 'needs one value per part');
        if ((r.values ?? []).some((v) => v !== null && (!isNum(v) || v < 0))) say(`${w} / ${r.label}`, 'values must be percentages or null');
        if ((r.values ?? []).reduce((a, v) => a + (v ?? 0), 0) > 101) say(`${w} / ${r.label}`, 'adds up to more than 100%');
        claim(`${w} / ${r.label}`, r, (r.values ?? []).every((v) => v === null));
      }
    } else if (c.type === 'matrix') {
      const cols = list('columns');
      for (const r of list('rows')) {
        if (r.values?.length !== cols.length) say(`${w} / ${r.label}`, 'needs one value per column');
        for (const v of r.values ?? []) if (!['yes', 'partly', 'no', null].includes(v)) say(`${w} / ${r.label}`, 'values must be yes, partly, no or null');
        for (const id of r.src ?? []) if (!ids.has(id)) say(`${w} / ${r.label}`, `unknown source ${id}`);
      }
    } else if (c.type === 'scatter') {
      for (const r of list('points')) {
        for (const k of ['effort', 'value']) if (!(r[k] >= 1 && r[k] <= 5)) say(`${w} / ${r.label}`, `${k} must be from 1 to 5`);
        if (!r.note) say(`${w} / ${r.label}`, 'note missing: the gap it fills');
        for (const id of r.src ?? []) if (!ids.has(id)) say(`${w} / ${r.label}`, `unknown source ${id}`);
      }
    } else if (c.type === 'waterfall') {
      if (!c.unit) say(w, 'unit missing');
      if (!c.start) say(w, 'start missing'); else number(`${w} / start`, c.start);
      for (const r of list('minus')) number(`${w} / ${r.label}`, r);
      if ([c.start, ...(c.minus ?? [])].some((r) => r?.value === null)) say(w, 'every amount is needed; estimate it as a guess with a note, or mark the chart missing');
    } else if (c.type === 'product') {
      if (!c.unit) say(w, 'unit missing');
      const f = list('factors');
      for (const r of list('cases')) {
        if (r.values?.length !== f.length || !(r.values ?? []).every(isNum)) say(`${w} / ${r.label}`, 'needs one number per factor');
        claim(`${w} / ${r.label}`, r);
      }
    } else if (c.type === 'table') {
      const cols = list('columns');
      for (const r of list('rows')) if (r.length !== cols.length) say(w, 'every row needs one cell per column');
    } else say(w, `unknown type ${c.type}`);
  }
  for (const [id, type] of Object.entries(REQUIRED[d.kind])) {
    const c = seen.get(id);
    if (!c) say(`chart ${id}`, `required (${type}). If no data exists, add it with "missing": "<where you looked>"`);
    else if (!c.missing && c.type !== type) say(`chart ${id}`, `must be type ${type}`);
  }
  return bad;
}

export function render(d) {
  const t = UI[d.lang] ?? UI.en;
  const srcNo = new Map((d.sources ?? []).map((s, i) => [s.id, i + 1]));
  const refs = (x) => (x.src ?? []).map((id) => `<a class="ref" href="#s${srcNo.get(id)}">${srcNo.get(id)}</a>`).join(' ');
  const unit = (c, v) => (v === null ? t.notFound : `${c.prefix ?? ''}${fmt(v)}${c.suffix ?? ''}`);
  const tip = (...lines) => `tabindex="0" data-tip="${esc(lines.filter(Boolean).join('\n'))}"`;
  const table = (cols, rows) => `<div class="scroll"><table><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const fold = (cols, rows) => `<details><summary>${t.table}</summary>${table(cols, rows)}</details>`;
  const basis = (x) => (x.basis ? esc(t[x.basis]) : '');
  const legend = (names, extra = '') => `<ul class="legend">${names.map((n, i) => `<li><i style="background:var(--c${i + 1})"></i>${esc(n)}</li>`).join('')}${extra}</ul>`;

  const bars = (c, rows) => {
    const max = Math.max(...rows.map((r) => r.value ?? 0), 0) || 1;
    return `<div class="bars">${rows.map((r) => `<div class="lab">${esc(r.label)}</div><div class="track" ${tip(r.label, unit(c, r.value), r.value === null ? '' : t[r.basis], r.note)}>${r.value === null ? `<span class="none">${t.notFound}</span>`
      : `<span class="bar${r.basis === 'guess' ? ' est' : ''}" style="width:${(r.value / max) * 78}%"></span><span class="num">${esc(unit(c, r.value))}</span>`}</div>`).join('')}</div>`;
  };
  const draw = {
    bar: (c) => bars(c, c.rows) + fold(['', c.unit, t.basis, '', t.source], c.rows.map((r) => [esc(r.label), esc(unit(c, r.value)), basis(r), esc(r.note), refs(r)])),
    product: (c) => {
      const rows = c.cases.map((r) => ({ ...r, value: r.values.reduce((a, v) => a * v, 1) }));
      return bars(c, rows) + table(['', ...c.factors, t.result, '', t.source], rows.map((r) => [esc(r.label), ...r.values.map(fmt), `<b>${esc(unit(c, r.value))}</b>`, esc(r.note), refs(r)]));
    },
    waterfall: (c) => {
      let left = c.start.value;
      const max = c.start.value || 1;
      const row = (r, from, v, cls) => `<div class="lab">${esc(r.label)}</div><div class="track" ${tip(r.label, unit(c, v), t[r.basis], r.note)}><span class="bar ${cls}${r.basis === 'guess' ? ' est' : ''}" style="margin-left:${(Math.max(from, 0) / max) * 78}%;width:${(Math.abs(v) / max) * 78}%"></span><span class="num">${esc((cls === 'cut' ? '−' : '') + unit(c, v))}</span></div>`;
      let html = row(c.start, 0, c.start.value, '');
      for (const r of c.minus) { left -= r.value; html += row(r, left, r.value, 'cut'); }
      const est = [c.start, ...c.minus].some((r) => r.basis === 'guess') ? 'guess' : 'fact';
      html += `<div class="lab"><b>${t.left}</b></div><div class="track" ${tip(t.left, unit(c, left))}><span class="bar${left < 0 ? ' loss' : ''}${est === 'guess' ? ' est' : ''}" style="width:${(Math.abs(left) / max) * 78}%"></span><span class="num"><b>${esc(unit(c, left))}</b></span></div>`;
      return `<div class="bars">${html}</div>` + fold(['', c.unit, t.basis, '', t.source], [[esc(c.start.label), esc(unit(c, c.start.value)), basis(c.start), esc(c.start.note), refs(c.start)],
        ...c.minus.map((r) => [esc(r.label), `−${esc(unit(c, r.value))}`, basis(r), esc(r.note), refs(r)]), [`<b>${t.left}</b>`, `<b>${esc(unit(c, left))}</b>`, '', '', '']]);
    },
    stacked: (c) => `${legend(c.parts, `<li><i style="background:var(--grid)"></i>${t.other}</li>`)}<div class="bars">${c.rows.map((r) => {
      const known = r.values.reduce((a, v) => a + (v ?? 0), 0);
      const seg = (name, v, color, i) => (v > 0.5 ? `<span class="seg${i === 3 ? ' dark' : ''}${i < 0 ? ' unk' : ''}" style="flex:${v} 0 0;background:${color}" ${tip(`${r.label}: ${name}`, `${+v.toFixed(1)}%`, i < 0 ? '' : t[r.basis], i < 0 ? '' : r.note)}>${v >= 9 ? `${Math.round(v)}%` : ''}</span>` : '');
      return `<div class="lab">${esc(r.label)}</div><div class="stack">${known ? r.values.map((v, i) => seg(c.parts[i], v ?? 0, `var(--c${i + 1})`, i)).join('') + seg(t.other, 100 - known, 'var(--grid)', -1) : `<span class="none">${t.notFound}</span>`}</div>`;
    }).join('')}</div>${fold(['', ...c.parts, t.basis, '', t.source], c.rows.map((r) => [esc(r.label), ...r.values.map((v) => (v === null ? t.notFound : `${v}%`)), basis(r), esc(r.note), refs(r)]))}`,
    matrix: (c) => {
      const mark = { yes: '●', partly: '◐', no: '○' };
      const rows = c.rows.map((r) => ({ ...r, n: r.values.filter((v) => v === 'yes').length })).sort((a, b) => b.n - a.n);
      return `<ul class="legend">${Object.keys(mark).map((m) => `<li><span class="m ${m}">${mark[m]}</span>${t[m]}</li>`).join('')}<li><span class="m">?</span>${t.notFound}</li></ul>`
        + `<div class="scroll"><table class="matrix"><thead><tr><th></th>${c.columns.map((x) => `<th>${esc(x)}</th>`).join('')}<th>${t.coverage}</th><th>${t.source}</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r.label)}</td>${r.values.map((v, i) => `<td class="c" ${tip(`${c.columns[i]}: ${r.label}`, v ? t[v] : t.notFound, r.note)}><span class="m ${v ?? ''}" aria-label="${v ? t[v] : t.notFound}">${mark[v] ?? '?'}</span></td>`).join('')}<td><span class="mini"><span style="width:${(r.n / c.columns.length) * 100}%"></span></span> ${r.n}/${c.columns.length}</td><td>${refs(r)}</td></tr>`).join('')}</tbody></table></div>`;
    },
    line: (c) => {
      const W = 760, H = 300, L = 60, R = 130, T = 14, B = 30;
      const all = c.series.flatMap((s) => s.values).filter(isNum);
      const raw = Math.max(...all, 0) || 1;
      const mag = 10 ** Math.floor(Math.log10(raw / 4));
      const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s * 4 >= raw);
      const top = step * 4;
      const X = (i) => L + (i * (W - L - R)) / (c.x.length - 1);
      const Y = (v) => T + (1 - v / top) * (H - T - B);
      let g = '';
      for (let i = 0; i <= 4; i++) g += `<line x1="${L}" x2="${W - R}" y1="${Y(step * i)}" y2="${Y(step * i)}" class="${i ? 'grid' : 'base'}"/><text x="${L - 8}" y="${Y(step * i) + 4}" text-anchor="end">${esc(unit(c, step * i))}</text>`;
      const every = Math.ceil(c.x.length / 10);
      c.x.forEach((x, i) => { if (i % every === 0) g += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${esc(x)}</text>`; });
      const ends = [];
      c.series.forEach((s, n) => {
        let path = '', pen = false;
        s.values.forEach((v, i) => { if (v === null) { pen = false; return; } path += `${pen ? 'L' : 'M'}${X(i)},${Y(v)}`; pen = true; });
        g += `<path d="${path}" fill="none" stroke="var(--c${n + 1})" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"${s.basis === 'guess' ? ' stroke-dasharray="2 5"' : ''}/>`;
        s.values.forEach((v, i) => { if (v !== null && (s.values[i - 1] ?? null) === null && (s.values[i + 1] ?? null) === null) g += `<circle cx="${X(i)}" cy="${Y(v)}" r="4" fill="var(--c${n + 1})"/>`; });
        const last = s.values.findLastIndex((v) => v !== null);
        if (last >= 0) { g += `<circle cx="${X(last)}" cy="${Y(s.values[last])}" r="5" fill="var(--c${n + 1})" stroke="var(--surface)" stroke-width="2"/>`; ends.push({ y: Y(s.values[last]), x: X(last), v: s.values[last] }); }
      });
      ends.sort((a, b) => a.y - b.y);
      // Values that would overlap are left to the hover and the table.
      ends.forEach((e, i) => { if (i === 0 || e.y - ends[i - 1].y > 15) g += `<text x="${e.x + 10}" y="${e.y + 4}" class="strong">${esc(unit(c, e.v))}</text>`; });
      const w = (W - L - R) / (c.x.length - 1);
      c.x.forEach((x, i) => { g += `<rect x="${X(i) - w / 2}" y="${T}" width="${w}" height="${H - T - B}" class="hit" ${tip(String(x), ...c.series.map((s) => `${s.label}: ${unit(c, s.values[i])}`))}/>`; });
      return `${legend(c.series.map((s) => (s.basis === 'guess' ? `${s.label} (${t.guess})` : s.label)))}<div class="scroll"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.title)}">${g}</svg></div>${fold([c.unit, ...c.x, t.basis, '', t.source], c.series.map((s) => [esc(s.label), ...s.values.map((v) => esc(unit(c, v))), basis(s), esc(s.note), refs(s)]))}`;
    },
    scatter: (c) => {
      const W = 760, H = 360, L = 50, R = 20, T = 16, B = 44;
      const used = {};
      let g = '';
      for (let i = 1; i <= 5; i++) {
        const x = L + ((i - 0.5) * (W - L - R)) / 5, y = T + ((5.5 - i) * (H - T - B)) / 5;
        g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="grid"/><text x="${L - 10}" y="${y + 4}" text-anchor="end">${i}</text><text x="${x}" y="${H - 24}" text-anchor="middle">${i}</text>`;
      }
      g += `<text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">${t.effort} →</text><text transform="translate(12 ${(T + H - B) / 2}) rotate(-90)" text-anchor="middle">${t.value} →</text>`;
      c.points.forEach((p, i) => {
        const key = `${p.effort}/${p.value}`;
        const n = (used[key] = (used[key] ?? 0) + 1) - 1;
        const x = L + ((p.effort - 0.5) * (W - L - R)) / 5 + (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 28, y = T + ((5.5 - p.value) * (H - T - B)) / 5;
        g += `<g ${tip(p.label, `${t.value}: ${p.value}/5`, `${t.effort}: ${p.effort}/5`, p.note)}><circle cx="${x}" cy="${y}" r="12" fill="var(--c1)" stroke="var(--surface)" stroke-width="2"/><text x="${x}" y="${y + 4}" text-anchor="middle" class="in">${i + 1}</text></g>`;
      });
      return `<div class="scroll"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.title)}">${g}</svg></div>${table(['#', '', t.value, t.effort, '', t.source], c.points.map((p, i) => [i + 1, `<b>${esc(p.label)}</b>`, p.value, p.effort, esc(p.note), refs(p)]))}`;
    },
    table: (c) => table(c.columns, c.rows.map((r) => r.map((x) => esc(x ?? t.notFound)))),
  };
  const estimates = JSON.stringify(d.charts).includes('"basis":"guess"');
  const section = (c) => `<section id="${esc(c.id)}"><h2>${esc(c.title)}</h2>${c.missing ? `<p class="gap"><b>${t.missing}.</b> ${esc(c.missing)}</p>`
    : `<p class="take">${esc(c.takeaway)}</p>${c.unit ? `<p class="unit">${esc(c.unit)}</p>` : ''}${draw[c.type](c)}`}</section>`;
  return `<!doctype html>
<html lang="${UI[d.lang] ? d.lang : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.title)}</title>
<style>
:root{color-scheme:light;--page:#f9f9f9;--surface:#fff;--ink:#191919;--ink2:#666;--grid:#e7e7e7;--base:#c2c2c2;--ring:rgba(11,11,11,.1);--bad:#dc3c3d;--link:#1b64be;--c1:#257de0;--c2:#f47230;--c3:#00b894;--c4:#f2a600;--c5:#ee7fac;--c6:#008a17;--c7:#6a4ce2;--c8:#ec4647}
@media(prefers-color-scheme:dark){:root{color-scheme:dark;--page:#0b0b0b;--surface:#191919;--ink:#efefef;--ink2:#9c9c9c;--grid:#303030;--base:#474747;--ring:rgba(255,255,255,.1);--link:#6aabf1;--c1:#338ced;--c2:#e76624;--c3:#00a888;--c4:#d28e05;--c5:#e24d8b;--c6:#0aac23;--c7:#9887ef;--c8:#eb6263}}
*{box-sizing:border-box}body{margin:0;background:var(--page);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI","Noto Sans Devanagari","Noto Sans Gujarati",sans-serif}
main{max-width:920px;margin:auto;padding:32px 16px 64px}h1{font-size:30px;line-height:1.2;margin:0 0 4px}h2{font-size:19px;margin:0 0 4px}a{color:var(--link)}
.sub,.unit{color:var(--ink2);margin:0 0 16px}.unit{font-size:13px;margin:0 0 10px}.take{margin:0 0 10px}
nav{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:14px;margin:16px 0}
section{background:var(--surface);border-radius:12px;box-shadow:0 0 0 1px var(--ring);padding:20px;margin:16px 0}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:16px 0}.tiles div{background:var(--surface);border-radius:12px;box-shadow:0 0 0 1px var(--ring);padding:14px 16px}.tiles b{display:block;font-size:26px;font-weight:600;line-height:1.3}.tiles small,.tiles span{color:var(--ink2);font-size:13px}
.bars{display:grid;grid-template-columns:minmax(90px,28%) 1fr;gap:10px 12px;align-items:center}.lab{font-size:14px;overflow-wrap:anywhere}.track{display:flex;align-items:center;min-height:24px;border-left:1px solid var(--base)}
.bar{height:20px;min-width:2px;background:var(--c1);border-radius:0 4px 4px 0;flex:none}.bar.cut{background:var(--c2);border-radius:4px}.bar.loss{background:var(--bad)}
.est{background-image:repeating-linear-gradient(45deg,transparent 0 5px,rgba(255,255,255,.55) 5px 8px)}.num{padding-left:8px;font-size:14px;white-space:nowrap}.none{color:var(--ink2);font-size:13px;padding-left:8px;font-style:italic}
.stack{display:flex;gap:2px;height:28px;align-items:center}.seg{height:28px;border-radius:4px;color:#fff;font-size:12px;line-height:28px;padding-left:6px;min-width:0}.seg.dark{color:#0b0b0b}.seg.unk{color:var(--ink2)}
.legend{list-style:none;display:flex;flex-wrap:wrap;gap:4px 16px;padding:0;margin:0 0 12px;font-size:13px;color:var(--ink2)}.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}
.scroll{overflow-x:auto}svg{display:block;width:100%;min-width:560px}svg text{font-size:12px;fill:var(--ink2)}svg .strong{fill:var(--ink);font-weight:600}svg .in{fill:#fff;font-weight:600}.grid{stroke:var(--grid)}.base{stroke:var(--base)}.hit{fill:transparent}.hit:hover,.hit:focus{fill:var(--ink);fill-opacity:.05;outline:none}
table{border-collapse:collapse;width:100%;font-size:14px;margin-top:8px}th,td{text-align:left;vertical-align:top;padding:7px 10px 7px 0;border-bottom:1px solid var(--grid)}th{color:var(--ink2);font-weight:500;font-size:13px}td{font-variant-numeric:tabular-nums}
.matrix .c,.matrix th:not(:first-child){text-align:center;padding-right:8px}.m{font-size:17px;color:var(--ink2);margin-right:4px}.m.yes,.m.partly{color:var(--c1)}.c .m{margin:0}.mini{display:inline-block;width:60px;height:6px;border-radius:3px;background:var(--grid);vertical-align:middle}.mini span{display:block;height:6px;border-radius:3px;background:var(--c1)}
details{margin-top:14px;font-size:14px}summary{cursor:pointer;color:var(--link)}.ref{font-size:12px}.gap{border-left:3px solid var(--base);padding-left:12px;color:var(--ink2);margin:8px 0 0}
#tip{position:fixed;z-index:9;pointer-events:none;background:var(--ink);color:var(--page);font-size:13px;line-height:1.45;padding:8px 10px;border-radius:8px;max-width:300px;white-space:pre-line;display:none}
@media print{body{background:#fff}section,.tiles div{break-inside:avoid;box-shadow:none;border:1px solid #ccc}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}nav{display:none}}
</style></head><body><main>
<h1>${esc(d.title)}</h1><p class="sub">${esc([d.subtitle, d.date].filter(Boolean).join(' · '))}</p>
<section><h2>${t.summary}</h2><ol>${d.summary.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></section>
${d.tiles?.length ? `<div class="tiles">${d.tiles.map((x) => `<div><small>${esc(x.label)}</small><b>${esc(x.value)}</b><span>${esc(x.note)} ${refs(x)}</span></div>`).join('')}</div>` : ''}
<nav>${d.charts.map((c) => `<a href="#${esc(c.id)}">${esc(c.title)}</a>`).join('')}</nav>
${estimates ? `<ul class="legend"><li><i style="background:var(--c1)"></i>${t.fact} / ${t.seen}</li><li><i class="est" style="background-color:var(--c1)"></i>${t.guess}</li></ul>` : ''}
${d.charts.map(section).join('\n')}
<section id="sources"><h2>${t.sources}</h2><ol>${(d.sources ?? []).map((s, i) => `<li id="s${i + 1}"><a href="${esc(s.url)}" rel="noopener noreferrer">${esc(s.title ?? s.url)}</a> (${t.read} ${esc(s.read)})</li>`).join('')}</ol></section>
</main><div id="tip" role="tooltip"></div>
<script>
const tip=document.getElementById('tip');
const show=(el,x,y)=>{tip.textContent=el.dataset.tip;tip.style.display='block';const r=tip.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(x+14,innerWidth-r.width-8))+'px';tip.style.top=(y+18+r.height>innerHeight?y-r.height-12:y+18)+'px'};
addEventListener('pointermove',e=>{const el=e.target.closest&&e.target.closest('[data-tip]');el?show(el,e.clientX,e.clientY):tip.style.display='none'});
addEventListener('focusin',e=>{const el=e.target.closest('[data-tip]');if(el){const r=el.getBoundingClientRect();show(el,r.left,r.bottom-14)}});
addEventListener('focusout',()=>tip.style.display='none');
</script></body></html>
`;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url))) {
  const [src, out] = process.argv.slice(2);
  try {
    if (!src || !out?.endsWith('.html')) throw new Error('usage: report.mjs <data.json> <out.html>');
    const d = JSON.parse(fs.readFileSync(src, 'utf8'));
    const bad = check(d);
    if (bad.length) throw new Error(`fix these in ${src}:\n- ${bad.join('\n- ')}`);
    fs.writeFileSync(out, render(d));
    console.log(`written: ${out} (${d.charts.filter((c) => !c.missing).length} charts, ${d.charts.filter((c) => c.missing).length} without data)`);
  } catch (e) { console.error(`error: ${e.message}`); process.exitCode = 1; }
}
