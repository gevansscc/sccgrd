// Loads the question files in questions/ and matches typed answers against them.
// To add or change questions, edit the .md files there. You shouldn't need to touch this file.
const PTS = [10, 15, 30, 60, 85, 100];
let BANK = [], TOPICS = [], PROBLEMS = [];

// "## Prompt" starts a question; "- 10: Answer = other spelling, Answer" lists answers worth 10 points.
function parseQuestions(text, topic, file) {
  const out = []; let cur = null; const bad = (n, m) => PROBLEMS.push({ file, line: n + 1, msg: m });
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, n) => {
    const s = raw.trim(); let m; if (!s || /^# /.test(s) || /^<!--.*-->$/.test(s)) return;
    if (m = s.match(/^##\s+(.+)$/)) { cur = { p: topic, q: m[1].trim(), a: ['', '', '', '', '', ''], file, line: n + 1 }; out.push(cur); return; }
    if (!cur) return bad(n, 'This line comes before any "## " question, so it is ignored.');
    if (/^[-*]\s*surnames\s*:\s*yes$/i.test(s)) { cur.n = 1; return; }
    if (!(m = s.match(/^[-*]\s*(\d+)\s*(?:points?|pts)?\s*:\s*(.*)$/i))) return bad(n, `Can't read "${s.slice(0, 50)}". Answer lines look like "- 30: Answer, Answer".`);
    const t = PTS.indexOf(+m[1]); if (t < 0) return bad(n, `${m[1]} isn't a score. Use 10, 15, 30, 60, 85 or 100.`);
    const list = m[2].split(',').map(x => x.split('=').map(y => y.trim()).filter(Boolean).join('=')).filter(Boolean); if (list.length) cur.a[t] += (cur.a[t] ? ',' : '') + list.join(',');
  });
  for (const p of out) { if (!p.a.some(Boolean)) bad(p.line - 1, `"${p.q}" has no answers, so it is skipped.`);
    const seen = new Map(); p.a.forEach((t, i) => t && t.split(',').forEach(e => e.split('=').forEach(x => { const k = norm(x); if (!k) return bad(p.line - 1, `"${p.q}": "${x}" has no letters or numbers to match.`);
      if (seen.has(k) && seen.get(k).e !== e) bad(p.line - 1, `"${p.q}": "${x}" is listed twice (${PTS[seen.get(k).i]} and ${PTS[i]}). The first one counts.`); else if (!seen.has(k)) seen.set(k, { e, i }); }))); }
  return out.filter(p => p.a.some(Boolean));
}
async function loadBank() {
  const get = async f => { const r = await fetch('questions/' + f, { cache: 'no-cache' }); if (!r.ok) throw Error(f + ': ' + r.status); return r; };
  TOPICS = await (await get('topics.json')).json(); PROBLEMS = [];
  const sets = await Promise.all(TOPICS.map(async t => { try { return parseQuestions(await (await get(t.file)).text(), t.name, t.file); } catch (e) { PROBLEMS.push({ file: t.file, line: 0, msg: 'This file could not be opened. Check its name in topics.json.' }); return []; } }));
  BANK = sets.flat(); TOPICS.forEach((t, i) => { t.count = sets[i].length; if (t.count < 7) PROBLEMS.push({ file: t.file, line: 0, msg: `Only ${t.count} questions. A topic needs 7 to be playable on its own.` }); });
  if (BANK.length < 7) throw Error('Not enough questions'); return BANK;
}

const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').trim().replace(/^(the|an|a) (?=\S)/, '').replace(/[^a-z0-9%+]/g, '');
const dist = (a, b) => { // edit distance, counting a swapped pair as one slip
  if (Math.abs(a.length - b.length) > 2) return 9; const d = [...Array(a.length + 1)].map((_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
  return d[a.length][b.length]; };
const index = new Map(), better = (a, b) => a.tier <= b.tier ? a : b; // a shared surname counts as the better-known person
function keys(p) {
  if (index.has(p)) return index.get(p); const m = new Map(), sur = new Map();
  p.a.forEach((t, tier) => t && t.split(',').forEach(e => { const all = e.split('='), it = { name: all[0], tier };
    all.forEach(x => { const k = norm(x); if (!m.has(k)) m.set(k, it); });
    if (p.n) { const k = norm(all[0].split(' ').pop()); sur.set(k, sur.has(k) && sur.get(k) !== it ? better(sur.get(k), it) : it); } }));
  sur.forEach((it, k) => { if (!m.has(k)) m.set(k, it); }); index.set(p, m); return m; }
function find(p, raw) {
  const m = keys(p), k = norm(raw); if (!k) return null;
  for (const x of [k, k.replace(/s$/, ''), k + 's', k.replace(/color/g, 'colour'), k.replace(/colour/g, 'color')]) if (m.has(x)) return m.get(x);
  let best = null, bd = 9; if (k.length < 5) return null;
  m.forEach((it, c) => { if (c.replace(/\D/g, '') !== k.replace(/\D/g, '')) return; const L = Math.min(c.length, k.length), max = L < 5 ? 0 : L < 9 ? 1 : 2, d = dist(k, c); if (d <= max && d < bd) { bd = d; best = it; } });
  return best; }
