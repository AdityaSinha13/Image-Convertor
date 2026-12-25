'use strict';
/* Image editor. The original is never changed: edits are kept as a list of settings with undo. */

const RATIOS = [['free', 'Free', 0], ['orig', 'Original', -1], ['1:1', '1:1', 1], ['4:5', '4:5', 4 / 5], ['3:4', '3:4', 3 / 4], ['4:3', '4:3', 4 / 3], ['3:2', '3:2', 3 / 2], ['16:9', '16:9', 16 / 9], ['9:16', '9:16', 9 / 16]];
const TABS = [['crop', 'Crop', 'crop'], ['adjust', 'Adjust', 'set'], ['filter', 'Filters', 'filter'], ['text', 'Text', 'text'], ['mark', 'Watermark', 'mark'], ['frame', 'Frame', 'frame'], ['size', 'Size', 'size']];
const memory = { tab: 'crop' };

function setEdits(it, e) {   // stores edits on the image, refreshes its thumbnail and marks finished exports as out of date
  it.edits = isEdited(e) ? structuredClone(e) : null; it.rev = (it.rev || 0) + 1;
  refreshItem(it);
}
const refreshItem = it => { clearTimeout(it.tick); it.tick = setTimeout(async () => {
  try {
    const src = await decode(it), c = it.edits ? renderEdits(src, it.edits, 640) : src; await measure(it, c);
    [it.w, it.h] = it.edits ? finalSize(src.width, src.height, it.edits) : [src.width, src.height];
    if (c !== src) free(c); emit('item', it); for (const k in queues) if (queues[k].has(it)) emit('queue', k);
  } catch { /* the editor shows the problem */ }
}, 200); };

