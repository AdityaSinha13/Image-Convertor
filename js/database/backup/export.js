'use strict';
/* A PixelVolt backup is an ordinary ZIP: manifest.json, one JSON file for each table, and the files themselves.
   The manifest lists every part with its size and checksum, so damage is found before anything is restored. */

const BACKUP_FORMAT = 1, BACKUP_TABLES = ['projects', 'documents', 'projectHistory', 'assets', 'folders', 'workflows', 'materials', 'templates', 'swatches', 'userSettings'];
const Backup = {
  // what: { projects: true | [ids], assets, library, settings, history }
  async make(what = { projects: true, assets: true, library: true, settings: true, history: true }, tick) {
    const T = {}, ids = Array.isArray(what.projects) ? new Set(what.projects) : null, blobs = new Set(), thumbs = new Set(), all = o => { for (const v of Object.values(o || {})) blobs.add(v); }, keep = r => !ids || ids.has(r.projectId || r.id);
    if (what.projects) { T.projects = (await Store.all('projects')).filter(p => keep(p)); T.documents = (await Store.all('documents')).filter(keep); if (what.history !== false) T.projectHistory = (await Store.all('projectHistory')).filter(keep); }
    if (what.assets) { T.assets = await Store.all('assets'); T.folders = await Store.all('folders'); }
    if (what.library) for (const t of ['workflows', 'materials', 'templates', 'swatches']) T[t] = await Store.all(t);
    if (what.settings) T.userSettings = await Store.all('userSettings');
    for (const [t, l] of Object.entries(T)) for (const r of l) { if (r.thumbnailId) thumbs.add(r.thumbnailId); if (t === 'documents' || t === 'projectHistory' || t === 'templates') all(r.assets); if (t === 'assets') blobs.add(r.blobId); if (t === 'workflows') all(r.logos); if (t === 'materials') all(r.textures); }
    const files = [], missing = []; for (const [t, l] of Object.entries(T)) files.push({ name: `tables/${t}.json`, blob: new Blob([JSON.stringify(l)], { type: 'application/json' }) });
    for (const id of blobs) { const r = await Store.get('blobs', id); if (r) files.push({ name: 'files/' + id, blob: r.blob, type: r.mimeType }); else missing.push(id); }
    for (const id of thumbs) { const r = await Store.get('thumbnails', id); if (r) files.push({ name: 'thumbnails/' + id, blob: r.blob, type: r.blob.type }); }
    let done = 0; const total = files.reduce((s, f) => s + f.blob.size, 0) || 1, parts = []; if (total > 3.9e9) throw new Known('This is more than one backup file can hold, which is 4 GB. Choose fewer projects, and make a second backup for the rest.'); for (const f of files) { parts.push({ name: f.name, size: f.blob.size, type: f.type || '', crc: await crc32(f.blob, n => { done += n; tick?.(done / total * .5); }) }); }
    const man = { app: 'PixelVolt', kind: 'backup', format: BACKUP_FORMAT, schema: SCHEMA[SCHEMA.length - 1].version, createdAt: new Date().toISOString(), counts: Object.fromEntries(Object.entries(T).map(([t, l]) => [t, l.length])), missing, parts };
    const blob = await zip([{ name: 'manifest.json', blob: new Blob([JSON.stringify(man)], { type: 'application/json' }) }, ...files], p => tick?.(.5 + p * .5)); return { blob, manifest: man };
  },
  name: (word = 'backup') => `pixelvolt-${word}-${new Date().toISOString().slice(0, 10)}.zip`,
  async download(what, word, tick) { const { blob, manifest } = await this.make(what, tick); if (await saveFile(this.name(word), blob)) { await Store.put('meta', { id: 'last-backup', at: Date.now(), size: blob.size }); return manifest; } return null; },
};
