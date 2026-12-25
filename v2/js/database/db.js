'use strict';
/* The one door to stored data. Repositories use it; nothing else in the app talks to IndexedDB.
   If the browser blocks storage, the same calls work in memory for this visit, and the app says so. */

const FULL = 'This browser has run out of space for PixelVolt. Free some in Storage, or export a backup and delete old projects.';
const isFull = e => /Quota/.test(e?.name) || /Quota/.test(e?.inner?.name) || e?.name === 'AbortError' && /quota/i.test(e?.message || e?.inner?.message || '');
const Store = {
  db: null, mem: null, state: 'closed', error: '',
  // Opens a database with a list of schema versions. Dexie runs only the upgrade steps that are still needed, each inside one
  // transaction, so a step that fails leaves the data exactly as it was.
  async connect(name, schema) {
    const d = new Dexie(name); for (const s of schema) { const v = d.version(s.version).stores(s.stores); if (s.upgrade) v.upgrade(s.upgrade); }
    await d.open(); return d;
  },
  open() {
    return this.ready ??= (async () => {
      for (let i = 0; i < 2; i++) {
        try {
          const d = await this.connect(DB_NAME, SCHEMA); this.db = d; this.state = 'open';
          d.on('versionchange', () => { d.close(); this.state = 'closed'; toast('PixelVolt was updated in another tab. Reload this page to carry on saving.'); });
          return;
        } catch (e) { this.error = String(e?.name || 'Error') + ': ' + String(e?.message || e).slice(0, 200); if (/VersionError/.test(this.error)) break; await pause(150); }
      }
      this.mem = Object.fromEntries(TABLES.map(t => [t, new Map()])); this.state = 'memory';
    })();
  },
  async run(fn, mem) { await this.open(); try { return this.mem ? mem() : await fn(this.db); } catch (e) { if (isFull(e)) { emit('storage-full'); throw new Known(FULL); } throw e; } },
  get(t, id) { return this.run(d => d[t].get(id), () => this.mem[t].get(id)); },
  getMany(t, ids) { return this.run(d => d[t].bulkGet(ids), () => ids.map(i => this.mem[t].get(i))); },
  all(t) { return this.run(d => d[t].toArray(), () => [...this.mem[t].values()]); },
  keys(t) { return this.run(d => d[t].toCollection().primaryKeys(), () => [...this.mem[t].keys()]); },
  count(t) { return this.run(d => d[t].count(), () => this.mem[t].size); },
  where(t, index, value) { return this.run(d => d[t].where(index).equals(value).toArray(), () => [...this.mem[t].values()].filter(r => Array.isArray(r[index]) ? r[index].includes(value) : r[index] === value)); },
  put(t, row) { return this.run(d => d[t].put(row), () => { this.mem[t].set(row[keyOf(t)], row); }); },
  putMany(t, rows) { return rows.length ? this.run(d => d[t].bulkPut(rows), () => rows.forEach(r => this.mem[t].set(r[keyOf(t)], r))) : Promise.resolve(); },
  update(t, id, change) { return this.run(d => d[t].update(id, change), () => { const r = this.mem[t].get(id); if (r) Object.assign(r, change); }); },
  del(t, ids) { ids = [ids].flat(); return ids.length ? this.run(d => d[t].bulkDelete(ids), () => ids.forEach(i => this.mem[t].delete(i))) : Promise.resolve(); },
  clear(t) { return this.run(d => d[t].clear(), () => this.mem[t].clear()); },
  each(t, fn) { return this.run(d => d[t].each(fn), () => this.mem[t].forEach(fn)); },
  // Everything inside happens, or nothing does. w: { put: [[table, row]], del: [[table, ids]] }
  write({ put = [], del = [] }) {
    const names = [...new Set([...put, ...del].map(x => x[0]))]; if (!names.length) return Promise.resolve();
    return this.run(d => d.transaction('rw', names, () => Promise.all([...del.map(([t, ids]) => d[t].bulkDelete([ids].flat())), ...put.map(([t, r]) => d[t].put(r))])), () => { for (const [t, ids] of del) [ids].flat().forEach(i => this.mem[t].delete(i)); for (const [t, r] of put) this.mem[t].set(r[keyOf(t)], r); });
  },
};
