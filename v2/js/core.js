'use strict';
/* PixelVolt: shared helpers, settings, saving, ZIP and the image library. */

/* ---------- DOM ---------- */
const $ = id => document.getElementById(id);
const PROPS = new Set(['value', 'checked', 'disabled', 'hidden', 'selected', 'draggable', 'multiple', 'open']);
// Builds an element. Text is always added as text, never as markup.
function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.'), e = document.createElement(name || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false && !PROPS.has(k)) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'data') Object.assign(e.dataset, v);
    else if (k === 'style') e.style.cssText = v;
    else if (PROPS.has(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(Infinity).filter(x => x != null && x !== false));
  if (props?.value != null && name === 'select') e.value = props.value;
  return e;
}
function icon(name) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
  s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + name); s.append(u);
  return s;
}
const btn = (label, ic, onclick, cls = '', extra) => h('button.btn' + (cls && '.' + cls.replaceAll(' ', '.')), { type: 'button', onclick, ...extra }, ic && icon(ic), label);
const iconBtn = (label, ic, onclick, extra) => h('button.btn.icon', { type: 'button', 'aria-label': label, 'data-tip': label, onclick, ...extra }, icon(ic));
// Replaces a node's children and keeps keyboard focus on the control with the same id
function fill(el, ...kids) {
  const id = el.contains(document.activeElement) && document.activeElement.id;
  el.replaceChildren(...kids.flat(Infinity).filter(x => x != null && x !== false));
  if (id) $(id)?.focus({ preventScroll: true });
  return el;
}

/* ---------- Events ---------- */
const bus = new EventTarget();
const emit = (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail }));
const on = (name, fn) => { const f = e => fn(e.detail); bus.addEventListener(name, f); return () => bus.removeEventListener(name, f); };

/* ---------- Small utilities ---------- */
class Known extends Error {}      // an error whose message is written for the person
class Stopped extends Error {}    // work the person cancelled
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const many = (n, w) => n.toLocaleString('en-IN') + ' ' + w + (n === 1 ? '' : 's');
const pause = ms => new Promise(r => setTimeout(r, ms));
const size = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(2) + ' GB';
const short = (n, m = 30) => n.length > m ? n.slice(0, m - 12) + '…' + n.slice(-10) : n;
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(fn, ms, ...a); }; };
const perFrame = fn => { let q = 0; return () => { if (!q) q = requestAnimationFrame(() => { q = 0; fn(); }); }; };
// Redraws at most once a frame, and only a few times a second when a list is long
const calmly = (fn, count) => { let t = 0, last = 0; return () => { if (t) return; const gap = Math.min(700, Math.max(0, count() - 40) * 2.5), wait = Math.max(0, last + gap - performance.now()); t = setTimeout(() => requestAnimationFrame(() => { t = 0; last = performance.now(); fn(); }), wait); }; };
const change = (a, b) => { if (b / a >= 3) return `${b / a >= 10 ? Math.round(b / a) : (b / a).toFixed(1)} times larger`; const p = Math.round((b - a) / a * 100); return p === 0 ? 'same size' : p < 0 ? `${-p}% smaller` : `${p}% larger`; };
const cleanName = n => n.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '').trim().slice(0, 180) || 'image';

/* ---------- Messages ---------- */
const notes = [];   // the last messages, for the notifications list
const TROUBLE = /could not|cannot|can’t|failed|blocked|not a |not an |no longer|not available|too (large|many|small|heavy)|went wrong|damaged|run out|did not|needs /i;
function toast(text, action, run) {
  const bad = TROUBLE.test(text), t = h('div.toast' + (bad ? '.bad' : ''), null, icon(bad ? 'warn' : 'ok'), h('span', null, text));
  notes.unshift({ text, bad, at: Date.now() }); notes.length = Math.min(notes.length, 40); emit('note');
  if (action) t.append(h('button', { type: 'button', onclick() { t.remove(); run(); } }, action));
  const box = document.querySelector('dialog[open] .toasts') || $('toasts');
  box.append(t);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 220); }, action ? 8000 : 5000);
}
const say = t => { $('live').textContent = t; };
const explain = e => e instanceof Known ? e.message : 'Something went wrong with this image. Try again, or try a smaller copy.';

