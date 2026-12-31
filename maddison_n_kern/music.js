// Background music: one track for each sky. To swap a track, put your own MP3 in the music folder, change the file name here
// and delete the loop part so the whole file repeats. Its numbers are where the repeating part starts and ends, in seconds.
const TRACKS = {
  day: { file: 'day.mp3', name: 'Going Up', loop: [0.5, 30.97619] },
  evening: { file: 'evening.mp3', name: 'Three-Martini Lunch', loop: [0.5, 19.44735] },
  night: { file: 'night.mp3', name: 'Riverside After Dark', loop: [0.5, 30.5] }
};
const Music = (() => {
  const FULL = .5, QUIET = .18; // loudness in the lobby, and while a prompt is up
  let ac, out, wanted = false, hush = false, now = null, busy = '';
  const level = () => { if (out) out.gain.setTargetAtTime(hush ? QUIET : FULL, ac.currentTime, .25); };
  const end = n => { if (!n) return; n.v.gain.setTargetAtTime(0, ac.currentTime, .4); n.s.stop(ac.currentTime + 2.5); };
  async function tune() {
    const k = Scene.when(); if (!wanted || !ac || busy || (now && now.k === k)) return; busy = k;
    try {
      const T = TRACKS[k], r = await fetch('music/' + T.file); if (!r.ok) throw new Error(r.status); const buf = await ac.decodeAudioData(await r.arrayBuffer()); if (!wanted) return;
      const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = buf; s.loop = true; let from = 0; if (T.loop && T.loop.length === 2) { [s.loopStart, s.loopEnd] = T.loop; from = T.loop[0]; }
      v.gain.setValueAtTime(0, ac.currentTime); v.gain.linearRampToValueAtTime(1, ac.currentTime + (now ? 2 : .4)); s.connect(v).connect(out); s.start(0, from); end(now); now = { k, s, v };
    } finally { busy = ''; }
  }
  const awake = () => { if (ac) document.hidden || !wanted ? ac.suspend() : ac.resume(); };
  document.addEventListener('visibilitychange', awake);
  setInterval(() => tune().catch(() => {}), 20000); // changes track when the sky changes
  return {
    // call from a tap or key press, because browsers block sound until then
    on() { wanted = true; if (!ac) { ac = new AudioContext(); out = ac.createGain(); out.gain.value = hush ? QUIET : FULL; out.connect(ac.destination); } awake(); return tune(); },
    off() { wanted = false; if (now) { now.s.stop(); now = null; } awake(); },
    hush(b) { hush = b; level(); },
    get playing() { return now && wanted ? now.k : ''; }
  };
})();
