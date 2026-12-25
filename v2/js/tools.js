'use strict';
/* Background, Colour and Metadata tools. */

// Shared frame for tools that work on one image: a stage, a side panel and the image strip
function singleTool(root, title, text, setup) {
  const stage = h('div.stage'), bar = h('div.ebar'), panel = h('aside.panel', { 'aria-label': 'Options' }), films = strip(), work = h('div.split.editor', null, h('div.ework', null, bar, stage, films), panel), none = h('div');
  root.append(work, none); root.takeFiles = l => firstReady(addFiles(l, true));
  let shown = null, token = 0, close = null;
  const open = async () => {
    const it = current(); if (it && it === shown) return; const my = ++token; work.hidden = !it; none.hidden = !!it;
    if (!it) { shown = null; close?.(); close = null; fill(none, dropZone(title, text, l => firstReady(l))); return; }
    shown = it; close?.(); close = null;
    fill(bar); fill(panel); fill(stage, h('div.dloading', null, icon('spin'), 'Opening ' + short(itemName(it))));
    try { const c = await loadSource(it); if (my === token) close = setup({ it, src: c, stage, bar, panel }) || null; } catch (e) { if (my === token) { shown = null; fill(stage, h('p.empty', null, explain(e))); } }
  };
  const offs = [on('current', open), on('library', open), on('item', () => { if (!shown) open(); })]; open();
  return () => { token++; close?.(); offs.forEach(f => f()); films.off.forEach(f => f()); };
}
function addResult(blob, name, ext) { const [it] = addFiles([new File([blob], cleanName(name) + '.' + ext, { type: blob.type })], true); toast('Added to workspace', 'Show', () => { setCurrent(it); show('workspace'); }); return it; }