/* ---------- Settings, kept in this browser ---------- */
const PRESETS = [
  { id: 'amazon', name: 'Amazon Product Listing', format: 'jpg', quality: 90, mode: 'box', w: 2000, h: 2000, fit: 'pad', bg: '#ffffff', enlarge: false, maxKB: 0, note: 'White square canvas. Check the current image rules for your category.' },
  { id: 'instagram', name: 'Instagram', format: 'jpg', quality: 88, mode: 'box', w: 1080, h: 1350, fit: 'inside', bg: '#ffffff', enlarge: false, maxKB: 0, note: 'Fits a tall feed post without cropping.' },
  { id: 'web', name: 'Website Optimization', format: 'webp', quality: 78, mode: 'max', w: 1920, h: 0, fit: 'inside', bg: '', enlarge: false, maxKB: 0, note: 'Small files that keep transparency.' },
  { id: 'whatsapp', name: 'WhatsApp', format: 'jpg', quality: 82, mode: 'max', w: 1600, h: 0, fit: 'inside', bg: '#ffffff', enlarge: false, maxKB: 1000, note: 'Quick to send. WhatsApp may still compress it again.' },
  { id: 'print', name: 'High-Resolution Print', format: 'tiff', quality: 100, mode: 'none', w: 0, h: 0, fit: 'inside', bg: '', enlarge: false, maxKB: 0, note: 'Full size, no quality loss, tagged 300 dpi. Colours stay sRGB, not CMYK.' },
  { id: 'logo', name: 'Transparent Logo', format: 'png', quality: 100, mode: 'max', w: 2000, h: 0, fit: 'inside', bg: '', enlarge: false, maxKB: 0, note: 'Keeps the see-through background.' },
];
const DEFAULTS = {
  theme: 'dark', accent: 'volt', format: 'png', quality: 82, svgSide: 2000, naming: '{name}', auto: true, view: 'grid',
  autoSave: false, rail: false, keep: true, performance: { lanes: 'auto', gpu: 'auto', workers: true, scene: 'auto' }, saveAs: 'zip', keys: true, bg: '#ffffff', presets: PRESETS,
};
const settings = structuredClone(DEFAULTS); let localCopy = false;
try {
  localCopy = !!(localStorage.getItem('pixelvolt') || localStorage.getItem('png-studio-pro')); const old = localStorage.getItem('pixelvolt') ? null : localStorage.getItem('png-studio-pro');   // settings from before the rename are carried over
  const s = JSON.parse(localStorage.getItem('pixelvolt') || old || '{}'); if (old && s.accent === 'indigo') s.accent = 'volt'; if (old && s.theme === 'system') s.theme = 'dark';
  for (const k in DEFAULTS) if (typeof s[k] === typeof DEFAULTS[k] && Array.isArray(s[k]) === Array.isArray(DEFAULTS[k])) settings[k] = s[k];
  settings.performance = { ...DEFAULTS.performance, ...settings.performance };
  settings.presets = settings.presets.filter(p => p && p.id && p.name && p.format);
} catch { /* storage is off: defaults are used */ }
function setting(key, value) {
  settings[key] = value;
  try { localStorage.setItem('pixelvolt', JSON.stringify(settings)); } catch { /* not saved, still works now */ }
  applyLook(); emit('settings', key);
}
const ACCENTS = { volt: ['#6d2bf2', '#8450ff'], indigo: ['#4b40e0', '#665bf2'], violet: ['#7434db', '#8149ee'], blue: ['#1d5fd6', '#2c6be0'], teal: ['#0b7268', '#0e7a6f'], rose: ['#c02561', '#cb326c'], graphite: ['#3b3b46', '#62626f'] };
const isDark = () => settings.theme === 'system' ? (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light')) === 'dark' : settings.theme === 'dark';
function applyLook() {
  const r = document.documentElement, a = ACCENTS[settings.accent] || ACCENTS.volt;
  if (settings.theme === 'system') delete r.dataset.mode; else r.dataset.mode = settings.theme;
  r.style.setProperty('--al', a[0]); r.style.setProperty('--ad', a[1]);
}
applyLook();

/* ---------- Saving files ---------- */
const hosted = !!window.claude?.use;
const saver = hosted ? window.claude.use('downloads').catch(() => null) : null;
const HOST_TYPES = /\.(gif|png|jpe?g|webp|tiff?|txt|json|svg|zip|csv)$/i;   // what Claude's viewer lets a page save directly
async function saveFile(name, blob, quiet) {
  try {
    if (!hosted) {
      const a = h('a', { href: URL.createObjectURL(blob), download: name });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      return true;
    }
    const d = await saver;
    if (!d) { toast('Downloads are not available in this view. Open the page in Claude while signed in.'); return false; }
    if (!HOST_TYPES.test(name)) {   // AVIF, BMP and similar go inside a ZIP there
      const z = await zip([{ name, blob }]);
      await d.save({ filename: name.replace(/\.[^.]+$/, '') + '.zip', data: z });
      toast(`Saved in a ZIP, because Claude cannot save .${name.split('.').pop()} files directly.`);
      return true;
    }
    await d.save({ filename: name, data: blob });
    if (!quiet) toast('Saved ' + short(name));
    return true;
  } catch (e) {
    toast(e?.code === 'declined' ? 'Download cancelled. Your images are still here.' : e?.code === 'rate_limited' ? 'Another download is still open. Finish it, then try again.' : 'That could not be saved here. Try the downloaded version of the app.');
    return false;
  }
}
async function saveFiles(list, label, progress) {
  if (!list.length) return false;
  list = uniqueNames(list);
  if (list.length === 1) return saveFile(list[0].name, list[0].blob);
  if (settings.saveAs === 'files') {
    for (const f of list) { if (!await saveFile(f.name, f.blob, true)) return false; await pause(250); }
    toast(many(list.length, 'file') + ' saved'); return true;
  }
  return saveFile(`${label}-${list.length}-images.zip`, await zip(list, progress));
}
function uniqueNames(list) {
  const used = new Set();
  return list.map(f => {
    const name = cleanName(f.name), m = /^(.*?)(\.[^.]+)?$/.exec(name);
    let n = name;
    for (let k = 2; used.has(n.toLowerCase()); k++) n = `${m[1]} (${k})${m[2] || ''}`;
    used.add(n.toLowerCase());
    return { ...f, name: n };
  });
}
// ZIP writer. Images are already compressed, so they are stored as they are and never all copied into memory.
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 8; k--;) n = n & 1 ? n >>> 1 ^ 0xedb88320 : n >>> 1; return n; });
async function crc32(blob, tick) {
  let c = ~0;
  for (let p = 0; p < blob.size; p += 4194304) {
    const b = new Uint8Array(await blob.slice(p, p + 4194304).arrayBuffer());
    for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ c >>> 8;
    tick?.(b.length);
  }
  return ~c >>> 0;
}
async function zip(list, progress) {
  const total = list.reduce((a, f) => a + f.blob.size, 0), parts = [], end = [], enc = new TextEncoder(), now = new Date();
  if (total > 4e9 || list.length > 65000) throw new Known('That is too much for one ZIP. Remove some images, or save them in smaller groups.');
  const time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, date = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate();
  let at = 0, read = 0;
  for (const { name, blob } of list) {
    const crc = await crc32(blob, n => { read += n; progress?.(read / total); }), nm = enc.encode(name), d = new DataView(new ArrayBuffer(26));
    [[0, 20], [2, 0x800], [6, time], [8, date], [22, nm.length]].forEach(([o, v]) => d.setUint16(o, v, true));
    [[10, crc], [14, blob.size], [18, blob.size]].forEach(([o, v]) => d.setUint32(o, v, true));
    const tail = new DataView(new ArrayBuffer(14)); tail.setUint32(10, at, true);
    parts.push('PK\x03\x04', d.buffer, nm, blob); end.push('PK\x01\x02', new Uint8Array([20, 0]), d.buffer, tail.buffer, nm);
    at += 30 + nm.length + blob.size;
  }
  const dir = new Blob(end), e = new DataView(new ArrayBuffer(18));
  e.setUint16(4, list.length, true); e.setUint16(6, list.length, true); e.setUint32(8, dir.size, true); e.setUint32(12, at, true);
  return new Blob([...parts, dir, 'PK\x05\x06', e.buffer], { type: 'application/zip' });
}
async function copyText(t, what = 'Copied') {
  try { await navigator.clipboard.writeText(t); toast(what); }
  catch { toast('Copying is blocked here. The value is ' + t.slice(0, 60)); }
}

