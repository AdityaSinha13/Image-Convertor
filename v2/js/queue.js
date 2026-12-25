'use strict';
/* Converter, Compressor and Resizer: one queue engine with three sets of options. */

const views = {};
const baseOptions = () => ({ format: settings.format, quality: settings.quality, bg: settings.bg, fill: false, mode: 'none', w: 0, h: 0, pct: 50, fit: 'inside', enlarge: false, maxKB: 0, shrink: true, naming: settings.naming, preset: '' });
const presetOptions = p => ({ format: p.format, quality: p.quality, bg: p.bg || settings.bg, fill: !!p.bg, mode: p.mode, w: p.w, h: p.h, fit: p.fit, enlarge: p.enlarge, maxKB: p.maxKB, shrink: true, preset: p.id });

class Queue {
  constructor(key, words, opts) { Object.assign(this, { key, words, opts, jobs: [], state: 'idle', run: 0 }); }
  has(it) { return this.jobs.some(j => j.item === it); }
  add(items) { for (const item of items) if (!this.has(item)) this.jobs.push({ id: ++uid, key: newId(), q: this.key, item, state: 'idle', name: '' }); emit('queue', this.key); }
  // The options with every default resolved for one image
  options(it) {
    const o = { ...this.opts };
    if (o.format === 'same') o.format = KIND[it.kind] || (it.kind === 'HEIC' && !it.alpha ? 'jpg' : 'png');
    if (FORMATS[o.format].alpha && !o.fill) o.bg = '';
    if (this.key === 'compress') Object.assign(o, { lossyPng: true, recompress: true, keepSmaller: true });
    return o;
  }
  sign(it) { const { naming, preset, ...o } = this.options(it); return JSON.stringify(o) + (it.rev || 0); }
  stale(j) { return j.state === 'done' && j.sign !== this.sign(j.item); }
  todo() { return this.jobs.filter(j => ['idle', 'stopped'].includes(j.state) || this.stale(j)); }
  // Every image becomes a task. The scheduler decides how many run together.
  async start(list = this.todo()) {
    if (!list.length) return; const fresh = this.state === 'idle', run = fresh ? ++this.run : this.run;
    if (fresh) { this.state = 'run'; this.t0 = performance.now(); this.done0 = 0; this.idleMs = 0; say(`${this.words.ing} ${many(list.length, 'image')}`); }
    for (const j of list) { const old = j.task; j.task = null; if (old) Scheduler.cancel(old); j.state = 'wait'; j.out = null; j.cut = false; emit('job', j); }
    for (const j of list) this.launch(j, run); emit('queue', this.key); if (!fresh) return;
    while (this.run === run) { const t = this.jobs.filter(j => j.task && /wait|work/.test(j.state)).map(j => j.task.done.catch(() => {})); if (!t.length) break; await Promise.race([Promise.all(t), new Promise(r => { this.wake = r; })]); }
    if (this.run !== run) return;
    this.state = 'idle'; this.took = performance.now() - this.t0 - this.idleMs; emit('queue', this.key);
    const d = this.jobs.filter(j => j.state === 'done'), b = this.jobs.filter(j => j.state === 'bad').length;
    say(`${many(d.length, 'image')} ready${b ? `, ${b} failed` : ''}`);
    if (settings.autoSave && d.length) this.download();
  }
  launch(j, run) {
    const it = j.item, here1 = () => this.run === run && this.jobs.includes(j);
    const t = j.task = Scheduler.add({ type: { convert: 'conversion', compress: 'compression', resize: 'resize' }[this.key], label: it.file.name, group: this.key, cost: it.w ? Machine.cost(it.w, it.h) : 2e7, run: async task => {
      if (!here1()) throw new Stopped(); j.state = 'work'; emit('job', j); await it.ready; if (it.w) task.cost = Machine.cost(it.w, it.h);
      j.sign = this.sign(it); const out = await processImage(it, this.options(it), here1, task); if (!here1()) throw new Stopped(); return out;
    } });
    t.done.then(out => { if (!here1() || j.task !== t) return; j.out = out; j.state = 'done'; it.made = this.words.done; }, e => { if (!here1() || j.task !== t) return; if (e instanceof Stopped) j.state = 'stopped'; else { j.state = 'bad'; j.err = explain(e); } }).then(() => { if (j.task === t) j.task = null; if (this.run === run) { this.done0++; emit('job', j); emit('queue', this.key); } });
  }
  // Time left, once enough images are finished to judge it fairly
  left() { const n = this.jobs.filter(j => /wait|work/.test(j.state)).length, t = performance.now() - this.t0 - this.idleMs; return this.state === 'run' && this.done0 >= Math.max(3, Machine.lanes() * 2) && t > 2500 && n ? t / this.done0 * n : 0; }
  pause() { if (this.state === 'run') { this.state = 'paused'; this.p0 = performance.now(); Scheduler.pause(this.key); emit('queue', this.key); } }
  resume() { if (this.state === 'paused') { this.state = 'run'; this.idleMs += performance.now() - this.p0; Scheduler.resume(this.key); emit('queue', this.key); } }
  cancel() {
    this.run++; this.state = 'idle'; Scheduler.cancelGroup(this.key); this.wake?.();
    for (const j of this.jobs) { if (j.state === 'wait' || j.state === 'work') { j.state = 'stopped'; emit('job', j); } j.task = null; }
    emit('queue', this.key);
  }
  first(j) { if (j.task) Scheduler.first(j.task); this.jobs = [j, ...this.jobs.filter(x => x !== j)]; emit('queue', this.key); }
  retry(j) { this.start([j]); }
  remove(list) {
    const old = this.jobs; for (const j of list) if (j.task) { const t = j.task; j.task = null; Scheduler.cancel(t); if (/wait|work/.test(j.state)) j.state = 'stopped'; } this.jobs = old.filter(j => !list.includes(j)); emit('queue', this.key); this.wake?.();
    toast(list.length === 1 ? `${short(itemName(list[0].item))} taken off this list` : `${many(list.length, 'image')} taken off this list`, 'Undo', () => {
      const now = this.jobs; list.forEach(j => { if (j.state === 'work' || j.state === 'wait') j.state = 'stopped'; });
      this.jobs = [...old.filter(j => now.includes(j) || list.includes(j) && library.items.includes(j.item)), ...now.filter(j => !old.includes(j))]; emit('queue', this.key);
    });
  }
  names() {   // output names, without clashes
    const pad = String(this.jobs.length).length, day = new Date(), date = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    return uniqueNames(this.jobs.map((j, i) => {
      const it = j.item, f = this.options(it.kind ? it : { kind: 'PNG' }).format, p = j.out || it, ext = j.out?.kept && it.ext === 'jpeg' ? 'jpeg' : f;
      const base = j.name || (this.opts.naming || '{name}').replace(/\{(\w+)\}/g, (m, k) => ({ name: it.name, n: String(i + 1).padStart(pad, '0'), w: p.w || '…', h: p.h || '…', format: f, date })[k] ?? m);
      return { name: cleanName(base) + '.' + ext, job: j };
    }));
  }
  files() { return this.names().filter(n => n.job.state === 'done').map(n => ({ name: n.name, blob: n.job.out.blob })); }
  async download(tick) { try { return await saveFiles(this.files(), this.words.zip, tick); } catch (e) { toast(explain(e)); } }
}
const queues = {
  convert: new Queue('convert', { do: 'Convert', ing: 'Converting', done: 'Converted', zip: 'converted' }, baseOptions()),
  compress: new Queue('compress', { do: 'Compress', ing: 'Compressing', done: 'Compressed', zip: 'compressed' }, { ...baseOptions(), format: 'same' }),
  resize: new Queue('resize', { do: 'Resize', ing: 'Resizing', done: 'Resized', zip: 'resized' }, { ...baseOptions(), format: 'same', quality: 90, mode: 'max', w: 1920 }),
};
on('settings', k => {
  const q = queues.convert.opts;
  if (k === 'format') { q.format = settings.format; q.preset = ''; }
  if (k === 'quality') { q.quality = settings.quality; queues.compress.opts.quality = settings.quality; }
  if (k === 'naming') for (const x of Object.values(queues)) x.opts.naming = settings.naming;
});
on('removed', gone => { for (const q of Object.values(queues)) { q.lost = q.jobs.filter(j => gone.includes(j.item)); q.lost.forEach(j => { if (j.task) { const t = j.task; j.task = null; Scheduler.cancel(t); } if (/wait|work/.test(j.state)) j.state = 'stopped'; }); q.wake?.(); q.jobs = q.jobs.filter(j => !gone.includes(j.item)); emit('queue', q.key); } });
on('restored', back => { for (const q of Object.values(queues)) { const l = (q.lost || []).filter(j => back.includes(j.item)); l.forEach(j => { if (/wait|work/.test(j.state)) j.state = 'stopped'; }); q.jobs.push(...l); q.lost = []; emit('queue', q.key); } });

