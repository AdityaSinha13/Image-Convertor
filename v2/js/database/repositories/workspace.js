'use strict';
/* The open images and the converter, compressor and resizer lists, so closing the browser does not lose the session. */

const Session = {
  on: false, full: false, dirty: new Map(), restoring: false,
  row(it) { return { id: it.key, position: library.items.indexOf(it), originalName: it.file.name, name: it.name, originalFormat: it.kind, width: it.w, height: it.h, fileSize: it.size, blobId: it.blobId, thumbnailId: 'i-' + it.key, createdAt: it.addedAt, extra: it.logoIds || {}, metadata: { ext: it.ext, alpha: it.alpha, graphic: it.graphic, look: it.look, tone: it.tone, note: it.note, frames: it.frames, pages: it.pages, made: it.made, edits: it.edits, rev: it.rev || 0 } }; },
  async start() {
    await this.restore(); this.on = true;
    on('item', it => { if (it?.state === 'ready') this.mark(it); }); on('library', () => this.order()); on('removed', l => l.forEach(it => { it.gone = Date.now(); this.mark(it); })); on('restored', l => l.forEach(it => { it.gone = 0; it.blobId = ''; this.mark(it); }));
    on('job', j => this.markJob(j)); on('queue', k => this.listChanged(k)); on('storage-full', () => { if (!this.full) { this.full = true; toast('Storage is nearly full, so new images will not be kept after you close the browser.'); } });
    addEventListener('pagehide', () => { this.flush(); });
  },
  mark(it) { if (!this.on || this.full || !settings.keep) return; this.dirty.set(it, 1); this.soon(); },
  soon: debounce(() => Session.flush(), 500), busy: null,
  flush() { return this.busy = (this.busy || Promise.resolve()).then(() => this.save()).catch(() => {}); },
  async save() {
    const l = [...this.dirty.keys()]; this.dirty.clear(); const rows = [], thumbs = [], gone = [];
    for (const it of l) {
      if (it.gone) { if (Date.now() - it.gone > 9000) gone.push(it.key); else { this.dirty.set(it, 1); setTimeout(() => this.soon(), 9000); } continue; }
      if (it.state !== 'ready') continue; if (!it.blobId) it.blobId = await Blobs.put(it.file); if (it.thumbBlob && it.savedThumb !== it.thumbBlob) { thumbs.push({ id: 'i-' + it.key, blob: it.thumbBlob, size: it.thumbBlob.size, createdAt: Date.now() }); it.savedThumb = it.thumbBlob; }
      const logo = it.edits?.mark?.logo; if (logo && logos.has(logo) && !it.logoIds?.[logo]) it.logoIds = { [logo]: await Blobs.put(await encode(logos.get(logo), 'png')) }; rows.push(this.row(it));
      if (rows.length >= 40) { await Store.putMany('thumbnails', thumbs.splice(0)); await Store.putMany('images', rows.splice(0)); }
    }
    await Store.putMany('thumbnails', thumbs); await Store.putMany('images', rows); if (gone.length) { await Store.del('images', gone); await Thumbs.del(gone.map(k => 'i-' + k)); }
    const jobs = [...this.jobs.keys()]; this.jobs.clear(); const jr = []; for (const j of jobs) if (j.item.key && !j.item.gone && queues[j.q]?.jobs.includes(j)) jr.push(await this.jobRow(j)); await Store.putMany('jobs', jr);
    for (const k of [...this.lists]) { this.lists.delete(k); const q = queues[k], live = new Set(q.jobs.map(j => j.key)); await Store.del('jobs', (await Store.where('jobs', 'queue', k)).filter(r => !live.has(r.id)).map(r => r.id)); await Store.put('meta', { id: 'queue-' + k, opts: { ...q.opts } }); }
    if (l.length || jobs.length) emit('kept');
  },
  order: debounce(() => { if (Session.on && !Session.full && settings.keep) library.items.forEach((it, i) => { if (it.blobId && it.savedAt !== i) { it.savedAt = i; Session.mark(it); } }); }, 1200),

  /* ----- lists ----- */
  jobs: new Map(), lists: new Set(),
  markJob(j) { if (!this.on || this.full || !settings.keep || j.state === 'work') return; this.jobs.set(j, 1); this.soon(); },
  listChanged(k) { const q = queues[k]; if (!this.on || !settings.keep || !q || q.state !== 'idle') return; const n = q.jobs.map(j => j.key).join(); if (q.savedList === n) return; q.savedList = n; q.jobs.forEach(j => { if (!j.kept) { j.kept = true; this.jobs.set(j, 1); } }); this.lists.add(k); this.soon(); },
  async jobRow(j) { const o = j.out; return { id: j.key, queue: j.q, imageId: j.item.key, position: queues[j.q].jobs.indexOf(j), state: j.state === 'work' ? 'wait' : j.state, name: j.name, err: j.err || '', sign: j.sign || '', outBlobId: o ? o.kept ? j.item.blobId : await Blobs.put(o.blob) : '', out: o ? { w: o.w, h: o.h, q: o.q, note: o.note, kept: o.kept } : null }; },

  async restore() {
    if (!settings.keep) return; const rows = (await Store.all('images')).sort((a, b) => a.position - b.position); if (!rows.length) return; this.restoring = true;
    try {
      const files = await Store.getMany('blobs', rows.map(r => r.blobId)), th = await Store.getMany('thumbnails', rows.map(r => r.thumbnailId)), byKey = new Map(), first = library.items.slice(); let missing = 0;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i], b = files[i]?.blob, m = r.metadata || {}; if (!b) { missing++; continue; } for (const [k, id] of Object.entries(r.extra || {})) if (!logos.has(k)) { const lb = await Blobs.get(id); if (lb) try { logos.set(k, await viaImg(lb)); } catch { /* the logo has to be chosen again */ } }
        const it = { id: nextId++, key: r.id, file: new File([b], r.originalName, { type: b.type }), name: r.name, ext: m.ext || '', size: r.fileSize, state: 'ready', kind: r.originalFormat, w: r.width, h: r.height, thumb: '', note: m.note || '', edits: m.edits || null, rev: m.rev || 0, alpha: m.alpha, graphic: m.graphic, look: m.look, tone: m.tone, frames: m.frames, pages: m.pages, made: m.made, blobId: r.blobId, logoIds: r.extra, addedAt: r.createdAt, savedAt: i };
        it.ready = Promise.resolve(); it.done = () => {}; if (th[i]) { it.thumbBlob = it.savedThumb = th[i].blob; it.thumb = URL.createObjectURL(th[i].blob); } byKey.set(it.key, it); library.items.push(it);
      }
      if (first.length) library.items = [...library.items.filter(i => !first.includes(i)), ...first];
      let waiting = 0; const jr = (await Store.all('jobs')).sort((a, b) => a.position - b.position), outs = await Store.getMany('blobs', jr.map(r => r.outBlobId || '-'));
      for (const k in queues) { const m = await Store.get('meta', 'queue-' + k); if (m?.opts) Object.assign(queues[k].opts, m.opts); }
      jr.forEach((r, i) => { const it = byKey.get(r.imageId), q = queues[r.queue]; if (!it || !q || q.has(it)) return; const b = r.out?.kept ? it.file : outs[i]?.blob, cut = r.state === 'wait' || r.state === 'work', done = r.state === 'done' && b; if (cut) waiting++; const j = { id: ++uid, key: r.id, q: r.queue, kept: true, item: it, name: r.name, err: r.err, sign: r.sign, state: done ? 'done' : cut ? 'stopped' : r.state === 'done' ? 'idle' : r.state, cut }; if (done) j.out = { ...r.out, blob: b }; q.jobs.push(j); });
      for (const k in queues) { queues[k].savedList = queues[k].jobs.map(j => j.key).join(); emit('queue', k); } emit('library');
      if (missing) toast(`${many(missing, 'image')} from last time could not be read and ${missing === 1 ? 'was' : 'were'} left out.`);
      if (waiting) { const k = Object.keys(queues).find(x => queues[x].jobs.some(j => j.cut)); toast(`${many(waiting, 'image')} ${waiting === 1 ? 'was' : 'were'} still waiting when the app closed.`, 'Finish now', () => { show(k); queues[k].start(queues[k].jobs.filter(j => j.cut && j.state === 'stopped')); }); }
    } finally { this.restoring = false; }
  },
  async forget() { this.dirty.clear(); this.jobs.clear(); const ids = await Store.keys('images'); await Store.clear('images'); await Store.clear('jobs'); await Thumbs.del(ids.map(i => 'i-' + i)); library.items.forEach(it => { it.blobId = ''; it.savedThumb = null; }); },
};
