'use strict';
/* Projects, versions and the reusable library, kept in this browser with IndexedDB. */

const DB = {
  mem: null, stores: ['projects', 'versions', 'kit'],
  open() {
    return DB.p ??= new Promise(ok => {
      const off = () => { DB.mem = Object.fromEntries(DB.stores.map(s => [s, new Map()])); ok(null); };
      try {
        const r = indexedDB.open('png-studio-ultra', 1)   /* the name from before the rename, kept so that saved projects are not lost */;
        r.onupgradeneeded = () => { for (const s of DB.stores) r.result.createObjectStore(s, { keyPath: 'id' }).createIndex('project', 'project'); };
        r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = off; r.onblocked = off;
      } catch { off(); }
    });
  },
  async tx(store, mode, fn) {
    const d = await DB.open(); if (!d) return fn(null, DB.mem[store]);
    return new Promise((ok, no) => { const t = d.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error?.name === 'QuotaExceededError' ? new Known('This browser has run out of space for projects. Delete or export some first.') : t.error); });
  },
  get: (s, id) => DB.tx(s, 'readonly', (o, m) => o ? o.get(id) : m.get(id)),
  all: s => DB.tx(s, 'readonly', (o, m) => o ? o.getAll() : [...m.values()]),
  put: (s, v) => DB.tx(s, 'readwrite', (o, m) => { if (o) o.put(v); else m.set(v.id, structuredClone(v)); }),
  del: (s, id) => DB.tx(s, 'readwrite', (o, m) => { if (o) o.delete(id); else m.delete(id); }),
};
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const KINDS = { design: ['Design', 'design', 'layers'], scene: ['3D scene', '3d', 'cube'] };

/* An editor registers itself here: serialize() gives {data, assets, thumb}, load() restores it */
const workspaceOf = {};
const openProject = { design: null, scene: null };      // the project each editor has open: {id, name}
const Projects = {
  async save(kind, { name, snapshot, quiet } = {}) {
    const ed = workspaceOf[kind]; if (!ed) return null;
    const cur = openProject[kind] ||= { id: newId(), name: name || `Untitled ${KINDS[kind][0].replace('Design', 'design')}`, created: Date.now() }; if (name) cur.name = name;
    try {
      const s = await ed.serialize(), now = Date.now(), p = { id: cur.id, kind, name: cur.name, created: cur.created || now, updated: now, ...s }; await DB.put('projects', p); cur.saved = now;
      if (snapshot || now - (cur.snap || 0) > 300000) { cur.snap = now; await DB.put('versions', { id: newId(), project: cur.id, at: now, ...s }); await Projects.trim(cur.id); }
      emit('saved', kind); if (!quiet) toast(DB.mem ? 'Saved for this visit only, because storage is blocked here. Export it to keep it.' : `Saved ${short(cur.name)}`); return p;
    } catch (e) { emit('saved', kind); toast(explain(e)); return null; }
  },
  async trim(id) { const v = (await Projects.versions(id)).slice(20); for (const x of v) await DB.del('versions', x.id); },
  versions: async id => (await DB.all('versions')).filter(v => v.project === id).sort((a, b) => b.at - a.at),
  async open(id, version) {
    const p = await DB.get('projects', id); if (!p) return toast('That project is no longer here.');
    openProject[p.kind] = { id: p.id, name: p.name, created: p.created, saved: p.updated, snap: Date.now() };
    pending[p.kind] = version || p; show(KINDS[p.kind][1]); emit('open-' + p.kind);
  },
  async remove(p) { const v = await Projects.versions(p.id); await DB.del('projects', p.id); for (const x of v) await DB.del('versions', x.id); for (const k in openProject) if (openProject[k]?.id === p.id) openProject[k] = null; return async () => { await DB.put('projects', p); for (const x of v) await DB.put('versions', x); }; },
  async copy(p) { await DB.put('projects', { ...p, id: newId(), name: p.name + ' copy', created: Date.now(), updated: Date.now() }); },
  async toFile(p) {
    const assets = {}; for (const [k, b] of Object.entries(p.assets || {})) assets[k] = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
    return new Blob([JSON.stringify({ app: 'PixelVolt', format: 1, kind: p.kind, name: p.name, thumb: p.thumb, data: p.data, assets })], { type: 'application/json' });
  },
  async fromFile(file) {
    if (file.size > 400e6) throw new Known('That project file is too large to open.');
    let j; try { j = JSON.parse(await file.text()); } catch { throw new Known('This is not a PixelVolt project file.'); }
    if (!['PixelVolt', 'PNG Studio Ultra'].includes(j?.app) || !KINDS[j.kind] || typeof j.data !== 'object' || !j.data) throw new Known('This is not a PixelVolt project file.');
    if (j.format > 1) throw new Known('This project was made with a newer version of the app.');
    const assets = {}; for (const [k, u] of Object.entries(j.assets || {})) { const m = /^data:([\w/+.-]*);base64,/.exec(u); if (!m) throw new Known('This project file is damaged.'); assets[k] = new Blob([fromB64(u.slice(m[0].length))], { type: m[1] }); }
    const p = { id: newId(), kind: j.kind, name: String(j.name || 'Imported project').slice(0, 120), created: Date.now(), updated: Date.now(), thumb: /^data:image\/(png|jpeg|webp);base64,/.test(j.thumb) ? j.thumb : '', data: j.data, assets };
    await DB.put('projects', p); return p;
  },
};
const pending = {};      // a project waiting for its editor to open
const autosave = { design: debounce(() => openProject.design && Projects.save('design', { quiet: true }), 1500), scene: debounce(() => openProject.scene && Projects.save('scene', { quiet: true }), 2000) };
function touch(kind) { openProject[kind] ||= { id: newId(), name: `Untitled ${KINDS[kind][0].replace('Design', 'design')}`, created: Date.now() }; openProject[kind].dirty = true; autosave[kind](); }
const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? many(Math.round(s / 60), 'minute') + ' ago' : s < 86400 ? many(Math.round(s / 3600), 'hour') + ' ago' : new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };

