'use strict';
/* Asset library: files the person wants to keep and use again, with tags, favourites and folders. */

const AssetRepo = {
  async add(blob, name, { type, tags = [], folderId = '', thumb, w = 0, h = 0 } = {}) {
    const blobId = await Blobs.put(blob), id = newId(), now = Date.now(); if (thumb) await Thumbs.put('a-' + id, thumb);
    const row = { id, name, assetType: type || (/gltf|octet/.test(blob.type) ? 'model' : 'image'), mimeType: blob.type, size: blob.size, blobId, thumbnailId: thumb ? 'a-' + id : '', width: w, height: h, createdAt: now, updatedAt: now, tags, folderId, favourite: 0 };
    await Store.put('assets', row); emit('assets'); return row;
  },
  // Text matches names and tags. Lists never read the files themselves, only their small pictures.
  async list({ text = '', tag = '', folder = null, favourite = false, type = '', sort = 'new', twins = false } = {}) {
    let l = await Store.all('assets'); const t = text.trim().toLowerCase(), n = new Map(); if (twins) l.forEach(a => n.set(a.blobId, (n.get(a.blobId) || 0) + 1));
    l = l.filter(a => (!t || a.name.toLowerCase().includes(t) || a.tags.some(x => x.toLowerCase().includes(t))) && (!tag || a.tags.includes(tag)) && (folder == null || a.folderId === folder) && (!favourite || a.favourite) && (!type || a.assetType === type) && (!twins || n.get(a.blobId) > 1));
    l.sort(twins ? (a, b) => a.blobId.localeCompare(b.blobId) || a.createdAt - b.createdAt : { new: (a, b) => b.createdAt - a.createdAt, name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }), big: (a, b) => b.size - a.size }[sort]); return l;
  },
  async change(ids, f) { const rows = (await Store.getMany('assets', [ids].flat())).filter(Boolean); rows.forEach(r => { f(r); r.updatedAt = Date.now(); }); await Store.putMany('assets', rows); emit('assets'); },
  async remove(ids) { const rows = (await Store.getMany('assets', [ids].flat())).filter(Boolean), t = (await Store.getMany('thumbnails', rows.map(r => r.thumbnailId).filter(Boolean))).filter(Boolean); await Store.del('assets', rows.map(r => r.id)); await Thumbs.del(t.map(x => x.id)); emit('assets'); return async () => { await Store.putMany('assets', rows); await Store.putMany('thumbnails', t); emit('assets'); }; },
  async tags() { const m = new Map(); await Store.each('assets', a => a.tags.forEach(t => m.set(t, (m.get(t) || 0) + 1))); return [...m].sort((a, b) => a[0].localeCompare(b[0])); },
  file: async a => { const b = await Blobs.get(a.blobId); return b && new File([b], a.name, { type: a.mimeType }); },
};
const FolderRepo = {
  list: async () => (await Store.all('folders')).sort((a, b) => a.name.localeCompare(b.name)),
  async add(name, parentId = '') { const f = { id: newId(), name, parentId, createdAt: Date.now() }; await Store.put('folders', f); emit('assets'); return f; },
  rename: async (id, name) => { await Store.update('folders', id, { name }); emit('assets'); },
  async remove(id) { const inside = await Store.where('assets', 'folderId', id); await AssetRepo.change(inside.map(a => a.id), a => { a.folderId = ''; }); await Store.del('folders', id); emit('assets'); },   // the files stay, outside any folder
};
