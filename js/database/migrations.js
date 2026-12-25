'use strict';
/* Brings work from PNG Studio Ultra and PixelVolt 1.0 into the new database. The old database is only read, never changed,
   so if anything goes wrong the original is still there. Progress is recorded, and a half-finished move simply continues. */

const OLD_DB = 'png-studio-ultra';
const Migration = {
  report: null,
  async run() {
    if (Store.mem) return null; const m = await Store.get('meta', 'moved-1.0'); if (m?.done) return this.report = m;
    const old = await this.peek(OLD_DB, ['projects', 'versions', 'kit']); if (!old) { await Store.put('meta', { id: 'moved-1.0', done: true, at: Date.now(), projects: 0, versions: 0, kit: 0, failed: [] }); return null; }
    const r = { id: 'moved-1.0', done: false, at: Date.now(), projects: 0, versions: 0, kit: 0, failed: [] }, tryIt = async (kind, name, f) => { try { await f(); r[kind]++; } catch (e) { if (e instanceof Known) throw e; r.failed.push({ kind, name, why: String(e?.message || e).slice(0, 160) }); } };
    for (const p of old.projects) await tryIt('projects', p.name, async () => {
      if (await Store.get('projects', p.id)) return; if (!p.id || !['design', 'scene'].includes(p.kind) || !isObj(p.data)) throw new Error('unreadable');
      const assets = await Blobs.putAll(p.assets), th = p.thumb ? await Thumbs.put('p-' + p.id, p.thumb) : '';
      await Store.write({ put: [['documents', { projectId: p.id, data: p.data, assets }], ['projects', { id: p.id, name: String(p.name || 'Untitled'), description: '', projectType: p.kind, thumbnailId: th, createdAt: p.created || p.updated || Date.now(), updatedAt: p.updated || Date.now(), lastOpenedAt: p.updated || Date.now(), version: 1, status: 'active' }]] });
    });
    const n = new Map(); for (const v of old.versions.sort((a, b) => a.at - b.at)) await tryIt('versions', new Date(v.at).toISOString(), async () => {
      if (await Store.get('projectHistory', v.id)) return; if (!isObj(v.data)) throw new Error('unreadable'); const k = (n.get(v.project) || 0) + 1; n.set(v.project, k);
      const row = { id: v.id, projectId: v.project, version: k, snapshot: v.data, assets: await Blobs.putAll(v.assets), thumbnailId: v.thumb ? await Thumbs.put('v-' + v.id, v.thumb) : '', createdAt: v.at }; await Store.put('projectHistory', row);
    });
    for (const k of old.kit) await tryIt('kit', k.name, async () => { if (!KIT[k.type]) throw new Error('unknown kind'); if (await Store.get(KIT[k.type][0], k.id)) return; await Kit.save(k.type, k); });
    // Count what arrived before calling it done
    const have = new Set(await Store.keys('projects')), lost = old.projects.filter(p => !have.has(p.id) && !r.failed.some(f => f.name === p.name)); r.done = !lost.length; r.found = { projects: old.projects.length, versions: old.versions.length, kit: old.kit.length };
    await Store.put('meta', r); this.report = r; return r;
  },
  // Reads a database without creating or upgrading it. null: there is none.
  peek(name, stores) {
    return new Promise(ok => {
      let fresh = false, q; try { q = indexedDB.open(name); } catch { return ok(null); } q.onupgradeneeded = () => { fresh = true; q.transaction.abort(); }; q.onerror = () => ok(null); q.onblocked = () => ok(null);
      q.onsuccess = () => { const d = q.result, has = stores.filter(s => d.objectStoreNames.contains(s)); if (fresh || !has.length) { d.close(); return ok(null); } const out = Object.fromEntries(stores.map(s => [s, []])), t = d.transaction(has); for (const s of has) t.objectStore(s).openCursor().onsuccess = e => { const c = e.target.result; if (c) { out[s].push(c.value); c.continue(); } }; t.oncomplete = () => { d.close(); ok(out); }; t.onerror = t.onabort = () => { d.close(); ok(Object.values(out).some(l => l.length) ? out : null); }; };
    });
  },
  oldCopy: async () => !!(await Migration.peek(OLD_DB, ['projects']))?.projects.length,
  dropOld: () => new Promise((ok, no) => { const q = indexedDB.deleteDatabase(OLD_DB); q.onsuccess = ok; q.onerror = () => no(q.error); q.onblocked = () => no(new Known('Close other PixelVolt tabs first.')); }),
};
