'use strict';
/* Live demonstrations on the home page. They call the same functions as the app itself. */

let demoOff = null, demoRun = 0, demoStage = null;
const own = {};      // a picture the visitor added, shared by the demos that take one
const samplePic = async k => { const i = new Image(); i.src = Samples[k]; await i.decode(); const c = canvas(i.naturalWidth, i.naturalHeight, true); c.x.drawImage(i, 0, 0); return c; };
function stopDemo() { demoRun++; demoOff?.(); demoOff = null; demoStage?.dispose(); demoStage = null; for (const m of ['cut-small', 'restore']) AI.stop(m); }
function pauseDemo(away) { if (demoStage && !demoStage.lost && demoStage.doc) demoStage.play(!away && !calm()); }

async function startDemo(id, view, ctl) {
  stopDemo(); const my = demoRun, alive = () => my === demoRun; view.classList.remove('dim'); fill(view, h('div.dloading', null, icon('spin'), 'Starting')); fill(ctl);
  try { await DEMOS[id](view, ctl, alive); } catch (e) { if (alive() && !(e instanceof Stopped)) fill(view, h('p.empty', null, explain(e))); }
}
const endRow = (...b) => h('div.end', null, b);
const yours = (id, then) => btn(own.file ? 'Change picture' : 'Use my picture', 'image', () => pickFiles(false, async l => { try { await l[0].ready; if (l[0].state !== 'ready') throw new Known(l[0].err || 'That picture could not be opened.'); const c = await loadSource(l[0]), k = Math.min(1, 1400 / Math.max(c.width, c.height)); own.file = l[0]; own.pic = scaleTo(c, c.width * k, c.height * k, true); then(); } catch (e) { toast(explain(e)); } }), '', { id: 'dm-own' });
async function toLibrary(c, name) { const b = await encode(c, 'png'), l = addFiles([new File([b], name + '.png', { type: 'image/png' })], true); await l[0].ready; setCurrent(l[0]); return l[0]; }
const goTo = (label, run) => btn(label, 'go', run, 'pri', { id: 'dm-go' });
const picture = async k => own.pic || samplePic(k);

