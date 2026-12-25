'use strict';
/* Finds and repairs inconsistencies, and rescues readable data when the database will not open. Projects are never deleted here. */

const Recovery = {
  async check(tick) {
    const out = { rows: 0, broken: [], lostFiles: [], orphans: 0, noDocument: [], noCard: [] }, blobs = new Set(await Store.keys('blobs')); let i = 0;
    for (const t of TABLES) { if (t === 'blobs' || t === 'meta') continue; await Store.each(t, r => { out.rows++; if (!ROW_OK[t](r)) out.broken.push([t, r?.[keyOf(t)]]); }); tick?.(++i / TABLES.length); }
    const cards = new Map((await Store.all('projects')).map(p => [p.id, p])), docs = new Map(); await Store.each('documents', d => { docs.set(d.projectId, 1); if (!cards.has(d.projectId)) out.noCard.push(d.projectId); const l = Object.values(d.assets || {}).filter(b => !blobs.has(b)); if (l.length) out.lostFiles.push([cards.get(d.projectId)?.name || d.projectId, l.length]); });
    for (const p of cards.values()) if (!docs.has(p.id)) out.noDocument.push(p); const used = await Blobs.used(); out.orphans = [...blobs].filter(b => !used.has(b)).length; out.ok = !out.broken.length && !out.lostFiles.length && !out.noDocument.length && !out.noCard.length; return out;
  },
  async repair(c) {
    let fixed = 0; const now = Date.now();
    for (const id of c.noCard) { const d = await Store.get('documents', id); await Store.put('projects', { id, name: 'Recovered project', description: '', projectType: Array.isArray(d.data?.nodes) ? 'scene' : 'design', thumbnailId: '', createdAt: now, updatedAt: now, lastOpenedAt: now, version: 1, status: 'active' }); fixed++; }   // the work is there, only its card was lost
    for (const p of c.noDocument) { const v = (await Store.where('projectHistory', 'projectId', p.id)).sort((a, b) => b.createdAt - a.createdAt)[0]; if (v) { await Store.put('documents', { projectId: p.id, data: v.snapshot, assets: v.assets }); fixed++; } }                 // fall back to the latest saved version
    emit('saved', ''); return fixed;
  },
  // Used when the database cannot be opened normally: reads whatever still answers and packs it as a backup file
  async rescue() {
    const o = await Migration.peek(DB_NAME, TABLES); if (!o || !Object.values(o).some(l => l.length)) throw new Known('Nothing readable was found in the damaged database.');
    const real = [Store.mem, Store.db]; Store.mem = Object.fromEntries(TABLES.map(t => [t, new Map((o[t] || []).map(r => [r[keyOf(t)], r]))])); try { return (await Backup.make()).blob; } finally { [Store.mem, Store.db] = real; }
  },
  async reset() { Store.db?.close(); await Dexie.delete(DB_NAME); },
};
