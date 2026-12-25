'use strict';
/* Dashboard, workspace, settings, preview, navigation and keyboard. */

const NAV_GROUPS = [
  ['', [['dashboard', 'Dashboard', 'home', '1']]],
  ['Image Studio', [['convert', 'Converter', 'convert', '2', 'Change format, one or hundreds at a time'], ['edit', 'Photo editor', 'crop', '3', 'Crop, straighten, adjust, filter and frame'], ['compress', 'Compressor', 'compress', '', 'Make files smaller and compare the result'], ['resize', 'Resizer', 'size', '', 'Exact sizes, limits and platform sizes'], ['background', 'Plain background', 'wand', '', 'Erase a plain backdrop by colour or brush'], ['colour', 'Colour picker', 'drop', '', 'Read colours and palettes from an image'], ['metadata', 'Metadata', 'tag', '', 'See and remove camera and location details'], ['utilities', 'Utilities', 'tools', '0', 'Merge, split, favicons, duplicates, print size and more']]],
  ['Creative Studio', [['design', 'Design', 'layers', '4', 'Layers, text, shapes, blending and guides'], ['templates', 'Templates', 'grid', '', 'Editable layouts for shops and social'], ['ecommerce', 'Ecommerce', 'shop', '', 'One layout, every product, in one run'], ['colourlab', 'Colour lab', 'swatch', '', 'Harmony, gradients, contrast and brand palettes']]],
  ['AI Lab', [['ai-cut', 'Background removal', 'spark', '5', 'A neural network finds the subject'], ['ai-select', 'Object selection', 'click', '', 'Click an object to cut it out'], ['ai-upscale', 'Upscaling', 'upscale', '', 'Enlarge 2 or 4 times with added detail'], ['ai-enhance', 'Enhance', 'light', '', 'Reduce noise and compression marks']]],
  ['3D Studio', [['3d', 'Scene editor', 'cube', '6', 'Shapes, materials, light, water, particles, animation'], ['mockups', 'Product mockups', 'box3', '', 'Put your product picture in a lit 3D scene']]],
  ['Automation Lab', [['workflows', 'Workflows', 'flow', '7', 'Chain steps and run them on many images'], ['workspace', 'Batch workspace', 'batch', '8', 'Sort, select and export everything you have open'], ['presets', 'Export presets', 'save', '', 'Sizes and formats you use again and again']]],
  ['Projects & Assets', [['projects', 'Projects', 'board', '9', 'Saved designs and 3D scenes'], ['assets', 'Assets', 'image', '', 'Files you keep, with folders, tags and search'], ['library', 'Library', 'lib', '', 'Your palettes, materials, templates and workflows'], ['storage', 'Storage', 'db', '', 'Backups, space used and clean-up']]],
  ['', [['performance', 'Performance', 'pulse', ''], ['app-settings', 'Settings', 'set', ',']]],
];
const NAV = NAV_GROUPS.flatMap(g => g[1]);
const GROUP_ICON = { 'Image Studio': 'image', 'Creative Studio': 'palette', 'AI Lab': 'spark', '3D Studio': 'cube', 'Automation Lab': 'flow', 'Projects & Assets': 'board' };
const NAMES = { '3d': '3D Studio', convert: 'Image Converter', edit: 'Photo Editor', compress: 'Image Compressor', resize: 'Image Resizer', background: 'Background Tools', colour: 'Colour Picker', metadata: 'Metadata Tools', design: 'Design Studio', ecommerce: 'Ecommerce Studio', colourlab: 'Colour Lab', 'ai-cut': 'AI Background Removal', 'ai-select': 'AI Object Selection', 'ai-upscale': 'AI Upscaling', 'ai-enhance': 'AI Enhance' };