const DEMOS = {
  async edit(view, ctl, alive) {
    const src = await picture('room'); if (!alive()) return; const e = freshEdits(); e.adj = { ...e.adj, warmth: 22, contrast: 10, exposure: 8 }; let out;
    const draw = perFrame(() => { if (!alive()) return; const c = renderEdits(src, e, 1100); if (out && out.width === c.width) { out.x.drawImage(c, 0, 0); free(c); } else { out = c; fill(view, compareView(copyCanvas(src), out)); } });
    const S = (k, n) => slider('dm-' + k, n, -100, 100, e.adj[k], v => { e.adj[k] = v; draw(); });
    fill(ctl, S('exposure', 'Exposure'), S('contrast', 'Contrast'), S('warmth', 'Warmth'), field('Filter', select('dm-f', Object.entries(FILTERS).map(([k, [n]]) => [k, n]), 'none', v => { e.filter = v; draw(); })),
      endRow(yours('edit', () => startDemo('edit', view, ctl)), goTo('Keep editing', async () => { const it = own.file || await toLibrary(src, 'armchair'); setCurrent(it); it.edits = structuredClone(e); emit('item', it); show('edit'); }))); draw();
  },
  async cut(view, ctl, alive) {
    const src = await picture('room'); if (!alive()) return; const shown = copyCanvas(src); shown.className = 'dim'; const box = c => h('div.fit', { style: `--ar:${c.width / c.height};--w:1400px` }, c); fill(view, box(shown)); let done = null, back = 'none';
    const paint = () => { const c = canvas(done.width, done.height); if (back !== 'none') { c.x.fillStyle = back; c.x.fillRect(0, 0, c.width, c.height); } c.x.drawImage(done, 0, 0); fill(view, box(c)); };
    const row = () => fill(ctl, done ? h('div.field.seged', null, h('span.lab', null, 'New background'), segments('dm-b', 'New background', [['none', 'Clear'], ['#ffffff', 'White'], ['#ffb45c', 'Amber'], ['#7a3cff', 'Violet']], back, v => { back = v; paint(); })) : [btn('Remove the background', 'spark', run, 'pri', { id: 'dm-run' }), h('p.hint', null, 'The first run loads the AI engine and a small model, about 23 MB. The picture stays on your device.')], endRow(yours('cut', () => startDemo('cut', view, ctl)), done && goTo('Open the cut-out', async () => { await toLibrary(done, 'cut-out'); show('design'); await openDesignWith([current()]); })));
    async function run() {
      const p = h('progress', { max: 1, value: 0 }), t = h('span', null, 'Loading the model'), b = h('div.bload', null, t, p, btn('Cancel', 'x', () => startDemo('cut', view, ctl))); view.append(b); ctl.inert = true;
      try { const m = await aiCut(src, { model: 'cut-small', fine: 1 }, (s, v) => { t.textContent = s; if (v == null) p.removeAttribute('value'); else p.value = v; }); if (!alive()) return; done = applyMask(src, m); paint(); row(); } catch (e) { if (alive()) { b.remove(); toast(explain(e)); } } finally { ctl.inert = false; }
    }
    row();
  },
  async enlarge(view, ctl, alive) {
    let src = own.pic ? scaleTo(own.pic, own.pic.width * Math.min(1, 320 / Math.max(own.pic.width, own.pic.height)), own.pic.height * Math.min(1, 320 / Math.max(own.pic.width, own.pic.height)), true) : await samplePic('small'); if (!alive()) return;
    const plain = () => { const c = canvas(src.width * 4, src.height * 4); c.x.imageSmoothingQuality = 'high'; c.x.drawImage(src, 0, 0, c.width, c.height); return c; }, first = plain(); first.className = 'dim'; fill(view, h('div.fit', { style: `--ar:${first.width / first.height};--w:1400px` }, first)); let done = null;
    const row = () => fill(ctl, done ? h('div.stats', null, h('b', null, `${src.width} × ${src.height} to ${done.width} × ${done.height}`), 'Left: ordinary stretching. Right: Real-ESRGAN.') : [btn('Enlarge 4 times', 'upscale', run, 'pri', { id: 'dm-run' }), h('p.hint', null, `This picture is only ${src.width} × ${src.height} px. The first run loads about 27 MB, then works on your processor.`)], endRow(yours('enlarge', () => startDemo('enlarge', view, ctl)), done && goTo('Open the result', async () => { await toLibrary(done, 'enlarged'); show('edit'); })));
    async function run() {
      const p = h('progress', { max: 1, value: 0 }), t = h('span', null, 'Loading the model'), b = h('div.bload', null, t, p, btn('Cancel', 'x', () => startDemo('enlarge', view, ctl))); view.append(b); ctl.inert = true;
      try { const r = await aiRestore(src, 4, .5, (s, v) => { t.textContent = s; if (v == null) p.removeAttribute('value'); else p.value = v; }, alive); if (!alive()) return; done = r; fill(view, compareView(plain(), done, 'Stretched', 'PixelVolt')); row(); } catch (e) { if (alive()) { b.remove(); toast(explain(e)); } } finally { ctl.inert = false; }
    }
    row();
  },
  mockup: (view, ctl, alive) => stage3d(view, ctl, alive, 'd-mockup', async (assets, o) => { assets.set('lab', { kind: 'image', blob: await (await blobOf(Samples.label)), img: own.pic || await samplePic('label') }); S3.assets.set('lab', assets.get('lab')); const d = mockScene({ ...MOCKS.bottles[1], form: o.form, asset: 'lab', rig: o.rig, bodyColor: '#fbf9ff', stoneMat: 'glossy', stone: o.rig === 'volt' ? '#2a1466' : '#e9e4f5', spin: true }); return d; },
    { form: 'bottle', rig: 'volt' }, (o, redo) => [seg('dm-form', 'Product', [['bottle', 'Bottle'], ['box', 'Box'], ['tube', 'Jar']], o.form, v => { o.form = v; redo(); }), seg('dm-rig', 'Light', [['volt', 'Violet'], ['product', 'Studio'], ['gold', 'Gold']], o.rig, v => { o.rig = v; redo(); })], true),
  world: (view, ctl, alive) => stage3d(view, ctl, alive, 'd-world', (as, o) => { const d = structuredClone(Examples['sunset-sea'].data), r = applyRig(d, o.rig); r.ground.on = false; if (o.rig === 'volt') { r.bg.a = '#2a1470'; r.bg.b = '#ff8a5c'; } const w = r.nodes.find(n => n.type === 'water'); if (o.h != null) w.water.height = o.h; o.h ??= w.water.height; return r; },
    { rig: 'volt' }, (o, redo, eng) => [seg('dm-rig', 'Time of day', [['volt', 'Dusk'], ['sunset', 'Sunset'], ['night', 'Night']], o.rig, v => { o.rig = v; redo(); }), slider('dm-h', 'Waves', 0, 60, Math.round((o.h || .06) * 100), v => { o.h = v / 100; redo(true); })]),
  particles: (view, ctl, alive) => stage3d(view, ctl, alive, 'd-particles', (as, o) => { const d = applyRig(STARTERS.party[1](), ['fireflies', 'sparks', 'magical', 'stars', 'energy', 'dust', 'magic'].includes(o.k) ? 'night' : 'volt'), t = d.nodes.find(n => n.geo?.text); t.geo.text = 'VOLT'; t.mat = { ...t.mat, color: '#f4eeff' }; d.nodes = d.nodes.filter(n => n.type !== 'parts'); d.nodes.push(partNode(o.k)); return d; },
    { k: 'confetti' }, (o, redo) => [field('Particles', select('dm-k', Object.entries(PARTS).map(([k, [n]]) => [k, n]), o.k, v => { o.k = v; redo(); }))]),
  neon: (view, ctl, alive) => stage3d(view, ctl, alive, 'd-neon', (as, o) => { const d = structuredClone(Examples['neon-sign'].data), t = d.nodes.find(n => n.geo?.text); t.geo.text = o.t || ' '; t.geo.size = Math.min(1, 4.2 / Math.max(3, o.t.length)); if (o.c) t.mat = { ...t.mat, emis: o.c, color: o.c }; return d; },
    { t: 'VOLT', c: '' }, (o, redo) => [field('Your word', h('input', { type: 'text', id: 'dm-t', maxlength: 12, value: o.t, spellcheck: 'false', oninput: debounce(e => { o.t = $('dm-t').value.replace(/[^\x20-\x7e]/g, ''); redo(); }, 160) })), seg('dm-c', 'Glow', [['', 'Pink'], ['#8a4dff', 'Violet'], ['#23c8ff', 'Cyan'], ['#ffab3d', 'Amber']], o.c, v => { o.c = v; redo(); })]),
  async squeeze(view, ctl, alive) {
    const src = await picture('headphones'), base = own.file ? own.file.size : (await encode(src, 'png')).size; if (!alive()) return; const o = { f: 'webp', q: 60 }, st = h('div.stats'); let n = 0, right, last = null;
    const draw = debounce(async () => { const me = ++n; try { const b = await encode(src, o.f, o.q), c = await decodeFile(b, await sniff(b)); if (!alive() || me !== n) return; last = b; if (right) { right.getContext('2d').drawImage(c, 0, 0); free(c); } else { right = canvas(c.width, c.height); right.x.drawImage(c, 0, 0); fill(view, compareView(copyCanvas(src), right, 'Original', 'Compressed')); } fill(st, h('b', null, size(b.size)), `${own.file ? 'Your file' : 'As PNG'}: ${size(base)}, ${change(base, b.size)}`); } catch (e) { if (alive()) toast(explain(e)); } }, 70);
    fill(ctl, seg('dm-f', 'Format', [['webp', 'WebP'], ['jpg', 'JPG'], ['avif', 'AVIF']], o.f, v => { o.f = v; draw(); }), slider('dm-q', 'Quality', 5, 100, o.q, v => { o.q = v; draw(); }), st, endRow(yours('squeeze', () => startDemo('squeeze', view, ctl)), btn('Save it', 'down', () => last && saveFile(`${own.file ? itemName(own.file).replace(/\.[^.]+$/, '') : 'headphones'}.${o.f}`, last), '', { id: 'dm-save' }), goTo('Compress many', () => { if (own.file) sendTo('compress', [own.file]); else show('compress'); }))); draw();
  },
};
const seg = (id, label, opts, v, f) => h('div.field.seged', null, h('span.lab', null, label), segments(id, label, opts, v, f));
const blobOf = async u => { const m = /^data:([^;]+);base64,/.exec(u); return new Blob([fromB64(u.slice(m[0].length))], { type: m[1] }); };