function sendTo(key, items, opts, go = settings.auto && key === 'convert') {
  const q = queues[key]; document.querySelectorAll('dialog[open]').forEach(d => d.close());
  if (opts) Object.assign(q.opts, opts.preset === undefined ? { preset: '' } : null, opts);
  q.add(items); show(key); if (go) q.start();
}

const leftText = ms => ms < 5000 ? 'A few seconds left' : ms < 90000 ? `About ${Math.round(ms / 5000) * 5} seconds left` : `About ${Math.round(ms / 60000)} minutes left`;

/* ---------- The screen ---------- */
const HEAD = {
  convert: ['Drop images to convert', 'JPG, PNG, WebP, HEIC, AVIF, TIFF, GIF, BMP and SVG. You can also paste, or add a whole folder.'],
  compress: ['Drop images to compress', 'Choose a quality or a maximum file size, then compare before you save.'],
  resize: ['Drop images to resize', 'Set one size for all of them. Proportions are kept unless you say otherwise.'],
};
function queueView(key) {
  return root => {
    const q = queues[key], rows = new Map(), offs = [];
    const take = l => { q.add(l); if (key === 'convert' && settings.auto) q.start(); };
    root.takeFiles = l => take(addFiles(l, true));
    const list = h('ul.jobs'), head = h('div.lhead'), prog = h('div.prog', { hidden: true }), side = h('div.opts'), act = h('div.act'), body = h('div.listbox', null, head, prog, list), empty = h('div');
    const main = h('div.qmain', null, body, empty), grid = h('div.split', null, main, h('aside.panel', { 'aria-label': 'Options' }, side, act));
    root.append(grid);

    const drawHead = () => {
      const n = q.jobs.length, from = library.items.filter(i => i.state !== 'bad' && !q.has(i)), fin = q.jobs.filter(j => j.state === 'done').length;
      body.hidden = !n; empty.hidden = !!n;
      if (!n) fill(empty, dropZone(...HEAD[key], take));
      fill(head, h('h2', null, many(n, 'image')), h('span.grow'),
        from.length > 0 && h('button.link', { type: 'button', id: 'q-from', onclick: () => take(from) }, `Add ${from.length} from workspace`),
        fin > 0 && q.state === 'idle' && h('button.link', { type: 'button', id: 'q-clear', onclick: () => q.remove(q.jobs.filter(j => j.state === 'done')) }, 'Clear finished'),
        canFolder && iconBtn('Add a folder', 'dir', () => pickFiles(true, take), { id: 'q-dir' }));
    };
    const drawProg = () => {
      const busy = q.state !== 'idle', all = q.jobs.filter(j => !['idle', 'stopped'].includes(j.state)).length, fin = q.jobs.filter(j => j.state === 'done' || j.state === 'bad').length;
      prog.hidden = !busy; if (!busy) return;
      fill(prog, h('div', null, h('b', null, q.state === 'paused' ? 'Paused' : `${q.words.ing} ${Math.min(fin + 1, all)} of ${all}`), h('span', null, q.state === 'paused' ? 'Images in progress finish first.' : q.left() ? leftText(q.left()) : '')),
        h('progress', { max: all || 1, value: fin, 'aria-label': 'Images finished' }),
        h('div.row', null, q.state === 'paused' ? btn('Resume', 'play', () => q.resume(), '', { id: 'q-pause' }) : btn('Pause', 'pause', () => q.pause(), '', { id: 'q-pause' }), btn('Cancel', 'x', () => q.cancel(), '', { id: 'q-cancel' })));
    };
    const drawAct = () => {
      const todo = q.todo().length, done = q.jobs.filter(j => j.state === 'done'), bad = q.jobs.filter(j => j.state === 'bad'), again = bad.filter(j => j.item.state !== 'bad'), busy = q.state !== 'idle';
      const a = done.reduce((s, j) => s + j.item.size, 0), b = done.reduce((s, j) => s + j.out.blob.size, 0), staleN = q.jobs.filter(j => q.stale(j)).length, d = b - a;
      fill(act,
        done.length > 0 && !busy && h('div.result', null, h('b', null, `${many(done.length, 'image')} ready`), q.took > 0 && q.done0 > 0 && h('span', { class: 'hint' }, `in ${q.took < 10000 ? (q.took / 1000).toFixed(1) : Math.round(q.took / 1000)} seconds`), bad.length > 0 && h('span.badtxt', null, `${bad.length} failed`),
          h('div.bars', { 'aria-hidden': 'true' }, h('i', { style: `width:${a / Math.max(a, b) * 100}%` }), h('i.new', { style: `width:${b / Math.max(a, b) * 100}%` })),
          h('p', null, `${size(a)} before, ${size(b)} now. `, h('strong', { class: d < 0 ? 'oktxt' : null }, change(a, b)), '.'),
          staleN > 0 && h('p.hint', null, `${staleN === 1 ? 'One image was' : staleN + ' images were'} made with earlier options.`)),
        again.length > 1 && !busy && h('button.link', { type: 'button', id: 'q-retry', onclick: () => q.start(again) }, 'Retry all failed'),
        todo > 0 && !busy && btn(`${q.words.do} ${staleN === todo ? (todo === 1 ? 'again' : `${todo} again`) : many(todo, 'image')}`, null, () => q.start(), done.length && !staleN ? '' : 'pri', { id: 'q-go' }),
        done.length > 0 && !busy && btn(done.length === 1 ? 'Download' : settings.saveAs === 'zip' ? 'Download all as ZIP' : `Download ${done.length} files`, 'down', async e => { const b = e.currentTarget, t = b.lastChild; b.disabled = true; await q.download(p => { t.textContent = `Preparing ZIP, ${Math.round(p * 100)}%`; }); drawAct(); }, staleN ? '' : 'pri', { id: 'q-save' }),
        !q.jobs.length && h('p.hint', null, 'Add images to begin.'));
    };
    const drawRows = () => {
      const names = q.names(), keep = new Set(q.jobs);
      for (const [j, r] of rows) if (!keep.has(j)) { r.el.remove(); rows.delete(j); }
      q.jobs.forEach((j, i) => { let r = rows.get(j); if (!r) { r = jobRow(q, j); rows.set(j, r); } if (list.children[i] !== r.el) list.insertBefore(r.el, list.children[i] || null); r.draw(names[i].name); });
    };
    const drawNames = () => q.names().forEach(n => rows.get(n.job)?.named(n.name));
    const drawSide = () => fill(side, options[key](q, changed => { if (changed !== false) drawSide(); drawAct(); drawRows(); }));
    const soon = calmly(() => { if (!root.isConnected) return; drawHead(); drawProg(); drawAct(); drawRows(); }, () => q.jobs.length);
    offs.push(on('queue', k => k === key && soon()), on('job', j => { const r = rows.get(j); if (r) r.draw(); }), on('item', it => { for (const [j, r] of rows) if (j.item === it) r.draw(); if (!q.jobs.length) soon(); }), on('library', soon), on('settings', () => { drawSide(); soon(); }));
    drawHead(); drawProg(); drawSide(); drawAct(); drawRows();
    root.redrawNames = drawNames;
    return () => offs.forEach(f => f());
  };
}
function jobRow(q, j) {
  const it = j.item, th = thumb(it), orig = h('p.orig', { title: it.file.name }, it.file.name), stat = h('span.stat'), msg = h('p.msg'), was = h('span'), now = h('span'), diff = h('span.diff');
  const inp = h('input.oname', { type: 'text', 'aria-label': `Output name for ${it.file.name}`, maxlength: 160, spellcheck: 'false', onchange() { j.name = inp.value.trim() ? cleanName(inp.value) : ''; document.querySelector('.view')?.redrawNames?.(); } }), ext = h('span.ext');
  const bCmp = iconBtn('Compare', 'cmp', () => compareJob(q, j)), bSave = iconBtn('Download', 'down', () => { const n = q.names().find(x => x.job === j); saveFile(n.name, j.out.blob); }), bRedo = iconBtn('Try again', 'redo', () => q.retry(j)), bTop = iconBtn('Do this one next', 'up', () => q.first(j)), bDel = iconBtn('Take off list', 'x', () => { const n = el.nextElementSibling || el.previousElementSibling; q.remove([j]); requestAnimationFrame(() => (n?.querySelector('.del') || $('add'))?.focus({ preventScroll: true })); });
  bDel.classList.add('del'); bSave.classList.add('get');
  const el = h('li.job', null, th, h('div.names', null, orig, h('div.onamebox', null, inp, ext), msg), h('div.nums', null, was, now), h('div.sd', null, stat, diff), h('div.acts', null, bTop, bCmp, bSave, bRedo, bDel));
  let last = '';
  const named = n => { const m = /^(.*)(\.[^.]+)$/.exec(n); if (document.activeElement !== inp) inp.value = m[1]; ext.textContent = m[2]; };
  const draw = n => {
    if (n) named(n);
    if (th.dataset.t !== it.thumb + it.state) { paintThumb(th, it); th.dataset.t = it.thumb + it.state; }
    const s = it.state === 'load' && j.state === 'idle' ? 'load' : it.state === 'bad' && j.state === 'idle' ? 'bad' : q.stale(j) ? 'stale' : j.state, d = j.state === 'done';
    el.dataset.s = s;
    was.textContent = `${it.w ? `${it.kind}, ${it.w} × ${it.h}, ` : ''}${size(it.size)}`;
    now.textContent = d ? `${j.out.w} × ${j.out.h}, ${size(j.out.blob.size)}` : '';
    diff.textContent = d ? change(it.size, j.out.blob.size) : ''; diff.classList.toggle('oktxt', d && j.out.blob.size < it.size);
    const m = s === 'bad' ? j.err || it.err : d ? j.out.note : it.note; msg.textContent = m || ''; msg.hidden = !m;
    const [ic, t] = { load: ['spin', 'Reading'], idle: ['wait', 'Ready'], wait: ['wait', 'Waiting'], work: ['spin', q.words.ing], done: ['check', j.out?.kept ? 'Kept' : q.words.done], stale: ['redo', 'Options changed'], stopped: ['pause', 'Cancelled'], bad: ['warn', 'Failed'] }[s];
    if (last !== t) { last = t; fill(stat, icon(ic), t); }
    bCmp.hidden = bSave.hidden = !d; bTop.hidden = s !== 'wait'; bRedo.hidden = s !== 'bad' || it.state === 'bad';
  };
  draw(); return { el, draw, named };
}
async function compareJob(q, j) {
  const box = h('div.dloading', null, icon('spin'), 'Preparing the comparison'), d = dialog(j.item.file.name, box, [btn('Download', 'down', () => saveFile(q.names().find(x => x.job === j).name, j.out.blob), 'pri')], 'wide');
  try {
    const src = await loadSource(j.item), kind = await sniff(j.out.blob), b = await decodeFile(j.out.blob, kind), a0 = resized(src, q.options(j.item)), a = a0 === src ? copyCanvas(src) : a0;
    if (!d.isConnected) return;
    box.replaceWith(zoomBox(compareView(a, b, `Original, ${size(j.item.size)}`, `${kind}, ${size(j.out.blob.size)}`)), h('p.hint', null, FORMATS[KIND[kind]]?.lossy || q.options(j.item).lossyPng && j.out.q < 100 ? 'This version loses some detail. Look at edges, text and smooth skies at 100% to judge it.' : 'This version keeps every pixel.'));
  } catch (e) { fill(box, explain(e)); }
}