/* ---------- Dashboard ---------- */
views.dashboard = root => {
  const top = h('div.dash'), proj = h('section.dwork', { hidden: true }), work = h('section.dwork'), tools = h('div.toolsets', null, NAV_GROUPS.filter(g => g[0]).map(([t, l]) => h('section', null, h('h2', null, icon(GROUP_ICON[t]), t), h('ul.tools', null, l.map(([k, n, ic, , about]) => h('li', null, h('a', { href: pathOf(k) }, icon(ic), h('span', null, h('b', null, n), about))))))));
  root.append(top, proj, work, tools);
  fill(top, h('div.card.dropcard', null, dropZone('Drop your images here', 'Drag, paste or browse. They open in your workspace, ready for any tool.')),
    h('div.card.quick', null, h('h2', null, 'Start something'), h('ul', null, [['design', 'layers', 'New design', 'Layers, text and pictures', () => newProject('design')], ['3d', 'cube', 'New 3D scene', 'Shapes, light, water, particles', () => newProject('scene')], ['m', 'box3', 'Product mockup', 'Your picture on a lit stage', () => show('mockups')], ['e', 'shop', 'Product batch', 'Same layout for every photo', () => show('ecommerce')], ['c', 'spark', 'Remove a background', 'With an on-device AI model', () => show('ai-cut')], ['w', 'flow', 'Build a workflow', 'Repeatable steps for many images', () => show('workflows')]].map(([k, ic, n, d, f]) => h('li', null, h('button', { type: 'button', id: 'go-' + k, onclick: f }, icon(ic), h('b', null, n), h('span', null, d)))))));
  Projects.list().then(p => { if (!root.isConnected || !p.length) return; proj.hidden = false; fill(proj, h('div.lhead', null, h('h2', null, 'Recent projects'), h('span.grow'), btn('All projects', 'clock', () => show('projects'))), h('div.projgrid.few', null, p.sort((a, b) => b.updated - a.updated).slice(0, 5).map(q => h('article.proj', null, h('button.pthumb', { type: 'button', 'aria-label': 'Open ' + q.name, onclick: () => Projects.open(q.id) }, q.thumb ? h('img', { src: q.thumb, alt: '' }) : icon(KINDS[q.kind][2])), h('div', null, h('b', null, q.name), h('span', null, ago(q.updated))))))); }).catch(() => {});
  const draw = () => {
    const l = readyItems(), bad = library.items.filter(i => i.state === 'bad'), busy = library.items.filter(i => i.state === 'load').length; work.hidden = !library.items.length; if (!library.items.length) return;
    const tips = l.slice(0, 60).flatMap(i => advise(i).slice(0, 2).map(a => ({ ...a, who: short(itemName(i), 26) + ':' }))).slice(0, 5);
    fill(work, h('div.lhead', null, h('h2', null, 'Your images'), h('p', null, `${many(library.items.length, 'image')}, ${size(library.items.reduce((s, i) => s + i.size, 0))}${busy ? `, reading ${busy}` : ''}`), h('span.grow'), btn('Open workspace', 'grid', () => show('workspace'))),
      h('div.recent', null, [...l].reverse().slice(0, 12).map(i => h('button', { type: 'button', title: itemName(i), 'aria-label': 'Preview ' + itemName(i), onclick: () => preview(i) }, thumb(i)))),
      bad.length > 0 && h('p.badtxt', null, `${many(bad.length, 'file')} could not be opened. See the workspace for the reasons.`),
      tips.length > 0 && [h('h2', null, 'Suggestions'), adviceList(tips)]);
  };
  const soon = calmly(draw, () => library.items.length); draw(); const offs = [on('library', soon), on('item', soon)]; return () => offs.forEach(f => f());
};