/* ---------- Background ---------- */
views.background = root => singleTool(root, 'Drop an image to work on its background', 'Remove a plain background, clean up by hand, then put the subject on a new colour.', ({ it, src, stage, bar, panel }) => {
  const W = src.width, H = src.height, N = W * H, px = copyCanvas(src).x.getImageData(0, 0, W, H).data;
  let mask = new Uint8Array(N).fill(255), base = mask, last = null, undo = [], tool = 'pick', tol = 10, brush = 4, soft = 1, near = true, backdrop = 'check', fillC = '', trim = false, square = true, room = 85, dead = false;
  const vk = Math.min(1, 1400 / Math.max(W, H)), view = canvas(W * vk, H * vk, true), small = scaleTo(src, view.width, view.height, true).x.getImageData(0, 0, view.width, view.height);
  const fit = h('div.fit.bgfit', { style: `--ar:${W / H};--w:${Math.max(view.width, 320)}px` }, view), stats = h('p.sizeinfo');
  const paint = () => {
    const o = view.x.createImageData(view.width, view.height), d = o.data, s = small.data, xs = W / view.width, ys = H / view.height;
    for (let y = 0, i = 0; y < view.height; y++) { const row = Math.min(H - 1, y * ys + ys / 2 | 0) * W; for (let x = 0; x < view.width; x++, i += 4) { d[i] = s[i]; d[i + 1] = s[i + 1]; d[i + 2] = s[i + 2]; d[i + 3] = s[i + 3] * mask[row + Math.min(W - 1, x * xs + xs / 2 | 0)] / 255; } }
    view.x.putImageData(o, 0, 0);
    let clear = 0, half = 0; const st = Math.max(1, N / 4e5 | 0); let n = 0; for (let i = 0; i < N; i += st, n++) { const a = px[i * 4 + 3] * mask[i] / 255; if (a < 3) clear++; else if (a < 252) half++; }
    stats.textContent = clear + half ? `${(clear / n * 100).toFixed(1)}% clear, ${(half / n * 100).toFixed(1)}% partly see-through` : 'No transparency';
  };
  const dist = (i, r, g, b) => { const p = i * 4, dr = px[p] - r, dg = px[p + 1] - g, db = px[p + 2] - b; return Math.sqrt(dr * dr * .3 + dg * dg * .59 + db * db * .11); };
  // Removes pixels close to the target colour. Connected mode spreads only from the starting points.
  function cut(seeds, target, joined) {
    mask = base.slice(); const lim = tol * 1.6, [r, g, b] = target;
    if (joined) {
      const st = new Int32Array(N), seen = new Uint8Array(N); let n = 0;
      const push = i => { if (!seen[i]) { seen[i] = 1; if (base[i] === 0 || px[i * 4 + 3] < 8 || dist(i, r, g, b) <= lim) st[n++] = i; } };
      seeds.forEach(push);
      while (n) { const i = st[--n], x = i % W; mask[i] = 0; if (x) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < N - W) push(i + W); }
    } else for (let i = 0; i < N; i++) if (dist(i, r, g, b) <= lim) mask[i] = 0;
    if (soft) soften(lim, target);
  }
  // Fades pixels just inside the cut, using how close they are to the removed colour
  function soften(lim, [r, g, b]) {
    const m = mask.slice();
    for (let pass = 0; pass < soft; pass++) {
      const s = pass ? mask.slice() : m;
      for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) if (s[i] === 255 && (!s[i - 1] || !s[i + 1] || !s[i - W] || !s[i + W])) { const k = clamp((dist(i, r, g, b) - lim) / (lim * 1.5 + 12), 0, 1); mask[i] = Math.min(mask[i], 70 + k * 185 | 0); }
    }
  }
  const mark = () => { undo.push(mask); if (undo.length > (N > 1.2e7 ? 4 : 12)) undo.shift(); };
  const rerun = () => { if (last) { cut(...last); paint(); } };
  function auto() {
    mark(); base = mask; const seeds = [], add = i => seeds.push(i);
    for (let x = 0; x < W; x++) { add(x); add((H - 1) * W + x); } for (let y = 0; y < H; y++) { add(y * W); add(y * W + W - 1); }
    // the most common edge colour is taken as the background
    const bins = new Map(); for (const i of seeds) { if (px[i * 4 + 3] < 8) continue; const k = px[i * 4] >> 4 << 8 | px[i * 4 + 1] >> 4 << 4 | px[i * 4 + 2] >> 4, v = bins.get(k) || [0, 0, 0, 0]; v[0]++; for (let c = 0; c < 3; c++) v[c + 1] += px[i * 4 + c]; bins.set(k, v); }
    const top = [...bins.values()].sort((a, b) => b[0] - a[0]);
    if (!top.length) { undo.pop(); return toast('The edges of this image are already clear.'); }
    const t = top[0].slice(1).map(v => v / top[0][0]), lim = tol * 1.6;
    const close = top.reduce((a, v) => a + (Math.hypot(v[1] / v[0] - t[0], v[2] / v[0] - t[1], v[3] / v[0] - t[2]) < lim * 2 + 20 ? v[0] : 0), 0) / seeds.length;
    last = [seeds, t, true]; cut(...last); paint(); drawPanel();
    if (close < .6) toast('The background is not one plain colour, so this may need cleaning up by hand.');
  }
  const pointAt = e => { const r = view.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width * W | 0, 0, W - 1), clamp((e.clientY - r.top) / r.height * H | 0, 0, H - 1)]; };
  function dab(x, y, v) { const R = Math.max(1, Math.max(W, H) * brush / 200), x0 = Math.max(0, x - R | 0), x1 = Math.min(W - 1, x + R | 0), y0 = Math.max(0, y - R | 0), y1 = Math.min(H - 1, y + R | 0); for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) { const q = Math.hypot(a - x, b - y) / R; if (q <= 1) { const i = b * W + a, k = q > .85 ? (1 - q) / .15 : 1; mask[i] = v ? Math.max(mask[i], k * 255) : Math.min(mask[i], 255 - k * 255); } } }
  const soon = perFrame(paint);
  view.addEventListener('pointerdown', e => {
    e.preventDefault(); const [x, y] = pointAt(e);
    if (tool === 'pick') { mark(); base = mask; const i = y * W + x; last = [[i], [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]], near]; cut(...last); paint(); drawPanel(); return; }
    mark(); mask = mask.slice(); last = null; const v = tool === 'restore'; let p = [x, y]; dab(x, y, v); soon(); view.setPointerCapture(e.pointerId);
    const mv = m => { const q = pointAt(m), R = Math.max(1, Math.max(W, H) * brush / 600), n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / R); for (let k = 1; k <= n; k++) dab(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n, v); p = q; soon(); };
    const up = () => { view.removeEventListener('pointermove', mv); view.removeEventListener('pointerup', up); view.removeEventListener('pointercancel', up); drawPanel(); };
    view.addEventListener('pointermove', mv); view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  });
  function build() {
    const c = copyCanvas(src), im = c.x.getImageData(0, 0, W, H), d = im.data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const a = d[i * 4 + 3] = d[i * 4 + 3] * mask[i] / 255; if (a > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 < 0) throw new Known('Everything has been removed. Undo a step first.');
    c.x.putImageData(im, 0, 0);
    let out = c;
    if (trim) { const w = x1 - x0 + 1, hh = y1 - y0 + 1, k = 100 / room, cw = Math.round((square ? Math.max(w, hh) : w) * k), ch = Math.round((square ? Math.max(w, hh) : hh) * k); out = canvas(cw, ch); if (fillC) { out.x.fillStyle = fillC; out.x.fillRect(0, 0, cw, ch); } out.x.drawImage(c, x0, y0, w, hh, Math.round((cw - w) / 2), Math.round((ch - hh) / 2), w, hh); free(c); }
    else if (fillC) { out = canvas(W, H); out.x.fillStyle = fillC; out.x.fillRect(0, 0, W, H); out.x.drawImage(c, 0, 0); free(c); }
    return out;
  }
  const finish = async use => { try { const c = build(), f = fillC ? 'jpg' : 'png', b = await encode(c, f, 92); free(c); if (!dead) use(b, it.name + (fillC ? '-background' : '-cutout'), f); } catch (e) { toast(explain(e)); } };
  function drawBar() {
    fill(bar, iconBtn('Undo', 'undo', () => { if (undo.length) { mask = undo.pop(); last = null; paint(); drawPanel(); } }, { id: 'b-undo', disabled: !undo.length }), btn('Start over', null, () => { mark(); mask = new Uint8Array(N).fill(255); last = null; paint(); drawPanel(); }, '', { id: 'b-reset', disabled: !undo.length }), h('span.grow'), stats,
      h('div.chips.look', { role: 'group', 'aria-label': 'Preview on' }, [['check', 'Checks'], ['white', 'White'], ['black', 'Black'], ['pink', 'Pink']].map(([k, t]) => h('button', { type: 'button', id: 'b-v-' + k, 'aria-pressed': String(backdrop === k), onclick: () => { backdrop = k; drawBar(); } }, t))));
    fit.dataset.on = fillC ? 'color' : backdrop; fit.style.setProperty('--fill', fillC || 'transparent');
  }
  function drawPanel() {
    drawBar(); view.style.cursor = 'crosshair';
    fill(panel, h('div.opts', null,
      btn('Remove plain background', 'wand', auto, undo.length ? '' : 'pri', { id: 'b-auto' }),
      h('p.hint', null, 'Works from the edges inward, so it suits product shots on a plain backdrop. Hair or busy scenes need an AI model, which this app does not include.'),
      h('div.field', null, h('span.lab', null, 'Clean up on the image'), segments('b-tool', 'Clean up tool', [['pick', 'Remove colour'], ['erase', 'Erase'], ['restore', 'Restore']], tool, v => { tool = v; drawPanel(); })),
      tool === 'pick' ? toggle('b-near', 'Connected area only', near, v => { near = v; }, 'Off removes that colour everywhere') : slider('b-brush', 'Brush size', 1, 25, brush, v => { brush = v; }, null, v => v + '%'),
      slider('b-tol', 'Tolerance', 1, 80, tol, v => { tol = v; }, rerun), slider('b-soft', 'Edge softness', 0, 3, soft, v => { soft = v; }, rerun),
      h('hr'),
      toggle('b-fill', 'New background colour', !!fillC, v => { fillC = v ? '#ffffff' : ''; drawPanel(); }), fillC && colour('b-fc', 'Colour', fillC, v => { fillC = v; fit.style.setProperty('--fill', v); }),
      toggle('b-trim', 'Trim and centre', trim, v => { trim = v; drawPanel(); }, 'Cuts empty space and centres the subject'),
      trim && [toggle('b-sq', 'Square canvas', square, v => { square = v; }), slider('b-room', 'Subject fills', 40, 100, room, v => { room = v; }, null, v => v + '%'), h('p.hint', null, 'Applied when you save.')]),
      h('div.act', null, btn('Download', 'down', () => finish((b, n, f) => saveFile(cleanName(n) + '.' + f, b)), 'pri', { id: 'b-save' }), btn('Add to workspace', 'plus', () => finish(addResult), '', { id: 'b-add' })));
  }
  fill(stage, fit); paint(); drawPanel();
  return () => { dead = true; undo = []; free(view); };
});

