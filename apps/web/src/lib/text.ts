export const many = (n: number, word: string): string => `${n.toLocaleString('en-IN')} ${word}${n === 1 ? '' : 's'}`;

export const short = (text: string, most = 30): string =>
  text.length > most ? `${text.slice(0, most - 12)}…${text.slice(-10)}` : text;

/** How a size changed, in words. */
export function change(before: number, after: number): string {
  const ratio = after / before;
  if (ratio >= 3) return `${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)} times larger`;
  const p = Math.round((ratio - 1) * 100);
  if (p === -100) return 'over 99% smaller';
  return p === 0 ? 'same size' : p < 0 ? `${-p}% smaller` : `${p}% larger`;
}

export const timeLeft = (ms: number): string =>
  ms < 5000
    ? 'A few seconds left'
    : ms < 90000
      ? `About ${Math.round(ms / 5000) * 5} seconds left`
      : `About ${Math.round(ms / 60000)} minutes left`;

export function ago(at: number, now = Date.now()): string {
  const s = Math.max(0, (now - at) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** Makes a name every operating system accepts. */
export const cleanName = (name: string): string =>
  name
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 180) || 'image';

/** Adds (2), (3) and so on where two files would have the same name. Capitals do not count as different. */
export function uniqueNames<T extends { name: string }>(list: T[]): T[] {
  const used = new Set<string>();
  return list.map((f) => {
    const name = cleanName(f.name);
    const m = /^(.*?)(\.[^.]+)?$/.exec(name)!;
    let n = name;
    for (let k = 2; used.has(n.toLowerCase()); k++) n = `${m[1]} (${k})${m[2] ?? ''}`;
    used.add(n.toLowerCase());
    return { ...f, name: n };
  });
}
