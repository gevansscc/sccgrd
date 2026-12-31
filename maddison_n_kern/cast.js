// Reads characters/list.md and turns each SVG into a 16x22 pixel character. The design spec is in characters/README.md.
const Cast = (() => {
  const W = 16, H = 22, Z = 8; // each square is drawn at 8x8 and sampled in the middle
  const plural = (n, s) => `${n} ${s}${n > 1 ? 's' : ''}`;
  // returns { art, hand, problems }; art is missing when the file can't be used at all
  async function read(text) {
    const problems = [], fail = m => ({ problems: [...problems, m] });
    const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    if (svg.localName !== 'svg' || svg.querySelector('parsererror')) return fail("This isn't a readable SVG. Export it again as SVG.");
    const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number), box = vb.length === 4 && vb.every(isFinite) ? vb : [0, 0, parseFloat(svg.getAttribute('width')), parseFloat(svg.getAttribute('height'))];
    if (!(box[2] > 0 && box[3] > 0)) return fail('The artboard size is missing. Export it again with Use Artboards ticked.');
    if (Math.abs(box[2] / box[3] - W / H) > .008) return fail(`The artboard is ${+box[2].toFixed(1)} × ${+box[3].toFixed(1)}. It needs to be 160 × 220.`);
    svg.querySelectorAll('[id]').forEach(e => { if (/^guides/i.test(e.id)) e.remove(); });
    if (svg.querySelector('image')) problems.push("It contains a placed photo or bitmap. Redraw that part as squares.");
    if (svg.querySelector('text')) problems.push('It contains live text. Redraw it as squares.');
    svg.setAttribute('viewBox', box.join(' ')); svg.setAttribute('width', W * Z); svg.setAttribute('height', H * Z); svg.setAttribute('preserveAspectRatio', 'none');
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    try { await img.decode(); } catch (e) { return fail("The browser couldn't draw this SVG. Export it again as SVG."); }
    const big = document.createElement('canvas'); big.width = W * Z; big.height = H * Z; const b = big.getContext('2d', { willReadFrequently: true }); b.drawImage(img, 0, 0, W * Z, H * Z);
    const px = b.getImageData(0, 0, W * Z, H * Z).data, at = (x, y) => (y * W * Z + x) * 4;
    const art = document.createElement('canvas'); art.width = W; art.height = H; const a = art.getContext('2d'), out = a.createImageData(W, H);
    let used = 0, feet = false, hand = 0, off = [], faint = 0;
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const m = at(c * Z + 4, r * Z + 4), solid = px[m + 3] > 127; let mixed = false;
      for (let y = 1; y < Z - 1; y++) for (let x = 1; x < Z - 1; x++) { const i = at(c * Z + x, r * Z + y); if (Math.abs(px[i + 3] - px[m + 3]) > 40 || solid && [0, 1, 2].some(k => Math.abs(px[i + k] - px[m + k]) > 40)) mixed = true; }
      if (mixed) off.push(`column ${c + 1}, row ${r + 1}`); else if (px[m + 3] > 12 && px[m + 3] < 243) faint++;
      if (solid) { const o = (r * W + c) * 4; for (let k = 0; k < 3; k++) out.data[o + k] = px[m + k]; out.data[o + 3] = 255; used++; if (r === H - 1) feet = true; if (r > 11 && r < 18) hand = Math.max(hand, c); }
    }
    if (!used) return fail('Nothing is drawn on the artboard.');
    if (off.length) problems.push(`${plural(off.length, 'square')} ${off.length > 1 ? "don't" : "doesn't"} line up with the grid, starting at ${off[0]}. Turn on Snap to Grid and check for strokes and curves.`);
    if (faint) problems.push(`${plural(faint, 'square')} ${faint > 1 ? 'are' : 'is'} see-through. Use 100% opacity.`);
    if (used === W * H) problems.push('Every square is filled. Delete the background.');
    if (!feet) problems.push('The bottom row is empty, so the character will float. Move it down until the feet touch row 22.');
    a.putImageData(out, 0, 0); return { art, hand: hand || 12, problems };
  }
  const get = async f => { const r = await fetch('characters/' + f, { cache: 'no-cache' }); if (!r.ok) throw Error(r.status); return r.text(); };
  const me = { list: [], problems: [], read, async load() {
    const rows = [], seen = new Set(); me.problems = [];
    (await get('list.md')).split(/\r?\n/).forEach((l, i) => { if (!/^\s*[-*]\s/.test(l)) return;
      const m = l.match(/^\s*[-*]\s+(.+?\.svg)\s*:\s*(.+?)\s*$/i); if (!m) return me.problems.push({ file: 'list.md', line: i + 1, msg: 'This line should look like "- file-name.svg: Name".' });
      if (seen.has(m[1])) return me.problems.push({ file: 'list.md', line: i + 1, msg: `${m[1]} is listed twice.` }); seen.add(m[1]);
      const by = m[2].match(/^(.+?),\s*by\s+(.+)$/i); rows.push({ id: m[1], name: by ? by[1] : m[2], by: by ? by[2] : '', line: i + 1 }); });
    const done = await Promise.all(rows.map(async c => { let t; try { t = await get(encodeURIComponent(c.id)); } catch (e) { me.problems.push({ file: 'list.md', line: c.line, msg: `${c.id} isn't in the characters folder. Check the spelling and capital letters.` }); return null; }
      const r = await read(t); r.problems.forEach(msg => me.problems.push({ file: c.id, line: 0, msg })); return r.art ? { ...c, art: r.art, hand: r.hand } : null; }));
    return me.list = done.filter(Boolean);
  } };
  return me;
})();
