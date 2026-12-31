// The sky follows the player's clock (24-hour time). Change these hours to suit. Add ?sky=day, ?sky=evening or ?sky=night to the address to preview one.
const SKY_HOURS = { day: 7, evening: 17, night: 20 };

// Pixel-art tower on the Windsor, Ontario riverfront, looking across to Detroit. Scene.alt is the floor the elevator is at (0-70); Scene.to(floor) rides there.
const Scene = (() => {
  const cv = document.getElementById('scene'), g = cv.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); let paused = false;
  const still = { get matches() { return paused || calm.matches; } }; // the device's setting, or the Pause scene button
  const FH = 30, C = {k:'#17111c',c:'#f8e9c6',r:'#b92c1a',g:'#e9aa35',t:'#1d6a68',w:'#6d3b22',s:'#eab48a',d:'#c98a62',W:'#ffffff',n:'#33405e',b:'#a9b8a8',o:'#dd6a2b',h:'#3a2030',y:'#f3c64f',e:'#7a7f86',q:'#54201a'};
  const SP = {
    car: ['..........kkkkkkkkk...........','.........kbbbbkbbbbk..........','........kbbbbbkbbbbbk.........','k..kkkkktttttttttttttkkkkkkkk.','ktkttttttttttttttttttttttttttk','kttttttttttttkttttttttttttttWk','krcccccccccccccccccccccccccccy','kttttttttttttktttttttttttttttk','kkkkeeekkkkkkkkkkkkkkkeeekkkkk','...keWek.............keWek....','....kkk...............kkk.....'],
    goose: ['.........kkk...','........kkkkk..','........kWWkooo','........kWWk...','........kkk....','........kkk....','........kkk....','..ddddddkkk....','kddwddwddccc...','kkdddwddddcc...','.kddddddddcc...','..WWddddccc....','.....o..o......','.....o..o......','....oo.oo......']
  };
  let W, H, S, small, alt = 0, from = 0, goal = 0, t0 = 0, dur = 0, who = '', people = [], riding = false, puff = 0, last = 0, landed = null, drawT = 0, stroll = null;
  const hash = (a, b = 0) => { let x = Math.imul(a + 71, 374761393) ^ Math.imul(b + 13, 668265263); x = Math.imul(x ^ x >>> 13, 1274126177); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const spr = (a, x, y) => a.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') R(x + i, y + j, 1, 1, C[r[i]]); });
  // characters are 16x22 canvases made by cast.js; y is the floor they stand on
  const person = (c, x, y) => { if (c) g.drawImage(c.art, Math.round(x), Math.round(y) - 22); };
  // one still drawing walks by lifting the left and right halves of its legs (rows 18 to 22) in turn
  const stepping = (c, x, y, step) => { x = Math.round(x); y = Math.round(y) - 22;
    g.drawImage(c.art, 0, 0, 16, 17, x, y - (step % 4 < 2 ? 0 : 1), 16, 17); g.drawImage(c.art, 0, 17, 8, 5, x, y + 17 - (step % 4 === 1 ? 1 : 0) - (step % 4 === 2 ? 1 : 0), 8, 5); g.drawImage(c.art, 8, 17, 8, 5, x + 8, y + 17 - (step % 4 === 3 ? 1 : 0) - (step % 4 === 0 ? 1 : 0), 8, 5); };
  const anyone = v => people[v * people.length | 0], me = () => people.find(c => c.id === who) || people[0];
  const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
  // mute (0 to 1) greys the view behind the building, and veil (0 to 1) washes it with the haze colour, so the building stands forward
  // each list runs from the horizon up; step is how fast it changes up the screen, climb how far it moves by floor 70
  const SKY = {
    day: { c: ['#b9e2e6', '#93d0e0', '#6dbad8', '#4aa0cb', '#3585b8', '#2a6ea3'], step: .4, climb: 2.4, haze: '#e4eef0', veil: .3, mute: .45 },
    evening: { c: ['#c8321f', '#b02a26', '#7c2136', '#46193b', '#21142f', '#17111c'], step: .1, climb: 4.2, haze: '#d8a08c', veil: .2, mute: .5 },
    night: { c: ['#34305f', '#292650', '#1f1d40', '#171632', '#100f25', '#0b0a1a'], step: .3, climb: 2.8, haze: '#7c80a4', veil: .2, mute: .5 }
  };
  const asked = new URLSearchParams(location.search).get('sky');
  const clock = () => { if (Object.hasOwn(SKY, asked || '')) return asked; const h = new Date().getHours(); return h >= SKY_HOURS.night || h < SKY_HOURS.day ? 'night' : h >= SKY_HOURS.evening ? 'evening' : 'day'; };
  let time = 'evening';
  const sky = v => { const c = SKY[time].c; v = Math.max(0, Math.min(4.99, v)); const i = v | 0; return mix(c[i], c[i + 1], v - i); };
  // a scenery colour: its daytime version, or evening fading to night by n
  const tone = (day, evening, night, n) => time === 'day' ? day : mix(evening, night, n);

  function size() {
    const r = cv.getBoundingClientRect(); small = innerWidth <= 700;
    S = small ? 3 : Math.max(2, Math.round(Math.min(r.height / 230, r.width / 330)));
    W = cv.width = Math.ceil(r.width / S); H = cv.height = Math.ceil(r.height / S); draw(performance.now());
  }
  function office(x, y, w, n, k) {
    const v = hash(n, k), wall = v < .16 ? '#2a1d30' : [C.t, C.g, C.o, '#8c4a2a', '#d9c79c'][hash(n, k + 9) * 5 | 0], f = y + FH - 4;
    R(x, y, w, FH - 4, wall); if (v < .16) { R(x + w / 2 - 6, y + 5, 12, 10, '#3b2a40'); return; }
    R(x, y, w, 2, 'rgba(23,17,28,.35)');
    const m = hash(n, k + 21) * 6 | 0;
    if (m === 0) { person(anyone(hash(n, k + 4)), x + 3, f); R(x + 19, f - 9, 17, 2, C.k); R(x + 21, f - 7, 2, 7, C.k); R(x + 32, f - 7, 2, 7, C.k); R(x + 23, f - 14, 7, 5, C.b); R(x + 24, f - 16, 5, 2, C.W); }
    if (m === 1) { R(x + 7, y + 5, 11, 14, C.k); R(x + 8, y + 6, 9, 12, C.c); R(x + 10, y + 8, 5, 5, C.r); R(x + 10, y + 14, 5, 1, C.k); R(x + 23, y + 5, 11, 14, C.k); R(x + 24, y + 6, 9, 12, C.g); R(x + 24, y + 12, 9, 3, C.k); }
    if (m === 2) { for (let i = 0; i < 12; i++) R(x + 5 + i, f - 9 - i * .7, 2, 2, C.w); R(x + 7, f - 8, 1, 8, C.k); R(x + 15, f - 13, 1, 13, C.k); person(anyone(hash(n, k + 5)), x + 18, f); }
    if (m === 3) { R(x + 5, f - 8, 24, 5, C.r); R(x + 5, f - 12, 24, 4, '#8e2015'); R(x + 6, f - 3, 2, 3, C.k); R(x + 26, f - 3, 2, 3, C.k); R(x + 33, f - 5, 5, 5, C.k); R(x + 35, f - 13, 1, 8, '#2f5a36'); R(x + 32, f - 14, 3, 4, '#2f5a36'); R(x + 36, f - 15, 3, 5, '#2f5a36'); }
    if (m === 4) { R(x + 8, f - 10, 24, 2, C.k); R(x + 10, f - 8, 1, 8, C.k); R(x + 29, f - 8, 1, 8, C.k); R(x + 12, f - 15, 4, 5, '#b9571a'); R(x + 13, f - 17, 2, 2, C.c); R(x + 19, f - 14, 3, 4, C.W); R(x + 25, f - 16, 3, 6, '#2f5a36'); R(x + 17, y + 3, 8, 6, C.c); R(x + 20, y + 4, 1, 3, C.k); }
    if (m === 5) { const a = hash(n, k + 6) * people.length | 0; R(x + 15, y + 4, 8, 3, C.c); person(people[a], x + 1, f); person(people[(a + 1) % people.length], x + 21, f); }
  }
  function draw(t) {
    drawT = t; time = clock();
    const cam = alt * FH, up = Math.min(1, alt / 5), curb = H * (small ? .9 : .87), shift = H * (small ? .22 : .3) * up, ground = Math.round(curb - shift);
    // floor L sits on the roof of the Centre, POD pixels above the street
    const POD = 57, base = Math.round(Math.max(FH + 1, curb - POD) * (1 - up) + (curb - shift) * up);
    const Y = wy => Math.round(base - wy + cam);
    for (let i = 0; i < 7; i++) R(0, i * H / 7, W, H / 7 + 1, sky(alt / 70 * SKY[time].climb + (6 - i) * SKY[time].step));
    const day = time === 'day', dark = time === 'night', stars = day ? 0 : dark ? 1 : (alt - 22) / 40;
    for (let i = 0; i < 60; i++) if (hash(i, 5) < stars) R(hash(i, 1) * W, hash(i, 2) * H * .8, 1, 1, hash(i, (t / 600 | 0) % 9) > .15 ? C.c : C.g);
    const rw = small ? 40 : 42, rooms = small ? 1 : Math.max(1, Math.min(2, ((W * .4 - 30) / (rw + 3)) | 0)), tw = 30 + rooms * (rw + 3) + 3, tx = Math.round(small ? W - tw - 3 : W - tw - W * .04), sh = 26;
    const k = small ? .5 : Math.min(1.1, H / 260), shore = Math.round(ground - (small ? 15 : 34) + cam * (small ? .02 : .055)), rx = small ? tx * .66 : (W * .49 + tx) / 2, night = dark ? 1 : Math.min(1, alt / 40), moon = dark || !day && alt > 38;
    const sr = small ? 13 : 30, sunY = shore - (small ? 34 : 128) * k * (small ? 2 : 1) + alt * (small ? 1.6 : 4); // in the evening the sun sets as you ride up
    if (day) { disc(small ? rx - 12 : rx - 26, H * .17 + alt * .2, small ? 8 : 18, '#ffe08a'); clouds(t); } else if (!dark) disc(small ? rx - 12 : rx - 26, sunY, sr, C.g);
    if (moon) disc(W * (small ? .12 : .56), H * .15 - (dark ? 0 : (70 - alt) * 3), small ? 6 : 12, C.c);
    geese(t); detroit(shore, k, rx, night); if (!small) bridge(shore, k, night); river(shore, k, rx, sr, night, t, moon);
    const S0 = SKY[time]; g.globalCompositeOperation = 'saturation'; g.globalAlpha = S0.mute; R(0, 0, W, H, '#808080'); g.globalCompositeOperation = 'source-over'; g.globalAlpha = S0.veil * (time === 'evening' ? 1 - night * .5 : 1); R(0, 0, W, H, S0.haze); g.globalAlpha = 1;
    // tower
    const f0 = Math.max(0, Math.floor((cam + base - H) / FH) - 1), f1 = Math.min(70, Math.ceil((cam + base) / FH) + 1);
    R(tx - 7, Y(71 * FH) + 4, 4, 71 * FH + POD, 'rgba(23,17,28,.35)'); R(tx - 3, Y(71 * FH), tw + 6, 71 * FH + POD, C.k);
    g.font = '8px "Press Start 2P"'; g.textBaseline = 'top'; g.textAlign = 'center';
    for (let f = f0; f <= f1; f++) {
      const y = Y((f + 1) * FH); R(tx, y + 2, sh, FH - 2, '#2a1d30'); R(tx + 2, y + 2, 1, FH - 2, '#4a3350'); R(tx + sh - 3, y + 2, 1, FH - 2, '#4a3350');
      g.fillStyle = '#c4a692'; g.fillText(f || 'L', tx + sh / 2 + 1, y + 13);
      for (let k = 0; k < rooms; k++) { const x = tx + sh + 3 + k * (rw + 3); office(x, y + 2, rw, f, k); }
      R(tx - 3, y, tw + 6, 2, f % 10 ? '#4a3350' : C.g);
    }
    // the Centre for the Arts at street level, and the tower roof
    const gy = Y(-POD), wing = sh + (small ? 30 : 67); if (gy - 100 < H) centre(tx, sh, tw, wing, gy, night, t);
    const ry = Y(71 * FH); if (ry > -60) { R(tx + 6, ry - 10, tw - 12, 10, C.k); const on = still.matches || (t / 700 | 0) % 6; R(tx + tw / 2 - 20, ry - 27, 40, 17, C.k); ['K', '&', 'M'].forEach((c, i) => { g.fillStyle = on || i ? '#ff6a4a' : '#5a2350'; g.fillText(c, tx + tw / 2 + 12 - i * 12, ry - 24); }); R(tx + tw / 2 - 18, ry - 14, 36, 2, C.g); }
    // elevator
    if (riding || alt > 0) { const y = base - FH; R(tx + sh / 2, 0, 1, Math.max(0, y + 2), '#a38a6a'); R(tx + 1, y + 2, sh - 2, FH - 3, C.g); R(tx + 3, y + 4, sh - 6, FH - 8, C.c); R(tx + 3, y + 4, sh - 6, 2, '#fff6de'); person(me(), tx + 5, base - 4); }
    // street
    if (gy < H) { const rail = tx + sh - 1 - wing; for (let x = 0; x < rail; x += 9) R(x, gy - 9, 1, 9, C.k); R(0, gy - 10, rail, 1, C.k); R(0, gy - 6, rail, 1, C.k); R(0, gy, W, H - gy, '#2f2434'); R(0, gy, W, 3, C.b); R(0, gy + 3, W, 1, C.k); for (let x = 4; x < W; x += 22) R(x, gy + 15, 11, 2, C.c);
      const lx = tx - 34; R(lx, gy - 40, 2, 40, C.k); R(lx - 6, gy - 41, 10, 2, C.k); R(lx - 8, gy - 39, 5, 3, C.y);
      if (!riding && !alt) { const c = me(), start = tx - 20, dw = small ? 22 : 26, door = Math.round(small ? tx + sh + (tw - sh + 2) / 2 : tx + sh + 86) - dw / 2;
        if (tx > 90) spr(SP.goose, tx - 58 + (still.matches ? 0 : (t / 900 | 0) % 2), gy - 14);
        let mx = start, inside = false, step = -1;
        if (stroll && c) { const end = door + dw / 2 - 5, walk = (end - start) * 13, ms = Math.max(0, t - stroll.t0), enter = ms - walk; mx = start + (end - start) * Math.min(1, ms / walk); step = ms / 110 | 0; inside = enter > 0;
          const open = Math.min(1, Math.max(0, (ms - walk + 350) / 250)) * (1 - Math.min(1, Math.max(0, (enter - 260) / 260))), leaf = Math.round(dw / 2 * (1 - open));
          R(door, gy - 17, dw, 17, '#c98a4a'); R(door, gy - 17, dw, 3, '#ffdf8a'); if (inside && enter < 520) { g.imageSmoothingEnabled = false; g.drawImage(c.art, 0, 0, 16, 22, Math.round(door + dw / 2 - 6), gy - 17, 12, 17); }
          for (const x of [door, door + dw - leaf]) if (leaf) { R(x, gy - 17, leaf, 17, C.g); if (leaf > 5) R(x + 2, gy - 14, leaf - 4, 12, C.c); } R(door - 1, gy - 18, dw + 2, 1, C.k); if (!open) R(door + dw / 2 - 1, gy - 17, 2, 17, C.k);
          if (enter > 620) { const done = stroll.cb; stroll = null; riding = true; setTimeout(done); } }
        if (c && !inside) { const bag = Math.round(mx) - 2 + c.hand, bob = step > 0 && step % 4 > 1 ? 1 : 0; R(mx - 1, gy - 1, 14, 1, C.k); step < 0 ? person(c, mx - 3, gy) : stepping(c, mx - 3, gy, step); R(bag, gy - 9 - bob, 7, 5, C.w); R(bag + 2, gy - 10 - bob, 3, 1, C.k); } }
      const cx = still.matches ? W * .3 : (t / 28) % (W + 260) - 40; spr(SP.car, Math.round(cx), gy + 5); }
  }
  // ---- the view from Riverside Drive: Detroit, the Ambassador Bridge, the river
  function detroit(y, k, rx, n) {
    const far = tone('#86b9cb', '#96271f', '#2b1a3a', n), mid = tone('#416f8d', '#6f1a22', '#22152f', n), lite = tone('#75a5bb', '#a8362a', '#4a3158', n), win = tone('#a5d0da', C.g, C.g, n);
    const B = (x, w, h, c, up = 0) => R(x - w * k / 2, y - (h + up) * k, w * k, h * k + 1, c); // centred block
    const lit = (x, w, h, sd, gap = 6) => { for (let a = 5; a < h - 4; a += gap) for (let b = 2; b < w - 2; b += 4) if (hash(a * 7 + sd, b) > .74 - n * .12) R(x + (b - w / 2) * k, y - (h - a) * k, 1, k > .8 ? 2 : 1, win); };
    let x = -6, i = 0; while (x < W + 10) { const w = 10 + hash(i, 3) * 18, h = 16 + hash(i, 4) * 34; R(x, y - h * k, w * k + 1, h * k + 1, far); x += w * k + hash(i, 6) * 3; i++; }
    const at = d => rx - d * k; let p;
    p = at(52); B(p, 24, 84, mid); B(p, 18, 92, mid); for (const s of [-6, 6]) { B(p + s * k, 9, 5, mid, 92); B(p + s * k, 5, 5, mid, 97); B(p + s * k, 1, 9, mid, 102); } lit(p, 22, 84, 1); // One Detroit Center
    p = at(80); B(p, 26, 62, mid); B(p, 20, 76, mid); B(p, 13, 88, mid); B(p, 6, 94, mid); B(p, 1, 9, mid, 94); disc(p, y - 105 * k, small ? 1 : 3, hash(1, (still.matches ? 0 : drawT / 900 | 0) % 2) > .5 ? C.r : C.o); lit(p, 18, 76, 2); // Penobscot Building
    p = at(108); B(p, 24, 58, mid); B(p - 5 * k, 13, 78, mid); B(p - 5 * k, 8, 82, mid); lit(p, 20, 58, 3); // Guardian Building
    p = at(132); B(p, 13, 100, mid); lit(p, 11, 100, 4); p = at(156); B(p, 16, 66, mid); B(p, 12, 74, '#1d6a68'); lit(p, 14, 64, 5); // Hudson's site tower, Book Tower
    p = at(-34); B(p, 20, 44, mid); lit(p, 18, 44, 6);
    // Renaissance Center: four round towers around a taller one
    const tube = (o, w, h, sd) => { const c = rx + o * k; B(c, w, h, mid); B(c, w - 2, 2, lite, h - 4); R(c - w * k / 2, y - h * k, Math.max(1, 2 * k), h * k, lite); for (let b = 4; b < w - 1; b += 3) if (k > .8) R(c + (b - w / 2) * k, y - (h - 6) * k, 1, (h - 14) * k, mix(mid, '#17111c', time === 'day' ? .18 : .35)); lit(c, w, h, sd, 7); };
    tube(-15, 12, 78, 11); tube(15, 12, 78, 12); tube(0, 19, 116, 13); B(rx, 13, 4, mid, 116); B(rx, 1, 8, mid, 120); tube(-24, 13, 72, 14); tube(24, 13, 72, 15); B(rx, 66, 11, mid); R(rx - 32 * k, y - 6 * k, 64 * k, 1, C.g);
  }
  // 3x5 letters, one row of dots per string, for signs in the scene
  const TINY = {'0':['###','#.#','#.#','#.#','###'],'1':['.#.','##.','.#.','.#.','###'],'2':['##.','..#','.#.','#..','###'],C:['.##','#..','#..','#..','.##'],L:['#..','#..','#..','#..','###'],T:['###','.#.','.#.','.#.','.#.'],V:['#.#','#.#','#.#','#.#','.#.'],' ':[],A:['.#.','#.#','###','#.#','#.#'],D:['##.','#.#','#.#','#.#','##.'],E:['###','#..','##.','#..','###'],I:['###','.#.','.#.','.#.','###'],R:['##.','#.#','##.','#.#','#.#'],S:['.##','#..','.#.','..#','##.']};
  function tiny(text, x, y, c, z = 1) { [...text].forEach((ch, i) => TINY[ch].forEach((row, dy) => [...row].forEach((d, dx) => { if (d === '#') R(x + (i * 4 + dx) * z, y + dy * z, z, z, c); }))); }
  // St. Clair College Centre for the Arts: curved glass wing, stone block with a glass peak, glass wing on a pillar
  function centre(tx, sh, tw, wing, gy, n, t) {
    const glass = tone('#57a9c4', '#3f8a92', '#24465c', n), pale = tone('#d5eef0', '#a9d0c8', '#4a6a80', n), stone = tone('#ecdfc4', '#dcc9a6', '#6a5b6a', n), shade = tone('#c9b392', '#b89c7c', '#55465e', n), sun = tone('#8fd0de', '#e9a04a', '#e9a04a', n), L = tx + sh - 1 - wing;
    R(L - 6, gy - 45, 4, 45, 'rgba(23,17,28,.35)'); R(L - 2, gy - 50, 2, 50, C.k);
    // left wing: panes get narrower and the roofline drops as the wall curves away
    for (let x = 0; x < wing; x++) { const u = 1 - x / wing, d = Math.round(u ** 3 * 7), top = gy - 56 + d, low = gy - 17 - Math.round(d / 3); R(L + x, top - 2, 1, 2, C.k); R(L + x, top, 1, low - top, glass); R(L + x, top, 1, 2, stone); R(L + x, low, 1, 2, stone); R(L + x, low + 2, 1, gy - low - 2, '#241a2a'); for (const f of [.24, .5, .76]) R(L + x, top + (low - top) * f, 1, f === .5 ? 2 : 1, f === .5 ? pale : C.k); }
    for (let x = wing - 1, w = 7; x > 0; x -= Math.max(2, Math.round(w)), w *= .9) { const u = 1 - x / wing, d = Math.round(u ** 3 * 7); R(L + x, gy - 54 + d, 1, 37 - d - Math.round(d / 3), pale); }
    for (let i = 0; i < wing / 5; i++) { const x = 5 + hash(i, 51) * (wing - 10), y = gy - 48 + (hash(i, 52) * 4 | 0) * 8; R(L + x, y, 3, 4, hash(i, 53) > .4 ? sun : C.c); }
    for (let x = 3; x < wing; x += small ? 8 : 12) { R(L + x, gy - 15, 2, 15, shade); if (x + 9 < wing) R(L + x + 4, gy - 11, 5, 11, tone('#7fb9c9', '#e9a04a', C.g, n)); }
    // stone block
    const bx = tx + sh, bw = small ? tw - sh + 3 : 52, bt = gy - 64, slot = small ? 0 : 7;
    for (let i = 0; i < 6; i++) R(bx + bw - 15 + i, bt - 2 - i * 2, 14 - i * 2, 2, i % 2 ? pale : glass); R(bx + bw - 8, bt - 15, 1, 3, C.k);
    R(bx - 1, bt - 1, bw + 1, gy - bt + 1, C.k); R(bx, bt, bw - 1, gy - bt, stone); R(bx, bt, bw - 1, 2, tone('#fff8e6', '#f8e9c6', '#8f7f8c', n));
    for (let y = bt + 12; y < gy; y += 12) R(bx, y, bw - 1, 1, tone('#d9c8a6', '#cbb591', '#6b5b6c', n));
    if (slot) { R(bx + bw - slot - 2, bt + 3, slot, gy - bt - 12, '#1f3a48'); for (let y = bt + 8; y < gy - 14; y += 8) R(bx + bw - slot - 2, y, slot, 1, pale); }
    const mid = bx + (bw - slot - 1) / 2; tiny('ST CLAIR', mid - 15, bt + 6, tone(C.k, C.k, '#fff3d0', n)); tiny('ARTS', mid - 15, bt + 14, tone('#1f5a2e', '#1f5a2e', '#b6f5ae', n), 2);
    const doors = (x, w) => { R(x - 1, gy - 18, w + 2, 18, C.k); R(x, gy - 17, w, 17, C.g); R(x + 2, gy - 14, w / 2 - 3, 12, C.c); R(x + w / 2 + 1, gy - 14, w / 2 - 3, 12, C.c); R(x + w / 2 - 1, gy - 17, 2, 17, C.k); };
    if (small) { doors(mid - 11, 22); R(mid - 9, gy - 28, 18, 8, C.r); tiny('201', mid - 5, gy - 27, C.c); return; }
    // right wing, running off the edge of the screen
    const rx = bx + bw, rw = W - rx; R(rx, gy - 58, rw, 58, '#241a2a'); R(rx, gy - 60, rw, 2, C.k); R(rx, gy - 58, rw, 2, stone); R(rx, gy - 56, rw, 27, glass); for (const y of [49, 41, 34]) R(rx, gy - y, rw, 1, pale); for (let x = 7; x < rw; x += 8) R(rx + x, gy - 56, 1, 27, pale);
    for (let i = 0; i < 6; i++) R(rx + 1 + (hash(i, 61) * rw / 8 | 0) * 8, gy - 48 + (i % 2) * 8, 5, 5, i % 3 ? sun : C.c);
    R(rx, gy - 29, rw, 10, C.k); R(rx, gy - 28, rw, 8, C.r); tiny('201 RIVERSIDE', rx + 5, gy - 27, C.c); doors(rx + 21, 26); for (const x of [8, 56]) { R(rx + x, gy - 19, 5, 19, stone); R(rx + x + 4, gy - 19, 1, 19, shade); }
    const px = W - 16; { const f = still.matches ? 0 : (t / 400 | 0) % 2; R(px - 1, gy - 87, 3, 29, C.k); R(px, gy - 86, 13, 9 + f, C.k); R(px, gy - 86, 1, 28, C.c); R(px + 1, gy - 85, 3, 7, C.r); R(px + 4, gy - 85 + f, 4, 7, C.W); R(px + 5, gy - 83 + f, 2, 3, C.r); R(px + 8, gy - 85, 3, 7, C.r); }
  }
  function bridge(y, k, n) { // Ambassador Bridge, drawn large because it's nearer than the skyline
    const c = tone('#2c5468', '#4d1420', '#120d18', n), a = W * .05, b = W * .36, top = y - 172 * k, deck = y - 50 * k;
    const low = (b - a) / 2, sag = x => { const u = (x - a - low) / low; return deck - 7 * k - (deck - top - 7 * k) * u * u; };
    R(-2, deck, W * .47, 3, c); for (let x = -2; x < W * .46; x += 5) R(x, deck + 3, 1, 3, c); R(-2, deck + 6, W * .46, 1, c);
    for (let x = Math.round(a); x <= b; x += 1) { const v = sag(x); R(x, v, 1, 2, c); if ((x - Math.round(a)) % 6 === 0) { R(x, v, 1, deck - v, c); R(x, v - 1, 1, 1, C.g); } }
    for (let x = Math.round(b); x < W * .46; x++) { const v = top + (deck - top) * (x - b) / (W * .1); if (v < deck) R(x, v, 1, 2, c); } for (let x = 0; x < a; x++) R(x, top + (a - x) * 4 * k, 1, 4, c);
    for (const p of [a, b]) { for (const s of [-6, 5]) R(p + s * k, top, 3 * k, y - top, c); R(p - 7 * k, top - 3, 16 * k, 4, c); for (let v = top + 14 * k; v < y - 8; v += 24 * k) { R(p - 6 * k, v, 14 * k, 2, c); if (v + 24 * k < deck) for (let q = 0; q < 11; q++) { R(p + (q - 5) * k, v + q * 2.1 * k, 1, 2, c); R(p + (6 - q) * k, v + q * 2.1 * k, 1, 2, c); } } R(p, top - 6, 2, 3, C.r); }
  }
  function river(y, k, rx, sr, n, t, moon) {
    if (y >= H) return; const m = still.matches ? 0 : t; R(0, y, W, H - y, tone('#2e86a8', '#1d5a60', '#132a3e', n)); R(0, y, W, 1, tone('#d9f0ef', '#e07a3a', '#6a4a78', n));
    for (let i = 0; i < 70; i++) { const d = hash(i, 31) ** 1.4 * Math.max(26, H - y), yy = y + 2 + d, w = 4 + d * .22; R((hash(i, 32) * (W + 40) + m / 400 * (1 + d / 40)) % (W + 40) - 20, yy, w, 1, hash(i, 33) > .5 ? tone('#6cb8cf', '#2f7a78', '#24465c', n) : tone('#23708f', '#154449', '#0e1f30', n)); }
    for (let i = 0; i < 12; i++) { const w = sr * (1.5 - i * .09) * (.6 + hash(i, (m / 500 | 0) % 7) * .5); R((moon ? W * (small ? .12 : .56) : small ? rx - 12 : rx - 26) - w / 2, y + 2 + i * 2, w, 1, moon ? '#8f8a86' : tone('#fff0b8', C.g, '#a8552e', n)); }
    // lake freighter: wheelhouse at the bow, engine house at the stern
    const L = small ? 46 : 104, u = small ? .6 : 1, fx = Math.round(still.matches ? W * .4 : (t / 70 + W * .45) % (W + L * 2) - L), fy = y + (small ? 6 : 15) + Math.max(0, alt - 5) * (small ? 0 : .35);
    R(fx, fy, L, 7 * u, '#7a2318'); R(fx + L, fy - 2 * u, 3, 6 * u, '#7a2318'); R(fx + 2, fy + 7 * u, L, 1, C.k); R(fx, fy, L, 1, C.c); for (let i = 16 * u; i < L - 20 * u; i += 6 * u) R(fx + i, fy - 1, 4 * u, 1, C.b);
    R(fx + L - 14 * u, fy - 5 * u, 12 * u, 5 * u, C.c); R(fx + L - 12 * u, fy - 9 * u, 8 * u, 4 * u, C.c); R(fx + L - 11 * u, fy - 8 * u, 7 * u, 1, C.k); R(fx + 2, fy - 6 * u, 12 * u, 6 * u, C.c); R(fx + 6 * u, fy - 12 * u, 5 * u, 6 * u, C.k); R(fx + 6 * u, fy - 10 * u, 5 * u, 2 * u, C.r);
    if (!still.matches) for (let i = 0; i < 4; i++) R(fx + 6 * u - i * 5 * u - (t / 200 | 0) % 5, fy - (14 + i * 2) * u, (3 + i) * u, 2 * u, tone('#eef3f3', '#b98a7a', '#5a4a68', n));
  }
  function clouds(t) { const m = still.matches ? 0 : t / 260; for (let i = 0; i < 5; i++) { const w = (small ? 14 : 30) + hash(i, 71) * (small ? 10 : 26), x = (hash(i, 72) * (W + 80) + m * (.5 + hash(i, 73))) % (W + 80) - 60, y = H * (.05 + hash(i, 74) * .38) + alt * .3, h = small ? 2 : 4; R(x, y, w, h, '#def1f3'); R(x + w * .18, y - h, w * .5, h, '#def1f3'); R(x + w * .34, y - h * 2, w * .22, h, '#def1f3'); R(x + 3, y + h, w * .8, 1, '#b7dde6'); } }
  function geese(t) { if (still.matches) return; const x = (t / 45) % (W * 2.2) - 40, y = H * .1 + alt * .2, f = (t / 220 | 0) % 2; for (let i = -3; i <= 3; i++) { const a = x - Math.abs(i) * 7, b = y + i * 4; R(a, b, 3, 1, C.k); R(a - 1, b - (f ? 1 : -1), 1, 1, C.k); R(a + 3, b, 1, 1, C.k); } }
  function disc(x, y, r, c) { for (let j = -r; j < r; j += 2) { const w = Math.round(Math.sqrt(r * r - j * j)); R(x - w, y + j, w * 2, 2, c); } }
  function loop(t) {
    requestAnimationFrame(loop); if (t - last < 33) return; last = t;
    if (alt !== goal) { const p = still.matches ? 1 : Math.min(1, (t - t0) / dur), e = p < .5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2; alt = from + (goal - from) * e; if (p >= 1) { alt = goal; landed && landed(); landed = null; } }
    else if (still.matches) { if (stroll) { const cb = stroll.cb; stroll = null; cb(); } return; }
    draw(t);
  }
  addEventListener('resize', size); new MutationObserver(() => requestAnimationFrame(size)).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  size(); document.fonts && document.fonts.load('8px "Press Start 2P"').then(() => draw(performance.now()), () => {}); requestAnimationFrame(loop);
  return {
    get alt() { return alt; },
    when: clock, // 'day', 'evening' or 'night'
    set(f) { stroll = null; alt = goal = f; draw(performance.now()); },
    // the character walks from the riverfront into the Centre, then cb runs; skipped when the device asks for less motion
    walk(cb) { if (still.matches || !people.length) return cb(); riding = false; alt = goal = 0; stroll = { t0: performance.now(), cb }; },
    arrive() { if (!stroll) return; const cb = stroll.cb; stroll = null; cb(); },
    pause(b) { paused = b; draw(performance.now()); },
    board(b) { stroll = null; riding = b; draw(performance.now()); },
    to(f, cb) { from = alt; goal = f; t0 = performance.now(); dur = 500 + Math.abs(f - from) * 130; if (f === alt) { cb && cb(); return; } landed = cb; },
    people(list) { people = list; draw(performance.now()); },
    cast(w) { if (w) { who = w; draw(performance.now()); } return who; }
  };
})();