/* The strip at the top of each editor: name, save state, history, export */
function projectBar(kind, extra = []) {
  const name = h('input.pname', { type: 'text', id: 'pb-n', 'aria-label': 'Project name', maxlength: 100, spellcheck: 'false', onchange() { const n = name.value.trim() || 'Untitled'; touch(kind); openProject[kind].name = n; Projects.save(kind, { quiet: true }); } }), st = h('span.pstate');
  const draw = () => { const p = openProject[kind]; if (document.activeElement !== name) name.value = p?.name || `Untitled ${KINDS[kind][0].replace('Design', 'design')}`; st.textContent = p?.saved ? 'Saved' : 'Not saved yet'; }; draw();
  const e = h('div.pbar', null, name, st, h('span.grow'), extra, iconBtn('Save now', 'save', () => Projects.save(kind, { snapshot: true }), { id: 'pb-s' }), iconBtn('Version history', 'clock', () => historyDialog(kind), { id: 'pb-h' }), iconBtn('Export project file', 'down', async () => { const p = await Projects.save(kind, { quiet: true }); if (p) saveFile(cleanName(p.name) + '.pixelvolt.json', await Projects.toFile(p)); }, { id: 'pb-e' }));
  e.off = [on('saved', k => k === kind && draw())]; e.draw = draw; return e;
}
async function historyDialog(kind) {
  const p = openProject[kind], v = p ? await Projects.versions(p.id) : [];
  const d = dialog('Version history', v.length ? h('ul.plist.vers', null, v.map(x => h('li', null, h('img', { src: x.thumb, alt: '' }), h('div', null, h('b', null, new Date(x.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })), h('span', null, ago(x.at))), btn('Restore', null, async () => { await Projects.save(kind, { snapshot: true, quiet: true }); d.close(); await Projects.open(p.id, x); toast('Version restored. The one you had is kept in history.'); })))) : h('p', null, 'No versions yet. One is kept each time you save, and about every five minutes while you work. The last 20 are kept.'), [], 'narrow');
}

/* ---------- Projects screen ---------- */
views.projects = root => {
  const box = h('div.projgrid'), input = h('input', { type: 'file', accept: '.json,application/json', hidden: true, id: 'pj-f', onchange: async () => { const f = input.files[0]; input.value = ''; if (f) await take(f); } });
  const take = async f => { try { const p = await Projects.fromFile(f); toast('Project imported', 'Open', () => Projects.open(p.id)); draw(); } catch (e) { toast(explain(e)); } };
  root.takeFiles = async l => { const j = [...l].filter(f => /\.json$/i.test(f.name)); for (const f of j) await take(f); const o = [...l].filter(f => !/\.json$/i.test(f.name)); if (o.length) addFiles(o); };
  root.append(h('div.lhead.gap', null, h('p.hint.grow', null, 'Projects save themselves in this browser. Export the ones that matter, because clearing browser data removes them.'), btn('Import', 'folder', () => input.click(), '', { id: 'pj-i' }), btn('New design', 'layers', () => newProject('design'), '', { id: 'pj-d' }), btn('New 3D scene', 'cube', () => newProject('scene'), 'pri', { id: 'pj-3' })), input, box);
  async function draw() {
    const l = (await DB.all('projects')).sort((a, b) => b.updated - a.updated); if (!root.isConnected) return;
    fill(box, !l.length && h('p.empty', null, 'No projects yet. Start a design or a 3D scene, and it will appear here.'), l.map(p => h('article.proj', null, h('button.pthumb', { type: 'button', 'aria-label': 'Open ' + p.name, onclick: () => Projects.open(p.id) }, p.thumb ? h('img', { src: p.thumb, alt: '' }) : icon(KINDS[p.kind][2])),
      h('div', null, h('b', { title: p.name }, p.name), h('span', null, `${KINDS[p.kind][0]}, ${ago(p.updated)}`)), h('div.pacts', null, iconBtn('Rename', 'pen', () => { const i = h('input', { type: 'text', id: 'pj-n', value: p.name, maxlength: 100 }), d = dialog('Rename project', field('Name', i), [btn('Rename', null, async () => { p.name = i.value.trim() || p.name; await DB.put('projects', p); for (const k in openProject) if (openProject[k]?.id === p.id) openProject[k].name = p.name; d.close(); draw(); }, 'pri')], 'narrow'); i.select(); }), iconBtn('Duplicate', 'copy', async () => { await Projects.copy(p); draw(); }), iconBtn('Export', 'down', async () => saveFile(cleanName(p.name) + '.pixelvolt.json', await Projects.toFile(p))),
        iconBtn('Delete', 'x', async () => { const undo = await Projects.remove(p); draw(); toast('Project deleted', 'Undo', async () => { await undo(); if (root.isConnected) draw(); }); })))));
  }
  draw(); const off = on('saved', draw); return () => off();
};
function newProject(kind) { openProject[kind] = null; pending[kind] = { blank: true }; show(KINDS[kind][1]); emit('open-' + kind); }

