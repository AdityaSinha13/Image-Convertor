'use strict';
/* Utilities: merge, split, icons, duplicates and compare. */

const UTILS = [['merge', 'Merge'], ['split', 'Split'], ['icons', 'Favicons'], ['dupes', 'Duplicates'], ['compare', 'Compare']];
const um = { tab: 'merge', picked: null, dir: 'row', cols: 2, gap: 0, bg: '#ffffff', match: true, by: 'grid', r: 2, c: 2, tw: 1080, th: 1080, pad: 0, ibg: '', a: 0, b: 0, near: 6 };
views.utilities = root => {
  const tabs = h('div.tabs.wide', { role: 'tablist', 'aria-label': 'Utilities' }), body = h('div.ubody'); root.append(tabs, body);
  root.takeFiles = l => addFiles(l); let token = 0;
  const go = k => { um.tab = k; draw(); };
  const need = (n, title, text) => { if (readyItems().length >= n) return false; fill(body, dropZone(title, text, () => {})); return true; };
  function draw() {
    token++; fill(tabs, UTILS.map(([k, t]) => h('button', { type: 'button', role: 'tab', id: 'u-' + k, 'aria-selected': String(um.tab === k), onclick: () => go(k) }, t))); if (tools[um.tab]) tools[um.tab](token); else extraUtils[um.tab]({ body, need, my: token, live: t => t === token });
  }
  const chooser = (id, value, onchange) => select(id, readyItems().map(i => [String(i.id), short(itemName(i), 40)]), String(value), v => onchange(+v));
  const pickOne = () => field('Image', chooser('u-img', current().id, v => { setCurrent(byId(v)); }));
  const frameUp = (stage, panel) => fill(body, h('div.split', null, stage, h('aside.panel', { 'aria-label': 'Options' }, panel)));
  const shell = () => { const stage = h('div.stage'), opts = h('div.opts'), act = h('div.act'); fill(body, h('div.split', null, h('div.ework', null, stage), h('aside.panel', { 'aria-label': 'Options' }, opts, act))); return { stage, opts, act }; };
  const put = (stage, c, extra) => { c.setAttribute('aria-hidden', 'true'); fill(stage, h('div.fit', { style: `--ar:${c.width / c.height};--w:${Math.max(c.width, 320)}px` }, c, extra)); };

  const tools = {
    /* ----- merge ----- */
    merge(my) {
      if (need(2, 'Add two or more images to merge', 'Join them side by side, stacked, or in a grid.')) return;
      const all = readyItems(); if (!um.picked) um.picked = all.slice(0, 12).map(i => i.id); um.picked = um.picked.filter(id => all.some(i => i.id === id));
      const { stage, opts, act } = shell(); let cache = new Map(), run = 0;
      async function compose(max) {
        const list = um.picked.map(byId).filter(Boolean), src = [];
        for (const it of list) { let c = max && cache.get(it.id); if (!c) { const f = await loadSource(it); c = max ? (k => scaleTo(f, f.width * k, f.height * k))(Math.min(1, max / Math.max(f.width, f.height))) : f; if (max) cache.set(it.id, c); } src.push({ c, w: it.w, h: it.h }); }
        const n = src.length, cols = um.dir === 'row' ? n : um.dir === 'col' ? 1 : Math.min(um.cols, n), rows = Math.ceil(n / cols), boxes = [];
        const RH = Math.max(...src.map(s => s.h)), RW = Math.max(...src.map(s => s.w)); let W = 0, H = 0;
        if (um.dir === 'row') { for (const s of src) { const k = um.match ? RH / s.h : 1; boxes.push({ x: W, w: s.w * k, h: s.h * k }); W += s.w * k + um.gap; } W -= um.gap; H = RH; boxes.forEach(b => { b.y = (H - b.h) / 2; }); }
        else if (um.dir === 'col') { for (const s of src) { const k = um.match ? RW / s.w : 1; boxes.push({ y: H, w: s.w * k, h: s.h * k }); H += s.h * k + um.gap; } H -= um.gap; W = RW; boxes.forEach(b => { b.x = (W - b.w) / 2; }); }
        else { W = cols * RW + (cols - 1) * um.gap; H = rows * RH + (rows - 1) * um.gap; src.forEach((s, i) => { const k = um.match ? Math.min(RW / s.w, RH / s.h) : 1, w = s.w * k, hh = s.h * k; boxes.push({ w, h: hh, x: i % cols * (RW + um.gap) + (RW - w) / 2, y: (i / cols | 0) * (RH + um.gap) + (RH - hh) / 2 }); }); }
        const cap = Math.min(1, 16000 / Math.max(W, H), Math.sqrt(Math.min(1e8, LIMITS.pixels) / (W * H))), k = max ? Math.min(1, 1400 / Math.max(W, H)) : cap, out = canvas(W * k, H * k); if (um.bg) { out.x.fillStyle = um.bg; out.x.fillRect(0, 0, out.width, out.height); }
        src.forEach((s, i) => { const b = boxes[i], t = b.w * k < s.c.width / 2 ? scaleTo(s.c, b.w * k, b.h * k) : s.c; out.x.drawImage(t, b.x * k, b.y * k, b.w * k, b.h * k); if (t !== s.c) free(t); });
        return { out, W: Math.round(W * cap), H: Math.round(H * cap), cap };
      }
      const info = h('p.hint');
      const show2 = async () => { const r = ++run; if (um.picked.length < 2) { fill(stage, h('p.empty', null, 'Choose at least two images.')); info.textContent = ''; return; } try { const q = await compose(700); if (r !== run || my !== token) return; put(stage, q.out); info.textContent = `Result: ${q.W} × ${q.H}${q.cap < 1 ? '. Reduced, because the full size would be too large for a browser.' : ''}`; } catch (e) { fill(stage, h('p.empty', null, explain(e))); } };
      const drawP = () => {
        const move = (i, d) => { const a = um.picked, j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; drawP(); show2(); }, rest = all.filter(i => !um.picked.includes(i.id));
        fill(opts, segments('u-dir', 'Layout', [['row', 'Side by side'], ['col', 'Stacked'], ['grid', 'Grid']], um.dir, v => { um.dir = v; drawP(); show2(); }), um.dir === 'grid' && slider('u-cols', 'Columns', 2, 6, um.cols, null, v => { um.cols = v; show2(); }),
          numberField('u-gap', 'Gap (px)', um.gap, v => { um.gap = v; show2(); }, { min: 0, max: 2000, placeholder: '0' }), toggle('u-match', 'Match sizes', um.match, v => { um.match = v; show2(); }, 'Scales images so their edges line up'),
          toggle('u-bg', 'Background colour', !!um.bg, v => { um.bg = v ? '#ffffff' : ''; drawP(); show2(); }), um.bg && colour('u-bgc', 'Colour', um.bg, v => { um.bg = v; }, show2), info,
          h('div.field', null, h('span.lab', null, 'Images, in order'), h('ul.layers', null, um.picked.map((id, i) => { const it = byId(id); return h('li', null, thumb(it), h('span.nm', null, short(itemName(it), 22)), iconBtn('Move earlier', 'up', () => move(i, -1), { id: 'mu' + id, disabled: !i }), iconBtn('Move later', 'dn', () => move(i, 1), { id: 'md' + id, disabled: i === um.picked.length - 1 }), iconBtn('Leave out', 'x', () => { um.picked.splice(i, 1); drawP(); show2(); })); })),
          rest.length > 0 && select('u-more', [['', 'Add an image'], ...rest.map(i => [String(i.id), short(itemName(i), 40)])], '', v => { um.picked.push(+v); drawP(); show2(); })));
        const make = async use => { try { const { out } = await compose(0), f = um.bg ? 'jpg' : 'png'; use(await encode(out, f, 92), 'merged', f); free(out); } catch (e) { toast(explain(e)); } };
        fill(act, btn('Download', 'down', () => make((b, n, f) => saveFile(n + '.' + f, b)), 'pri', { id: 'u-save', disabled: um.picked.length < 2 }), btn('Add to workspace', 'plus', () => make(addResult), '', { id: 'u-add', disabled: um.picked.length < 2 }));
      };
      drawP(); show2();
    },
    /* ----- split ----- */
    split(my) {
      if (need(1, 'Drop an image to split', 'Cut it into equal pieces, for carousels, grids or posters.')) return;
      const it = current(), { stage, opts, act } = shell();
      const cuts = () => { if (um.by === 'grid') { const X = Array.from({ length: um.c + 1 }, (_, i) => Math.round(it.w * i / um.c)), Y = Array.from({ length: um.r + 1 }, (_, i) => Math.round(it.h * i / um.r)); return { X, Y }; } const f = (t, s) => { const a = [0]; while (a.at(-1) + s < t) a.push(a.at(-1) + s); a.push(t); return a; }; return { X: f(it.w, Math.max(8, um.tw || it.w)), Y: f(it.h, Math.max(8, um.th || it.h)) }; };
      const lines = h('div.lines'), info = h('p.hint');
      const drawL = () => { const { X, Y } = cuts(), n = (X.length - 1) * (Y.length - 1); const ok = n <= 400 && it.w >= X.length - 1 && it.h >= Y.length - 1; fill(lines, ok && [...X.slice(1, -1).map(x => h('i.v', { style: `left:${x / it.w * 100}%` })), ...Y.slice(1, -1).map(y => h('i.h', { style: `top:${y / it.h * 100}%` }))]); info.textContent = ok ? `${many(n, 'piece')}, about ${X[1]} × ${Y[1]} each` : 'Too many pieces. Up to 400 can be made at once.'; $('u-save') && ($('u-save').disabled = !ok || n < 2); };
      const drawP = () => { fill(opts, pickOne(), segments('u-by', 'Split by', [['grid', 'Rows and columns'], ['size', 'Piece size']], um.by, v => { um.by = v; drawP(); }), um.by === 'grid' ? h('div.pair', null, numberField('u-r', 'Rows', um.r, v => { um.r = v || 1; drawL(); }, { max: 50 }), numberField('u-c', 'Columns', um.c, v => { um.c = v || 1; drawL(); }, { max: 50 })) : [h('div.pair', null, numberField('u-tw', 'Width (px)', um.tw, v => { um.tw = v; drawL(); }), numberField('u-th', 'Height (px)', um.th, v => { um.th = v; drawL(); })), h('p.hint', null, 'Pieces at the right and bottom edges can be smaller.')], info); drawL(); };
      fill(act, btn('Download pieces', 'down', async e => {
        const b = e.currentTarget; b.disabled = true;
        try { const s = await loadSource(it), { X, Y } = cuts(), out = [], f = it.alpha ? 'png' : KIND[it.kind] === 'png' ? 'png' : 'jpg'; for (let r = 0; r < Y.length - 1; r++) for (let c = 0; c < X.length - 1; c++) { const w = X[c + 1] - X[c], hh = Y[r + 1] - Y[r], p = canvas(w, hh); p.x.drawImage(s, X[c], Y[r], w, hh, 0, 0, w, hh); out.push({ name: `${it.name}-r${r + 1}-c${c + 1}.${f}`, blob: await encode(p, f, 94) }); free(p); }
          await saveFile(`${cleanName(it.name)}-${out.length}-pieces.zip`, await zip(uniqueNames(out))); } catch (x) { toast(explain(x)); }
        b.disabled = false;
      }, 'pri', { id: 'u-save' }));
      drawP(); loadSource(it).then(s => { if (my !== token) return; const k = Math.min(1, 1400 / Math.max(s.width, s.height)); put(stage, scaleTo(s, s.width * k, s.height * k), lines); drawL(); }).catch(e => fill(stage, h('p.empty', null, explain(e))));
    },
    /* ----- icons ----- */
    icons(my) {
      if (need(1, 'Drop a logo to make icons', 'One square image becomes a favicon and app icons for a website.')) return;
      const it = current(), { stage, opts, act } = shell(); stage.classList.add('plain');
      const icon1 = (s, n, bg = um.ibg) => { const c = canvas(n, n), k = (1 - um.pad / 50) * n / Math.max(s.width, s.height), t = scaleTo(s, Math.max(1, s.width * k), Math.max(1, s.height * k)); if (bg) { c.x.fillStyle = bg; c.x.fillRect(0, 0, n, n); } c.x.drawImage(t, Math.round((n - t.width) / 2), Math.round((n - t.height) / 2)); free(t); return c; };
      const html = '<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" type="image/png" href="/icon-192.png" sizes="192x192">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">';
      const prev = async () => { try { const s = await loadSource(it); if (my !== token) return; fill(stage, h('div.icons', null, [16, 32, 48, 180, 192].map(n => { const c = icon1(s, n, um.ibg || (n === 180 ? '#ffffff' : '')); c.setAttribute('aria-hidden', 'true'); return h('figure', null, c, h('figcaption', null, n === 180 ? '180, Apple' : String(n))); })), h('div.fakeTab', { 'aria-hidden': 'true' }, icon1(s, 32), 'Your website')); } catch (e) { fill(stage, h('p.empty', null, explain(e))); } };
      const drawP = () => fill(opts, pickOne(), Math.abs(it.w / it.h - 1) > .05 && h('p.note', null, 'This image is not square, so it is centred with space around it.'), slider('u-pad', 'Space around the logo', 0, 30, um.pad, null, v => { um.pad = v; prev(); }, v => v + '%'), toggle('u-ib', 'Background colour', !!um.ibg, v => { um.ibg = v ? '#ffffff' : ''; drawP(); prev(); }, 'The Apple icon always gets one, because iPhones show clear areas as black'), um.ibg && colour('u-ibc', 'Colour', um.ibg, v => { um.ibg = v; }, prev), h('div.field', null, h('span.lab', null, 'Code for your page'), h('pre', { tabindex: 0 }, html), btn('Copy code', 'copy', () => copyText(html, 'Code copied'), '', { id: 'u-copy' })));
      fill(act, btn('Download icon set', 'down', async () => {
        try {
          const s = await loadSource(it), png = async (n, bg) => { const c = icon1(s, n, bg), b = await encode(c, 'png'); free(c); return b; }, small = []; for (const n of [16, 32, 48]) small.push([n, await png(n)]);
          const v = new DataView(new ArrayBuffer(6 + 48)); v.setUint16(2, 1, true); v.setUint16(4, 3, true); let at = 54;
          small.forEach(([n, b], i) => { const p = 6 + i * 16; v.setUint8(p, n); v.setUint8(p + 1, n); v.setUint16(p + 4, 1, true); v.setUint16(p + 6, 32, true); v.setUint32(p + 8, b.size, true); v.setUint32(p + 12, at, true); at += b.size; });
          const man = { name: '', short_name: '', icons: [192, 512].map(n => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })), display: 'standalone' };
          await saveFile('favicon-set.zip', await zip([{ name: 'favicon.ico', blob: new Blob([v.buffer, ...small.map(x => x[1])]) }, { name: 'icon-192.png', blob: await png(192) }, { name: 'icon-512.png', blob: await png(512) }, { name: 'apple-touch-icon.png', blob: await png(180, um.ibg || '#ffffff') }, { name: 'site.webmanifest', blob: new Blob([JSON.stringify(man, null, 2)]) }, { name: 'head.html', blob: new Blob([html]) }]));
        } catch (e) { toast(explain(e)); }
      }, 'pri', { id: 'u-save' }));
      drawP(); prev();
    },
    /* ----- duplicates ----- */
    async dupes(my) {
      if (need(2, 'Add images to look for duplicates', 'Finds identical files, and pictures that look the same at different sizes or formats.')) return;
      const list = readyItems(), out = h('div.dupes'); fill(body, h('div.dhead2', null, slider('u-near', 'How similar', 0, 14, um.near, null, v => { um.near = v; group(); }, v => v < 3 ? 'Nearly identical' : v < 8 ? 'Very similar' : 'Loosely similar')), out); fill(out, h('div.dloading', null, icon('spin'), 'Comparing files'));
      const same = new Map(); for (const i of list) { const k = i.size; same.set(k, [...(same.get(k) || []), i]); }
      for (const l of same.values()) if (l.length > 1) for (const i of l) i.hash ??= await crc32(i.file);
      if (my !== token) return;
      const exact = (a, b) => a.size === b.size && a.hash !== undefined && a.hash === b.hash, close = (a, b) => Math.abs(a.w / a.h / (b.w / b.h) - 1) < .06 && a.look.reduce((s, v, i) => s + (v !== b.look[i]), 0) <= um.near && a.tone.reduce((s, v, i) => s + Math.abs(v - b.tone[i]), 0) < 24 + um.near * 5;
      function group() {
        const left = readyItems(), sets = [];
        while (left.length) { const a = left.shift(), set = [a]; for (let i = left.length; i--;) if (exact(a, left[i]) || close(a, left[i])) set.push(...left.splice(i, 1)); if (set.length > 1) sets.push(set.sort((x, y) => y.w * y.h - x.w * x.h || y.size - x.size)); }
        if (!sets.length) { fill(out, h('p.empty', null, 'No duplicates found. Raise the slider to look for looser matches.')); return; }
        const extra = sets.flatMap(s => s.slice(1));
        fill(out, h('div.lhead', null, h('h2', null, `${many(sets.length, 'group')} found`), h('span.grow'), btn(`Keep the largest, remove ${extra.length}`, null, () => { removeItems(extra); }, '', { id: 'u-keep' })),
          sets.map(s => h('div.dset', null, s.map((i, n) => h('figure', null, h('button', { type: 'button', 'aria-label': 'Preview ' + itemName(i), onclick: () => preview(i) }, thumb(i)), h('figcaption', null, h('b', null, short(itemName(i), 24)), `${i.w} × ${i.h}, ${size(i.size)}`, h('span', null, !n ? 'Largest' : exact(s[0], i) ? 'Identical file' : 'Looks the same')), iconBtn('Remove', 'x', () => removeItems([i])))))));
      }
      group();
    },
    /* ----- compare ----- */
    compare(my) {
      if (need(2, 'Add two images to compare', 'Slide between them, side by side or measured pixel by pixel.')) return;
      const l = readyItems(); if (!l.some(i => i.id === um.a)) um.a = l[0].id; if (!l.some(i => i.id === um.b) || um.b === um.a) um.b = l.find(i => i.id !== um.a).id;
      const stage = h('div.cmpstage'), facts = h('div.facts2');
      fill(body, h('div.dhead2.pair', null, field('Left', chooser('u-a', um.a, v => { um.a = v; draw(); })), field('Right', chooser('u-b', um.b, v => { um.b = v; draw(); }))), stage, facts); fill(stage, h('div.dloading', null, icon('spin'), 'Opening'));
      (async () => {
        try {
          const A = byId(um.a), B = byId(um.b), a = await loadSource(A), b = await loadSource(B); if (my !== token) return;
          const lim = c => { const k = Math.min(1, 2400 / Math.max(c.width, c.height)); return scaleTo(c, c.width * k, c.height * k); }; fill(stage, zoomBox(compareView(lim(a), lim(b), short(itemName(A), 24), short(itemName(B), 24))));
          const sameShape = Math.abs(a.width / a.height / (b.width / b.height) - 1) < .02; let diff = 'Different shapes, so pixels were not compared.';
          if (sameShape) { const k = Math.min(1, 800 / Math.max(a.width, a.height)), w = Math.round(a.width * k), hh = Math.round(a.height * k), p = scaleTo(a, w, hh, true).x.getImageData(0, 0, w, hh).data, q = scaleTo(b, w, hh, true).x.getImageData(0, 0, w, hh).data; let s = 0, n = 0; for (let i = 0; i < p.length; i += 4) { const d = Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]); s += d; if (d > 24) n++; } diff = s === 0 ? 'No visible difference' : `${(n / (w * hh) * 100).toFixed(1)}% of pixels clearly differ, average difference ${(s / (w * hh * 3) / 2.55).toFixed(2)}%`; }
          fill(facts, h('dl.facts', null, [['Left', `${A.kind}, ${A.w} × ${A.h}, ${size(A.size)}`], ['Right', `${B.kind}, ${B.w} × ${B.h}, ${size(B.size)}`], ['Difference', diff]].map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))));
        } catch (e) { if (my === token) fill(stage, h('p.empty', null, explain(e))); }
      })();
    },
  };
  const redraw = debounce(() => { if (root.isConnected) draw(); }, 80);
  const offs = [on('library', redraw), on('current', () => { if (['split', 'icons', 'clear'].includes(um.tab)) draw(); })]; draw();
  return () => { token++; offs.forEach(f => f()); };
};
