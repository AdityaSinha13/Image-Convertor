'use strict';
/* Workflows, materials, templates, palettes and gradients. Kit is the shape the screens use; each kind has its own table. */

const KIT = {
  flow: ['workflows', k => ({ description: '', operations: k.data, out: k.out }), r => ({ data: r.operations, out: r.out }), 'logos'],
  material: ['materials', k => ({ materialType: 'pbr', properties: k.data, preview: k.thumb || '' }), r => ({ data: r.properties, thumb: r.preview }), 'textures'],
  template: ['templates', k => ({ category: 'design', dimensions: { width: k.data.w, height: k.data.h }, configuration: k.data }), r => ({ data: r.configuration }), 'assets'],
  palette: ['swatches', k => ({ kind: 'palette', data: k.data }), r => ({ data: r.data })], gradient: ['swatches', k => ({ kind: 'gradient', data: k.data }), r => ({ data: r.data })],
};
const Kit = {
  async list(type) {
    await Startup.ready; const [t, , from, files] = KIT[type]; let l = await Store.all(t); if (t === 'swatches') l = l.filter(r => r.kind === type);
    const th = await Thumbs.links(l.map(r => r.thumbnailId || ''));
    return Promise.all(l.sort((a, b) => a.name.localeCompare(b.name)).map(async (r, i) => ({ id: r.id, type, name: r.name, createdAt: r.createdAt, ...from(r), ...(type === 'template' ? { thumb: th[i] } : {}), ...(files ? { [files]: await Blobs.getAll(r[files]) } : {}) })));
  },
  async save(type, k) {
    const [t, to, , files] = KIT[type], now = Date.now(), old = await Store.get(t, k.id), row = { id: k.id, name: k.name, createdAt: old?.createdAt || k.createdAt || now, updatedAt: now, ...to(k) }; if (files) row[files] = await Blobs.putAll(k[files]);
    if (type === 'flow') row.lastExecutedAt = old?.lastExecutedAt || 0; if (type === 'template') row.thumbnailId = k.thumb ? await Thumbs.put('t-' + k.id, /^blob:/.test(k.thumb) ? await (await fetch(k.thumb)).blob() : k.thumb) : old?.thumbnailId || '';
    await Store.put(t, row); emit('kit', type); return k;
  },
  add(type, name, data, extra) { return this.save(type, { id: newId(), type, name, data, ...extra }); },
  async remove(k) {
    const [t] = KIT[k.type], row = await Store.get(t, k.id), th = row?.thumbnailId && await Store.get('thumbnails', row.thumbnailId); await Store.del(t, k.id); if (th) await Thumbs.del(th.id); emit('kit', k.type);
    toast(`${short(k.name)} deleted`, 'Undo', async () => { await Store.put(t, row); if (th) await Store.put('thumbnails', th); emit('kit', k.type); });
  },
  ran: id => Store.update('workflows', id, { lastExecutedAt: Date.now() }),
};