/* ---------- Colour ---------- */
const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
function hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, q = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return `hsl(${Math.round(q * 60)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`; }
const colourText = (c, f) => f === 'hex' ? hex(c) : f === 'rgb' ? `rgb(${c.map(Math.round).join(', ')})` : hsl(c);
function palette(c, n) {
  const k = Math.min(1, 140 / Math.max(c.width, c.height)), s = scaleTo(c, Math.max(1, c.width * k), Math.max(1, c.height * k), true), d = s.x.getImageData(0, 0, s.width, s.height).data, pts = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) pts.push([d[i], d[i + 1], d[i + 2]]);
  if (!pts.length) return [];
  const D = (a, b) => (a[0] - b[0]) ** 2 * .3 + (a[1] - b[1]) ** 2 * .59 + (a[2] - b[2]) ** 2 * .11, bins = new Map();
  for (const p of pts) { const q = p.map(v => v >> 4).join(); const v = bins.get(q) || [0, 0, 0, 0]; v[0]++; p.forEach((x, i) => { v[i + 1] += x; }); bins.set(q, v); }
  const cand = [...bins.values()].map(v => ({ n: v[0], c: [v[1] / v[0], v[2] / v[0], v[3] / v[0]] })).sort((a, b) => b.n - a.n);
  let cen = [cand[0].c];   // start with the commonest colour, then the most different ones that are still common
  while (cen.length < Math.min(n, cand.length)) { let best = null, bs = -1; for (const q of cand) { const z = Math.min(...cen.map(m => D(m, q.c))) * Math.sqrt(q.n); if (z > bs) { bs = z; best = q; } } if (bs < 20) break; cen.push(best.c); }
  let count = [];
  for (let r = 0; r < 12; r++) { const sum = cen.map(() => [0, 0, 0, 0]); for (const p of pts) { let bi = 0, bd = Infinity; for (let i = 0; i < cen.length; i++) { const z = D(p, cen[i]); if (z < bd) { bd = z; bi = i; } } const q = sum[bi]; q[0]++; q[1] += p[0]; q[2] += p[1]; q[3] += p[2]; } count = sum.map(q => q[0]); cen = sum.map((q, i) => q[0] ? [q[1] / q[0], q[2] / q[0], q[3] / q[0]] : cen[i]); }
  return cen.map((m, i) => ({ c: m, share: count[i] / pts.length })).filter(q => q.share > .004).sort((a, b) => b.share - a.share);
}
const colourMemory = { n: 6, f: 'hex', picks: [] };
views.colour = root => singleTool(root, 'Drop an image to read its colours', 'Pick exact colours from any pixel, or pull out a palette.', ({ it, src, stage, bar, panel }) => {
  const M = colourMemory, k = Math.min(1, 1600 / Math.max(src.width, src.height)), view = scaleTo(src, src.width * k, src.height * k, true), loupe = canvas(132, 132), lens = h('div.loupe', { hidden: true }, loupe, h('span')), read = h('p.sizeinfo', null, 'Point at the image, click to pick');
  view.tabIndex = 0; view.setAttribute('role', 'application'); view.setAttribute('aria-label', 'Colour picker. Arrow keys move, Enter picks.');
  const fit = h('div.fit.pickfit', { style: `--ar:${src.width / src.height};--w:${Math.max(view.width, 320)}px` }, view, lens); let at = [view.width >> 1, view.height >> 1];
  const get = () => { const d = view.x.getImageData(at[0], at[1], 1, 1).data; return [d[0], d[1], d[2], d[3]]; };
  const move = () => {
    const c = get(), x = loupe.x; x.imageSmoothingEnabled = false; x.fillStyle = '#fff'; x.fillRect(0, 0, 132, 132); x.drawImage(view, at[0] - 5, at[1] - 5, 11, 11, 0, 0, 132, 132); x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeRect(60, 60, 12, 12); x.strokeStyle = '#000'; x.lineWidth = 1; x.strokeRect(58.5, 58.5, 15, 15);
    lens.hidden = false; const px = at[0] / view.width, py = at[1] / view.height; lens.style.cssText = `left:${px * 100}%;top:${py * 100}%;translate:${px > .6 ? 'calc(-100% - 18px)' : '18px'} ${py > .6 ? 'calc(-100% - 18px)' : '18px'}`; lens.lastChild.textContent = c[3] < 3 ? 'Clear' : colourText(c.slice(0, 3), M.f); read.textContent = c[3] < 3 ? 'Clear pixel' : `${hex(c.slice(0, 3))}, ${colourText(c.slice(0, 3), 'rgb')}`;
  };
  const take = () => { const c = get(); if (c[3] < 3) return toast('That pixel is fully clear.'); const v = c.slice(0, 3); M.picks = [v, ...M.picks.filter(p => hex(p) !== hex(v))].slice(0, 12); copyText(colourText(v, M.f), 'Copied ' + colourText(v, M.f)); draw(); };
  const aim = e => { const r = view.getBoundingClientRect(); at = [clamp((e.clientX - r.left) / r.width * view.width | 0, 0, view.width - 1), clamp((e.clientY - r.top) / r.height * view.height | 0, 0, view.height - 1)]; move(); };
  view.addEventListener('pointermove', aim); view.addEventListener('pointerleave', () => { lens.hidden = true; }); view.addEventListener('click', e => { aim(e); take(); });
  view.addEventListener('focus', () => { if (view.matches(':focus-visible')) move(); }); view.addEventListener('blur', () => { lens.hidden = true; });
  view.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], s = e.shiftKey ? 10 : 1; if (d) { e.preventDefault(); at = [clamp(at[0] + d[0] * s, 0, view.width - 1), clamp(at[1] + d[1] * s, 0, view.height - 1)]; move(); } if (e.key === 'Enter') { e.preventDefault(); take(); } });
  let pal = palette(src, M.n);
  const chip = (c, extra) => h('button.sw', { type: 'button', 'aria-label': 'Copy ' + colourText(c, M.f), onclick: () => copyText(colourText(c, M.f), 'Copied ' + colourText(c, M.f)) }, h('i', { style: 'background:' + hex(c) }), h('span', null, colourText(c, M.f)), extra && h('small', null, extra));
  const text = () => pal.map(p => colourText(p.c, M.f)).join('\n'), css = () => `:root {\n${pal.map((p, i) => `  --color-${i + 1}: ${colourText(p.c, M.f)};`).join('\n')}\n}`;
  function draw() {
    fill(panel, h('div.opts', null, h('h3', null, 'Palette'), h('div.mixbar', { 'aria-hidden': 'true' }, pal.map(p => h('i', { style: `background:${hex(p.c)};flex:${p.share}` }))),
      slider('k-n', 'Colours', 3, 12, M.n, null, v => { M.n = v; pal = palette(src, v); draw(); }), segments('k-f', 'Colour format', [['hex', 'HEX'], ['rgb', 'RGB'], ['hsl', 'HSL']], M.f, v => { M.f = v; draw(); }),
      h('div.sws', null, pal.map(p => chip(p.c, (p.share * 100).toFixed(p.share < .1 ? 1 : 0) + '%'))),
      h('div.row', null, btn('Copy list', 'copy', () => copyText(text(), 'Palette copied'), '', { id: 'k-c' }), btn('Copy as CSS', 'copy', () => copyText(css(), 'CSS copied'), '', { id: 'k-s' }), btn('Save palette', 'save', () => askName('Save palette', it.name + ' colours', async n => { await Kit.add('palette', n, pal.map(p => hex(p.c))); toast('Palette saved to the library'); }), '', { id: 'k-l' }), btn('Save as text', 'down', () => saveFile(cleanName(it.name) + '-palette.txt', new Blob([pal.map(p => [colourText(p.c, 'hex'), colourText(p.c, 'rgb'), colourText(p.c, 'hsl'), (p.share * 100).toFixed(1) + '%'].join('\t')).join('\n')], { type: 'text/plain' })), '', { id: 'k-d' })),
      h('hr'), h('h3', null, 'Picked colours'), M.picks.length ? [h('div.sws', null, M.picks.map(c => chip(c))), h('button.link', { type: 'button', id: 'k-x', onclick: () => { M.picks = []; draw(); } }, 'Clear picks')] : h('p.hint', null, 'Click anywhere on the image. Each pick is copied for you.')));
  }
  fill(bar, h('p.sizeinfo', null, `${src.width} × ${src.height}`), h('span.grow'), read); fill(stage, fit); draw();
});

