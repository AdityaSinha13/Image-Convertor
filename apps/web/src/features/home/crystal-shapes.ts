/* Vector maths and the shapes of the crystal. Every corner is ten numbers: position, normal,
   and the distance to each edge of its face, which is what draws the lit edges. */
import MARK from './crystal-mark.json';

export type Vec = [number, number, number];
export type Quat = [number, number, number, number];

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const len = (a: Vec) => Math.hypot(...a) || 1;

export const unit = (a: Vec): Vec => {
  const l = len(a);
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix3 = (a: Vec, b: Vec, t: number): Vec => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const between01 = (v: number) => Math.min(1, Math.max(0, v));
export const ease = (t: number) => t * t * (3 - 2 * t);

/** A turn of `angle` around the axis x, y, z. */
export const axis = (x: number, y: number, z: number, angle: number): Quat => {
  const s = Math.sin(angle / 2);
  return [x * s, y * s, z * s, Math.cos(angle / 2)];
};
export const times = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export function slerp(a: Quat, to: Quat, t: number): Quat {
  let b = to;
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) {
    b = b.map((v) => -v) as Quat;
    d = -d;
  }
  if (d > 0.9995) {
    const r = a.map((v, i) => mix(v, b[i], t));
    const l = Math.hypot(...r);
    return r.map((v) => v / l) as Quat;
  }
  const o = Math.acos(d);
  const u = Math.sin((1 - t) * o) / Math.sin(o);
  const w = Math.sin(t * o) / Math.sin(o);
  return a.map((v, i) => v * u + b[i] * w) as Quat;
}
export function rotate(q: Quat, v: Vec): Vec {
  const u: Vec = [q[0], q[1], q[2]];
  const t = cross(u, v).map((x) => x * 2) as Vec;
  const c = cross(u, t);
  return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]];
}
export const matrix = (p: Vec, q: Quat, s: number) =>
  new Float32Array([...rotate(q, [s, 0, 0]), 0, ...rotate(q, [0, s, 0]), 0, ...rotate(q, [0, 0, s]), 0, ...p, 1]);

/** The same "random" numbers every time, so the crystal always looks the same. */
export const random = (start: number) => {
  let seed = start;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
};

function face(o: number[], pts: Vec[], lit: boolean[] = pts.map(() => true)): void {
  const n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
  const d = pts.map((p) => {
    const r = pts.map((a, i) => {
      if (!lit[i]) return 9;
      const b = pts[(i + 1) % pts.length];
      return len(cross(sub(b, a), sub(p, a))) / len(sub(b, a));
    });
    while (r.length < 4) r.push(9);
    return r;
  });
  for (let i = 1; i < pts.length - 1; i++) for (const k of [0, i, i + 1]) o.push(...pts[k], ...n, ...d[k]);
}

/** One of the six sides of the hexagon. */
export function shard(i: number): number[] {
  const o: number[] = [];
  const r = random(91 + i * 37);
  const half = (y: number) => (1.42 + y) * Math.tan(Math.PI / 6) * 0.972;
  const section = [
    [0.21, 0.13],
    [0.21, -0.13],
    [0.09, -0.3],
    [-0.11, -0.3],
    [-0.21, -0.12],
    [-0.21, 0.12],
    [-0.11, 0.3],
    [0.09, 0.3],
  ];
  const rings = [-1, -0.38, 0.3, 1].map((c, k) =>
    section.map(([y, z]): Vec => {
      const inner = k > 0 && k < 3;
      const j = inner ? 0.055 : 0;
      const y1 = y * (inner ? 1.06 : 1) + (r() - 0.5) * j;
      const z1 = z + (r() - 0.5) * j;
      return [c * half(y1) + (inner ? (r() - 0.5) * 0.16 : 0), y1, z1];
    }),
  );
  for (let k = 0; k < 3; k++)
    for (let a = 0; a < 8; a++) {
      const b = (a + 1) % 8;
      const [A, B, C, D] = [rings[k][a], rings[k][b], rings[k + 1][b], rings[k + 1][a]];
      face(o, [A, D, C], [true, true, false]);
      face(o, [A, C, B], [false, true, true]);
    }
  for (const [k, outward] of [
    [0, true],
    [3, false],
  ] as const) {
    const g = rings[k];
    const c = g.reduce<Vec>((s, p) => [s[0] + p[0] / 8, s[1] + p[1] / 8, s[2] + p[2] / 8], [0, 0, 0]);
    for (let a = 0; a < 8; a++) {
      const [p, q] = [g[a], g[(a + 1) % 8]];
      face(o, outward ? [c, p, q] : [c, q, p], [false, true, false]);
    }
  }
  return o;
}

/** The small stones that drift around it. */
export function gem(seed: number): number[] {
  const o: number[] = [];
  const r = random(seed);
  const n = 6;
  const a: Vec[] = [];
  const b: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const s = 0.5 + r() * 0.22;
    a.push([Math.cos(t) * s, 0.3 + r() * 0.2, Math.sin(t) * s]);
    b.push([Math.cos(t) * s * 0.9, -0.32 - r() * 0.2, Math.sin(t) * s * 0.9]);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    face(o, [[0, 1, 0], a[j], a[i]]);
    face(o, [a[i], a[j], b[j]], [true, true, false]);
    face(o, [a[i], b[j], b[i]], [false, true, true]);
    face(o, [[0, -1, 0], b[i], b[j]]);
  }
  return o;
}

/** The logo, with thickness. */
export function logo(): number[] {
  const o: number[] = [];
  const z = 0.2;
  const dark = [false, false, false];
  for (const { p, t } of MARK) {
    const at = (i: number, s: number): Vec => [p[i * 2], p[i * 2 + 1], s];
    const n = p.length / 2;
    for (let i = 0; i < t.length; i += 3) {
      let f = [at(t[i], z), at(t[i + 1], z), at(t[i + 2], z)];
      if (cross(sub(f[1], f[0]), sub(f[2], f[0]))[2] < 0) f = [f[0], f[2], f[1]];
      face(o, f, dark);
      face(
        o,
        [f[0], f[2], f[1]].map((v): Vec => [v[0], v[1], -z]),
        dark,
      );
    }
    let area = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      area += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1];
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [a, b] = area > 0 ? [i, j] : [j, i];
      face(o, [at(a, z), at(a, -z), at(b, -z), at(b, z)], [false, true, false, true]);
    }
  }
  return o;
}

/** The thin circle of light. */
export function halo(R: number, w: number): number[] {
  const o: number[] = [];
  const N = 160;
  const S = 5;
  const at = (u: number, v: number): Vec => {
    const a = (u / N) * Math.PI * 2;
    const b = (v / S) * Math.PI * 2;
    const c = R + Math.cos(b) * w;
    return [Math.cos(a) * c, Math.sin(b) * w, Math.sin(a) * c];
  };
  const dark = [false, false, false, false];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < S; j++) face(o, [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], dark);
  return o;
}
