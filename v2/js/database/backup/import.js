'use strict';
/* Reads a backup back. Everything is checked first; nothing is written until the person has seen the result. */

// Reads the list at the end of a ZIP and hands out parts as slices, so a large backup is never loaded whole.
async function zipParts(file) {
  const tail = new Uint8Array(await file.slice(Math.max(0, file.size - 66000)).arrayBuffer()); let e = -1; for (let i = tail.length - 22; i >= 0; i--) if (tail[i] === 80 && tail[i + 1] === 75 && tail[i + 2] === 5 && tail[i + 3] === 6) { e = i; break; }
  if (e < 0) throw new Known('This backup is incomplete: the end of the file is missing. Try downloading or copying it again.');
  const v = new DataView(tail.buffer, e), n = v.getUint16(10, true), len = v.getUint32(12, true), at = v.getUint32(16, true); if (at + len > file.size) throw new Known('This backup is damaged: its list of contents is missing.');
  const d = new Uint8Array(await file.slice(at, at + len).arrayBuffer()), w = new DataView(d.buffer), dec = new TextDecoder(), out = new Map(); let p = 0;
  for (let i = 0; i < n; i++) { if (p + 46 > d.length || w.getUint32(p, true) !== 0x02014b50) throw new Known('This backup is damaged: its list of contents cannot be read.'); const nl = w.getUint16(p + 28, true), name = dec.decode(d.subarray(p + 46, p + 46 + nl)), size1 = w.getUint32(p + 24, true), method = w.getUint16(p + 10, true), head = w.getUint32(p + 42, true); out.set(name, { size: size1, method, crc: w.getUint32(p + 16, true), blob: async type => { const h2 = new DataView(await file.slice(head, head + 30).arrayBuffer()); if (h2.byteLength < 30 || h2.getUint32(0, true) !== 0x04034b50) throw new Error('part'); const s = head + 30 + h2.getUint16(26, true) + h2.getUint16(28, true); return file.slice(s, s + size1, type || ''); } }); p += 46 + nl + w.getUint16(p + 30, true) + w.getUint16(p + 32, true); }
  return out;
}
const Restore = {
  async check(file, tick) {
    const z = await zipParts(file), mf = z.get('manifest.json'); if (!mf) throw new Known('This ZIP is not a PixelVolt backup.'); let man; try { man = JSON.parse(await (await mf.blob()).text()); } catch { throw new Known('This backup is damaged: its first page cannot be read.'); }
    if (man?.app !== 'PixelVolt' || man.kind !== 'backup' || !Array.isArray(man.parts)) throw new Known('This ZIP is not a PixelVolt backup.'); if (man.format > BACKUP_FORMAT || man.schema > SCHEMA[SCHEMA.length - 1].version) throw new Known('This backup was made with a newer version of PixelVolt. Update the app first.');
    const bad = [], good = new Map(), total = man.parts.reduce((s, p) => s + p.size, 0) || 1; let done = 0;
    for (const p of man.parts) { const e = z.get(p.name); try { if (!e || e.size !== p.size || e.method) throw new Error('part'); const b = await e.blob(p.type); if (b.size !== p.size || await crc32(b, n => { done += n; tick?.(done / total); }) !== p.crc) throw new Error('part'); good.set(p.name, b); } catch { bad.push(p.name); } }
    const tables = {}, dropped = []; for (const t of BACKUP_TABLES) { const b = good.get(`tables/${t}.json`); if (!b) continue; let l; try { l = JSON.parse(await b.text()); } catch { bad.push(`tables/${t}.json`); continue; } tables[t] = (Array.isArray(l) ? l : []).filter(r => { const k = isObj(r) && ROW_OK[t](r); if (!k) dropped.push(t); return k; }); }
    const has = id => good.has('files/' + id), hurt = new Set(); for (const r of tables.documents || []) if (Object.values(r.assets).some(i => !has(i))) hurt.add(r.projectId); const doc = new Set((tables.documents || []).map(r => r.projectId)); if (tables.projects) { const lost = tables.projects.filter(p => !doc.has(p.id)); lost.forEach(() => dropped.push('projects')); tables.projects = tables.projects.filter(p => doc.has(p.id)); }
    if (tables.assets) tables.assets = tables.assets.filter(a => has(a.blobId) || (dropped.push('assets'), false));
    return { man, tables, good, bad, dropped, hurt: [...hurt], size: file.size };
  },
  // mode 'add' keeps what is here and never overwrites newer work; 'replace' clears first
  async apply(c, mode = 'add', tick) {
    const r = { added: 0, kept: 0, updated: 0 }, need = [...c.good].filter(([n]) => n.startsWith('files/')); let i = 0;
    for (const [n, b] of need) { const id = n.slice(6); if (!await Blobs.has(id)) await Blobs.put(new Blob([await b.arrayBuffer()], { type: b.type }), id); tick?.(++i / (need.length + 1)); }   // files first, so nothing ever points at a missing one
    if (mode === 'replace') { for (const t of BACKUP_TABLES) if (c.tables[t]) await Store.clear(t); ProjectRepo.last.clear(); ProjectRepo.shot.clear(); }
    for (const t of BACKUP_TABLES) {
      const k = keyOf(t), l = c.tables[t] || [], now = mode === 'add' ? await Store.getMany(t, l.map(x => x[k])) : [], put = [];
      l.forEach((x, j) => { const old = now[j]; if (!old) { put.push(x); if (t !== 'documents' && t !== 'projectHistory') r.added++; } else if (t === 'documents') { const p = c.tables.projects?.find(q => q.id === x.projectId); if (this.newer?.has(x.projectId)) put.push(x); void p; } else if (t === 'userSettings') r.kept++; else if ((x.updatedAt || 0) > (old.updatedAt || 0)) { put.push(x); r.updated++; } else if (t !== 'projectHistory') r.kept++; });
      if (t === 'projects') this.newer = new Set(put.map(x => x.id)); await Store.putMany(t, put); if (t === 'projects') put.forEach(x => ProjectRepo.last.delete(x.id));
    }
    for (const [n, b] of c.good) if (n.startsWith('thumbnails/')) await Thumbs.put(n.slice(11), new Blob([await b.arrayBuffer()], { type: b.type || 'image/webp' }));
    if (mode === 'replace' && c.tables.userSettings) await SettingsRepo.load(true); emit('saved', ''); emit('assets'); for (const k in KIT) emit('kit', k); return r;
  },
};
