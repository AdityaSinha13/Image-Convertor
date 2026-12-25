'use strict';
/* Command centre: finds tools, features, projects, templates, workflows and settings. */

const newText3d = () => { const d = blankScene(); d.nodes.push(meshNode('text', { name: 'Text', pos: [0, .75, 0], geo: { text: 'VOLT', size: 1.3, d: .4, bevel: .03 } }, { ...MATS.glossy[1], color: '#7a3cff' })); openProject.scene = { id: newId(), name: '3D text', created: Date.now() }; pending.scene = { data: d, assets: {} }; show('3d'); emit('open-scene'); };
const newStarter = k => { openProject.scene = { id: newId(), name: STARTERS[k][0], created: Date.now() }; pending.scene = { data: STARTERS[k][1](), assets: {} }; show('3d'); emit('open-scene'); };
const setAt = id => { show('app-settings'); requestAnimationFrame(() => { const e = $(id); e?.scrollIntoView({ block: 'center' }); e?.focus({ preventScroll: true }); }); };
const utilAt = t => { um.tab = t; if (here === 'utilities') here = ''; show('utilities'); };

// What people type, beyond the tool names themselves
const TOOL_WORDS = {
  convert: 'convert change format png jpg jpeg webp avif tiff gif bmp heic svg photo image picture', edit: 'edit crop rotate flip straighten perspective adjust brightness contrast filter text watermark frame photo image', compress: 'compress reduce shrink smaller file size kb optimise optimize image photo', resize: 'resize scale dimensions pixels instagram amazon whatsapp image photo', background: 'background erase remove plain white transparent brush image', colour: 'color picker palette hex rgb eyedropper image', metadata: 'exif gps location camera privacy clean strip image', utilities: 'merge split favicon duplicate compare print screenshot',
  design: 'design layers canvas poster banner text shapes graphic', templates: 'template layout banner story post sale', ecommerce: 'ecommerce product amazon flipkart listing batch catalogue photo', colourlab: 'color harmony gradient contrast brand palette', 'ai-cut': 'ai remove background cutout cut out transparent subject image photo', 'ai-select': 'ai select object click mask segment', 'ai-upscale': 'ai upscale enlarge bigger resolution super image photo', 'ai-enhance': 'ai enhance improve denoise noise sharpen quality image photo',
  '3d': '3d scene model render material light animation water particles bloom', mockups: '3d product mockup bottle box jar packaging render', workflows: 'automation workflow batch steps recipe', workspace: 'batch workspace files sort select export images', presets: 'export preset amazon instagram whatsapp print', projects: 'project saved open history version import', assets: 'assets files logos keep tags folders favourites duplicates models', storage: 'storage backup restore export space quota clean disk database offline', performance: 'performance speed tasks queue memory workers gpu cpu monitor faster', library: 'library assets palettes materials saved', 'app-settings': 'settings preferences options theme', dashboard: 'home start overview',
};
const COMMANDS = () => [
  ['New design', 'layers', 'blank canvas poster graphic', () => newProject('design')], ['New 3D scene', 'cube', 'blank empty model', () => newProject('scene')], ['Create 3D text', 'text', 'type typography lettering word extrude', newText3d],
  ['Make a neon sign', 'zap', 'glow glowing 3d text light', () => newStarter('neon')], ['Render a sunset sea', 'water', 'ocean water environment 3d', () => newStarter('sea')], ['Launch confetti', 'sparks', 'particles party celebrate 3d', () => newStarter('party')],
  ['Merge images', 'tools', 'join combine collage grid', () => utilAt('merge')], ['Split an image', 'tools', 'slice tiles grid', () => utilAt('split')], ['Make favicons', 'tools', 'ico icon website', () => utilAt('icons')], ['Find duplicate images', 'copy', 'same similar', () => utilAt('dupes')], ['Compare two images', 'cmp', 'difference before after', () => utilAt('compare')], ['Shrink screenshots', 'compress', 'png smaller', () => utilAt('screens')], ['Work out print size', 'size', 'dpi cm inches paper', () => utilAt('print')], ['Check transparency', 'drop', 'alpha clear', () => utilAt('clear')],
  ['Back up everything', 'down', 'backup save copy export safe', () => { show('storage'); setTimeout(() => $('st-all')?.focus(), 400); }], ['Restore a backup', 'folder', 'restore import recover', () => { show('storage'); setTimeout(() => $('st-res')?.focus(), 400); }],
  ['Add images', 'plus', 'open upload files photos', () => { if (!inApp()) show('dashboard'); pickFiles(false); }], ['Switch light or dark theme', 'sun', 'mode appearance night', () => setting('theme', isDark() ? 'light' : 'dark')], ['Show keyboard shortcuts', 'keys', 'keys help hotkeys', () => dialog('Keyboard shortcuts', keyList(), [], 'narrow')], ['Go to the home page', 'home', 'landing website start', () => visit('#/', { push: true })],
];
const SETTINGS = [['Theme', 'g-t-dark', 'light dark mode appearance'], ['Accent colour', 'g-a-volt', 'color brand'], ['Default export format', 'g-f', 'png jpg webp'], ['Default quality', 'g-q', 'compression jpg webp avif'], ['File names', 'g-n', 'naming pattern rename'], ['Save as ZIP or separate files', 'g-z', 'download'], ['Single-key shortcuts', 'g-k', 'keyboard accessibility'], ['Privacy', 'privacy', 'upload data local device']];

