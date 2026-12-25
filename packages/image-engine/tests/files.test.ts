import { describe, expect, it } from 'vitest';
import { setDpi } from '../src/codecs/dpi';
import { checkFile } from '../src/codecs/decode';
import { framesNote, headerSize, sniff } from '../src/codecs/sniff';
import { cleanSvg } from '../src/codecs/svg';
import { LIMITS } from '../src/core/config';
import { fileSize } from '../src/core/util';
import { crc32, zip } from '../src/core/zip';
import { encodeBmp } from '../src/pixels/bmp';

const file = (bytes: (number | string)[], name = 'x') =>
  new File(
    [new Uint8Array(bytes.flatMap((b) => (typeof b === 'string' ? [...b].map((c) => c.charCodeAt(0)) : [b])))],
    name,
  );

describe('sniff', () => {
  it.each([
    ['PNG', ['\x89PNG\r\n\x1a\n']],
    ['JPG', [0xff, 0xd8, 0xff, 0xe0]],
    ['GIF', ['GIF89a']],
    ['WebP', ['RIFF\0\0\0\0WEBPVP8 ']],
    ['TIFF', ['II*\0']],
    ['TIFF', ['MM\0*']],
    ['AVIF', ['\0\0\0\x20ftypavif']],
    ['HEIC', ['\0\0\0\x18ftypheic']],
    ['video', ['\0\0\0\x18ftypisom']],
    ['PDF', ['%PDF-1.7']],
    ['SVG', ['<?xml version="1.0"?><svg xmlns="x">']],
    ['', ['hello']],
  ] as const)('reads %s from the bytes', async (kind, bytes) => {
    expect(await sniff(file([...bytes]))).toBe(kind);
  });

  it('is not fooled by a file name', async () => {
    expect(await sniff(file([0xff, 0xd8, 0xff], 'photo.png'))).toBe('JPG');
    expect(await sniff(file(['just text'], 'photo.jpg'))).toBe('');
  });
});

describe('before a file is decoded', () => {
  const png = (w: number, h: number) => {
    const b = new Uint8Array(64);
    b.set([0x89, 0x50, 0x4e, 0x47]);
    new DataView(b.buffer).setUint32(16, w);
    new DataView(b.buffer).setUint32(20, h);
    return new File([b], 'a.png');
  };
  it('reads the size from the header', async () => {
    expect(await headerSize(png(640, 480), 'PNG')).toEqual([640, 480]);
  });
  it('refuses a picture that is too large to hold', async () => {
    await expect(checkFile(png(30000, 30000), 'PNG')).rejects.toThrow(/more pixels/);
    await expect(checkFile(png(LIMITS.side + 1, 1), 'PNG')).rejects.toThrow(/more pixels/);
  });
  it.each([
    [new File([], 'a'), 'PNG', /empty/],
    [file(['x']), '', /not an image format/],
    [file(['x']), 'PDF', /PDF/],
    [file(['x']), 'video', /video/],
    [png(0, 5), 'PNG', /damaged/],
  ] as const)('explains what is wrong', async (f, kind, reason) => {
    await expect(checkFile(f, kind)).rejects.toThrow(reason);
  });
  it('says which frame is used', () => {
    expect(framesNote('GIF', 12)).toBe('First frame only. This GIF has 12 frames.');
    expect(framesNote('GIF', 1)).toBe('');
  });
});

