// Rules, screens and saving. Points: rarer answers are worth more; every 10 points is one floor.
{
  const SECS = 25, ROUNDS = 7;
  const TIERS = ['Mailroom', 'Typing pool', 'Bullpen', 'Art director', 'Corner office', 'Name on the door'];
  const RANKS = [[700, 'Your name goes on the door'], [560, 'Partner material'], [420, 'Creative director'], [300, 'Art director'], [180, 'Junior designer'], [80, 'Paste-up artist'], [0, 'Back to the mailroom']];
  const online = !!(window.claude && window.claude.use); // the leaderboard only exists on claude.ai
  const TILE = ['#8f7a5c', '#6d3b22', '#1d6a68', '#dd6a2b', '#8a3f7c', '#c8321f'];
  const SQ = ['⬜', '🟫', '🟦', '🟧', '🟪', '🟥'], EPOCH = Date.UTC(2026, 11, 27) / 864e5;
  const $ = s => document.querySelector(s), view = $('#view');
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const say = s => { $('#live').textContent = s; };
  const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };

  // ---- saving (this browser only)
  let st = { hist: {}, best: 0, sound: true, timed: true, still: false, music: false, who: '', live: null, crew: ['', ''] };
  try { Object.assign(st, JSON.parse(localStorage.getItem('mk1') || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem('mk1', JSON.stringify(st)); } catch (e) {} };
  Scene.cast(st.who);

  // ---- sound
  let ac; const beep = (notes, type = 'square') => { if (!st.sound) return; try {
    ac = ac || new AudioContext(); ac.resume(); let t = ac.currentTime + .01;
    for (const [f, d] of notes) { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(.045, t); v.gain.linearRampToValueAtTime(0, t + d); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + d); t += d * .8; }
  } catch (e) {} };
  const sfx = { bad: () => beep([[150, .09], [110, .14]]), good: i => beep([[392, .09], [494, .09], [587, .09], [784, .16], [988, .16], [1175, .3]].slice(0, i + 1)), ding: () => beep([[1319, .22], [1047, .4]], 'triangle'), out: () => beep([[220, .16], [196, .16], [165, .35]]), tick: () => beep([[880, .03]]) };

  // ---- choosing prompts
  function shuffle(a, seed) { a = a.slice(); let s = seed >>> 0; const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const rnd = () => Math.random() * 2 ** 32;
  const issue = () => today() - EPOCH;
  // spread each topic evenly through the running order, so every seven prompts are a mix
  const mix = seed => { const at = new Map(), seen = {}; shuffle(BANK, seed).forEach((p, i) => { seen[p.p] = (seen[p.p] || 0) + 1; at.set(p, (seen[p.p] - .5 + (i % 7) / 20) / BANK.filter(x => x.p === p.p).length); }); return [...at.keys()].sort((a, b) => at.get(a) - at.get(b)); };
  const byText = (qs, back) => { const l = (qs || []).map(q => BANK.find(p => p.q === q) || { q, a: ['', '', '', '', '', ''] }); return l.length === ROUNDS ? l : back; };
  const daily = n => { const per = Math.floor(BANK.length / ROUNDS), c = Math.floor(n / per), i = ((n % per) + per) % per; return mix(1960 + c * 7919).slice(i * ROUNDS, i * ROUNDS + ROUNDS); };
  let deck = []; const draw7 = () => { if (deck.length < ROUNDS) deck = mix(rnd() | 0); return deck.splice(0, ROUNDS); };

  let G = null, timer = 0, open = false; // open: a prompt is waiting for an answer, with or without a clock
  const stop = () => { clearInterval(timer); timer = 0; open = false; Music.hush(false); };
  const screen = (html, home) => { stop(); document.body.className = home ? 'home' : ''; view.innerHTML = html; $('#ui').scrollTop = 0; };
  const on = (id, f) => { const e = document.getElementById(id); if (e) e.onclick = f; };
  const score = a => a.reduce((s, x) => s + x.pts, 0);
  const streak = () => { let d = today(), n = 0; if (!st.hist[d]) d--; while (st.hist[d]) { n++; d--; } return n; };

  function home() {
    G = null; screen('', true); Scene.board(false); Scene.set(0);
    const done = st.hist[today()], mid = st.live && st.live.day === today(), s = streak();
    view.innerHTML = `<div class="plate"><h1>Madison<br>&amp; Kern</h1>
      <p class="lead">The graphic design quiz where the obvious answer keeps you in the mailroom. Go obscure and ride 70 floors above Riverside Drive.</p></div>
      <button class="go" id="b-day"><b>${done ? "See today's result" : mid ? "Finish today's pitch" : "Play today's pitch"}</b><small>${done ? score(done) + ' of 700 points' : 'No. ' + issue() + ', seven prompts, one try'}</small></button>
      <div class="modes">
        <button id="b-over"><b>Overtime</b><small>Endless practice rounds</small></button>
        <button id="b-acc"><b>Accounts</b><small>Pick a topic</small></button>
        <button id="b-party"><b>Pitch meeting</b><small>Pass around, 2 to 8 players</small></button>
        ${online ? `<button id="b-board"><b>Leaderboard</b><small id="top">${topLine()}</small></button>` : '<button id="b-how"><b>House rules</b><small>How scoring works</small></button>'}</div>
      <div class="row foot">${online ? '<button class="plain" id="b-how">House rules</button>' : ''}<button class="plain" id="b-who"${Cast.list.length ? '' : ' hidden'}>Switch character</button><button class="plain" id="b-snd">Sound ${st.sound ? 'on' : 'off'}</button><button class="plain" id="b-time">Timer ${st.timed ? 'on' : 'off'}</button>${s ? `<span>Streak: ${s} day${s > 1 ? 's' : ''}</span>` : ''}${st.best ? `<span>Best: ${st.best}</span>` : ''}</div>
      <footer class="fine">For entertainment only. An homage to <a href="https://krillion.io" rel="noopener">Krillion</a>, not affiliated with or endorsed by it. No claim is made to its name, game or copyright. <button id="b-fine">Read the full notice</button></footer>`;
    on('b-day', () => done ? results({ mode: 'daily', day: today(), set: byText(done.map(x => x.q), daily(issue())), log: done, seen: true }) : start('daily'));
    on('b-over', () => start('over')); on('b-acc', accounts); on('b-party', partySetup); on('b-how', rules); on('b-board', () => board('today'));
    on('b-who', casting); on('b-fine', notice);
    on('b-time', e => { st.timed = !st.timed; save(); e.target.textContent = 'Timer ' + (st.timed ? 'on' : 'off'); say(st.timed ? `Timer on. ${SECS} seconds for each prompt.` : 'Timer off. Take as long as you like on each prompt.'); });
    on('b-snd', e => { st.sound = !st.sound; save(); e.target.textContent = 'Sound ' + (st.sound ? 'on' : 'off'); if (st.sound) sfx.ding(); });
  }
  function notice() {
    screen(`<div class="card notice"><h2>The fine print</h2>
      <p>Madison &amp; Kern is a free game made for entertainment only. It is an homage to <a href="https://krillion.io" rel="noopener">Krillion</a>, the game that inspired it.</p>
      <p>It is not affiliated with, sponsored by or endorsed by Krillion or its makers. We claim no copyright, trademark or other right in Krillion. Those rights belong to their owners.</p>
      <p>Brands, typefaces, artworks, films and people are named only as quiz questions and answers. Their names and trademarks belong to their owners, and naming them does not suggest any connection or endorsement.</p>
      <p>The agency is made up. Answers and scores may contain mistakes and are not a reference source.</p><button id="b-home">Back to the lobby</button></div>`);
    on('b-home', home);
  }
  function casting() {
    screen(`<div class="card"><h2>Who's going up?</h2><div class="cast">${Cast.list.map((c, i) => `<button data-c="${i}" aria-pressed="${c.id === st.who}"><img src="${c.art.toDataURL()}" alt="" width="64" height="88"><b>${esc(c.name)}</b>${c.by ? `<small>by ${esc(c.by)}</small>` : ''}</button>`).join('')}</div><button id="b-home">Back to the lobby</button></div>`, true);
    view.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { st.who = Scene.cast(Cast.list[b.dataset.c].id); save(); view.querySelectorAll('[data-c]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    on('b-home', home);
  }
  function rules() {
    screen(`<div class="card"><h2>House rules</h2><p style="margin:14px 0">Seven prompts, ${SECS} seconds each. Type any answer that fits. A wrong guess costs nothing but time, so keep trying until the cigarette burns down. Small typos are forgiven. If you'd rather not race the clock, turn the timer off in the lobby. Scoring stays the same. The rarer your answer, the more points, and every 10 points is one floor.</p>
      <ul class="ladder">${TIERS.map((t, i) => `<li><span class="t${i}">${PTS[i]} pts</span><span class="t${i}">${t}</span></li>`).join('')}</ul>
      <p style="margin:14px 0 18px">Rarity is set by the house: answers were sorted by hand, not by counting what other players said. The agency is made up. The view is Windsor, Ontario, looking across the river to Detroit from Riverside Drive West.</p><button id="b-home">Back to the lobby</button></div>`);
    on('b-home', home);
  }
  function accounts() {
    screen(`<div class="card"><h2>Which account?</h2><div class="modes" style="margin-bottom:18px">${TOPICS.filter(t => t.count >= ROUNDS).map(t => `<button data-p="${esc(t.name)}"><b>${esc(t.name)}</b><small>${esc(t.about || '')}</small></button>`).join('')}</div><button id="b-home">Back to the lobby</button></div>`);
    view.querySelectorAll('[data-p]').forEach(b => b.onclick = () => start('acc', b.dataset.p)); on('b-home', home);
  }

  // ---- the seven-prompt game
  function start(mode, pack) {
    if (mode === 'daily') { const L = st.live; G = L && L.day === today() ? { mode, day: L.day, set: byText((L.qs || []).map((q, i, all) => i < L.log.length || BANK.some(p => p.q === q) ? q : (BANK.filter(p => !all.includes(p.q))[i] || BANK[i]).q), daily(issue())), log: L.log, end: L.end } : { mode, day: today(), set: daily(issue()), log: [] }; }
    else G = { mode, pack, log: [], set: mode === 'over' ? draw7() : shuffle(BANK.filter(p => p.p === pack), rnd()).slice(0, ROUNDS) };
    const go = () => { Scene.board(true); Scene.set(score(G.log) / 10); sfx.ding(); ask(); };
    G.log.length || G.end ? go() : walkIn(go); // a daily game already under way goes straight back to its prompt
  }
  // no clock runs during the walk. The answer box is focused now so phones keep the keyboard up for the first prompt
  function walkIn(go) {
    const mine = G; sfx.tick();
    screen(`<div class="card"><h2 class="q">Heading in</h2><p style="margin-bottom:16px">Your first prompt is waiting upstairs.</p><form id="f"><input id="early" aria-label="Your answer. The first prompt is on its way" placeholder="Your answer" autocomplete="off" spellcheck="false"><button type="submit">Skip the walk</button></form></div>`, true);
    $('#early').focus({ preventScroll: true }); $('#f').onsubmit = e => { e.preventDefault(); Scene.arrive(); };
    Scene.walk(() => { if (G === mine) go(); });
  }
  const keep = () => { if (G.mode === 'daily') { st.live = { day: G.day, qs: G.set.map(p => p.q), log: G.log, end: G.end }; save(); } };
  const lights = n => `<div class="lights" aria-hidden="true">${G.set.map((_, i) => `<i class="${i === n ? 'now' : ''}" ${G.log[i] ? `style="background:${TILE[G.log[i].tier] || '#17111c'}"` : ''}></i>`).join('')}</div>`;
  const bar = n => `<div class="bar"><span class="px">Floor ${Math.floor(score(G.log) / 10)}</span><span><span class="wide">Prompt </span>${n + 1} of ${ROUNDS}</span><button class="plain" id="b-quit">Leave</button></div>`;

  function ask() {
    const n = G.log.length; if (n >= ROUNDS) return results(G); const p = G.set[n];
    screen(`<div class="card">${bar(n)}${lights(n)}<h2 class="q" id="q">${esc(p.q)}</h2>
      ${st.timed ? '<div class="cig" id="cig"><div class="filter"></div><div class="paper" id="paper"></div><div class="ember"></div><span class="px secs" id="secs"></span></div>' : '<p style="margin-bottom:14px">No time limit. Take as long as you like.</p>'}
      <form id="f"><input id="ans" aria-labelledby="q" placeholder="Your answer" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go"><button>Pitch</button></form>
      <div class="bar" style="margin:12px 0 0"><p class="msg" id="msg" role="status" style="margin:0"></p><button class="plain" id="b-pass">Pass</button></div></div>`);
    open = true; Music.hush(true); G.end = st.timed ? G.end || Date.now() + SECS * 1000 : 0; keep();
    let shown = -1; const paint = () => { const ms = G.end - Date.now(), s = Math.max(0, Math.ceil(ms / 1000)); $('#paper').style.width = `calc((100% - 130px) * ${Math.max(0, ms / SECS / 1000)})`;
      if (s !== shown) { shown = s; $('#secs').textContent = s; $('#cig').classList.toggle('hot', s <= 5); if (s <= 5 && s) sfx.tick(); } if (ms <= 0) done(null); };
    if (st.timed) timer = setInterval(paint, 100); $('#ans').focus({ preventScroll: true });
    $('#f').onsubmit = e => { e.preventDefault(); const i = $('#ans'), v = i.value.trim(); if (!v || !open) return; const hit = find(p, v); if (hit) return done(hit);
      sfx.bad(); $('#msg').textContent = `"${v.slice(0, 30)}" isn't in our files. Try another.`; i.select(); i.classList.remove('shake'); void i.offsetWidth; i.classList.add('shake'); };
    on('b-pass', () => done(null)); on('b-quit', home); if (st.timed) paint();
  }
  function done(hit) {
    if (!open) return; stop(); const n = G.log.length, p = G.set[n];
    G.log.push(hit ? { q: p.q, a: hit.name, tier: hit.tier, pts: PTS[hit.tier] } : { q: p.q, a: '', tier: -1, pts: 0 }); G.end = 0;
    if (G.mode === 'daily' && G.log.length === ROUNDS) { st.hist[G.day] = G.log; st.live = null; st.best = Math.max(st.best, score(G.log)); save(); sync(); } else keep();
    const floors = score(G.log) / 10; if (hit) { sfx.good(hit.tier); Scene.to(floors, sfx.ding); } else sfx.out();
    const top = [5, 4, 3].map(t => { const o = p.a[t].split(',').map(x => x.split('=')[0]).filter(x => !hit || x !== hit.name); return [o[Math.random() * o.length | 0], t]; }).filter(x => x[0]);
    const line = hit ? `${hit.name}: ${TIERS[hit.tier]}, ${PTS[hit.tier]} points` : 'No sale. 0 points';
    screen(`<div class="card">${bar(n)}${lights(-1)}<p>${esc(p.q)}</p>
      <p class="big" style="margin:8px 0 10px">${hit ? esc(hit.name) : 'You had nothing in the folder'}</p>
      <div class="px stamp ${hit ? 't' + hit.tier : 'tx'}">${hit ? `${TIERS[hit.tier]} +${PTS[hit.tier]}` : 'No sale +0'}</div>
      <div class="alts"><p>You could have pitched</p><ul>${top.map(([x, t]) => `<li class="t${t}"><span>${esc(x)}</span><span>${PTS[t]}</span></li>`).join('')}</ul></div>
      <button class="go" id="b-next">${n + 1 < ROUNDS ? 'Next prompt' : 'See the results'}</button></div>`);
    say(line); on('b-quit', home); on('b-next', ask); $('#b-next').focus({ preventScroll: true });
  }
  function results(R) {
    G = R; const total = score(R.log), rank = RANKS.find(r => total >= r[0])[1], no = R.day ? R.day - EPOCH : 0; Scene.board(true); if (R.seen) Scene.set(total / 10);
    const share = `Madison & Kern${no ? ' No. ' + no : ''}\nFloor ${Math.floor(total / 10)} of 70, ${total} points\n${R.log.map(x => SQ[x.tier] || '⬛').join('')}\n${rank}`;
    screen(`<div class="card"><h2>Floor ${Math.floor(total / 10)} of 70</h2><p class="big" style="margin:8px 0">${rank}</p><p>${total} of 700 points${no && streak() ? `. Streak: ${streak()} day${streak() > 1 ? 's' : ''}` : ''}</p>
      <ul class="res">${R.log.map((x, i) => `<li><span>${esc(R.set[i].q)}</span><b>${x.a ? esc(x.a) : 'No answer'}</b><b class="${x.tier < 0 ? 'tx' : 't' + x.tier}">${x.pts}</b></li>`).join('')}</ul>
      <div class="row"><button class="go" id="b-copy">Copy result</button>${no ? '' : '<button id="b-again">Play again</button>'}<button id="b-home">Back to the lobby</button></div>
      ${no && online ? '<div class="stand"><p id="stand"></p><button id="b-board">Leaderboard</button></div>' : ''}
      ${no ? '<p id="next" style="margin-top:16px"></p>' : ''}</div>`);
    if (!R.seen && total >= 420) sfx.good(5);
    if (no) standing(); on('b-board', () => board('today'));
    on('b-home', home); on('b-again', () => start(R.mode, R.pack));
    on('b-copy', e => { const b = e.target; Promise.resolve().then(() => navigator.clipboard.writeText(share)).then(() => b.textContent = 'Copied', () => { if ($('#share')) return; const t = document.createElement('textarea'); t.id = 'share'; t.readOnly = true; t.value = share; t.rows = 4; t.setAttribute('aria-label', 'Your result, ready to copy'); t.style.cssText = 'width:100%;font:inherit;margin-top:14px'; b.parentNode.after(t); t.select(); }); });
    if (no) { const f = () => { const d = new Date(), m = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1), s = (m - d) / 1000 | 0; $('#next').textContent = `Next pitch in ${s / 3600 | 0}h ${String(s / 60 % 60 | 0).padStart(2, '0')}m`; }; f(); timer = setInterval(f, 15000); }
  }

  // ---- leaderboard
  const codes = () => Object.fromEntries(Object.entries(st.hist).map(([d, l]) => [d, l.map(x => x.tier < 0 ? 'x' : x.tier).join('')]));
  const sync = () => { if (st.tag && Board.canPost) Board.post(st.tag, codes()).catch(() => {}); };
  const topLine = () => { const l = Board.list('today', today())[0]; return l ? `${esc(l.tag)} leads today, ${l.score}` : "See who's on top"; };
  const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  function standing() { const e = $('#stand'); if (!e) return; const l = Board.list('today', today()), m = l.find(x => x.me);
    e.textContent = m ? (l.length > 1 ? `You're ${ord(m.rank)} of ${l.length} today` : "You're first on the board today") : Board.canPost && !st.tag ? 'Sign the board to post your score' : l.length ? `${l.length} on the board today` : ''; }
  let tab = 'today';
  function board(k) {
    tab = k; Scene.board(false); Scene.set(0);
    screen(`<div class="card"><h2>Leaderboard</h2><div class="tabs">${[['today', 'Today'], ['week', 'Last 7 days'], ['best', 'Best pitch']].map(([id, t]) => `<button data-t="${id}" aria-pressed="${id === k}">${t}</button>`).join('')}</div>
      <ol class="board" id="rows"></ol><div id="sign"></div><div class="row"><button id="b-home">Back to the lobby</button></div></div>`);
    view.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; view.querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', x === b)); rows(); });
    on('b-home', home); rows(); sign();
  }
  function rows() {
    const e = $('#rows'); if (!e) return; const l = Board.list(tab, today()), S = Board.state, show = l.slice(0, 20), m = l.find(x => x.me); if (m && !show.includes(m)) show.push(m);
    const empty = { loading: 'Fetching the board', slow: "Can't reach the board yet. Still trying.", none: "The board isn't available here. Open the game on claude.ai while signed in.", lost: 'Lost the connection. Reload the page to see the board.', ready: tab === 'today' ? "Nobody has pitched yet today. It's all yours." : 'No scores yet.' }[S];
    e.innerHTML = (l.length && (S === 'slow' || S === 'lost') ? '<li class="none">These scores may be out of date.</li>' : '') + (show.map(x => `<li class="${x.me ? 'me' : ''}"><span class="px">${x.rank}</span><span class="px">${esc(x.tag)}</span><span class="tiles">${x.code ? [...x.code].map(c => `<i style="background:${TILE[c] || '#17111c'}"></i>`).join('') : `${x.n} pitch${x.n > 1 ? 'es' : ''}`}</span><span class="px">${x.score}</span></li>`).join('') || `<li class="none">${empty}</li>`);
  }
  let signed = '';
  function sign(force) {
    const e = $('#sign'); if (!e) return; const mode = Board.readonly ? 'ro' : !Board.canPost ? '' : st.tag && !force ? 'in' : 'form'; if (!force && e.dataset.m === mode && signed === st.tag) return;
    e.dataset.m = mode; signed = st.tag;
    if (mode === 'ro') e.innerHTML = '<p>You can watch the board but not post to it. Ask the owner for Contributor access.</p>';
    else if (mode === 'in') { e.innerHTML = `<div class="row"><span>You're signed in as ${esc(st.tag)}.</span><button class="plain" id="b-tag">Change initials</button><button class="plain" id="b-off">Take me off</button></div><p class="msg" id="smsg" role="status"></p>`;
      on('b-tag', () => sign(true)); on('b-off', async () => { $('#b-off').disabled = true; try { await Board.leave(); st.tag = ''; save(); sign(); } catch (x) { $('#b-off').disabled = false; $('#smsg').textContent = "That didn't go through. Try again."; } }); }
    else if (mode === 'form') { e.innerHTML = `<form id="sf"><input id="tag" maxlength="3" aria-label="Your initials" placeholder="ABC" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(st.tag || '')}"><button>Sign the board</button></form><p class="msg" id="smsg" role="status">Everyone who can open this game will see your initials and daily scores, never your answers.</p>`;
      $('#sf').onsubmit = async ev => { ev.preventDefault(); const t = Board.cleanTag($('#tag').value), b = $('#sf button'); if (!t) { $('#smsg').textContent = 'Use one to three letters or numbers.'; return; } b.disabled = true;
        try { await Board.post(t, codes()); st.tag = t; save(); sfx.ding(); sign(); rows(); } catch (x) { if (Board.readonly) return sign(); b.disabled = false; $('#smsg').textContent = x && x.code === 'quota_exceeded' ? 'The board is full. Ask the owner to clear some space.' : "That didn't go through. Try again."; } }; }
    else e.innerHTML = '';
  }
  let synced = false;
  function boardChanged() {
    if (Board.state === 'ready' && !synced) { synced = true; const m = Board.mine(); if (m && !st.tag && m.tag !== '???') { st.tag = m.tag; save(); } sync(); }
    rows(); sign(); standing(); const t = $('#top'); if (t) t.innerHTML = topLine();
  }

  // ---- pitch meeting: hot potato on one device
  function partySetup() {
    const names = st.crew.slice(); const paint = () => {
      screen(`<div class="card"><h2>Pitch meeting</h2><p style="margin:14px 0">${st.timed ? 'One device, one burning cigar, nobody knows how long. Give an answer nobody has used, then pass it left. Whoever is holding it when it goes out gets a strike.' : 'One device, no clock. Give an answer nobody has used, then pass it left. The first player to give up gets a strike.'} Three strikes and you're fired.</p>
        <div class="names">${names.map((n, i) => `<input id="n${i}" maxlength="14" placeholder="Player ${i + 1}" aria-label="Player ${i + 1}" value="${esc(n)}">`).join('')}</div>
        <div class="row">${names.length < 8 ? '<button id="b-add">Add player</button>' : ''}${names.length > 2 ? '<button id="b-rem">Remove last</button>' : ''}</div>
        <div class="row" style="margin-top:16px"><button class="go" id="b-go">Start the meeting</button><button id="b-home">Back to the lobby</button></div></div>`);
      const grab = () => names.forEach((_, i) => names[i] = $('#n' + i).value.trim());
      on('b-add', () => { grab(); names.push(''); paint(); $('#n' + (names.length - 1)).focus(); }); on('b-rem', () => { grab(); names.pop(); paint(); }); on('b-home', home);
      on('b-go', () => { grab(); st.crew = names.slice(); save(); G = { crew: names.map((n, i) => ({ n: n || 'Player ' + (i + 1), x: 0 })), at: 0, deck: shuffle(BANK, rnd()) }; walkIn(() => { Scene.board(true); Scene.set(12); ready(); }); }); };
    paint();
  }
  const crew = () => `<div class="crew">${G.crew.map((c, i) => `<span class="${c.x > 2 ? 'out' : i === G.at ? 'on' : ''}">${esc(c.n)} ${c.x > 2 ? 'fired' : 'x'.repeat(c.x)}</span>`).join('')}</div>`;
  const pass = () => { do G.at = (G.at + 1) % G.crew.length; while (G.crew[G.at].x > 2); };
  function ready() {
    screen(`<div class="card"><h2>${esc(G.crew[G.at].n)} starts</h2><p style="margin:14px 0 18px">Everyone lean in. The prompt appears when you light up.</p><div class="row"><button class="go" id="b-go">Light it</button><button id="b-home">Leave</button></div>${crew()}</div>`);
    on('b-go', hot); on('b-home', home); $('#b-go').focus({ preventScroll: true });
  }
  function hot() {
    if (!G.deck.length) G.deck = shuffle(BANK, rnd()); const p = G.deck.pop(), used = new Set(), end = Date.now() + 20000 + Math.random() * 28000;
    screen(`<div class="card"><h2 class="q" id="q">${esc(p.q)}</h2><p class="big" id="turn" style="margin-bottom:12px"></p>
      <form id="f"><input id="ans" aria-labelledby="q" placeholder="Your answer" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><button>Pass it</button></form>${st.timed ? '' : '<button class="plain" id="b-out" style="margin-top:12px">I give up</button>'}<p class="msg" id="msg" role="status"></p><p class="used" id="used"></p><div id="crew"></div></div>`);
    const paint = () => { $('#turn').textContent = G.crew[G.at].n + ' has it'; $('#crew').innerHTML = crew(); }; paint(); $('#ans').focus({ preventScroll: true });
    open = true; Music.hush(true); on('b-out', () => open && boom()); let beat = 0; if (st.timed) timer = setInterval(() => { if (Date.now() >= end) return boom(p); if (++beat % 10 === 0) sfx.tick(); }, 100);
    $('#f').onsubmit = e => { e.preventDefault(); const i = $('#ans'), v = i.value.trim(); if (!v || !open) return; const h = find(p, v);
      if (!h || used.has(h.name)) { sfx.bad(); $('#msg').textContent = h ? `${h.name} is taken. Try another.` : "That isn't in our files. Try another."; i.select(); return; }
      used.add(h.name); sfx.good(1); $('#msg').textContent = ''; $('#used').textContent = 'Used: ' + [...used].reverse().join(', '); i.value = ''; pass(); paint(); };
  }
  function boom() {
    stop(); sfx.out(); const c = G.crew[G.at]; c.x++; const left = G.crew.filter(x => x.x < 3), over = left.length === 1; if (c.x > 2) pass();
    screen(`<div class="card"><div class="px stamp t5">${c.x > 2 ? 'Fired' : 'Strike ' + c.x}</div><p class="big" style="margin-bottom:14px">${esc(c.n)} got burned</p>${over ? `<h2 style="margin-bottom:18px">${esc(left[0].n)} wins the account</h2>` : ''}<div class="row"><button class="go" id="b-go">${over ? 'New meeting' : 'Next round'}</button><button id="b-home">Leave</button></div>${crew()}</div>`);
    on('b-go', over ? partySetup : ready); on('b-home', home); if (over) Scene.to(70, sfx.ding);
    // a beat before Enter works, so nobody types through the result
    const b = $('#b-go'); b.disabled = true; setTimeout(() => { b.disabled = false; b.isConnected && b.focus({ preventScroll: true }); }, 900);
  }
  // stops everything that moves in the scene; hidden when the device already asks for less motion
  { const b = $('#b-motion'), paint = () => { b.textContent = st.still ? 'Play scene' : 'Pause scene'; Scene.pause(st.still); };
    b.onclick = () => { st.still = !st.still; save(); paint(); }; paint(); }
  // music is off until someone asks for it. On a return visit it waits for the first tap or key, as browsers require
  { const b = $('#b-music'), paint = () => { b.textContent = 'Music ' + (st.music ? 'on' : 'off'); };
    const play = () => Music.on().catch(() => { Music.off(); st.music = false; save(); paint(); say("The music didn't load."); });
    b.onclick = () => { st.music = !st.music; save(); paint(); st.music ? play() : Music.off(); }; paint();
    const first = e => { removeEventListener('pointerup', first, true); removeEventListener('keydown', first, true); if (st.music && e.target !== b) play(); };
    addEventListener('pointerup', first, true); addEventListener('keydown', first, true); }
  globalThis.MK = { find, daily, norm };
  view.innerHTML = '<div class="plate"><h1>Madison<br>&amp; Kern</h1><p class="lead">Unlocking the filing cabinets.</p></div>';
  // the game still runs if no character can be read; the tower is just empty
  const meet = Cast.load().catch(() => {}).then(() => { Scene.people(Cast.list); const old = { man: 'art-director.svg', woman: 'copywriter.svg' }[st.who] || st.who; st.who = (Cast.list.find(c => c.id === old) || Cast.list[0] || { id: '' }).id; Scene.cast(st.who); });
  Promise.all([loadBank(), meet]).then(() => { home(); if (online) Board.init(boardChanged); }, () => {
    view.innerHTML = `<div class="plate"><h1>Madison<br>&amp; Kern</h1><p class="lead">${location.protocol === 'file:' ? "The questions can't load when the page is opened straight from a folder. Open it from its web address instead; README.md explains how." : "The questions didn't load. Check your connection and reload the page."}</p></div>`; });
}