/* A live 3D stage with the app's engine. Scrolling the page is never captured. */
async function stage3d(view, ctl, alive, poster, make, o, controls, takesPicture) {
  const host = h('div.vp'); fill(view, h('img.poster', { src: `img/${poster}.webp`, alt: '' }), h('div.bload', null, icon('spin'), 'Starting the 3D engine')); await loadThree(); if (!alive()) return;
  const eng = demoStage = new Stage3D(host, {}); eng.orbit.enableZoom = false; eng.orbit.enablePan = false; eng.quality = 1.25; eng.r.domElement.setAttribute('aria-label', 'Live 3D scene. Drag to turn it.'); let assets = new Map();
  const redo = async quick => { const cam = quick && eng.doc ? structuredClone(eng.doc.cam) : null, d = await make(assets, o); if (!alive()) return; if (innerWidth < 700) d.cam.fov *= 1.15; if (cam) d.cam = cam; eng.load(d, assets); eng.select(null); eng.helpers(false); eng.play(calm() ? false : 'time'); if (calm()) eng.draw(true); };
  view.prepend(host); await redo(); if (!alive()) return; fill(view, host); eng.fit(); await pause(30); if (!calm()) eng.play('time');
  fill(ctl, controls(o, redo, eng), endRow(takesPicture && yours('mockup', () => startDemo('mockup', view, ctl)), goTo('Open in 3D Studio', async () => { const d = structuredClone(eng.doc), as = {}; for (const [k, a] of assets) as[k] = own.pic ? await encode(own.pic, 'png') : a.blob; d.nodes.forEach(n => { delete n.open; }); openProject.scene = { id: newId(), name: 'From the home page', created: Date.now() }; pending.scene = { data: d, assets: as }; show('3d'); emit('open-scene'); })));
}

async function openExample(k) { const p = await Projects.fromFile(new File([JSON.stringify(Examples[k])], k + '.json')); const id = p?.id || (await DB.all('projects')).sort((a, b) => b.created - a.created)[0].id; await Projects.open(id); }