describe('cleanSvg', () => {
  const svg = (inside: string, attributes = 'width="10" height="20"') =>
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${attributes}>${inside}</svg>`;

  it.each([
    ['a script', '<script>alert(1)</script>'],
    ['an event handler', '<rect onload="alert(1)"/>'],
    ['a page inside', '<foreignObject><p>x</p></foreignObject>'],
    ['an outside picture', '<image href="https://example.com/a.png"/>'],
    ['an outside picture, old style', '<image xlink:href="//example.com/a.png"/>'],
    ['an outside address in a style', '<rect style="fill:url(https://example.com/a.svg#x)"/>'],
    ['a hidden outside address', '<rect style="fill:u\\72l(https://example.com/a.svg#x)"/>'],
    ['an imported style', '<style>@import "https://example.com/a.css";</style>'],
    ['a script link', '<a href="javascript:alert(1)"><rect/></a>'],
    ['an SVG inside a picture', '<image href="data:image/svg+xml;base64,PHN2Zy8+"/>'],
    ['a link that an animation changes', '<a><set attributeName="href" to="javascript:alert(1)"/></a>'],
  ])('removes %s', (_, inside) => {
    const { text, removed } = cleanSvg(svg(inside));
    expect(removed).toBeGreaterThan(0);
    expect(text).not.toMatch(/example\.com|alert|foreignObject|svg\+xml/);
  });

  it('keeps what is safe', () => {
    const inside =
      '<defs><linearGradient id="g"/></defs><rect fill="url(#g)"/><image href="data:image/png;base64,AAAA"/><use href="#a"/>';
    const { text, removed } = cleanSvg(svg(inside));
    expect(removed).toBe(0);
    expect(text).toContain('url(#g)');
    expect(text).toContain('data:image/png');
  });
  it('refuses entities', () => {
    expect(() => cleanSvg('<!DOCTYPE svg [<!ENTITY a "b">]><svg/>')).toThrow(/entities/);
  });
  it('refuses broken files', () => {
    expect(() => cleanSvg('<svg><g></svg>')).toThrow(/not valid/);
    expect(() => cleanSvg('<html/>')).toThrow(/not valid/);
  });
  it('works out its size', () => {
    expect(cleanSvg(svg(''), 100)).toMatchObject({ w: 50, h: 100 });
    expect(cleanSvg(svg('', 'viewBox="0 0 400 100"'), 1000)).toMatchObject({ w: 1000, h: 250 });
    expect(cleanSvg(svg('', ''), 300)).toMatchObject({ w: 300, h: 150 });
  });
});

describe('zip', () => {
  it('has the right checksum', async () => {
    expect(await crc32(new Blob(['123456789']))).toBe(0xcbf43926);
  });
  it('writes names and contents where the directory says they are', async () => {
    const parts: number[] = [];
    const z = await zip(
      [
        { name: 'a.txt', blob: new Blob(['hello']) },
        { name: 'छवि.png', blob: new Blob(['world!']) },
      ],
      (p) => parts.push(p),
    );
    const b = new Uint8Array(await z.arrayBuffer());
    const v = new DataView(b.buffer);
    const end = b.length - 22;
    expect(v.getUint32(end, true)).toBe(0x06054b50);
    expect(v.getUint16(end + 10, true)).toBe(2);
    let at = v.getUint32(end + 16, true);
    const found: Record<string, string> = {};
    const text = new TextDecoder();
    for (let i = 0; i < 2; i++) {
      expect(v.getUint32(at, true)).toBe(0x02014b50);
      const size = v.getUint32(at + 24, true);
      const n = v.getUint16(at + 28, true);
      const from = v.getUint32(at + 42, true);
      expect(v.getUint32(from, true)).toBe(0x04034b50);
      found[text.decode(b.subarray(at + 46, at + 46 + n))] = text.decode(
        b.subarray(from + 30 + n, from + 30 + n + size),
      );
      at += 46 + n;
    }
    expect(found).toEqual({ 'a.txt': 'hello', 'छवि.png': 'world!' });
    expect(parts.at(-1)).toBe(1);
  });
});

describe('print resolution', () => {
  it('adds a JFIF header to a JPG that has none', async () => {
    const out = new Uint8Array(
      await (await setDpi(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0, 2])]), 'jpg', 300)).arrayBuffer(),
    );
    expect([...out.slice(0, 4)]).toEqual([0xff, 0xd8, 0xff, 0xe0]);
    expect((out[14] << 8) | out[15]).toBe(300);
    expect([...out.slice(-4)]).toEqual([0xff, 0xdb, 0, 2]);
  });
  it('leaves other formats alone', async () => {
    const b = new Blob(['x']);
    expect(await setDpi(b, 'webp', 300)).toBe(b);
    expect(await setDpi(b, 'png', 0)).toBe(b);
  });
});

it('writes a BMP that is upside down and padded, as the format asks', () => {
  const rgba = new Uint8Array([255, 0, 0, 255, 0, 0, 255, 255]).buffer; // red over blue
  const b = encodeBmp(rgba, 1, 2);
  expect(b.length).toBe(54 + 8);
  expect([...b.slice(54)]).toEqual([255, 0, 0, 0, 0, 0, 255, 0]);
});

it('writes sizes for people', () => {
  expect([0, 1023, 1024, 10240, 1048576, 1073741824].map(fileSize)).toEqual([
    '0 B',
    '1023 B',
    '1.0 KB',
    '10 KB',
    '1.0 MB',
    '1.00 GB',
  ]);
});
