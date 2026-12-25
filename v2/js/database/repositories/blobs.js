'use strict';
/* Files, each stored once and named by its content. Projects, versions, assets and the workspace point at them. */

const hashHex = b => Array.from(new Uint8Array(b), v => v.toString(16).padStart(2, '0')).join('');
async function hashBlob(b) { if (!globalThis.crypto?.subtle) return 'r' + newId(); return hashHex(await crypto.subtle.digest('SHA-256', await b.arrayBuffer())); }
const Blobs = {
  known: new WeakMap(),      // blob object -> id, so an unchanged picture is never read or written twice
  async put(b, id) {
    const key = id || this.known.get(b) || await hashBlob(b);   // still checked below: another tab may have tidied it away
 if (!await this.has(key)) await Store.put('blobs', { id: key, blob: b instanceof File ? new Blob([b], { type: b.type }) : b, size: b.size, mimeType: b.type, createdAt: Date.now() });
    this.known.set(b, key); return key;
  },
  async has(id) { await Store.open(); return Store.mem ? Store.mem.blobs.has(id) : (await Store.db.blobs.where('id').equals(id).count()) > 0; },
  async get(id) { const r = await Store.get('blobs', id); if (r) this.known.set(r.blob, id); return r?.blob || null; },
  // { key: Blob } <-> { key: blobId }
  async putAll(o) { const r = {}; for (const [k, b] of Object.entries(o || {})) if (b instanceof Blob) r[k] = await this.put(b); return r; },
  async getAll(o) { const ids = Object.values(o || {}), rows = await Store.getMany('blobs', ids), r = {}; Object.keys(o || {}).forEach((k, i) => { if (rows[i]) { r[k] = rows[i].blob; this.known.set(rows[i].blob, ids[i]); } }); return r; },
  // Every blob id that something still points at
  async used() {
    const s = new Set(), all = o => { for (const v of Object.values(o || {})) s.add(v); };
    await Store.each('documents', r => all(r.assets)); await Store.each('projectHistory', r => all(r.assets)); await Store.each('assets', r => s.add(r.blobId));
    await Store.each('images', r => { s.add(r.blobId); all(r.extra); }); await Store.each('jobs', r => { if (r.outBlobId) s.add(r.outBlobId); }); await Store.each('templates', r => all(r.assets)); await Store.each('workflows', r => all(r.logos)); await Store.each('materials', r => all(r.textures)); return s;
  },
  // Removes files nothing points at. Fresh ones are left alone, because a save may be about to use them.
  async sweep(age = 600000) { const used = await this.used(), gone = []; let bytes = 0; await Store.each('blobs', r => { if (!used.has(r.id) && Date.now() - r.createdAt > age) { gone.push(r.id); bytes += r.size; } }); await Store.del('blobs', gone); return { count: gone.length, bytes }; },
};

/* Small pictures. Kept apart from the originals, and shown through links that are released when they are no longer needed. */
const Thumbs = {
  urls: new Map(),
  async put(id, src) { const b = typeof src === 'string' ? dataBlob(src) : src; if (!b) return ''; await Store.put('thumbnails', { id, blob: b, size: b.size, createdAt: Date.now() }); this.drop(id); return id; },
  link(id, blob) { let u = this.urls.get(id); if (u) { this.urls.delete(id); this.urls.set(id, u); return u; } u = URL.createObjectURL(blob); this.urls.set(id, u); while (this.urls.size > 600) this.drop(this.urls.keys().next().value); return u; },
  async links(ids) { const need = ids.filter(i => i && !this.urls.has(i)), rows = await Store.getMany('thumbnails', need); rows.forEach(r => r && this.link(r.id, r.blob)); return ids.map(i => this.urls.get(i) || ''); },
  drop(id) { const u = this.urls.get(id); if (u) { URL.revokeObjectURL(u); this.urls.delete(id); } },
  async del(ids) { [ids].flat().forEach(i => this.drop(i)); await Store.del('thumbnails', ids); },
};
function dataBlob(u) { const m = /^data:([\w/+.-]*);base64,/.exec(u || ''); return m ? new Blob([fromB64(u.slice(m[0].length))], { type: m[1] }) : null; }
const blobData = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