/* ---------- Library of reusable parts ---------- */
const Kit = {
  list: async type => (await DB.all('kit')).filter(k => k.type === type).sort((a, b) => a.name.localeCompare(b.name)),
  async add(type, name, data, extra) { const k = { id: newId(), type, name, data, ...extra }; await DB.put('kit', k); emit('kit', type); return k; },
  async remove(k) { await DB.del('kit', k.id); emit('kit', k.type); toast(`${short(k.name)} deleted`, 'Undo', async () => { await DB.put('kit', k); emit('kit', k.type); }); },
};
function askName(title, value, run) { const i = h('input', { type: 'text', id: 'an-n', value, maxlength: 80 }), go = () => { const n = i.value.trim(); if (!n) return i.focus(); d.close(); run(n); }; i.addEventListener('keydown', e => e.key === 'Enter' && go()); const d = dialog(title, field('Name', i), [btn('Cancel', null, () => d.close()), btn('Save', null, go, 'pri')], 'narrow'); i.focus(); i.select(); }
views.library = root => {
  const box = h('div.sets'); root.append(box);
  const row = (k, pic, text, acts) => h('li', null, pic, h('div', null, h('b', null, k.name), h('span', null, text)), acts, iconBtn('Delete ' + k.name, 'x', () => Kit.remove(k)));
  async function draw() {
    const [pal, mat, tpl, flow, grad] = await Promise.all(['palette', 'material', 'template', 'flow', 'gradient'].map(Kit.list)); if (!root.isConnected) return;
    const sec = (t, empty, l, f) => h('section.card', null, h('h2', null, t), l.length ? h('ul.plist.kit', null, l.map(f)) : h('p.hint', null, empty)), sw = c => h('span.miniPal', { 'aria-hidden': 'true' }, c.map(x => h('i', { style: 'background:' + x })));
    fill(box, h('div', null, sec('Colour palettes', 'Save a palette from the Colour Lab.', pal, k => row(k, sw(k.data.slice(0, 5)), k.data.join(', '), iconBtn('Copy colours', 'copy', () => copyText(k.data.join('\n'), 'Palette copied')))), sec('Gradients', 'Save one from the gradient editor in Colour Lab.', grad, k => row(k, h('span.miniPal', { style: 'background:' + gradCss(k.data), 'aria-hidden': 'true' }), `${k.data.stops.length} colours`, iconBtn('Copy CSS', 'copy', () => copyText(gradCss(k.data), 'CSS copied')))), sec('3D materials', 'Save one from the Material panel in the 3D Lab.', mat, k => row(k, h('img.miniPal', { src: k.thumb || '', alt: '' }), 'Use it from the Material panel'))),
      h('div', null, sec('Design templates', 'Save any design as a template from the Design Studio.', tpl, k => row(k, h('img.miniPal', { src: k.thumb || '', alt: '' }), `${k.data.w} × ${k.data.h}`, btn('Use', null, () => { openProject.design = null; pending.design = { data: structuredClone(k.data), assets: k.assets }; show('design'); emit('open-design'); }))), sec('Workflows', 'Build one in Workflows.', flow, k => row(k, h('span.miniPal.ico', null, icon('flow')), many(k.data.length, 'step'), btn('Open', null, () => { flowMem.load(k); show('workflows'); })))));
  }
  draw(); const off = on('kit', draw); return () => off();
};