async function paletteItems() {
  const L = [], add = (group, title, note, ic, words, run) => L.push({ group, title, note, ic, hay: (title + ' ' + words).toLowerCase().split(/[^a-z0-9]+/), name: title.toLowerCase(), run });
  for (const [g, l] of NAV_GROUPS) for (const [k, n, ic, , about = ''] of l) add('Tools', NAMES[k] || n, g || 'PixelVolt', ic, `${n} ${about} ${TOOL_WORDS[k] || ''}`, () => show(k));
  for (const [t, ic, w, f] of COMMANDS()) add('Actions', t, '', ic, w, f);
  const [pr, tp, fl] = await Promise.all([Projects.list(), Kit.list('template'), Kit.list('flow')]).catch(() => [[], [], []]);
  for (const p of pr.sort((a, b) => b.updated - a.updated)) add('Projects', p.name, `${KINDS[p.kind][0]}, ${ago(p.updated)}`, KINDS[p.kind][2], 'project ' + p.kind, () => Projects.open(p.id));
  for (const [n, , f] of Object.values(TEMPLATES)) add('Templates', n, 'Template', 'grid', 'template layout', () => openTemplate(f(), n, current()));
  for (const k of tp) add('Templates', k.name, 'Your template', 'grid', 'template layout mine', () => { openProject.design = { id: newId(), name: k.name, created: Date.now() }; pending.design = { data: structuredClone(k.data), assets: k.assets }; show('design'); emit('open-design'); });
  for (const [n, f] of Object.values(FLOWS)) add('Workflows', n, 'Workflow', 'flow', 'workflow automation batch', () => { flowMem.flow = f(); if (here === 'workflows') here = ''; show('workflows'); });
  for (const k of fl) add('Workflows', k.name, 'Your workflow', 'flow', 'workflow automation batch mine', () => { flowMem.load(k); if (here === 'workflows') here = ''; show('workflows'); });
  for (const [t, id, w] of SETTINGS) add('Settings', t, 'Settings', 'set', w + ' setting', () => setAt(id));
  return L;
}
const SMALL = new Set(['a', 'an', 'the', 'to', 'my', 'of', 'for', 'in', 'on', 'with', 'and', 'open', 'go', 'show', 'how', 'do', 'i', 'please', 'make', 'create', 'use']);
function rank(l, q) {
  const all = q.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean), key = all.filter(w => !SMALL.has(w)), T = key.length ? key : all; if (!T.length) return [];
  const near = (w, t) => w === t ? 3 : w.startsWith(t) ? 2 : t.length > 4 && w.length > 3 && t.startsWith(w) ? 1.5 : t.length > 3 && w.includes(t) ? 1 : 0;
  return l.map(i => {
    let s = 0; for (const t of T) { const b = Math.max(0, ...i.hay.map(w => near(w, t))); if (!b) return null; s += b + (i.name.includes(t) ? 2.5 : 0); }
    for (const t of all) if (i.name.includes(t)) s += .6; if (i.name.startsWith(q.toLowerCase().trim())) s += 4; return { i, s: s / T.length + (i.group === 'Tools' ? .8 : i.group === 'Actions' ? .5 : i.group === 'Projects' ? .3 : 0) };
  }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 24).map(r => r.i);
}
async function finder(text = '') {
  if (document.querySelector('dialog.find')) return; document.querySelectorAll('dialog[open]').forEach(d => d.close()); let l = [], items = [], at = 0;
  const q = h('input', { type: 'search', id: 'find-q', value: text, placeholder: 'Search tools, projects, templates and settings', autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'find-l', 'aria-label': 'Search PixelVolt', oninput: () => { at = 0; draw(); } }), box = h('div.finds', { id: 'find-l', role: 'listbox', 'aria-label': 'Results' });
  const run = i => { d.close(); i.run(); }, d = dialog('Search', [h('div.findbar', null, icon('search'), q, h('kbd', null, 'Esc')), box, h('p.findhint', null, h('kbd', null, 'Up'), h('kbd', null, 'Down'), 'to move', h('kbd', null, 'Enter'), 'to open')], [], 'find');
  const mark1 = () => { box.querySelectorAll('[role=option]').forEach((e, i) => { e.setAttribute('aria-selected', String(i === at)); if (i === at) { e.scrollIntoView({ block: 'nearest' }); q.setAttribute('aria-activedescendant', e.id); } }); };
  function draw() {
    const t = q.value.trim(); items = t ? rank(l, t) : [...l.filter(i => i.group === 'Projects').slice(0, 3), ...l.filter(i => ['Create 3D text', 'New design', 'New 3D scene', 'Add images'].includes(i.title)), ...l.filter(i => i.group === 'Tools' && i.name !== 'dashboard')];
    let g = ''; if (!items.length) return void fill(box, h('p.empty', null, `Nothing matches “${short(t, 40)}”. Try a simpler word, such as crop, background or neon.`));
    fill(box, items.map((i, n) => { const head = !t && i.group !== g && (g = i.group); return [head && h('h3', { role: 'presentation' }, head), h('button.hit', { type: 'button', role: 'option', id: 'hit-' + n, tabindex: -1, onclick: () => run(i), onpointermove: () => { if (at !== n) { at = n; mark1(); } } }, icon(i.ic), h('b', null, i.title), h('span', null, i.note || i.group))]; })); mark1();
  }
  q.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length); mark1(); } else if (e.key === 'Enter' && items[at]) { e.preventDefault(); run(items[at]); } });
  q.focus(); l = await paletteItems(); draw();
}
$('find').onclick = () => finder();
