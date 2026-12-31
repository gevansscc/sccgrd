// Shared leaderboard. One document per player at players/<their id>:
//   { tag: "ABC", last: 20818, days: { "20818": "5232x10" } }
// A day's code is seven characters, one per prompt: the tier (0-5), or x for a miss. Points are always
// worked out from the code, so a stored total can never disagree with it.
const Board = (() => {
  const OK = /^[0-5x]{7}$/;
  let col = null, me = null, rows = [], state = 'loading', note = '', changed = () => {}, queue = Promise.resolve();
  const pts = c => [...c].reduce((s, x) => s + (x === 'x' ? 0 : PTS[x]), 0);
  const cleanTag = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  const read = d => { // shared data is untrusted: keep only what fits the format
    const v = d.data() || {}, days = {}; for (const [k, c] of Object.entries(v.days || {})) if (/^\d{5}$/.test(k) && typeof c === 'string' && OK.test(c)) days[k] = c;
    return { id: d.id, tag: cleanTag(v.tag) || '???', days }; };

  async function init(cb) {
    changed = cb; const slow = setTimeout(() => { if (state === 'loading') { state = 'slow'; changed(); } }, 10000);
    try {
      const c = window.claude; const [db, user] = c && c.use ? await Promise.all([c.use('db'), c.use('user')]) : [];
      if (!db) { state = 'none'; clearTimeout(slow); return changed(); }
      me = user ? await user.id() : null; if (user && await user.can('data.write') === false) note = 'readonly';
      col = db.collection('players');
      col.orderBy('last', 'desc').limit(1000).onSnapshot(s => { if (s.metadata.fromCache && s.empty) return; rows = s.docs.map(read); if (!s.metadata.fromCache) { clearTimeout(slow); state = 'ready'; } changed(); },
        () => { clearTimeout(slow); state = 'lost'; changed(); });
    } catch (e) { clearTimeout(slow); state = 'none'; changed(); }
  }
  // Post any finished days the board is missing. A day already on the board stands: first try counts.
  const post = (tag, hist) => queue = queue.catch(() => {}).then(async () => {
    if (!col || !me) throw { code: 'unavailable' };
    const ref = col.doc(me), snap = await ref.get(), old = snap.exists ? snap.data() : null, add = {};
    for (const [d, c] of Object.entries(hist)) if (OK.test(c) && !(old && old.days && old.days[d])) add[d] = c;
    if (old && old.tag === tag && !Object.keys(add).length) return;
    const last = Math.max(0, old && old.last || 0, ...Object.keys(add).map(Number));
    try { await (old ? ref.update({ tag, last, days: add }) : ref.set({ tag, last, days: add })); }
    catch (e) { if (e && e.code === 'invalid_argument') { note = 'readonly'; changed(); } throw e; }
  });
  const leave = () => queue = queue.catch(() => {}).then(() => col.doc(me).delete());
  function list(kind, today) {
    const out = [];
    for (const r of rows) { let score = -1, code = '', n = 0;
      for (const [k, c] of Object.entries(r.days)) { const d = +k, p = pts(c); if (d > today + 1) continue;
        if (kind === 'today' && d === today) { score = p; code = c; }
        if (kind === 'week' && d <= today && d > today - 7) { score = Math.max(0, score) + p; n++; }
        if (kind === 'best' && p > score) { score = p; code = c; } }
      if (score >= 0) out.push({ tag: r.tag, score, code, n, me: r.id === me }); }
    out.sort((a, b) => b.score - a.score || (a.tag < b.tag ? -1 : 1));
    out.forEach((r, i) => r.rank = i && out[i - 1].score === r.score ? out[i - 1].rank : i + 1); return out; }
  return { init, post, leave, list, cleanTag, mine: () => rows.find(r => r.id === me), get state() { return state; }, get canPost() { return !!(col && me) && note !== 'readonly'; }, get readonly() { return note === 'readonly' || (!!col && !me); } };
})();