/* ---------- Library: every image in the app lives here once ---------- */
const LIMITS = { file: 500 * 1048576, count: 2000, pixels: matchMedia('(pointer:coarse)').matches ? 64e6 : 268e6, side: 32767, svg: 20 * 1048576 };
const library = { items: [], current: null };
let nextId = 1;
const byId = id => library.items.find(i => i.id === id);
const readyItems = () => library.items.filter(i => i.state === 'ready');
function current() {
  if (!library.items.includes(library.current) || library.current?.state !== 'ready') library.current = readyItems()[0] || null;
  return library.current;
}
function setCurrent(item) { library.current = item; emit('current', item); }
// Adds files and returns their items at once; each is checked and measured in the background
function addFiles(files, quiet) {
  const added = [];
  let hidden = 0, over = 0;
  for (const file of files) {
    if (/^(\.|Thumbs\.db$|desktop\.ini$)/i.test(file.name)) { hidden++; continue; }
    if (library.items.length >= LIMITS.count) { over++; continue; }
    const it = { id: nextId++, file, name: file.name.replace(/\.[^.]+$/, '') || 'image', ext: (/\.([a-z0-9]{1,5})$/i.exec(file.name)?.[1] || '').toLowerCase(), size: file.size, state: 'load', key: '', kind: '', w: 0, h: 0, thumb: '', note: '', edits: null };
    it.ready = new Promise(r => { it.done = r; });
    library.items.push(it); added.push(it);
  }
  if (over) toast(`The workspace holds up to ${LIMITS.count} images, so ${over} were left out.`);
  else if (!added.length) toast(hidden ? 'Only hidden system files were found there.' : 'No files were found there.');
  else if (!quiet) toast(many(added.length, 'image') + ' added');
  if (added.length) { emit('library'); inspectAll(); }
  return added;
}
// Several files are read at once, in workers. Each is one task, so a bad file never holds up the rest.
let looking = 0;
function inspectAll() {
  for (const it of library.items) {
    if (it.state !== 'load' || it.task) continue; looking++;
    it.task = Scheduler.add({ type: 'thumbnail', label: it.file.name, group: 'import', priority: 5, quiet: true, cost: 6e6, run: task => inspect(it, task) });
    it.task.done.then(() => { it.state = 'ready'; }, e => { it.state = 'bad'; it.err = e instanceof Stopped ? 'Reading this file was cancelled.' : explain(e); }).then(() => { it.task = null; it.done(); emit('item', it); if (!--looking) emit('library'); });
  }
}
function removeItems(gone) {
  if (!gone.length) return;
  const old = library.items;
  library.items = old.filter(i => !gone.includes(i)); emit('library'); emit('removed', gone);
  toast(gone.length === 1 ? 'Removed ' + short(gone[0].file.name) : many(gone.length, 'image') + ' removed', 'Undo', () => {
    const kept = new Set(library.items);
    library.items = [...old.filter(i => kept.has(i) || gone.includes(i)), ...library.items.filter(i => !old.includes(i))];
    emit('library'); emit('restored', gone); inspectAll();
  });
}
const itemName = it => it.name + (it.ext ? '.' + it.ext : '');
