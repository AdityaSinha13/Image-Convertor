/* SVG is cleaned before it is ever drawn. */
import { config, LIMITS } from '../core/config';
import { Known } from '../core/errors';

const unescapeCss = (t: string) =>
  t.replace(/\\([0-9a-f]{1,6})\s?|\\(.)/gi, (_, x: string | undefined, c: string) =>
    x ? String.fromCodePoint(Math.min(parseInt(x, 16), 0x10ffff) || 0xfffd) : c,
  );

const RASTER = /^\s*data:image\/(png|jpe?g|gif|webp|avif|bmp);base64,/i;

/** True when a value would load something from outside the file, or run something. */
function reachesOut(v: string): boolean {
  const t = unescapeCss(v).replace(/\/\*[\s\S]*?\*\//g, '');
  return (
    /@import|expression\s*\(|image-set\s*\(|javascript:/i.test(t) ||
    [...t.matchAll(/url\(\s*['"]?\s*([^)]*)/gi)].some((m) => !m[1].startsWith('#') && !RASTER.test(m[1]))
  );
}

const BAD_TAGS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'audio',
  'video',
  'canvas',
  'handler',
  'listener',
]);

export interface CleanSvg {
  text: string;
  w: number;
  h: number;
  /** How many unsafe parts were taken out. */
  removed: number;
}

export function cleanSvg(text: string, side = config.svgSide): CleanSvg {
  if (text.length > LIMITS.svg) throw new Known('This SVG is too large to open safely.');
  if (/<!ENTITY|<!DOCTYPE[^>]*\[/i.test(text))
    throw new Known(
      'This SVG defines its own entities, which can be used to hide unsafe content, so it was not opened.',
    );
  const d = new DOMParser().parseFromString(text, 'image/svg+xml');
  const r = d.documentElement;
  if (d.querySelector('parsererror') || r.localName !== 'svg')
    throw new Known('This SVG is not valid, so it could not be drawn.');
  let removed = 0;
  for (const n of [...d.childNodes])
    if (n.nodeType === 7) {
      n.remove();
      removed++;
    }
  const all = [...d.getElementsByTagName('*')];
  if (all.length > 100000) throw new Known('This SVG has too many parts to open safely.');
  for (const e of all) {
    const tag = e.localName.toLowerCase();
    const animatesLink =
      (tag === 'set' || tag.startsWith('animate')) && /href|^on/i.test(e.getAttribute('attributeName') ?? '');
    if (BAD_TAGS.has(tag) || animatesLink) {
      e.remove();
      removed++;
      continue;
    }
    if (tag === 'style' && reachesOut(e.textContent ?? '')) {
      e.textContent = '';
      removed++;
    }
    for (const a of [...e.attributes]) {
      const n = a.localName.toLowerCase();
      const badLink =
        n === 'href' && !/^\s*#/.test(a.value) && !(RASTER.test(a.value) && /^(image|feimage)$/.test(tag));
      if (n.startsWith('on') || n === 'base' || n === 'src' || badLink || (n !== 'href' && reachesOut(a.value))) {
        e.removeAttributeNode(a);
        removed++;
      }
    }
  }
  const px = (n: string) => {
    const m = /^\s*([\d.]+)(px)?\s*$/.exec(r.getAttribute(n) ?? '');
    return m ? +m[1] : 0;
  };
  const v = (r.getAttribute('viewBox') ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const box = v.length === 4 && v[2] > 0 && v[3] > 0;
  let w = px('width');
  let h = px('height');
  if (!(w && h)) {
    if (box) {
      const q = v[2] / v[3];
      w = w || (h ? h * q : v[2]);
      h = w / q;
    } else {
      w = w || 300;
      h = h || 150;
    }
  }
  if (!box) r.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const k = side / Math.max(w, h);
  w = Math.max(1, Math.round(w * k));
  h = Math.max(1, Math.round(h * k));
  r.setAttribute('width', String(w));
  r.setAttribute('height', String(h));
  return { text: new XMLSerializer().serializeToString(d), w, h, removed };
}
