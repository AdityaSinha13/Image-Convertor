'use strict';
/* Reads EXIF and similar data, and removes it without re-encoding the picture where the format allows. */

const TAGS = {
  0x010e: 'Description', 0x010f: 'Camera maker', 0x0110: 'Camera model', 0x0112: 'Orientation', 0x011a: 'Horizontal resolution', 0x011b: 'Vertical resolution', 0x0128: 'Resolution unit', 0x0131: 'Software', 0x0132: 'File changed', 0x013b: 'Artist', 0x8298: 'Copyright',
  0x829a: 'Exposure time', 0x829d: 'Aperture', 0x8822: 'Exposure program', 0x8827: 'ISO', 0x9003: 'Date taken', 0x9004: 'Date digitised', 0x9010: 'Time zone', 0x9201: 'Shutter speed value', 0x9204: 'Exposure bias', 0x9207: 'Metering', 0x9209: 'Flash', 0x920a: 'Focal length', 0x9286: 'Comment', 0xa001: 'Colour space', 0xa002: 'Recorded width', 0xa003: 'Recorded height', 0xa402: 'Exposure mode', 0xa403: 'White balance', 0xa405: 'Focal length (35 mm)', 0xa406: 'Scene type', 0xa430: 'Owner', 0xa431: 'Camera serial number', 0xa433: 'Lens maker', 0xa434: 'Lens model', 0xa435: 'Lens serial number',
};
const PRIVATE = new Set(['Location', 'Altitude', 'Artist', 'Owner', 'Camera serial number', 'Lens serial number', 'Date taken']);
const SIZES = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
function readTiff(b) {
  const out = {}; let v, le;
  try { v = new DataView(b.buffer, b.byteOffset, b.byteLength); le = v.getUint16(0) === 0x4949; if (v.getUint16(2, le) !== 42) return out; } catch { return out; }
  const value = (type, n, at) => {
    if (type === 2 || type === 7) { let s = ''; for (let i = 0; i < Math.min(n, 400); i++) { const c = b[at + i]; if (!c && type === 2) break; if (c >= 32 && c < 127) s += String.fromCharCode(c); else if (type === 2) s += '?'; } return s.trim(); }
    const one = p => ({ 1: () => v.getUint8(p), 3: () => v.getUint16(p, le), 4: () => v.getUint32(p, le), 5: () => v.getUint32(p, le) / (v.getUint32(p + 4, le) || 1), 6: () => v.getInt8(p), 8: () => v.getInt16(p, le), 9: () => v.getInt32(p, le), 10: () => v.getInt32(p, le) / (v.getInt32(p + 4, le) || 1), 11: () => v.getFloat32(p, le), 12: () => v.getFloat64(p, le) })[type]?.();
    const r = []; for (let i = 0; i < Math.min(n, 16); i++) r.push(one(at + i * SIZES[type]));
    return n === 1 ? r[0] : r;
  };
  const seen = new Set();
  const dir = (at, gps) => {
    if (!at || seen.has(at) || at + 2 > b.length) return {}; seen.add(at);
    const raw = {}, n = Math.min(v.getUint16(at, le), 200);
    for (let i = 0; i < n; i++) {
      const p = at + 2 + i * 12; if (p + 12 > b.length) break;
      const tag = v.getUint16(p, le), type = v.getUint16(p + 2, le), cnt = v.getUint32(p + 4, le), len = (SIZES[type] || 0) * cnt;
      if (!len) continue;
      const q = len <= 4 ? p + 8 : v.getUint32(p + 8, le); if (q + Math.min(len, 400) > b.length) continue;
      raw[tag] = value(type, cnt, q);
      if (!gps && TAGS[tag] && raw[tag] !== '') out[TAGS[tag]] = raw[tag];
    }
    return raw;
  };
  try {
    const root = dir(v.getUint32(4, le)); dir(root[0x8769]);
    const g = root[0x8825] ? dir(root[0x8825], true) : null;
    const deg = (a, ref) => Array.isArray(a) ? (a[0] + a[1] / 60 + a[2] / 3600) * (/[SW]/.test(ref) ? -1 : 1) : null;
    if (g?.[2] && g?.[4]) { const la = deg(g[2], g[1]), lo = deg(g[4], g[3]); if (Number.isFinite(la) && Number.isFinite(lo)) out.Location = `${la.toFixed(5)}, ${lo.toFixed(5)}`; }
    if (Number.isFinite(g?.[6])) out.Altitude = Math.round(g[6]) + ' m';
  } catch { /* damaged block: show what was read */ }
  return out;
}
function pretty(k, v) {
  if (Array.isArray(v)) v = v.join(', ');
  if (k === 'Exposure time') return v && v < 1 ? `1/${Math.round(1 / v)} s` : v + ' s';
  if (k === 'Aperture') return 'f/' + (+v).toFixed(1);
  if (k === 'Focal length') return (+v).toFixed(1).replace('.0', '') + ' mm';
  if (k === 'Focal length (35 mm)') return v + ' mm';
  if (k === 'Orientation') return ({ 1: 'Upright', 2: 'Mirrored', 3: 'Turned 180°', 4: 'Mirrored, turned 180°', 5: 'Mirrored, turned left', 6: 'Turned right 90°', 7: 'Mirrored, turned right', 8: 'Turned left 90°' })[v] || v;
  if (k === 'Resolution unit') return ({ 2: 'Per inch', 3: 'Per centimetre' })[v] || v;
  if (k === 'Flash') return v & 1 ? 'Fired' : 'Did not fire';
  if (k === 'Colour space') return v === 1 ? 'sRGB' : v === 65535 ? 'Not sRGB' : v;
  if (k === 'White balance' || k === 'Exposure mode') return v ? 'Manual' : 'Auto';
  if (/^(File changed|Date )/.test(k)) return String(v).replace(/^(\d{4}):(\d\d):(\d\d)/, '$1-$2-$3');
  return typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(2) : String(v);
}
const latin = (b, a, z) => String.fromCharCode(...b.subarray(a, Math.min(z, a + 2000)));
function* jpegParts(b) {
  let p = 2;
  while (p + 4 <= b.length && b[p] === 0xff) {
    const m = b[p + 1]; if (m === 0xff) { p++; continue; }
    if (m === 0xda || m === 0xd9) break;
    const n = b[p + 2] << 8 | b[p + 3]; if (n < 2 || p + 2 + n > b.length) break;
    yield { m, at: p, end: p + 2 + n, body: p + 4 }; p += 2 + n;
  }
}
function* pngParts(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let p = 8; p + 12 <= b.length;) { const n = v.getUint32(p); if (p + 12 + n > b.length) break; yield { type: latin(b, p + 4, p + 8), at: p, body: p + 8, end: p + 12 + n, n }; p += 12 + n; }
}
function* riffParts(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let p = 12; p + 8 <= b.length;) { const n = v.getUint32(p + 4, true), e = p + 8 + n + (n & 1); yield { type: latin(b, p, p + 4), at: p, body: p + 8, end: Math.min(e, b.length), n }; p = e; }
}
function findTiff(b, from = 0) {   // HEIC and AVIF keep a normal EXIF block inside; find it by its signature
  for (let i = from; i < Math.min(b.length - 20, 8e6); i++) {
    if (b[i] === 0x45 && b[i + 1] === 0x78 && b[i + 2] === 0x69 && b[i + 3] === 0x66 && !b[i + 4] && !b[i + 5]) {
      const s = latin(b, i + 6, i + 10); if (s === 'II*\0' || s === 'MM\0*') return b.subarray(i + 6);
    }
  }
  return null;
}
async function readMetadata(it) {
  const b = new Uint8Array(await it.file.arrayBuffer()), r = { exif: {}, text: {}, blocks: [], bytes: 0 };
  const block = (name, n) => { r.blocks.push(name); r.bytes += n; };
  let t = null;
  if (it.kind === 'JPG') for (const s of jpegParts(b)) {
    const id = latin(b, s.body, s.body + 34), n = s.end - s.at;
    if (s.m === 0xe1 && id.startsWith('Exif\0\0')) { t = b.subarray(s.body + 6, s.end); block('EXIF', n); }
    else if (s.m === 0xe1 && /ns\.adobe\.com/.test(id)) block('XMP', n);
    else if (s.m === 0xed) block('IPTC', n);
    else if (s.m === 0xe2 && id.startsWith('ICC')) r.icc = true;
    else if (s.m === 0xfe) { r.text.Comment = latin(b, s.body, s.end).trim(); block('Comment', n); }
  }
  if (it.kind === 'PNG') for (const s of pngParts(b)) {
    if (s.type === 'eXIf') { t = b.subarray(s.body, s.body + s.n); block('EXIF', s.n); }
    else if (s.type === 'iCCP') r.icc = true;
    else if (/^(tEXt|iTXt|zTXt)$/.test(s.type)) {
      const raw = latin(b, s.body, s.body + s.n), z = raw.indexOf('\0'), k = raw.slice(0, z);
      if (/^XML:com\.adobe/.test(k)) block('XMP', s.n);
      else { r.text[k || 'Text'] = s.type === 'tEXt' ? raw.slice(z + 1, z + 401) : `${s.n} bytes of text`; block('Text', s.n); }
    } else if (s.type === 'tIME') block('Time', s.n);
  }
  if (it.kind === 'WebP') for (const s of riffParts(b)) {
    if (s.type === 'EXIF') { t = b.subarray(s.body + (latin(b, s.body, s.body + 4) === 'Exif' ? 6 : 0), s.end); block('EXIF', s.n); }
    else if (s.type === 'XMP ') block('XMP', s.n); else if (s.type === 'ICCP') r.icc = true;
  }
  if (it.kind === 'TIFF') t = b;
  if (it.kind === 'HEIC' || it.kind === 'AVIF') { t = findTiff(b); if (t) r.blocks.push('EXIF'); }
  if (t) for (const [k, v] of Object.entries(readTiff(t))) r.exif[k] = pretty(k, v);
  r.orientation = t ? readTiff(t).Orientation : 1;
  r.sensitive = Object.keys(r.exif).filter(k => PRIVATE.has(k));
  return r;
}
/* A tiny EXIF block with only the rotation, kept when a photo needs it to stand upright */
const uprightExif = o => new Uint8Array([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0]);
const CLEANABLE = new Set(['JPG', 'PNG', 'WebP']);
async function stripMetadata(it) {
  const b = new Uint8Array(await it.file.arrayBuffer()), meta = await readMetadata(it), o = meta.orientation, keep = o > 1 && o < 9 ? uprightExif(o) : null, out = [];
  if (it.kind === 'JPG') {
    out.push(b.subarray(0, 2)); let last = 2;
    if (keep) out.push(new Uint8Array([0xff, 0xe1, 0, 8 + keep.length, 69, 120, 105, 102, 0, 0]), keep);
    for (const s of jpegParts(b)) {
      const id = latin(b, s.body, s.body + 12), drop = s.m === 0xfe || s.m >= 0xe1 && s.m <= 0xef && !(s.m === 0xe2 && id.startsWith('ICC')) && s.m !== 0xee;
      if (!drop) out.push(b.subarray(s.at, s.end)); last = s.end;
    }
    out.push(b.subarray(last));
  } else if (it.kind === 'PNG') {
    out.push(b.subarray(0, 8));
    for (const s of pngParts(b)) {
      if (!/^(eXIf|tEXt|iTXt|zTXt|tIME)$/.test(s.type)) out.push(b.subarray(s.at, s.end));
      if (s.type === 'IHDR' && keep) {
        const c = new Uint8Array(12 + keep.length), v = new DataView(c.buffer); v.setUint32(0, keep.length); c.set([101, 88, 73, 102], 4); c.set(keep, 8);
        v.setUint32(8 + keep.length, await crc32(new Blob([c.subarray(4, 8 + keep.length)]))); out.push(c);
      }
    }
  } else if (it.kind === 'WebP') {
    const parts = []; let len = 4;
    for (const s of riffParts(b)) {
      if (s.type === 'EXIF' || s.type === 'XMP ') continue;
      const c = b.slice(s.at, s.end); if (s.type === 'VP8X') c[8] = c[8] & ~0x0c | (keep ? 8 : 0);
      parts.push(c); len += c.length;
    }
    if (keep) { const c = new Uint8Array(8 + keep.length); c.set([69, 88, 73, 70]); new DataView(c.buffer).setUint32(4, keep.length, true); c.set(keep, 8); parts.push(c); len += c.length; }
    const head = b.slice(0, 12); new DataView(head.buffer).setUint32(4, len, true); out.push(head, ...parts);
  } else throw new Known('This format cannot be cleaned without converting it.');
  return { blob: new Blob(out, { type: it.file.type || 'image/*' }), kept: !!keep };
}