/* ---------- Workspace ---------- */
const ws = { q: '', sort: 'mine', filter: 'all', sel: new Set(), last: null };
views.workspace = root => {
  const bar = h('div.wbar'), sel = h('div.wsel'), box = h('div'), nodes = new Map();
  const search = h('input', { type: 'search', id: 'w-q', placeholder: 'Search names', 'aria-label': 'Search names', value: ws.q, oninput() { ws.q = search.value; draw(); } });
  root.append(h('div.card.wcard', null, bar, sel, box));
  const TEST = { all: () => true, alpha: i => i.alpha, edited: i => !!i.edits, made: i => !!i.made, bad: i => i.state === 'bad' };
  const ORDER = { mine: null, name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }), big: (a, b) => b.size - a.size, small: (a, b) => a.size - b.size, dims: (a, b) => b.w * b.h - a.w * a.h, kind: (a, b) => a.kind.localeCompare(b.kind) };
  const shown = () => { const q = ws.q.trim().toLowerCase(), t = TEST[ws.filter] || (i => i.kind === ws.filter); let l = library.items.filter(i => t(i) && (!q || itemName(i).toLowerCase().includes(q))); if (ORDER[ws.sort]) l = [...l].sort(ORDER[ws.sort]); return l; };
  const picked = () => library.items.filter(i => ws.sel.has(i.id));
  const choose = (it, e) => {
    const l = shown(); if (e?.shiftKey && ws.last) { const a = l.findIndex(i => i.id === ws.last), b = l.indexOf(it); if (a >= 0) l.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(i => ws.sel.add(i.id)); } else if (ws.sel.has(it.id)) ws.sel.delete(it.id); else ws.sel.add(it.id);
    ws.last = it.id; draw();
  };
  function drawBar() {
    const kinds = [...new Set(library.items.map(i => i.kind).filter(k => KIND[k] || k === 'HEIC' || k === 'SVG'))].sort();
    fill(bar, h('div.search', null, icon('search'), search), select('w-f', [['all', 'All images'], ...kinds.map(k => [k, k]), ['alpha', 'With transparency'], ['edited', 'Edited'], ['made', 'Exported'], ['bad', 'Could not open']], ws.filter, v => { ws.filter = v; draw(); }), select('w-s', [['mine', 'My order'], ['name', 'Name'], ['big', 'Largest file'], ['small', 'Smallest file'], ['dims', 'Most pixels'], ['kind', 'Format']], ws.sort, v => { ws.sort = v; draw(); }), h('span.grow'),
      segments('w-v', 'View', [['grid', 'Grid'], ['list', 'List']], settings.view, v => { setting('view', v); draw(); }), canFolder && iconBtn('Add a folder', 'dir', () => pickFiles(true)));
    $('w-f').setAttribute('aria-label', 'Filter'); $('w-s').setAttribute('aria-label', 'Sort');
  }
  function drawSel(l) {
    const p = picked(), all = l.length > 0 && l.every(i => ws.sel.has(i.id)), good = p.filter(i => i.state === 'ready'), c = h('input', { type: 'checkbox', id: 'w-all', checked: all, 'aria-label': 'Select all shown', onchange: () => { l.forEach(i => all ? ws.sel.delete(i.id) : ws.sel.add(i.id)); draw(); } }); c.indeterminate = !all && p.length > 0;
    sel.classList.toggle('on', p.length > 0);
    fill(sel, h('label.all', null, c, p.length ? `${p.length} selected` : `Select all ${l.length}`), !p.length && h('span', null, size(l.reduce((s, i) => s + i.size, 0))), h('span.grow'),
      p.length > 0 && [good.length > 0 && [select('w-ex', [['', 'Export with a preset'], ...settings.presets.map(x => [x.id, x.name])], '', v => { const x = settings.presets.find(y => y.id === v); if (x) sendTo('convert', good, presetOptions(x), true); }),
        select('w-to', [['', 'Send to'], ['convert', 'Converter'], ['compress', 'Compressor'], ['resize', 'Resizer'], ['merge', 'Merge']], '', v => { if (v === 'merge') { um.tab = 'merge'; um.picked = good.map(i => i.id); show('utilities'); } else if (v) sendTo(v, good, null, false); })],
        good.length > 0 && btn('Save to Assets', 'save', () => saveAssets(good.map(i => i.file)), '', { id: 'w-as' }), btn('Remove', 'x', () => { removeItems(p); p.forEach(i => ws.sel.delete(i.id)); draw(); }, '', { id: 'w-del' }), h('button.link', { type: 'button', id: 'w-none', onclick: () => { ws.sel.clear(); draw(); } }, 'Clear selection')]);
    $('w-ex')?.setAttribute('aria-label', 'Export with a preset'); $('w-to')?.setAttribute('aria-label', 'Send to');
  }
  function tile(it) {
    const th = thumb(it), name = h('b'), meta = h('span'), st = h('em'), c = h('input', { type: 'checkbox', 'aria-label': 'Select ' + itemName(it), onclick: e => { e.stopPropagation(); choose(it, e); } });
    const open = h('button.open', { type: 'button', onclick: () => preview(it, shown()) }, th), more = iconBtn('Remove', 'x', () => { ws.sel.delete(it.id); removeItems([it]); });
    const el = h('li', { draggable: true }, c, open, h('div.cap', null, name, meta, st), more);
    el.addEventListener('dragstart', e => { e.dataTransfer.setData('text/x-image', String(it.id)); e.dataTransfer.effectAllowed = 'move'; el.classList.add('moving'); ws.drag = it; }); el.addEventListener('dragend', () => { el.classList.remove('moving'); ws.drag = null; box.querySelectorAll('.into').forEach(x => x.classList.remove('into')); });
    el.addEventListener('dragover', e => { if (ws.drag && ws.drag !== it) { e.preventDefault(); el.classList.add('into'); } }); el.addEventListener('dragleave', () => el.classList.remove('into'));
    el.addEventListener('drop', e => { if (!ws.drag) return; e.preventDefault(); e.stopPropagation(); moveTo(ws.drag, it); });
    el.addEventListener('keydown', e => { if (e.altKey && /^Arrow/.test(e.key)) { e.preventDefault(); const l = shown(), j = l.indexOf(it) + (/Left|Up/.test(e.key) ? -1 : 1); if (l[j]) { moveTo(it, l[j]); open.focus(); } } });
    const paint = () => { const k = it.thumb + it.state; if (th.dataset.t !== k) { paintThumb(th, it); th.dataset.t = k; } name.textContent = itemName(it); name.title = itemName(it); meta.textContent = it.state === 'bad' ? it.err : it.state === 'load' ? 'Reading' : `${it.kind}, ${it.w} × ${it.h}, ${size(it.size)}`; st.textContent = [it.edits && 'Edited', it.made].filter(Boolean).join(', '); el.classList.toggle('bad', it.state === 'bad'); open.setAttribute('aria-label', 'Preview ' + itemName(it)); c.checked = ws.sel.has(it.id); el.classList.toggle('sel', c.checked); };
    return { el, paint };
  }
  function moveTo(a, b) {
    if (ws.sort !== 'mine') { library.items = [...shown(), ...library.items.filter(i => !shown().includes(i))]; ws.sort = 'mine'; drawBar(); }
    const l = library.items, from = l.indexOf(a), to = l.indexOf(b); l.splice(from, 1); l.splice(to, 0, a); draw(); say(`${itemName(a)} moved to place ${to + 1}`);
  }
  const list = h('ul');
  function draw() {
    for (const id of ws.sel) if (!byId(id)) ws.sel.delete(id);
    const l = shown(), none = !library.items.length; sel.hidden = none; bar.hidden = none;
    drawSel(l);
    if (none) { fill(box, dropZone('Your workspace is empty', 'Images you add anywhere in the app are collected here, so you can sort, select and export them together.')); return; }
    if (!l.length) { fill(box, h('p.empty', null, 'No images match.', h('button.link', { type: 'button', onclick: () => { ws.q = search.value = ''; ws.filter = 'all'; drawBar(); draw(); } }, 'Show all'))); return; }
    list.className = settings.view === 'list' ? 'wlist' : 'wgrid'; if (list.parentNode !== box) fill(box, list);
    const keep = new Set(l); for (const [i, n] of nodes) if (!keep.has(i)) { n.el.remove(); nodes.delete(i); }
    l.forEach((it, i) => { let n = nodes.get(it); if (!n) { n = tile(it); nodes.set(it, n); } if (list.children[i] !== n.el) list.insertBefore(n.el, list.children[i] || null); n.paint(); });
  }
  const keys = e => {
    if (document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'checkbox') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); shown().forEach(i => ws.sel.add(i.id)); draw(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && ws.sel.size) { e.preventDefault(); const p = picked(); ws.sel.clear(); removeItems(p); } else if (e.key === 'Escape' && ws.sel.size) { ws.sel.clear(); draw(); } else if (e.key === '/' && settings.keys) { e.preventDefault(); search.focus(); }
  };
  addEventListener('keydown', keys); drawBar(); draw();
  const soon = calmly(() => { if (root.isConnected) { if (document.activeElement !== search) drawBar(); draw(); } }, () => library.items.length), offs = [on('library', soon), on('item', soon)];
  return () => { removeEventListener('keydown', keys); offs.forEach(f => f()); };
};

