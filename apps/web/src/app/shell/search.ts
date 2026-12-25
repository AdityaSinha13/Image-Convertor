import type { LucideIcon } from 'lucide-react';

export interface Hit {
  id: string;
  group: 'Tools' | 'Actions' | 'Settings';
  title: string;
  note: string;
  icon: LucideIcon;
  words: string;
  /** It is not here yet, so what already works comes first. */
  later?: boolean;
  run(): void;
}

const SMALL = new Set('a an the to my of for in on with and open go show how do i please make create use'.split(' '));
const split = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

function near(word: string, typed: string): number {
  if (word === typed) return 3;
  if (word.startsWith(typed)) return 2;
  if (typed.length > 4 && word.length > 3 && typed.startsWith(word)) return 1.5;
  return typed.length > 3 && word.includes(typed) ? 1 : 0;
}

/** Finds entries that match every important word, best first. "convert a photo to png" finds the Converter. */
export function rank(list: Hit[], text: string): Hit[] {
  const all = split(text);
  const key = all.filter((w) => !SMALL.has(w));
  const typed = key.length ? key : all;
  if (!typed.length) return [];
  const scored: { hit: Hit; score: number }[] = [];
  for (const hit of list) {
    const words = split(`${hit.title} ${hit.words}`);
    const name = hit.title.toLowerCase();
    const parts = typed.map((t) => Math.max(0, ...words.map((w) => near(w, t))));
    if (parts.includes(0)) continue;
    let score = parts.reduce((a, b) => a + b, 0) + typed.filter((t) => name.includes(t)).length * 2.5;
    score += all.filter((t) => name.includes(t)).length * 0.6;
    if (name.startsWith(text.toLowerCase().trim())) score += 4;
    scored.push({
      hit,
      score:
        score / typed.length + (hit.group === 'Tools' ? 0.8 : hit.group === 'Actions' ? 0.5 : 0) - (hit.later ? 2 : 0),
    });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 24)
    .map((s) => s.hit);
}
