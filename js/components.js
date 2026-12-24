'use strict';
/* Controls shared by every tool: fields, pickers, comparison, dialogs, file input and advice. */

let uid = 0;
const field = (label, control, hint) => h('div.field', null, h('label', { for: control.id || null }, label), control, hint && h('p.hint', null, hint));
function slider(id, label, min, max, value, oninput, onchange, fmt = v => v) {
  const out = h('output', { for: id }, fmt(value));
  const i = h('input', { type: 'range', id, min, max, value, oninput() { out.textContent = fmt(+i.value); fillTrack(); oninput?.(+i.value); }, onchange() { onchange?.(+i.value); } });
  const fillTrack = () => i.style.setProperty('--p', (i.value - min) / (max - min) * 100 + '%'); fillTrack();
  i.set = v => { i.value = v; out.textContent = fmt(+v); fillTrack(); };
  const e = h('div.field.range', null, h('label', { for: id }, label), out, i); e.input = i; return e;
}
function numberField(id, label, value, onchange, opt = {}) {
  const i = h('input', { type: 'number', id, inputmode: 'numeric', min: opt.min ?? 1, max: opt.max ?? 30000, value: value || (opt.zero ? 0 : ''), placeholder: opt.placeholder || '', onchange() { let v = i.value === '' ? 0 : Math.round(clamp(+i.value, opt.min ?? 1, opt.max ?? 30000)); if (!Number.isFinite(v)) v = 0; i.value = v || (opt.zero ? 0 : ''); onchange(v); } });
  return field(label, i, opt.hint);
}
const select = (id, options, value, onchange) => h('select', { id, value, onchange: e => onchange(e.target.value) }, options.map(([v, t, off]) => h('option', { value: v, disabled: !!off, selected: v === value }, t)));
function segments(id, label, options, value, onchange) {
  return h('div.seg', { role: 'radiogroup', 'aria-label': label }, options.map(([v, t]) => h('label', null, h('input', { type: 'radio', name: id, id: `${id}-${v}`, value: v, checked: v === value, onchange: () => onchange(v) }), t)));
}
const toggle = (id, label, checked, onchange, hint) => h('div.field.toggle', null, h('label', { for: id }, label, hint && h('small', null, hint)), h('input', { type: 'checkbox', role: 'switch', id, checked: !!checked, onchange: e => onchange(e.target.checked) }));
function colour(id, label, value, oninput, onchange) {
  const t = h('input.hex', { type: 'text', id, value, maxlength: 7, spellcheck: 'false', onchange() { const v = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(t.value.trim()); if (!v) { t.value = p.value; return; } let x = v[1].toLowerCase(); if (x.length === 3) x = [...x].map(c => c + c).join(''); p.value = t.value = '#' + x; oninput(p.value); onchange?.(p.value); } });
  const p = h('input', { type: 'color', value, 'aria-label': label + ', picker', id: id + '-pick', oninput() { t.value = p.value; oninput(p.value); }, onchange() { onchange?.(p.value); } });
  const e = h('div.field', null, h('label', { for: id }, label), h('div.colour', null, p, t)); return e;
}

/* ---------- Picking files ---------- */
let pickTarget = null;
function pickFiles(folder, then) { pickTarget = then || null; $(folder ? 'folder' : 'file').click(); }
const canFolder = 'webkitdirectory' in document.createElement('input') && !matchMedia('(pointer:coarse)').matches;
function dropZone(title, text, then, small) {
  return h('div.drop' + (small ? '.small' : ''), null, !small && h('div.sheets', { 'aria-hidden': 'true' }, h('i', null, 'JPG'), h('i', null, 'HEIC'), h('i', null, icon('up'))),
    h('h2', null, title), h('p', null, text),
    h('div.row', null, btn('Choose images', small && 'plus', () => pickFiles(false, then), 'pri'), canFolder && btn('Choose folder', 'dir', () => pickFiles(true, then)),
      then && readyItems().length > 0 && btn(`Use ${many(readyItems().length, 'workspace image')}`, 'grid', () => then(readyItems()))));
}

/* ---------- Thumbnails and the image strip used by single-image tools ---------- */
function thumb(it, cls = '') {
  const e = h('span.thumb' + cls); paintThumb(e, it); return e;
}
function paintThumb(e, it) {
  e.classList.toggle('on', !!it.thumb && !!it.alpha); e.classList.toggle('bad', it.state === 'bad');
  fill(e, it.thumb ? h('img', { src: it.thumb, alt: '', draggable: 'false' }) : it.state === 'load' ? icon('spin') : (it.ext || '?').slice(0, 4).toUpperCase());
}
function strip() {
  const e = h('div.strip', { role: 'listbox', 'aria-label': 'Choose an image' });
  const draw = () => fill(e, readyItems().map((it, i) => h('button', { type: 'button', id: 'st-' + it.id, role: 'option', 'aria-selected': String(it === current()), title: itemName(it), 'aria-label': itemName(it), onclick: () => setCurrent(it) }, thumb(it))), h('button.add', { type: 'button', 'aria-label': 'Add images', id: 'st-add', onclick: () => pickFiles(false, l => firstReady(l)) }, icon('plus')));
  draw();
  e.off = [on('library', draw), on('item', debounce(draw, 50)), on('current', draw)];
  return e;
}
async function firstReady(list) { for (const it of list) { await it.ready; if (it.state === 'ready') return setCurrent(it); } toast('None of those files could be opened.'); }