/* ---------- Large preview ---------- */
function preview(it, list = readyItems()) {
  list = list.filter(i => i.state !== 'load'); const pic = h('div.pv'), side = h('div.pvside'); let my = 0;
  const go = d => { const j = list.indexOf(it) + d; if (list[j]) { it = list[j]; draw(); } };
  const body = h('div.pvbox', null, h('div.pvmain', null, pic, h('div.pvnav', null, iconBtn('Previous image', 'left', () => go(-1), { id: 'pv-a' }), h('span'), iconBtn('Next image', 'right', () => go(1), { id: 'pv-b' }))), side);
  const d = dialog('Preview', body, [], 'wide'); d.addEventListener('keydown', e => { if (/INPUT/.test(e.target.tagName)) return; if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); });
  async function draw() {
    const t = ++my, i = list.indexOf(it); d.querySelector('h2').textContent = itemName(it); body.querySelector('.pvnav span').textContent = `${i + 1} of ${list.length}`; $('pv-a').disabled = !i; $('pv-b').disabled = i === list.length - 1;
    const tools = [['edit', 'Edit', 'crop'], ['background', 'Plain background', 'wand'], ['colour', 'Colours', 'drop'], ['metadata', 'Metadata', 'tag']], tips = advise(it);
    const nm = h('input', { type: 'text', id: 'pv-n', value: it.name, maxlength: 160, spellcheck: 'false', onchange() { it.name = cleanName(nm.value); nm.value = it.name; d.querySelector('h2').textContent = itemName(it); emit('item', it); for (const k in queues) emit('queue', k); } });
    fill(side, field('Name', nm), it.state === 'ready' ? [h('dl.facts', null, [['Format', it.kind], ['Dimensions', `${it.w} × ${it.h}`], ['File size', size(it.size)], ['Transparency', it.alpha ? 'Yes' : 'No'], ['Edits', it.edits ? 'Applied, original kept' : 'None']].map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))), it.note && h('p.note', null, it.note),
      h('div.row', null, tools.map(([k, n, ic]) => btn(n, ic, () => { setCurrent(it); d.close(); show(k); }))), h('div.row', null, btn('Convert', 'convert', () => sendTo('convert', [it], null, false)), btn('Compress', 'compress', () => sendTo('compress', [it])), btn('Resize', 'size', () => sendTo('resize', [it]))),
      tips.length > 0 && [h('h3', null, 'Suggestions'), adviceList(tips)]] : h('p.badtxt', null, it.err),
      h('div.row', null, btn('Download original', 'down', () => saveFile(it.file.name, it.file)), btn('Remove', 'x', () => { d.close(); removeItems([it]); })));
    fill(pic, it.state === 'ready' ? h('div.dloading', null, icon('spin')) : h('p.empty', null, 'This file could not be opened.')); if (it.state !== 'ready') return;
    try { const c = await loadSource(it); if (t !== my) return; const k = Math.min(1, 2000 / Math.max(c.width, c.height)), v = scaleTo(c, c.width * k, c.height * k); v.setAttribute('role', 'img'); v.setAttribute('aria-label', itemName(it)); fill(pic, h('div.fit', { style: `--ar:${c.width / c.height};--w:${v.width}px` }, v)); } catch (e) { if (t === my) fill(pic, h('p.empty', null, explain(e))); }
  }
  draw();
}

