import type { Request } from 'express';

/** What the sessions page shows about a device. Only enough to recognise it. */
export function describeDevice(agent = ''): { device: string; phone: boolean } {
  const browser = /Edg(e|A|iOS)?\//.test(agent)
    ? 'Edge'
    : /OPR\//.test(agent)
      ? 'Opera'
      : /SamsungBrowser/.test(agent)
        ? 'Samsung Internet'
        : /Firefox|FxiOS/.test(agent)
          ? 'Firefox'
          : /Chrome|CriOS/.test(agent)
            ? 'Chrome'
            : /Safari/.test(agent)
              ? 'Safari'
              : 'A browser';
  const system = /iPhone/.test(agent)
    ? 'iPhone'
    : /iPad/.test(agent)
      ? 'iPad'
      : /Android/.test(agent)
        ? 'Android'
        : /Windows/.test(agent)
          ? 'Windows'
          : /Mac OS X/.test(agent)
            ? 'Mac'
            : /CrOS/.test(agent)
              ? 'ChromeOS'
              : /Linux/.test(agent)
                ? 'Linux'
                : 'an unknown system';
  return { device: `${browser} on ${system}`, phone: /iPhone|Android.*Mobile/.test(agent) };
}

/** Hides the last part of a network address before it is stored. */
export function maskNetwork(ip = ''): string {
  const v4 = /(\d+\.\d+\.\d+)\.\d+$/.exec(ip);
  if (v4) return `${v4[1]}.x`;
  const parts = ip.split(':').filter(Boolean);
  return parts.length > 2 ? `${parts.slice(0, 3).join(':')}:…` : 'this computer';
}

export const visitorOf = (req: Request) => ({
  ...describeDevice(req.get('user-agent')?.slice(0, 400)),
  network: maskNetwork(req.ip),
});
export type Visitor = ReturnType<typeof visitorOf>;