/* ---------- Metadata ---------- */
views.metadata = root => singleTool(root, 'Drop an image to see what it carries', 'Camera details, location, true format and dimensions.', ({ it, stage, bar, panel }) => {
  let dead = false; const box = h('div.meta'); fill(stage, box); fill(bar, h('p.sizeinfo', null, it.file.name));
  const g = (a, b) => b ? g(b, a % b) : a, dl = rows => h('dl.facts', null, rows.filter(r => r && r[1] !== '' && r[1] != null).map(([k, v, c]) => h('div', { class: c || null }, h('dt', null, k), h('dd', null, v))));
  const ratio = (w, hh) => { const d = g(w, hh), a = w / d, b = hh / d; return a > 40 || b > 40 ? (w / hh).toFixed(2) + ' : 1' : `${a} : ${b}`; };
  (async () => {
    let m; try { m = await readMetadata(it); } catch { m = { exif: {}, text: {}, blocks: [], bytes: 0, sensitive: [] }; }
    const o = await decode(it).catch(() => null); if (dead || !o) return;
    const real = KIND[it.kind] || it.kind.toLowerCase(), said = { jpeg: 'jpg', jfif: 'jpg', tif: 'tiff', heif: 'heic' }[it.ext] || it.ext, ok = !said || said === real, others = readyItems().filter(x => CLEANABLE.has(x.kind)), ex = Object.entries(m.exif);
    fill(box,
      h('section', null, h('h3', null, 'File'), dl([['True format', it.kind], ['Name says', it.ext ? '.' + it.ext + (ok ? ', which matches' : ', which is wrong') : 'No extension', ok ? '' : 'warn'], ['File size', `${size(it.file.size)} (${it.file.size.toLocaleString('en-IN')} bytes)`], ['Modified', it.file.lastModified ? new Date(it.file.lastModified).toLocaleString('en-IN') : ''], ['Animation', it.frames ? 'Yes' : ''], ['Pages', it.pages], ['Colour profile', m.icc ? 'Embedded' : 'None, treated as sRGB']])),
      h('section', null, h('h3', null, 'Dimensions'), dl([['Pixels', `${o.width} × ${o.height}`], ['Megapixels', (o.width * o.height / 1e6).toFixed(2)], ['Shape', ratio(o.width, o.height)], ['Orientation', o.width === o.height ? 'Square' : o.width > o.height ? 'Landscape' : 'Portrait'], ['Print size at 300 dpi', `${(o.width / 118.11).toFixed(1)} × ${(o.height / 118.11).toFixed(1)} cm`], ['Print size at 150 dpi', `${(o.width / 59.055).toFixed(1)} × ${(o.height / 59.055).toFixed(1)} cm`], ['Transparency', it.alpha ? 'Yes' : 'No'], it.kind === 'SVG' && ['Note', 'Vector file. Pixel size follows Settings.']])),
      h('section', null, h('h3', null, 'Camera and hidden details'), ex.length ? dl(ex.map(([k, v]) => [k, v, PRIVATE.has(k) ? 'warn' : ''])) : h('p.hint', null, 'No EXIF details found.'), Object.keys(m.text).length > 0 && [h('h3', null, 'Text notes'), dl(Object.entries(m.text))]));
    const can = CLEANABLE.has(it.kind), has = m.blocks.length > 0;
    fill(panel, h('div.opts', null, h('h3', null, m.sensitive.length ? 'Personal details found' : has ? 'Extra data found' : 'Nothing to remove'),
      h('p', null, m.sensitive.length ? `This file includes ${m.sensitive.map(x => x.toLowerCase()).join(', ')}. Anyone you send it to can read that.` : has ? `This file carries ${m.blocks.join(', ')} data, but nothing that looks personal.` : 'This image carries no EXIF, XMP, IPTC or text notes.'),
      can ? h('p.hint', null, 'Cleaning removes those details without touching the picture, so no quality is lost. Colour profiles stay, and rotation is kept if the photo needs it to stand upright.') : h('p.hint', null, `${it.kind} files cannot be cleaned in place. Converting one to another format leaves its hidden details behind.`)),
      h('div.act', null, can ? btn('Download clean copy', 'down', async () => { try { const r = await stripMetadata(it); await saveFile(cleanName(it.name) + '-clean.' + (it.ext || KIND[it.kind]), r.blob); } catch (e) { toast(explain(e)); } }, has ? 'pri' : '', { id: 'd-go', disabled: !has }) : btn('Convert it', null, () => sendTo('convert', [it], { format: it.alpha ? 'png' : 'jpg', mode: 'none', maxKB: 0 }), 'pri', { id: 'd-cv' }),
        others.length > 1 && btn(`Clean ${others.length} images`, null, async e => { const b = e.currentTarget; b.disabled = true; const out = []; let bad = 0; for (const x of others) { b.textContent = `Cleaning ${out.length + bad + 1} of ${others.length}`; try { out.push({ name: `${x.name}-clean.${x.ext || KIND[x.kind]}`, blob: (await stripMetadata(x)).blob }); } catch { bad++; } } try { await saveFiles(out, 'clean'); } catch (z) { toast(explain(z)); } if (bad) toast(`${bad} could not be cleaned.`); b.disabled = false; b.textContent = `Clean ${others.length} images`; }, '', { id: 'd-all' }),
        it.edits && h('p.hint', null, 'Cleaning uses the original file, without your edits.')));
  })();
  return () => { dead = true; };
});