/* ---------- Options for each tool ---------- */
const formatOptions = same => [...(same ? [['same', 'Same as original']] : []), ...Object.entries(FORMATS).map(([k, f]) => [k, f.label])];
function qualityField(q, redraw, id = 'o-q') {
  const o = q.opts;
  const words = v => `${v}${v >= 90 ? ', very high' : v >= 75 ? ', good' : v >= 55 ? ', visible loss up close' : ', strong loss'}`;
  return slider(id, 'Quality', 10, 100, o.quality, v => { o.quality = v; o.preset = ''; }, () => redraw(), words);
}
function fillFields(q, redraw) {
  const o = q.opts, F = FORMATS[o.format], r = [];
  if (!F || F.alpha) r.push(toggle('o-fill', 'Fill see-through areas', o.fill, v => { o.fill = v; redraw(); }, F ? 'Off keeps transparency' : 'Formats without transparency are always filled'));
  if (!F || !F.alpha || o.fill) r.push(colour('o-bg', 'Fill colour', o.bg, v => { o.bg = v; }, () => redraw()));
  return r;
}
const maxField = (q, redraw) => [numberField('o-max', 'Maximum file size (KB)', q.opts.maxKB, v => { q.opts.maxKB = v; q.opts.preset = ''; redraw(); }, { placeholder: 'No limit', min: 0, max: 100000 }),
  q.opts.maxKB > 0 && toggle('o-shrink', 'Reduce dimensions if needed', q.opts.shrink, v => { q.opts.shrink = v; redraw(); }, 'Used only when lower quality is not enough')];