/* ---------- Settings ---------- */
const KEYS = [['Ctrl K', 'Search everything'], ['1 to 9, 0', 'Switch between the main tools'], [',', 'Settings'], ['A', 'Add images'], ['T', 'Light or dark'], ['?', 'Show shortcuts'], ['Ctrl V', 'Paste an image'], ['Ctrl O', 'Open files'], ['Ctrl S', 'Save the design or 3D scene, and keep a version'], ['Ctrl Z', 'Undo in any editor'], ['Ctrl Shift Z', 'Redo in any editor'], ['Ctrl D', 'Duplicate the selection in Design or 3D'], ['Ctrl G', 'Group or ungroup in Design or 3D'], ['Delete', 'Remove the selection'], ['Escape', 'Clear the selection'], ['Arrow keys', 'Nudge a layer. Hold Shift for 10 px'], ['Ctrl ] and Ctrl [', 'Move a layer forward or back'], ['Space', 'Play or pause in 3D'], ['W, E, R', 'Move, rotate or scale in 3D'], ['F', 'Frame the selected object in 3D'], ['/', 'Search the workspace'], ['Ctrl A', 'Select all in Design or the workspace'], ['Alt and arrows', 'Reorder a workspace image']];
const keyList = () => { const l = h('dl.keys'), q = h('input', { type: 'search', placeholder: 'Search shortcuts', 'aria-label': 'Search shortcuts', id: 'ks-' + ++uid, oninput: () => draw() }), draw = () => { const t = q.value.trim().toLowerCase(), r = KEYS.filter(([k, d]) => (k + ' ' + d).toLowerCase().includes(t)); fill(l, r.length ? r.map(([k, d]) => h('div', null, h('dt', null, k), h('dd', null, d))) : h('p.hint', null, 'No shortcut matches.')); }; draw(); return h('div.form', null, h('div.search', null, icon('search'), q), l, h('p.hint', null, 'On a Mac, use Command in place of Ctrl.')); };
views.presets = root => { const S = settings, draw = () => fill(root, h('div.card.wcard.pad', null, h('p.hint', null, 'Starting points for the Converter that you can change. Platform rules change often, so check them before a big upload.'), h('ul.plist', null, S.presets.map(p => h('li', null, h('div', null, h('b', null, p.name), h('span', null, `${FORMATS[p.format]?.label || p.format}${FORMATS[p.format]?.lossy ? `, quality ${p.quality}` : ''}${p.mode === 'none' ? ', original size' : p.mode === 'max' ? `, up to ${p.w} px` : `, ${p.w || 'auto'} × ${p.h || 'auto'}`}${p.maxKB ? `, under ${size(p.maxKB * 1024)}` : ''}`)), iconBtn('Edit ' + p.name, 'pen', () => presetDialog(p, draw)), iconBtn('Delete ' + p.name, 'x', () => { const old = S.presets; setting('presets', old.filter(x => x !== p)); draw(); toast('Preset deleted', 'Undo', () => { setting('presets', old); if (root.isConnected) draw(); }); })))), h('div.row', null, btn('New preset', 'plus', () => presetDialog({ name: '', format: 'jpg', quality: 85, mode: 'max', w: 1920, h: 0, fit: 'inside', bg: '#ffffff', enlarge: false, maxKB: 0, note: '' }, draw)), btn('Restore defaults', null, () => confirmBox('Restore default presets?', 'Your own presets and changes will be replaced.', 'Restore', () => { setting('presets', structuredClone(PRESETS)); draw(); }))))); draw(); };
views['app-settings'] = root => {
  const draw = () => {
    const S = settings, sec = (id, t, ...k) => h('section.card', { id }, h('h2', null, t), k);
    const nm = h('input', { type: 'text', id: 'g-n', value: S.naming, maxlength: 80, spellcheck: 'false', onchange: () => setting('naming', nm.value.trim() || '{name}') });
    fill(root, h('div.sets', null, h('div', null,
      sec('', 'Appearance', h('div.field', null, h('span.lab', null, 'Theme'), segments('g-t', 'Theme', [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']], S.theme, v => setting('theme', v))), h('div.field', null, h('span.lab', null, 'Accent colour'), h('div.accents', { role: 'radiogroup', 'aria-label': 'Accent colour' }, Object.entries(ACCENTS).map(([k, [a]]) => h('label', { style: '--c:' + a }, h('input', { type: 'radio', name: 'g-a', id: 'g-a-' + k, checked: S.accent === k, onchange: () => setting('accent', k) }), h('i'), k === 'volt' ? 'PixelVolt' : k[0].toUpperCase() + k.slice(1)))))),
      sec('', 'Export defaults', field('Format', select('g-f', formatOptions(), S.format, v => setting('format', v))), slider('g-q', 'Quality for JPG, WebP and AVIF', 10, 100, S.quality, null, v => setting('quality', v)), field('SVG size', select('g-v', [['1000', '1000 px'], ['2000', '2000 px'], ['3000', '3000 px'], ['4000', '4000 px'], ['6000', '6000 px']], String(S.svgSide), v => setting('svgSide', +v)), 'Longest side when an SVG becomes pixels. Applies to SVGs you add from now on.'), field('File names', nm, 'Use {name}, {n}, {w}, {h}, {format} or {date}.'), colour('g-bg', 'Fill colour when transparency is lost', S.bg, () => {}, v => setting('bg', v))),
      sec('', 'Behaviour', toggle('g-au', 'Convert as soon as images are added', S.auto, v => setting('auto', v), 'Applies to the Converter'), field('Save several files as', select('g-z', [['zip', 'One ZIP file'], ['files', 'Separate files']], S.saveAs, v => setting('saveAs', v)), S.saveAs === 'files' ? 'Your browser may ask for permission to save many files.' : null), toggle('g-sv', 'Download when a queue finishes', S.autoSave, v => setting('autoSave', v)))),
    h('div', null,
      sec('', 'Keyboard', toggle('g-k', 'Single-key shortcuts', S.keys, v => setting('keys', v), 'Turn off if they clash with a screen reader or voice control'), keyList()),
      sec('privacy', 'Privacy', h('p', null, 'Everything happens on this device, including the AI models. The app has no upload step, no account and no analytics, and it never sends your images or their names anywhere.'), h('p', null, 'The converters, AI models, 3D engine and font all come with the app, so it loads nothing from other companies.'), h('p', null, 'Settings, projects, assets and library items are saved in this browser. The images open in your workspace are kept here too, so they are still open next time. You can turn that off or erase them in Storage.'), btn('Open Storage', 'db', () => show('storage')), btn('Reset all settings', null, () => confirmBox('Reset all settings?', 'Theme, defaults and presets go back to how they were. Your open images stay.', 'Reset', () => { for (const k in DEFAULTS) setting(k, structuredClone(DEFAULTS[k])); draw(); }))),
      h('p.hint.foot', null, 'Built with three.js, ONNX Runtime, U²-Net, MobileSAM, Real-ESRGAN, libheif (LGPL), libavif, libaom, libwebp, UTIF, UPNG, gifenc, pako and Dexie. Icons: Lucide. Motion: GSAP. Fonts: Archivo, Geist and Helvetiker.'))));
  };
  draw();
};

/* ---------- Navigation ---------- */
let leave = null, here = '';
const ALIAS = { mockups: ['3d', 'mock'] }, unfolded = new Set(); let autoFold = '';
function show(id) { const p = pathOf(id); if (inApp() && location.hash === p) return route(id); visit(p, { push: true }); }
function route(id) {
  let mode = ''; const name = id; if (ALIAS[id]) [id, mode] = ALIAS[id]; if (!views[id]) id = 'dashboard'; if (mode) S3.mode = mode;
  mark(name in ALIAS ? name : id);
  if (id === here) { if (mode) document.querySelector('.view')?.mode?.(mode); return; } here = id;
  leave?.(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); const v = h('div.view.v-' + id); $('main').replaceChildren(v); leave = views[id](v) || null;
  document.body.classList.toggle('wide', v.classList.contains('full')); rail();
  $('scroll').scrollTo(0, 0); closeMenu(); say($('title').textContent);
  if (innerWidth <= 640 && ['3d', 'design'].includes(id) && !route.told) { route.told = true; toast('This works on a phone, but a larger screen and a mouse make it much easier.'); }
}
// Title, breadcrumb and the highlighted place in the menu
function mark(id) {
  const n = NAV.find(x => x[0] === id), g = NAV_GROUPS.find(x => x[1].includes(n))[0], t = id === 'mockups' ? 'Product Mockups' : NAMES[id] || n[1];
  $('title').textContent = t; document.title = `${t} | PixelVolt`; $('crumb').textContent = g && g !== t ? g : ''; if (autoFold && autoFold !== g) unfolded.delete(autoFold); autoFold = ''; if (g && !unfolded.has(g)) { unfolded.add(g); autoFold = g; } foldNav();
  document.querySelectorAll('#nav a').forEach(a => a.dataset.k === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
}
// The app rests while the home page is showing: the open tool is closed, which frees its memory, and its work is kept
function parkApp() { leave?.(); leave = null; here = ''; document.querySelectorAll('dialog[open]').forEach(d => d.close()); $('main').replaceChildren(); document.body.classList.remove('wide', 'navopen', 'over'); }
const rail = () => document.body.classList.toggle('rail', innerWidth > 640 && (innerWidth <= 1080 || (settings.rail || document.body.classList.contains('wide')) && !document.body.classList.contains('open')));
addEventListener('resize', rail); $('fold').onclick = () => { const r = document.body.classList.contains('rail'); if (document.body.classList.contains('wide')) document.body.classList.toggle('open', r); else { document.body.classList.remove('open'); setting('rail', !r); } rail(); };
const closeMenu = () => { document.body.classList.remove('navopen'); $('burger').setAttribute('aria-expanded', 'false'); };
const link = ([k, n, ic]) => h('a', { href: pathOf(k), title: n, data: { k } }, icon(ic), h('span', null, n), k === 'workspace' && h('em', { id: 'n-count' }));
fill($('nav'), NAV_GROUPS.map(([t, l]) => t ? h('div.grp', { data: { g: t } }, h('button.ghead', { type: 'button', 'aria-expanded': 'false', onclick: () => { unfolded.has(t) ? unfolded.delete(t) : unfolded.add(t); if (autoFold === t) autoFold = ''; foldNav(); } }, icon(GROUP_ICON[t]), h('span', null, t), icon('chev')), h('div.gbody', null, h('div', null, l.map(link)))) : h('div.solo', null, l.map(link))));
function foldNav() { for (const g of document.querySelectorAll('#nav .grp')) { const o = unfolded.has(g.dataset.g); g.classList.toggle('open', o); g.querySelector('.ghead').setAttribute('aria-expanded', String(o)); } }
$('burger').onclick = () => { const o = document.body.classList.toggle('navopen'); $('burger').setAttribute('aria-expanded', String(o)); if (o) document.querySelector('#nav a')?.focus(); };
$('shade').onclick = closeMenu;
const count = () => { const n = library.items.length; $('n-count').textContent = n || ''; }; on('library', count);

/* ---------- Notifications ---------- */
let unseen = 0;
on('note', () => { if (!$('bellbox').matches(':popover-open')) unseen++; $('bell').classList.toggle('new', unseen > 0); $('bell').setAttribute('aria-label', unseen ? `Notifications, ${unseen} new` : 'Notifications'); if ($('bellbox').matches(':popover-open')) drawNotes(); });
const drawNotes = () => fill($('bellbox'), h('div.lhead', null, h('h2', null, 'Notifications'), h('span.grow'), notes.length > 0 && h('button.link', { type: 'button', onclick: () => { notes.length = 0; drawNotes(); } }, 'Clear')), notes.length ? h('ul', null, notes.map(n => h('li' + (n.bad ? '.bad' : ''), null, icon(n.bad ? 'warn' : 'ok'), h('span', null, n.text), h('small', null, ago(n.at))))) : h('p.empty', null, 'Nothing yet. Saves, exports and problems show up here.'));
$('bellbox').addEventListener('beforetoggle', e => { if (e.newState === 'open') { unseen = 0; $('bell').classList.remove('new'); drawNotes(); } });

/* ---------- Files from the picker, paste and drag ---------- */
const receive = files => { if (!inApp()) { show('dashboard'); setTimeout(() => addFiles(files), 60); return; } const v = document.querySelector('.view'); if (!files.length) return; if (v?.takeFiles) v.takeFiles(files); else addFiles(files); };
$('add').onclick = () => pickFiles(false);
for (const id of ['file', 'folder']) $(id).onchange = e => { const f = [...e.target.files], go = pickTarget; e.target.value = ''; pickTarget = null; if (!f.length) return; if (go) { const l = addFiles(f, true); if (l.length) go(l); } else receive(f); };
addEventListener('paste', e => { const f = [...e.clipboardData?.files || []]; if (f.length) { e.preventDefault(); receive(f); } });
let depth = 0; const over = v => document.body.classList.toggle('over', v), hasFiles = e => [...e.dataTransfer?.types || []].includes('Files');
addEventListener('dragenter', e => { if (hasFiles(e)) { e.preventDefault(); depth++; over(true); } }); addEventListener('dragleave', e => { if (hasFiles(e) && --depth <= 0) { depth = 0; over(false); } }); addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
async function walk(en) { if (en.isFile) return [await new Promise((r, n) => en.file(r, n))]; const rd = en.createReader(), all = []; for (let b; (b = await new Promise((r, n) => rd.readEntries(r, n))).length;) all.push(...b); return (await Promise.all(all.map(walk))).flat(); }
addEventListener('drop', async e => {
  if (!hasFiles(e)) return; e.preventDefault(); depth = 0; over(false); document.querySelectorAll('dialog[open]').forEach(d => d.close());
  const plain = [...e.dataTransfer.files], en = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!en.some(x => x.isDirectory)) return receive(plain);
  try { receive((await Promise.all(en.map(walk))).flat()); } catch { toast('That folder could not be read. Try choosing it instead.'); }
});

/* ---------- Keyboard ---------- */
addEventListener('keydown', e => {
  if (!inApp()) return;
  if (e.key === 'Escape' && document.body.classList.contains('navopen')) { closeMenu(); $('burger').focus(); }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !document.querySelector('dialog[open]')) { const k = e.key.toLowerCase(); if (k === 'o') { e.preventDefault(); pickFiles(false); } if (k === 's') e.preventDefault(); }
  if (!settings.keys || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !/^(checkbox|radio|range)$/.test(e.target.type)) return;
  const n = NAV.find(x => x[3] && x[3] === e.key); if (n) return show(n[0]);
  const k = e.key.toLowerCase(); if (k === 'a') pickFiles(false); else if (k === 't') setting('theme', isDark() ? 'light' : 'dark'); else if (e.key === '?') dialog('Keyboard shortcuts', keyList(), [], 'narrow');
});
addEventListener('unhandledrejection', e => { if (e.reason instanceof Stopped) e.preventDefault(); });
