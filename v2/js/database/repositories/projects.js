'use strict';
/* Projects: a light card, one editable document, and a history that shares its pictures instead of copying them. */

const KEEP_VERSIONS = 20;
const ProjectRepo = {
  // card: { id, name, kind, created }, work: { data, assets: {key: Blob}, thumb }
  async save(card, work, { snapshot = false } = {}) {
    const now = Date.now(), old = await Store.get('projects', card.id), text = JSON.stringify(work.data), assets = await Blobs.putAll(work.assets), mark = text + JSON.stringify(assets), same = this.last.get(card.id) === mark && old;
    const row = { description: '', ...old, id: card.id, name: card.name, projectType: card.kind, createdAt: old?.createdAt || card.created || now, updatedAt: same && old.name === card.name && !snapshot ? old.updatedAt : now, lastOpenedAt: old?.lastOpenedAt || now, version: (old?.version || 0) + (same ? 0 : 1), status: 'active', thumbnailId: old?.thumbnailId || '' };
    const put = [['projects', row]]; if (work.thumb && (!same || !row.thumbnailId)) row.thumbnailId = await Thumbs.put('p-' + card.id, work.thumb);
    if (!same) put.push(['documents', { projectId: card.id, data: JSON.parse(text), assets }]);
    if (snapshot && this.shot.get(card.id) !== mark) { const id = newId(); put.push(['projectHistory', { id, projectId: card.id, version: row.version, snapshot: JSON.parse(text), assets, thumbnailId: work.thumb ? await Thumbs.put('v-' + id, work.thumb) : '', createdAt: now }]); this.shot.set(card.id, mark); }
    await Store.write({ put }); this.last.set(card.id, mark); if (snapshot) await this.trim(card.id); return row;
  },
  last: new Map(), shot: new Map(),
  async load(id) { const [p, d] = await Promise.all([Store.get('projects', id), Store.get('documents', id)]); if (!p || !d) return null; await Store.update('projects', id, { lastOpenedAt: Date.now() }); return { ...p, data: d.data, assets: await Blobs.getAll(d.assets) }; },
  async list(status = 'active') { const l = (await Store.where('projects', 'status', status)).sort((a, b) => b.updatedAt - a.updatedAt), t = await Thumbs.links(l.map(p => p.thumbnailId)); return l.map((p, i) => ({ ...p, thumb: t[i] })); },
  rename: (id, name) => Store.update('projects', id, { name, updatedAt: Date.now() }),
  async copy(id) { const [p, d] = await Promise.all([Store.get('projects', id), Store.get('documents', id)]), now = Date.now(), n = newId(), t = p.thumbnailId && await Store.get('thumbnails', p.thumbnailId); await Store.write({ put: [['projects', { ...p, id: n, name: p.name + ' copy', createdAt: now, updatedAt: now, version: 1, thumbnailId: t ? 'p-' + n : '' }], ['documents', { ...d, projectId: n }], ...(t ? [['thumbnails', { ...t, id: 'p-' + n, createdAt: now }]] : [])] }); return n; },
  trash: id => Store.update('projects', id, { status: 'deleted', updatedAt: Date.now() }), restore: id => Store.update('projects', id, { status: 'active' }),
  async destroy(id) { const v = await Store.where('projectHistory', 'projectId', id); await Store.write({ del: [['projects', id], ['documents', id], ['projectHistory', v.map(x => x.id)]] }); await Thumbs.del(['p-' + id, ...v.map(x => 'v-' + x.id)]); this.last.delete(id); this.shot.delete(id); },
  async versions(id) { const l = (await Store.where('projectHistory', 'projectId', id)).sort((a, b) => b.createdAt - a.createdAt), t = await Thumbs.links(l.map(v => v.thumbnailId)); return l.map((v, i) => ({ id: v.id, at: v.createdAt, version: v.version, thumb: t[i], row: v })); },
  async version(row) { return { data: row.snapshot, assets: await Blobs.getAll(row.assets) }; },
  async trim(id) { const l = (await Store.where('projectHistory', 'projectId', id)).sort((a, b) => b.createdAt - a.createdAt).slice(KEEP_VERSIONS); if (l.length) { await Store.del('projectHistory', l.map(v => v.id)); await Thumbs.del(l.map(v => 'v-' + v.id)); } },
};