function namingField(q) {
  const i = h('input', { type: 'text', id: 'o-name', value: q.opts.naming, maxlength: 80, spellcheck: 'false', oninput() { q.opts.naming = i.value; document.querySelector('.view')?.redrawNames?.(); } });
  return field('File names', i, 'Use {name}, {n}, {w}, {h}, {format} or {date}. You can also rename any file in the list.');
}
const options = {
  convert(q, redraw) {
    const o = q.opts, F = FORMATS[o.format], p = settings.presets.find(x => x.id === o.preset), edit = f => v => { f(v); o.preset = ''; redraw(); };
    return [
      field('Preset', select('o-preset', [['', p || !o.preset ? 'Custom' : 'Custom'], ...settings.presets.map(x => [x.id, x.name])], o.preset, v => { const x = settings.presets.find(y => y.id === v); if (x) Object.assign(o, presetOptions(x)); else o.preset = ''; redraw(); }), p?.note),
      h('div.field', null, h('span.lab', { id: 'o-fl' }, 'Convert to'), h('div.formats', { role: 'radiogroup', 'aria-labelledby': 'o-fl' }, Object.entries(FORMATS).map(([k, f]) => h('label', null, h('input', { type: 'radio', name: 'o-f', id: 'o-f-' + k, checked: o.format === k, onchange: edit(() => { o.format = k; o.fill = false; }) }), f.label))), h('p.hint', null, F.about)),
      F.lossy && o.format !== 'gif' && qualityField(q, redraw),
      fillFields(q, () => { o.preset = ''; redraw(); }),
      h('details.more', { id: 'o-more', open: q.more || o.mode !== 'none' || o.maxKB > 0, ontoggle: e => { q.more = e.target.open; } }, h('summary', { id: 'o-sum' }, 'Size and names'),
        h('div', null, field('Dimensions', select('o-mode', [['none', 'Keep original size'], ['max', 'Limit the longest side'], ['box', 'Fit a width and height'], ['percent', 'Percentage']], o.mode, edit(v => { o.mode = v; if (v === 'max' && !o.w) o.w = 1920; if (v === 'box' && !(o.w && o.h)) { o.w = 1080; o.h = 1080; } }))),
          sizeFields(q, edit), maxField(q, redraw), ['jpg', 'png'].includes(o.format) && field('Print resolution', select('o-dpi', [['0', 'Leave unset'], ['72', '72 dpi'], ['96', '96 dpi'], ['150', '150 dpi'], ['300', '300 dpi'], ['600', '600 dpi']], String(o.dpi || 0), v => { o.dpi = +v; redraw(); }), 'Changes the printed size, not the pixels.'), namingField(q))),
      h('button.link', { type: 'button', id: 'o-savep', onclick: () => presetDialog({ ...pick(o), name: '' }) }, 'Save these options as a preset'),
      h('p.hint.foot', null, 'HEIC and SVG can be opened but not made: browsers have no HEIC writer, and turning a photo into SVG would only wrap it.'),
    ];
  },
  compress(q, redraw) {
    const o = q.opts, png = o.format === 'png', same = o.format === 'same', plain = ['tiff', 'bmp', 'gif'].includes(o.format), set = f => v => { f(v); redraw(); };
    return [
      field('Save as', select('o-f', formatOptions(true).filter(([k]) => !['tiff', 'bmp', 'gif'].includes(k)), o.format, set(v => { o.format = v; })), same ? 'HEIC becomes JPG and SVG becomes PNG.' : FORMATS[o.format].about),
      !plain && qualityField(q, redraw),
      h('p.note', null, png ? (o.quality >= 100 ? 'At 100, PNG is saved without any loss.' : `Below 100, PNG is reduced to ${pngColours(o.quality)} colours. That is lossy: gradients can show bands.`) : same ? 'JPG, WebP and AVIF lose some detail at every setting. PNG is lossless only at 100, and uses fewer colours below that.' : `${FORMATS[o.format].label} loses some detail at every setting, including 100.`),
      maxField(q, redraw), fillFields(q, redraw), namingField(q),
    ];
  },
  resize(q, redraw) {
    const o = q.opts, set = f => v => { f(v); redraw(); };
    return [
      h('div.field', null, h('span.lab', null, 'Resize by'), segments('o-mode', 'Resize by', [['max', 'Longest side'], ['box', 'Exact size'], ['percent', 'Percent']], o.mode, set(v => { o.mode = v; if (v === 'box') { o.w ||= 1080; } }))),
      sizeFields(q, set, true),
      field('Common sizes', select('o-common', [['', 'Choose a size'], ...SIZES_FOR.map(([n], i) => [String(i), n])], '', v => { const [, w, hh, fit] = SIZES_FOR[+v] || []; if (!w) return; Object.assign(o, hh ? { mode: 'box', w, h: hh, fit, free: true } : { mode: 'max', w, h: 0 }); if (fit === 'pad') o.fill = true; redraw(); }), 'Starting points only. Platforms change their sizes, so check before a big upload.'),
      toggle('o-big', 'Allow enlarging', o.enlarge, set(v => { o.enlarge = v; }), 'Enlarged images look softer'),
      field('Save as', select('o-f', formatOptions(true), o.format, set(v => { o.format = v; }))),
      (o.format === 'same' || FORMATS[o.format].lossy && o.format !== 'gif') && qualityField(q, redraw),
      fillFields(q, redraw), namingField(q),
    ];
  },
};
const SIZES_FOR = [['Instagram square, 1080 × 1080', 1080, 1080, 'cover'], ['Instagram portrait, 1080 × 1350', 1080, 1350, 'cover'], ['Story or Reel, 1080 × 1920', 1080, 1920, 'cover'], ['Facebook link image, 1200 × 630', 1200, 630, 'cover'], ['Facebook cover, 851 × 315', 851, 315, 'cover'], ['Website banner, 1920 wide', 1920, 0], ['Blog image, 1200 wide', 1200, 0], ['Shop product, 2000 × 2000 on a plain canvas', 2000, 2000, 'pad'], ['Shop thumbnail, 500 × 500 on a plain canvas', 500, 500, 'pad']];
function sizeFields(q, set, full) {
  const o = q.opts;
  if (o.mode === 'percent') return slider('o-pct', 'Percentage', 5, 200, o.pct, v => { o.pct = v; }, set(() => { o.preset = ''; }), v => v + '%');
  if (o.mode === 'max') return numberField('o-w', 'Longest side (px)', o.w, set(v => { o.w = v; }));
  if (o.mode !== 'box') return null;
  const locked = o.fit === 'inside';
  return [h('div.pair', null, numberField('o-w', 'Width (px)', o.w, set(v => { o.w = v; }), { placeholder: 'Auto', min: 0 }), numberField('o-h', 'Height (px)', o.h, set(v => { o.h = v; }), { placeholder: 'Auto', min: 0 })),
    toggle('o-lock', 'Keep proportions', locked, set(v => { o.fit = v ? 'inside' : 'pad'; }), locked ? 'Fits inside this size. Leave one side empty to work it out.' : 'Every image gets exactly this size'),
    !locked && field('Fill the size by', select('o-fit', [['pad', 'Adding space around it'], ['cover', 'Cropping the edges'], ['stretch', 'Stretching (distorts)']], o.fit, set(v => { o.fit = v; })), o.fit !== 'stretch' && (!o.w || !o.h) ? 'Enter both sides to use this.' : null)];
}
const pick = o => Object.fromEntries(['format', 'quality', 'mode', 'w', 'h', 'fit', 'enlarge', 'maxKB'].map(k => [k, o[k]]).concat([['bg', FORMATS[o.format].alpha && !o.fill ? '' : o.bg], ['note', '']]));
function presetDialog(p, onsave) {
  const v = { ...p }, box = h('div.form');
  const draw = () => fill(box,
    field('Name', h('input', { type: 'text', id: 'p-name', value: v.name, maxlength: 60, oninput: e => { v.name = e.target.value; } })),
    field('Format', select('p-f', formatOptions().map(x => x), v.format, x => { v.format = x; if (!FORMATS[x].alpha && !v.bg) v.bg = '#ffffff'; draw(); })),
    FORMATS[v.format].lossy && v.format !== 'gif' && slider('p-q', 'Quality', 10, 100, v.quality, x => { v.quality = x; }),
    field('Dimensions', select('p-m', [['none', 'Keep original size'], ['max', 'Limit the longest side'], ['box', 'Width and height']], v.mode === 'percent' ? 'none' : v.mode, x => { v.mode = x; if (x !== 'none') v.w ||= 1920; draw(); })),
    v.mode === 'max' && numberField('p-w', 'Longest side (px)', v.w, x => { v.w = x; }),
    v.mode === 'box' && [h('div.pair', null, numberField('p-w', 'Width (px)', v.w, x => { v.w = x; }, { min: 0 }), numberField('p-h', 'Height (px)', v.h, x => { v.h = x; }, { min: 0 })), field('Fit', select('p-fit', [['inside', 'Keep proportions, fit inside'], ['pad', 'Exact size, add space'], ['cover', 'Exact size, crop'], ['stretch', 'Exact size, stretch']], v.fit, x => { v.fit = x; }))],
    v.mode !== 'none' && toggle('p-big', 'Allow enlarging', v.enlarge, x => { v.enlarge = x; }),
    FORMATS[v.format].alpha && toggle('p-fill', 'Fill see-through areas', !!v.bg, x => { v.bg = x ? '#ffffff' : ''; draw(); }), v.bg && colour('p-bg', 'Fill colour', v.bg, x => { v.bg = x; }),
    numberField('p-max', 'Maximum file size (KB)', v.maxKB, x => { v.maxKB = x; }, { min: 0, max: 100000, placeholder: 'No limit' }),
    field('Note', h('input', { type: 'text', id: 'p-note', value: v.note || '', maxlength: 140, oninput: e => { v.note = e.target.value; } })));
  draw();
  const d = dialog(p.id ? 'Edit preset' : 'New preset', box, [btn('Cancel', null, () => d.close()), btn('Save preset', null, () => {
    if (!v.name.trim()) { toast('Give the preset a name first.'); $('p-name').focus(); return; }
    if (v.mode === 'percent') v.mode = 'none';
    v.name = v.name.trim(); const list = [...settings.presets];
    if (v.id) list[list.findIndex(x => x.id === v.id)] = v; else { v.id = 'p' + Date.now().toString(36); list.push(v); }
    setting('presets', list); d.close(); toast('Preset saved'); onsave?.(v);
  }, 'pri')]);
}
views.convert = queueView('convert'); views.compress = queueView('compress'); views.resize = queueView('resize');