views.edit = root => {
  let it = null, src = null, proxy = null, E = freshEdits(), hist = [], at = 0, cropping = false, box = null, ratio = 'free', held = false, sel = -1, token = 0;
  const stage = h('div.stage', { tabindex: 0, 'aria-label': 'Image preview' }), info = h('p.sizeinfo'), panel = h('div.opts'), tabs = h('div.tabs', { role: 'tablist', 'aria-label': 'Editing tools' });
  const bU = iconBtn('Undo', 'undo', () => step(-1)), bR = iconBtn('Redo', 'redo2', () => step(1)), bReset = btn('Reset', null, () => { cropping = false; E = freshEdits(); commit(); draw(); drawPanel(); });
  const bCmp = btn('Hold to see original', 'eye', null, 'hold'), hold = v => { if (held !== v) { held = v; draw(); } };
  bCmp.addEventListener('pointerdown', () => hold(true)); for (const n of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) bCmp.addEventListener(n, () => hold(false));
  bCmp.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } }); bCmp.addEventListener('keyup', () => hold(false));
  const fmt = select('e-f', formatOptions(), FORMATS[settings.format] ? settings.format : 'png', drawFoot), foot = h('div.act');
  const bar = h('div.ebar', null, bU, bR, bReset, h('span.grow'), info, bCmp), films = strip();
  const work = h('div.split.editor', null, h('div.ework', null, bar, stage, films), h('aside.panel', { 'aria-label': 'Edit' }, tabs, panel, foot)), none = h('div');
  root.append(work, none);
  root.takeFiles = l => firstReady(addFiles(l, true));

  /* ----- history ----- */
  function commit() {
    const s = JSON.stringify(E); if (hist[at] === s) return;
    hist.length = at + 1; hist.push(s); if (hist.length > 80) hist.shift(); at = hist.length - 1;
    keep();
  }
  function keep() { it.hist = { list: hist, at }; setEdits(it, E); buttons(); }
  function step(d) { if (!it || at + d < 0 || at + d >= hist.length) return; at += d; E = JSON.parse(hist[at]); sel = Math.min(sel, E.texts.length - 1); cropping = false; keep(); draw(); drawPanel(); }
  function buttons() { bU.disabled = at <= 0; bR.disabled = at >= hist.length - 1; bReset.disabled = !isEdited(E); drawInfo(); }
  function drawInfo() { if (!src) return; const [w, hh] = finalSize(src.width, src.height, E); info.textContent = `${w} × ${hh}`; }

  /* ----- loading ----- */
  async function open() {
    const next = current(); if (next && next === it) return; const my = ++token;
    work.hidden = !next; none.hidden = !!next;
    if (!next) { it = null; fill(none, dropZone('Drop an image to edit', 'Crop, adjust, add text, watermark and frame. Your original stays untouched.', l => firstReady(Array.isArray(l) ? l : [l]))); return; }
    it = next; src = null; cropping = false; sel = -1; fill(stage, h('div.dloading', null, icon('spin'), 'Opening ' + short(itemName(it))));
    try {
      const c = await decode(it); if (my !== token) return;
      src = c; const k = Math.min(1, 1500 / Math.max(c.width, c.height)); proxy = k < 1 ? scaleTo(c, c.width * k, c.height * k) : c;
      E = it.edits ? structuredClone(it.edits) : freshEdits(); hist = it.hist?.list || [JSON.stringify(E)]; at = it.hist?.at ?? 0;
      buttons(); draw(); drawPanel(); drawFoot();
    } catch (e) { if (my === token) fill(stage, h('p.empty', null, explain(e))); }
  }

  /* ----- drawing: previews use a reduced copy, exports use every pixel ----- */
  // sizes in E.size are real pixels, so the reduced copy gets a matching description
  const forProxy = () => { const k = proxy.width / src.width; return E.size ? { ...E, size: { w: Math.max(1, Math.round(E.size.w * k)), h: Math.max(1, Math.round(E.size.h * k)) } } : E; };
  function draw() {
    if (!src) return;
    let c;
    try { c = held ? copyCanvas(proxy) : cropping ? renderEdits(proxy, { ...E, crop: null, size: null }, 1500, 'turned') : renderEdits(proxy, forProxy(), 1500); }
    catch (e) { fill(stage, h('p.empty', null, explain(e))); return; }
    c.setAttribute('aria-hidden', 'true');
    const fit = h('div.fit', { style: `--ar:${c.width / c.height};--w:${Math.max(c.width, 320)}px` }, c);
    if (cropping && !held) fit.append(cropBox());
    if (!cropping && !held && memory.tab === 'text' && E.texts[sel]) fit.append(textHandle(c));
    const f = stage.contains(document.activeElement) && document.activeElement.dataset.k;
    stage.replaceChildren(fit); if (held) fit.append(h('span.tagl', null, 'Original'));
    if (f) stage.querySelector(`[data-k="${f}"]`)?.focus({ preventScroll: true });
  }
  const soon = perFrame(draw);
  const live = f => v => { f(v); soon(); drawInfo(); };
  const now = f => v => { f(v); commit(); draw(); drawPanel(); };

  /* ----- crop ----- */
  const ow = () => orientedSize(src.width, src.height, E);
  function startCrop() { cropping = true; box = E.crop ? { ...E.crop } : { x: 0, y: 0, w: 1, h: 1 }; draw(); drawPanel(); }
  function setRatio(id) {
    ratio = id; const [w, hh] = ow(), r = RATIOS.find(x => x[0] === id)[2], q = r < 0 ? w / hh : r;
    if (q) { const cx = box.x + box.w / 2, cy = box.y + box.h / 2; let bw = box.w * w, bh = box.h * hh; if (bw / bh > q) bw = bh * q; else bh = bw / q; const big = Math.min(w / bw, hh / bh, Math.max(1, Math.sqrt(box.w * w * box.h * hh / (bw * bh)))); bw *= big; bh *= big; box = { w: bw / w, h: bh / hh }; box.x = clamp(cx - box.w / 2, 0, 1 - box.w); box.y = clamp(cy - box.h / 2, 0, 1 - box.h); }
    draw(); drawPanel();
  }
  function cropBox() {
    const el = h('div.crop', { tabindex: 0, role: 'group', 'aria-label': 'Crop area. Arrow keys move it, Shift and arrow keys resize it.', data: { k: 'crop' } }, ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(k => h('i.' + k, { data: { h: k } })));
    const place = () => { el.style.cssText = `left:${box.x * 100}%;top:${box.y * 100}%;width:${box.w * 100}%;height:${box.h * 100}%`; };
    const limits = () => { const [w, hh] = ow(); return [Math.min(1, 8 / w), Math.min(1, 8 / hh)]; };
    const apply = (s, k, dx, dy) => {
      const [mw, mh] = limits(), [w, hh] = ow(), r = RATIOS.find(x => x[0] === ratio)[2], q = r < 0 ? w / hh : r; let { x, y, w: bw, h: bh } = s;
      if (!k) { box = { ...s, x: clamp(x + dx, 0, 1 - bw), y: clamp(y + dy, 0, 1 - bh) }; place(); return; }
      let L = x, T = y, R = x + bw, B = y + bh;
      if (k.includes('w')) L = clamp(L + dx, 0, R - mw); if (k.includes('e')) R = clamp(R + dx, L + mw, 1);
      if (k.includes('n')) T = clamp(T + dy, 0, B - mh); if (k.includes('s')) B = clamp(B + dy, T + mh, 1);
      if (q) {
        let nw = R - L, nh = B - T; const g = q * hh / w;   // width share per height share
        if (k === 'n' || k === 's') nw = nh * g; else nh = nw / g;
        const mxw = k.includes('w') ? R : 1 - L, mxh = k.includes('n') ? B : 1 - T, z = Math.min(1, mxw / nw, mxh / nh); nw *= z; nh *= z;
        if (k.includes('w')) L = R - nw; else R = L + nw; if (k.includes('n')) T = B - nh; else B = T + nh;
      }
      box = { x: L, y: T, w: R - L, h: B - T }; place();
    };
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); el.focus({ preventScroll: true }); el.setPointerCapture(e.pointerId); const k = e.target.dataset.h || '', s = { ...box }, f = el.parentElement.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
      const mv = m => { apply(s, k, (m.clientX - x0) / f.width, (m.clientY - y0) / f.height); cropInfo(); }, up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); drawPanel(); };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
    el.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (e.key === 'Enter') { e.preventDefault(); applyCrop(); } if (!d) return; e.preventDefault(); apply({ ...box }, e.shiftKey ? 'se' : '', d[0] * .01, d[1] * .01); cropInfo(); });
    place(); return el;
  }
  const cropPx = () => { const [w, hh] = ow(); return { x: Math.round(box.x * w), y: Math.round(box.y * hh), w: Math.round(box.w * w), h: Math.round(box.h * hh) }; };
  const cropInfo = () => { const p = cropPx(); for (const k of ['x', 'y', 'w', 'h']) { const i = $('c-' + k); if (i) i.value = p[k]; } };
  function applyCrop() { const full = box.w > .9995 && box.h > .9995; E.crop = full ? null : { ...box }; if (E.size) { const [w, hh] = ow(); E.size = { w: E.size.w, h: Math.max(1, Math.round(E.size.w * box.h * hh / (box.w * w))) }; } cropping = false; commit(); draw(); drawPanel(); }
  function rotate(d) {
    const one = E.flipH !== E.flipV; E.rot = (E.rot + (one ? -d : d) + 4) % 4;
    const turnBox = c => c && (d > 0 ? { x: 1 - c.y - c.h, y: c.x, w: c.h, h: c.w } : { x: c.y, y: 1 - c.x - c.w, w: c.h, h: c.w });
    E.crop = turnBox(E.crop); if (cropping) { box = turnBox(box); ratio = 'free'; } if (E.size) E.size = { w: E.size.h, h: E.size.w };
    commit(); draw(); drawPanel();
  }
  function flip(k) { E[k] = !E[k]; E.angle = -E.angle; const m = c => c && (k === 'flipH' ? { ...c, x: 1 - c.x - c.w } : { ...c, y: 1 - c.y - c.h }); E.crop = m(E.crop); if (cropping) box = m(box); commit(); draw(); drawPanel(); }

  /* ----- text on the picture ----- */
  function textHandle(c) {
    const t = E.texts[sel], [pw, ph] = pictureSize(proxy.width, proxy.height, forProxy()), k = Math.min(1, 1500 / Math.max(pw, ph)), w = pw * k, hh = ph * k, f = frameOf(w, hh, E), m = f.b + f.pad;
    const el = h('div.texth', { tabindex: 0, role: 'group', 'aria-label': 'Text position. Arrow keys move it.', data: { k: 'text' } });
    const place = () => { const b = textBox(c.x, t, w, hh); el.style.cssText = `left:${(m + b.left) / c.width * 100}%;top:${(m + b.top) / c.height * 100}%;width:${b.w / c.width * 100}%;height:${b.h / c.height * 100}%`; };
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); const f0 = el.parentElement.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, tx = t.x, ty = t.y;
      const mv = q => { t.x = clamp(tx + (q.clientX - x0) / f0.width * c.width / w, 0, 1); t.y = clamp(ty + (q.clientY - y0) / f0.height * c.height / hh, 0, 1); soon(); }, up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); commit(); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
    el.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const s = e.shiftKey ? .05 : .01; t.x = clamp(t.x + d[0] * s, 0, 1); t.y = clamp(t.y + d[1] * s, 0, 1); commit(); draw(); });
    place(); return el;
  }

  /* ----- panels ----- */
  function drawTabs() {
    fill(tabs, TABS.map(([k, t, ic]) => h('button', { type: 'button', role: 'tab', id: 't-' + k, 'aria-selected': String(memory.tab === k), onclick: () => { memory.tab = k; if (cropping && k !== 'crop') applyCrop(); drawTabs(); draw(); drawPanel(); } }, icon(ic), t)));
  }
  const adj = (k, label, a = -100) => slider('a-' + k, label, a, 100, E.adj[k] || 0, live(v => { E.adj = { ...E.adj, [k]: v }; }), () => commit());
  const panels = {
    crop() {
      const p = cropping && cropPx(), num = (k, l) => numberField('c-' + k, l, p[k], v => { const [w, hh] = ow(); if (k === 'w') box.w = clamp(v / w, .001, 1 - box.x); if (k === 'h') box.h = clamp(v / hh, .001, 1 - box.y); if (k === 'x') box.x = clamp(v / w, 0, 1 - box.w); if (k === 'y') box.y = clamp(v / hh, 0, 1 - box.h); ratio = 'free'; draw(); drawPanel(); }, { min: 0, zero: true });
      return [
        cropping ? [h('div.field', null, h('span.lab', null, 'Shape'), h('div.chips', null, RATIOS.map(([id, t]) => h('button', { type: 'button', id: 'r-' + id, 'aria-pressed': String(ratio === id), onclick: () => setRatio(id) }, t)))),
          h('div.pair', null, num('w', 'Width (px)'), num('h', 'Height (px)')), h('div.pair', null, num('x', 'From left'), num('y', 'From top')),
          h('div.row', null, btn('Apply crop', null, applyCrop, 'pri', { id: 'c-go' }), btn('Cancel', null, () => { cropping = false; draw(); drawPanel(); }, '', { id: 'c-no' }))]
          : h('div.row', null, btn(E.crop ? 'Change crop' : 'Crop', 'crop', startCrop, 'pri', { id: 'c-start' }), E.crop && btn('Remove crop', null, now(() => { E.crop = null; E.size = null; }), '', { id: 'c-off' })),
        h('div.field', null, h('span.lab', null, 'Rotate and flip'), h('div.row', null, iconBtn('Rotate left', 'rotl', () => rotate(-1)), iconBtn('Rotate right', 'rotr', () => rotate(1)), iconBtn('Flip left to right', 'fliph', () => flip('flipH')), iconBtn('Flip top to bottom', 'flipv', () => flip('flipV')))),
        slider('c-a', 'Straighten', -45, 45, E.angle, live(v => { E.angle = v; }), () => commit(), v => v + '°'), slider('c-kv', 'Perspective, up and down', -60, 60, E.keyV || 0, live(v => { E.keyV = v; }), () => commit()), slider('c-kh', 'Perspective, left and right', -60, 60, E.keyH || 0, live(v => { E.keyH = v; }), () => commit()), h('p.hint', null, 'These zoom in slightly, so no empty corners appear.'),
      ];
    },
    adjust: () => [adj('exposure', 'Exposure'), adj('brightness', 'Brightness'), adj('contrast', 'Contrast'), adj('saturation', 'Saturation'), adj('warmth', 'Temperature'), adj('tint', 'Tint'), adj('sharpen', 'Sharpen', 0), adj('blur', 'Blur', 0), adj('vignette', 'Vignette', 0), adj('gray', 'Grayscale', 0), adj('sepia', 'Sepia', 0),
      btn('Reset adjustments', null, now(() => { E.adj = { ...NO_ADJUST }; }), '', { id: 'a-no', disabled: Object.values(E.adj).every(v => !v) })],
    filter() {
      const small = scaleTo(proxy, ...(k => [proxy.width * k, proxy.height * k])(Math.min(1, 150 / Math.max(proxy.width, proxy.height))));
      const r = [h('div.filters', { role: 'radiogroup', 'aria-label': 'Filter' }, Object.entries(FILTERS).map(([k, [n]]) => { const c = renderEdits(small, { ...freshEdits(), rot: E.rot, flipH: E.flipH, flipV: E.flipV, filter: k }); c.setAttribute('aria-hidden', 'true'); return h('label', null, h('input', { type: 'radio', name: 'e-fl', id: 'fl-' + k, checked: E.filter === k, onchange: now(() => { E.filter = k; }) }), c, n); })),
        E.filter !== 'none' && slider('fl-s', 'Strength', 0, 100, E.strength, live(v => { E.strength = v; }), () => commit(), v => v + '%')];
      free(small); return r;
    },
    text() {
      const t = E.texts[sel], put = k => v => { t[k] = v; };
      return [btn('Add text', 'plus', () => { E.texts.push({ id: Date.now(), text: 'Your text', x: .5, y: .5, size: 9, color: '#ffffff', plate: '', bold: true, italic: false, font: 'sans', opacity: 100 }); sel = E.texts.length - 1; commit(); draw(); drawPanel(); $('x-t')?.select(); }, E.texts.length ? '' : 'pri', { id: 'x-add' }),
        !E.texts.length && h('p.hint', null, 'Add a price, a label or a title, then drag it into place.'),
        E.texts.length > 0 && h('ul.layers', null, E.texts.map((q, i) => h('li', { 'aria-current': i === sel ? 'true' : null }, h('button', { type: 'button', id: 'x-l' + i, onclick: () => { sel = i; draw(); drawPanel(); } }, short(q.text.replace(/\n/g, ' ') || 'Empty text')), iconBtn('Remove text', 'x', () => { E.texts.splice(i, 1); sel = Math.min(sel, E.texts.length - 1); commit(); draw(); drawPanel(); })))),
        t && [field('Text', h('textarea', { id: 'x-t', rows: 2, maxlength: 400, value: t.text, oninput: e => { t.text = e.target.value; soon(); }, onchange: () => { commit(); drawPanel(); } })),
          field('Font', select('x-f', [['sans', 'Clean'], ['serif', 'Serif'], ['heavy', 'Heavy'], ['mono', 'Typewriter'], ['hand', 'Handwritten']], t.font, now(put('font'))), 'Fonts come from this device, so some may look different elsewhere until you export.'),
          slider('x-s', 'Size', 1, 50, t.size, live(put('size')), () => commit(), v => v + '%'), colour('x-c', 'Colour', t.color, live(put('color')), () => commit()),
          slider('x-o', 'Opacity', 5, 100, t.opacity, live(put('opacity')), () => commit(), v => v + '%'),
          toggle('x-b', 'Bold', t.bold, now(put('bold'))), toggle('x-i', 'Italic', t.italic, now(put('italic'))),
          toggle('x-p', 'Background behind text', !!t.plate, now(v => { t.plate = v ? '#18181d' : ''; })), t.plate && colour('x-pc', 'Background colour', t.plate, live(put('plate')), () => commit())]];
    },
    mark() {
      const m = E.mark, put = k => v => { E.mark = { ...E.mark, [k]: v }; };
      const others = library.items.filter(x => x.edits !== null || x !== it).filter(x => x !== it && x.state === 'ready');
      return [segments('m-t', 'Watermark type', [['none', 'None'], ['text', 'Text'], ['image', 'Logo']], m.type, now(put('type'))),
        m.type === 'text' && field('Text', h('input', { type: 'text', id: 'm-x', maxlength: 80, value: m.text, oninput: e => { put('text')(e.target.value); soon(); }, onchange: () => commit() })), m.type === 'text' && colour('m-c', 'Colour', m.color, live(put('color')), () => commit()),
        m.type === 'image' && [btn(m.logo ? 'Change logo' : 'Choose logo', 'plus', chooseLogo, m.logo ? '' : 'pri', { id: 'm-l' }), h('p.hint', null, 'A PNG with a clear background works best.')],
        m.type !== 'none' && [field('Position', select('m-p', [['tl', 'Top left'], ['tc', 'Top centre'], ['tr', 'Top right'], ['ml', 'Middle left'], ['mc', 'Centre'], ['mr', 'Middle right'], ['bl', 'Bottom left'], ['bc', 'Bottom centre'], ['br', 'Bottom right'], ['tile', 'Repeated across the image']], m.pos, now(put('pos')))),
          slider('m-s', 'Size', 3, 100, m.size, live(put('size')), () => commit(), v => v + '%'), slider('m-o', 'Opacity', 5, 100, m.opacity, live(put('opacity')), () => commit(), v => v + '%'),
          others.length > 0 && btn(`Add to ${many(others.length, 'other image')}`, null, () => copyTo(others, x => { x.mark = structuredClone(E.mark); }, 'Watermark'), '', { id: 'm-all' })]];
    },
    frame: () => [slider('f-r', 'Rounded corners', 0, 100, E.radius, live(v => { E.radius = v; }), () => commit(), v => v + '%'),
      slider('f-b', 'Border', 0, 25, E.border, live(v => { E.border = v; }), () => { commit(); drawPanel(); }, v => v + '%'), E.border > 0 && colour('f-bc', 'Border colour', E.borderColor, live(v => { E.borderColor = v; }), () => commit()),
      slider('f-s', 'Shadow', 0, 100, E.shadow, live(v => { E.shadow = v; }), () => { commit(); drawPanel(); }, v => v + '%'), E.shadow > 0 && slider('f-sb', 'Shadow softness', 5, 100, E.shadowBlur, live(v => { E.shadowBlur = v; }), () => commit()),
      toggle('f-bg', 'Background colour', !!E.bg, now(v => { E.bg = v ? '#ffffff' : ''; }), 'Fills see-through areas and the space around a shadow'), E.bg && colour('f-bgc', 'Background', E.bg, live(v => { E.bg = v; }), () => commit()),
      (E.radius > 0 || E.shadow > 0) && !E.bg && h('p.note', null, 'Corners and shadow are see-through. Save as PNG, WebP or AVIF to keep them.')],
    size() {
      const [w, hh] = ow(), c = E.crop || { w: 1, h: 1 }, nw = Math.round(w * c.w), nh = Math.round(hh * c.h), s = E.size || { w: nw, h: nh }, lock = memory.lock !== false;
      const put = (a, b) => { E.size = a === nw && b === nh ? null : { w: clamp(Math.round(a), 1, 20000), h: clamp(Math.round(b), 1, 20000) }; commit(); draw(); drawPanel(); };
      return [h('div.pair', null, numberField('s-w', 'Width (px)', s.w, v => put(v || nw, lock ? (v || nw) * nh / nw : s.h)), numberField('s-h', 'Height (px)', s.h, v => put(lock ? (v || nh) * nw / nh : s.w, v || nh))),
        toggle('s-l', 'Keep proportions', lock, v => { memory.lock = v; if (v) put(s.w, s.w * nh / nw); else drawPanel(); }),
        h('div.chips', null, [25, 50, 75, 100, 200].map(p => h('button', { type: 'button', id: 's-' + p, onclick: () => put(nw * p / 100, nh * p / 100) }, p + '%'))),
        h('p.hint', null, `Without resizing, this image is ${nw} × ${nh}. ${s.w > nw ? 'It is being enlarged, which does not add detail.' : ''}`)];
    },
  };
  function drawPanel() { if (src) fill(panel, panels[memory.tab]()); }
  async function chooseLogo() {
    pickFiles(false, async list => {
      const x = list[0]; try { await x.ready; const c = await loadSource(x), k = Math.min(1, 1600 / Math.max(c.width, c.height)), key = 'logo' + newId(); logos.set(key, scaleTo(c, c.width * k, c.height * k)); E.mark = { ...E.mark, logo: key }; commit(); draw(); drawPanel(); } catch (e) { toast(explain(e)); }
    });
  }
  function copyTo(list, change, what) {
    const before = list.map(x => [x, x.edits, x.hist]);
    for (const x of list) { const e = x.edits ? structuredClone(x.edits) : freshEdits(); change(e); x.hist = null; setEdits(x, e); }
    toast(`${what} added to ${many(list.length, 'image')}`, 'Undo', () => before.forEach(([x, e, hs]) => { x.hist = hs; setEdits(x, e || freshEdits()); }));
  }
  function drawFoot() {
    const F = FORMATS[fmt.value];
    fill(foot, h('div.pair.end', null, field('Save as', fmt), btn('Download', 'down', save, 'pri', { id: 'e-save' })),
      F.lossy && fmt.value !== 'gif' && h('p.hint', null, `Quality ${settings.quality}. Change it in Settings, or use the Compressor for more control.`),
      h('div.row', null, h('button.link', { type: 'button', id: 'e-look', onclick() { const o = readyItems().filter(x => x !== it); if (!o.length) return toast('Add more images first.'); copyTo(o, x => { x.adj = { ...E.adj }; x.filter = E.filter; x.strength = E.strength; }, 'Adjustments and filter'); } }, 'Copy look to other images'), h('button.link', { type: 'button', id: 'e-send', onclick: () => sendTo('convert', [it], null, false) }, 'Send to Converter')));
  }
  async function save() {
    const b = $('e-save'); if (!src || b.disabled) return; if (cropping) applyCrop();
    b.disabled = true; b.lastChild.textContent = 'Saving'; await pause(30);
    try { const c = renderEdits(src, E), out = await encode(c, fmt.value, settings.quality, { bg: FORMATS[fmt.value].alpha ? '' : settings.bg }); free(c); await saveFile(cleanName(it.name) + (isEdited(E) ? '-edited' : '') + '.' + fmt.value, out); } catch (e) { toast(explain(e)); }
    b.disabled = false; b.lastChild.textContent = 'Download';
  }
  const keys = e => {
    if (document.querySelector('dialog[open]') || !(e.ctrlKey || e.metaKey) || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range') return;
    const k = e.key.toLowerCase(); if (k === 's') { e.preventDefault(); toast('Edits save on their own while the app is open. Use Download, or keep a layered version in the Design Studio.'); } if (k === 'z') { e.preventDefault(); step(e.shiftKey ? 1 : -1); } if (k === 'y') { e.preventDefault(); step(1); }
  };
  addEventListener('keydown', keys);
  const offs = [on('current', open), on('library', open), on('item', x => { if (!it) open(); })];
  drawTabs(); open();
  return () => { token++; removeEventListener('keydown', keys); offs.forEach(f => f()); films.off.forEach(f => f()); };
};
