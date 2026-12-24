'use strict';
/* Video files with exact timing: WebCodecs makes the VP9/VP8 frames, this file writes the WebM container. */
const webmVideo = {
  can: () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined',
  async pick(w, hgt, fps, bitrate) {
    if (!this.can()) return null;
    for (const [codec, id] of [['vp09.00.51.08', 'V_VP9'], ['vp8', 'V_VP8']]) {
      const cfg = { codec, width: w, height: hgt, framerate: fps, bitrate };
      try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return { cfg, id }; } catch (e) { /* try the next one */ }
    }
    return null;
  },
  /* draw(i) returns a canvas for frame i. */
  async make(w, hgt, fps, count, draw) {
    const got = await this.pick(w, hgt, fps, Math.min(4e7, w * hgt * 9));
    if (!got) throw new Known('This browser cannot make video files. Save PNG frames instead.');
    const out = []; let bad = null;
    const enc = new VideoEncoder({ output: c => { const b = new Uint8Array(c.byteLength); c.copyTo(b); out.push({ b, key: c.type === 'key', t: Math.round(c.timestamp / 1000) }); }, error: e => { bad = e; } });
    try {
      enc.configure(got.cfg);
      for (let i = 0; i < count; i++) {
        const c = await draw(i), f = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
        enc.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close(); free(c);
        while (enc.encodeQueueSize > 4 && !bad) await pause(4);
        if (bad) throw new Known('The browser stopped while making the video. Try a smaller size.');
      }
      await enc.flush();
    } finally { if (enc.state !== 'closed') enc.close(); }
    return this.file(out, w, hgt, fps, count, got.id);
  },
  file(frames, w, hgt, fps, count, codec) {
    const te = new TextEncoder(), hex = s => s.match(/../g).map(x => parseInt(x, 16));
    const uint = n => { const a = []; do { a.unshift(n % 256); n = Math.floor(n / 256); } while (n); return a; };
    const f64 = n => new Uint8Array(new Float64Array([n]).buffer).reverse();
    const len = n => { const a = new Array(8).fill(0); for (let i = 7; i > 0; i--) { a[i] = n % 256; n = Math.floor(n / 256); } a[0] = 1; return a; };
    const size = p => p.reduce((s, x) => s + x.length, 0);
    /* An element is a flat list of byte pieces, so frames are never copied. */
    const el = (id, ...kids) => { const body = kids.flat().map(k => typeof k === 'string' ? te.encode(k) : k); return [new Uint8Array([...hex(id), ...len(size(body))]), ...body]; };
    const n = (id, v) => el(id, [new Uint8Array(uint(v))]), s = (id, v) => el(id, [te.encode(v)]);
    const head = el('1a45dfa3', n('4286', 1), n('42f7', 1), n('42f2', 4), n('42f3', 8), s('4282', 'webm'), n('4287', 2), n('4285', 2));
    const info = el('1549a966', n('2ad7b1', 1000000), s('4d80', 'PNG Studio Ultra'), s('5741', 'PNG Studio Ultra'), el('4489', [f64(count * 1000 / fps)]));
    const track = el('1654ae6b', el('ae', n('d7', 1), n('73c5', 1), n('83', 1), n('9c', 0), s('86', codec), n('23e383', Math.round(1e9 / fps)), el('e0', n('b0', w), n('ba', hgt))));
    const groups = []; for (const f of frames) { if (f.key || !groups.length) groups.push([]); groups[groups.length - 1].push(f); }
    const clusters = groups.map(g => el('1f43b675', n('e7', g[0].t), ...g.map(f => { const d = f.t - g[0].t; return el('a3', [new Uint8Array([0x81, d >> 8 & 255, d & 255, f.key ? 0x80 : 0]), f.b]); })));
    /* The seek index needs each cluster's distance from the start of the segment. */
    let at = size(info) + size(track); const cues = el('1c53bb6b', ...clusters.map((c, i) => { const x = el('bb', n('b3', groups[i][0].t), el('b7', n('f7', 1), n('f1', at))); at += size(c); return x; }));
    return new Blob([...head, ...el('18538067', info, track, ...clusters, cues)], { type: 'video/webm' });
  },
};