/* ---------- Comparison: two canvases and a divider ---------- */
function compareView(a, b, la = 'Before', lb = 'After') {
  const box = h('div.cmp', { style: `--ar:${b.width / b.height};--w:${b.width}px` }), top = h('div.clip', null, a);
  const r = h('input', { type: 'range', min: 0, max: 100, value: 50, step: .5, 'aria-label': `Slide between ${la} and ${lb}`, oninput: () => box.style.setProperty('--x', r.value + '%') });
  box.style.setProperty('--x', '50%');
  box.append(b, top, h('span.tagl', null, la), h('span.tagr', null, lb), h('span.bar', { 'aria-hidden': 'true' }), r);
  a.setAttribute('aria-hidden', 'true'); b.setAttribute('aria-hidden', 'true');
  return box;
}
function zoomBox(view) {
  const box = h('div.zoom', { tabindex: 0, 'aria-label': 'Preview' }, view);
  const seg = segments('zoom' + ++uid, 'Zoom', [['fit', 'Fit'], ['full', '100%']], 'fit', v => box.classList.toggle('full', v === 'full'));
  return h('div.zoomwrap', null, box, seg);
}
const copyCanvas = c => { const n = canvas(c.width, c.height); n.x.drawImage(c, 0, 0); return n; };

/* ---------- Dialog ---------- */
function dialog(title, body, actions = [], cls = '') {
  const back = document.activeElement, d = h('dialog' + (cls && '.' + cls), { 'aria-label': title, onclose() { d.off?.forEach(f => f()); d.remove(); if (back?.isConnected) back.focus({ preventScroll: true }); }, onclick(e) { if (e.target === d) d.close(); } });
  d.append(h('div.dlg', null, h('div.dhead', null, h('h2', null, title), iconBtn('Close', 'x', () => d.close())), h('div.dbody', null, body), actions.length > 0 && h('div.dfoot', null, actions)), h('div.toasts', { role: 'status' }));
  document.body.append(d); d.showModal(); return d;
}
function confirmBox(title, text, yes, run) { const d = dialog(title, h('p', null, text), [btn('Cancel', null, () => d.close()), btn(yes, null, () => { d.close(); run(); }, 'pri')], 'narrow'); }

/* ---------- Advice: plain rules about size, transparency and format ---------- */
function advise(it) {
  const r = [], mp = it.w * it.h / 1e6, long = Math.max(it.w, it.h), add = (text, label, go) => r.push({ text, label, go });
  const photo = !it.graphic, compress = o => () => sendTo('compress', [it], o), convert = o => () => sendTo('convert', [it], o);
  if (it.state !== 'ready') return r;
  const real = KIND[it.kind] || it.kind.toLowerCase(), said = { jpeg: 'jpg', jfif: 'jpg', tif: 'tiff', heif: 'heic' }[it.ext] || it.ext;
  if (said && real !== said) add(`This file is really a ${it.kind}, although its name ends in .${it.ext}. Some sites reject files like this.`, 'Convert it', convert({ format: KIND[it.kind] === 'png' ? 'png' : 'jpg' }));
  if (it.frames > 1) add('This image is animated. Every tool here gives a still image of its first frame.');
  if (long > 6000 || mp > 30) add(`At ${it.w} × ${it.h} (${mp.toFixed(0)} megapixels) this is far larger than screens or listings need. Keep the original for print, and use a smaller copy online.`, 'Resize to 2000 px', () => sendTo('resize', [it], { mode: 'max', w: 2000 }));
  else if (it.size > 2 * 1048576 && long > 2400) add(`${size(it.size)} is heavy for a web page. A 1920 px WebP is usually many times smaller.`, 'Use the website preset', () => sendTo('convert', [it], presetOptions(settings.presets.find(p => p.id === 'web') || PRESETS[2])));
  if (it.kind === 'HEIC') add('HEIC does not open everywhere. JPG is the safe choice for sharing, PNG for further editing.', 'Convert to JPG', convert({ format: 'jpg', quality: 90 }));
  if (it.kind === 'TIFF' || it.kind === 'BMP') add(`${it.kind} files are large and most websites do not show them.`, `Convert to ${it.alpha ? 'PNG' : 'JPG'}`, convert({ format: it.alpha ? 'png' : 'jpg', quality: 90 }));
  if (it.alpha) add('This image has see-through areas. Use PNG, WebP or AVIF to keep them. JPG would fill them with a colour.', it.size > 512000 && it.kind === 'PNG' ? 'Convert to WebP' : null, convert({ format: 'webp', quality: 85 }));
  else if (it.kind === 'PNG' && photo && it.size > 400000) add('This is a photo saved as PNG. JPG or WebP at quality 80 to 85 looks almost the same at a fraction of the size, though some detail is lost for good.', 'Compress as WebP', compress({ format: 'webp', quality: 82 }));
  else if (it.kind === 'JPG' && it.graphic) add('This looks like a graphic or screenshot. JPG blurs sharp edges, so export future copies from the source as PNG or WebP.');
  if (it.kind === 'JPG' && photo && it.size / (it.w * it.h) > .55 && it.size > 600000) add('This JPG was saved at very high quality. Quality 80 to 85 usually cuts the size by half or more with little visible change.', 'Compress at 82', compress({ format: 'jpg', quality: 82 }));
  if (long < 1000 && it.kind !== 'SVG') add(`The longest side is ${long} px. Many marketplaces want about 1000 px or more for zoom. Enlarging does not add detail, so look for a bigger original.`);
  if (Math.abs(it.w / it.h - 1) > .02 && long >= 1000) add('This image is not square. Marketplace main images usually are.', 'Use the Amazon preset', () => sendTo('convert', [it], presetOptions(settings.presets.find(p => p.id === 'amazon') || PRESETS[0])));
  return r;
}
const adviceList = (list, max = 9) => h('ul.advice', null, list.slice(0, max).map(a => h('li', null, icon('bulb'), h('div', null, a.who && h('b', null, a.who + ' '), a.text), a.label && h('button.link', { type: 'button', onclick: a.go }, a.label))));
