/* The PixelVolt crystal: a glass hexagon made of six shards, one for each workspace.
   Written straight in WebGL, so the home page does not have to load a 3D engine. */
import * as Shader from './crystal-shaders';
import {
  add,
  axis,
  between01,
  ease,
  gem,
  halo,
  logo,
  matrix,
  mix,
  mix3,
  random,
  rotate,
  shard,
  slerp,
  times,
  unit,
  type Quat,
  type Vec,
} from './crystal-shapes';

interface Spot {
  x: number;
  y: number;
  size: number;
}

/** Everything is measured in page pixels, so the crystal can sit on real places in the layout. */
export interface CrystalScene {
  /** Middle of the whole crystal. */
  at: Spot;
  /** Where each shard goes when the crystal comes apart. */
  slots: (Spot & { lit: number })[];
  /** 0 is whole, 1 is apart. */
  split: number;
  /** How far each shard is from its place, 0 to 1. Used in place of `split` where shards move one by one. */
  apart?: number[];
  /** How much of the logo and small stones shows. */
  solid: number;
  /** How much of the horizon shows. */
  hero: number;
  /** 0 to 1 flies the viewer into the glass. */
  fly: number;
  /** Stand still, for people who asked for less motion. */
  still: boolean;
  drift?: number;
}

export interface Crystal {
  draw(scene: CrystalScene, now: number): void;
  /** Pointer position, each from -1 to 1. */
  point(x: number, y: number): void;
  dispose(): void;
}

interface Program {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}
interface Mesh {
  b: WebGLBuffer;
  n: number;
}
interface Target {
  t: WebGLTexture;
  f: WebGLFramebuffer;
  w: number;
  h: number;
}
interface Placed {
  p: Vec;
  q: Quat;
  s: number;
  a: number;
}
interface Stone extends Placed {
  m: Mesh;
  hue: number;
  lit: number;
}

const DIST = 9;
const TAN = Math.tan((34 * Math.PI) / 180 / 2);
const HUES = [0.62, 0.8, 0.98, 0.5, 0.12, 0.3];
const STONES = [
  [-1.05, 0.92, 0.3, 0.13],
  [1.32, 0.72, -0.4, 0.16],
  [1.22, -0.62, 0.5, 0.19],
  [-1.24, -0.72, 0.4, 0.2],
  [-0.72, -1.14, 0.8, 0.1],
  [0.72, -1.2, -0.5, 0.12],
  [0.55, 1.28, -0.8, 0.09],
];

/** Returns null when this browser has no WebGL. A still picture takes its place. */
export function createCrystal(cv: HTMLCanvasElement): Crystal | null {
  const g = cv.getContext('webgl', {
    alpha: false,
    antialias: true,
    depth: true,
    powerPreference: 'high-performance',
  })!;
  if (!g) return null;
  const coarse = matchMedia('(pointer:coarse)').matches;
  let dpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.6);
  let W = 0;
  let H = 0;
  let prog!: ReturnType<typeof programs>;
  let mesh!: ReturnType<typeof meshes>;
  let tex: { sky: Target; a: Target; b: Target } | null = null;
  let glow = true;
  let dead = false;
  let slow = 0;
  let last = 0;
  let clock = 0;
  let pointer = [0, 0];
  const aim = [0, 0];

  function program(vertex: string, fragment: string, attributes: string[]): Program {
    const p = g.createProgram();
    for (const [type, source] of [
      [g.VERTEX_SHADER, vertex],
      [g.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = g.createShader(type)!;
      g.shaderSource(s, source);
      g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s) ?? 'shader');
      g.attachShader(p, s);
    }
    attributes.forEach((a, i) => g.bindAttribLocation(p, i, a));
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) ?? 'program');
    const u: Program['u'] = {};
    for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) {
      const { name } = g.getActiveUniform(p, i)!;
      u[name] = g.getUniformLocation(p, name);
    }
    return { p, u };
  }
  const programs = () => ({
    glass: program(Shader.VS, Shader.GLASS, ['p', 'n', 'd']),
    solid: program(Shader.VS, Shader.SOLID, ['p', 'n', 'd']),
    ring: program(Shader.VS, Shader.RING, ['p', 'n', 'd']),
    dots: program(Shader.DOTV, Shader.DOTF, ['p']),
    sky: program(Shader.QV, Shader.SKY, ['p']),
    copy: program(Shader.QV, Shader.COPY, ['p']),
    blur: program(Shader.QV, Shader.BLUR, ['p']),
  });
  const buffer = (data: number[]) => {
    const b = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, b);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(data), g.STATIC_DRAW);
    return b;
  };
  const upload = (data: number[]): Mesh => ({ b: buffer(data), n: data.length / 10 });
  const meshes = () => {
    const r = random(77);
    const dots: number[] = [];
    for (let i = 0; i < 240; i++) dots.push((r() - 0.5) * 15, (r() - 0.5) * 8, -5 + r() * 7, r());
    return {
      shards: [0, 1, 2, 3, 4, 5].map((i) => upload(shard(i))),
      logo: upload(logo()),
      ring: upload(halo(2.02, 0.0065)),
      gems: [3, 8, 21].map((s) => upload(gem(s))),
      dots: buffer(dots),
      quad: buffer([-1, -1, 3, -1, -1, 3]),
    };
  };
  const build = () => {
    prog = programs();
    mesh = meshes();
    W = 0;
  };
  function target(w: number, h: number): Target {
    const t = g.createTexture();
    const f = g.createFramebuffer();
    g.bindTexture(g.TEXTURE_2D, t);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null);
    for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR);
    for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
    g.bindFramebuffer(g.FRAMEBUFFER, f);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  }
  function fit(): boolean {
    const w = Math.round(cv.clientWidth * dpr);
    const h = Math.round(cv.clientHeight * dpr);
    if (!w || !h || (w === W && h === H)) return !!W;
    W = cv.width = w;
    H = cv.height = h;
    if (tex)
      for (const t of Object.values(tex)) {
        g.deleteTexture(t.t);
        g.deleteFramebuffer(t.f);
      }
    const q = 4 * Math.max(1, dpr / 1.2);
    tex = {
      sky: target(Math.ceil(cv.clientWidth / 3), Math.ceil(cv.clientHeight / 3)),
      a: target(Math.ceil(w / q), Math.ceil(h / q)),
      b: target(Math.ceil(w / q), Math.ceil(h / q)),
    };
    return true;
  }

  const lens = () => {
    const f = 1 / TAN;
    const n = 0.1;
    const z = 60;
    const k = (z + n) / (n - z);
    return new Float32Array([
      (f * H) / W,
      0,
      0,
      0,
      0,
      f,
      0,
      0,
      0,
      0,
      k,
      -1,
      0,
      0,
      -DIST * k + (2 * z * n) / (n - z),
      DIST,
    ]);
  };
  // Places on the page become places in the scene, on the plane z = 0
  const place = (x: number, y: number): Vec => [
    (((x / cv.clientWidth) * 2 - 1) * TAN * DIST * W) / H,
    (1 - (y / cv.clientHeight) * 2) * TAN * DIST,
    0,
  ];
  const span = (px: number) => (px / cv.clientHeight) * 2 * TAN * DIST;
  const bindMesh = (m: Mesh, p: Program) => {
    g.useProgram(p.p);
    g.bindBuffer(g.ARRAY_BUFFER, m.b);
    for (let i = 0; i < 3; i++) {
      g.enableVertexAttribArray(i);
      g.vertexAttribPointer(i, [3, 3, 4][i], g.FLOAT, false, 40, [0, 12, 24][i]);
    }
  };
  const bindFlat = (p: Program, b: WebGLBuffer, size: number) => {
    g.useProgram(p.p);
    g.disableVertexAttribArray(1);
    g.disableVertexAttribArray(2);
    g.enableVertexAttribArray(0);
    g.bindBuffer(g.ARRAY_BUFFER, b);
    g.vertexAttribPointer(0, size, g.FLOAT, false, 0, 0);
  };
  const into = (t: Target | null) => {
    g.bindFramebuffer(g.FRAMEBUFFER, t?.f ?? null);
    g.viewport(0, 0, t?.w ?? W, t?.h ?? H);
  };

  function draw(s: CrystalScene, now: number): void {
    if (dead || !fit() || !tex) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (!s.still) clock += dt;
    const T = clock + 4;
    aim[0] += (pointer[0] - aim[0]) * 0.06;
    aim[1] += (pointer[1] - aim[1]) * 0.06;
    const light = unit([aim[0] * 1.1, -aim[1] * 0.9 + 0.1, 1]);
    const P = lens();
    const { fly } = s;

    const mid = mix3(place(s.at.x, s.at.y), [0, 0, 0], ease(between01(fly * 1.5)));
    const S = (span(s.at.size) / 3.5) * (1 + fly ** 3 * 11);
    const sway = 1 - ease(between01(fly * 1.6));
    const base = times(
      axis(0, 1, 0, (-0.42 + Math.sin(T * 0.33) * 0.16 + aim[0] * 0.5) * sway),
      times(
        axis(1, 0, 0, (0.12 + Math.sin(T * 0.27) * 0.07 + aim[1] * 0.32) * sway),
        axis(0, 0, 1, (Math.sin(T * 0.21) * 0.05 + s.split * 0.9) * sway),
      ),
    );

    const shards = mesh.shards.map((m, i): Stone => {
      const a = (i * Math.PI) / 3;
      const t = ease(between01(s.apart?.[i] ?? s.split * 1.55 - i * 0.11));
      const home = add(rotate(base, [Math.cos(a) * 1.42 * S, Math.sin(a) * 1.42 * S, 0]), mid);
      const q0 = times(base, axis(0, 0, 1, a - Math.PI / 2));
      const to = s.slots[i];
      if (!to || !t) return { m, hue: HUES[i], p: home, q: q0, s: S, lit: 0, a: 1 };
      const w = Math.sin(t * Math.PI);
      const q1 = times(
        times(axis(0, 0, 1, -0.95 + aim[0] * 0.1), axis(1, 0, 0, T * 0.5 + i * 1.1)),
        axis(0, 1, 0, 0.35 + aim[0] * 0.4),
      );
      const p = add(mix3(home, place(to.x, to.y), t), [
        Math.cos(a) * w * 0.5,
        Math.sin(a) * w * 0.4 + Math.sin(T * 0.8 + i) * 0.02 * t,
        w * 1.4,
      ]);
      return { m, hue: HUES[i], p, q: slerp(q0, q1, t), s: mix(S, span(to.size) / 1.95, t), lit: to.lit * t, a: 1 };
    });
    const stones =
      s.solid > 0.01
        ? STONES.map(([x, y, z, k], i): Stone => {
            const at = rotate(axis(0, 1, 0, aim[0] * 0.16), [
              x * 2 * S * (1 + (1 - s.solid) * 0.8),
              y * 1.7 * S + Math.sin(T * 0.5 + i * 2) * 0.05,
              z * S,
            ]);
            const q = times(axis(0.6, 0.8, 0, T * (0.16 + i * 0.03) + i), axis(0, 0, 1, i));
            return {
              m: mesh.gems[i % 3],
              hue: HUES[i % 6],
              p: add(at, mid),
              q,
              s: k * 1.15 * S,
              lit: 0.2,
              a: s.solid * sway,
            };
          })
        : [];
    const sorted = [...stones, ...shards].sort((a, b) => a.p[2] - b.p[2]);

    const scene = (glowPass: boolean) => {
      const set = ({ u }: Program, o: Placed) => {
        g.uniformMatrix4fv(u.uP, false, P);
        g.uniformMatrix4fv(u.uM, false, matrix(o.p, o.q, o.s));
        if (u.uEye) g.uniform3f(u.uEye, 0, 0, DIST);
        if (u.uPtr) g.uniform3fv(u.uPtr, light);
        if (u.uGlow) g.uniform1f(u.uGlow, glowPass ? 1 : 0);
        if (u.uT) g.uniform1f(u.uT, T);
        if (u.uA) g.uniform1f(u.uA, o.a);
      };
      g.enable(g.DEPTH_TEST);
      g.enable(g.BLEND);
      g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      g.enable(g.CULL_FACE);
      g.cullFace(g.BACK);
      g.depthMask(true);
      const shown = s.solid * between01(1 - fly * 2.2);
      if (shown > 0.02) {
        bindMesh(mesh.logo, prog.solid);
        set(prog.solid, {
          p: add(rotate(base, [0.03 * S, 0, 0.05 * S]), mid),
          q: times(base, axis(0, 1, 0, Math.sin(T * 0.5) * 0.16)),
          s: S * 0.86 * ease(shown),
          a: 1,
        });
        g.drawArrays(g.TRIANGLES, 0, mesh.logo.n);
      }
      g.depthMask(false);
      for (const o of sorted) {
        if (o.a < 0.02) continue;
        bindMesh(o.m, prog.glass);
        set(prog.glass, o);
        g.uniform1f(prog.glass.u.uHue, o.hue);
        g.uniform1f(prog.glass.u.uLit, o.lit);
        // Back faces first, so the far side shows through the near one
        for (const side of [g.FRONT, g.BACK]) {
          g.cullFace(side);
          g.drawArrays(g.TRIANGLES, 0, o.m.n);
        }
      }
      g.disable(g.CULL_FACE);
      g.blendFunc(g.ONE, g.ONE);
      if (s.solid > 0.02) {
        bindMesh(mesh.ring, prog.ring);
        for (const [k, tx, tz] of [
          [1, 0.22, 0.2],
          [1.06, -0.2, -0.3],
        ]) {
          set(prog.ring, {
            p: mid,
            q: times(axis(0, 0, 1, tz + aim[0] * 0.08), axis(1, 0, 0, tx + aim[1] * 0.12)),
            s: S * k * (1 + (1 - s.solid) * 0.6),
            a: s.solid * sway * (k > 1 ? 0.3 : 1),
          });
          g.drawArrays(g.TRIANGLES, 0, mesh.ring.n);
        }
      }
      if (!glowPass) {
        const { u } = prog.dots;
        bindFlat(prog.dots, mesh.dots, 4);
        g.uniformMatrix4fv(u.uP, false, P);
        g.uniform1f(u.uT, T);
        g.uniform1f(u.uPx, dpr * 1.7);
        g.uniform1f(u.uY, s.drift ?? 0);
        g.drawArrays(g.POINTS, 0, 240);
      }
      g.disable(g.DEPTH_TEST);
      g.disable(g.BLEND);
      g.depthMask(true);
    };

    into(tex.sky);
    g.disable(g.BLEND);
    g.disable(g.DEPTH_TEST);
    bindFlat(prog.sky, mesh.quad, 2);
    g.uniform2f(prog.sky.u.uR, W, H);
    g.uniform1f(prog.sky.u.uT, T);
    g.uniform1f(prog.sky.u.uHero, s.hero);
    g.uniform3fv(prog.sky.u.uPtr, light);
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (glow) {
      into(tex.a);
      g.clearColor(0, 0, 0, 0);
      g.clear(g.COLOR_BUFFER_BIT);
      scene(true);
      for (let i = 0; i < 2; i++)
        for (const [from, to, x, y] of [
          [tex.a, tex.b, 1, 0],
          [tex.b, tex.a, 0, 1],
        ] as const) {
          into(to);
          g.viewport(0, 0, tex.a.w, tex.a.h);
          bindFlat(prog.blur, mesh.quad, 2);
          g.bindTexture(g.TEXTURE_2D, from.t);
          g.uniform2f(prog.blur.u.uD, (x * (1 + i * 1.7)) / from.w, (y * (1 + i * 1.7)) / from.h);
          g.drawArrays(g.TRIANGLES, 0, 3);
        }
    }
    const lay = (t: Target, strength: number, over = false) => {
      if (over) {
        g.enable(g.BLEND);
        g.blendFunc(g.ONE, g.ONE);
      }
      bindFlat(prog.copy, mesh.quad, 2);
      g.bindTexture(g.TEXTURE_2D, t.t);
      g.uniform1f(prog.copy.u.uK, strength);
      g.uniform1f(prog.copy.u.uT, T);
      g.drawArrays(g.TRIANGLES, 0, 3);
      g.disable(g.BLEND);
    };
    into(null);
    g.clear(g.DEPTH_BUFFER_BIT);
    lay(tex.sky, 1);
    scene(false);
    if (glow) lay(tex.a, 0.22, true);

    // Slower devices get a lighter picture instead of a slow page
    slow = dt > 0.026 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 24) {
      slow = 0;
      if (dpr > 1) dpr = 1;
      else if (glow) glow = false;
      else if (dpr > 0.7) dpr = 0.7;
    }
  }

  const lost = (e: Event) => {
    e.preventDefault();
    dead = true;
  };
  const restored = () => {
    tex = null;
    build();
    dead = false;
  };
  try {
    build();
  } catch (e) {
    console.warn('PixelVolt: the crystal could not be drawn.', e);
    return null;
  }
  cv.addEventListener('webglcontextlost', lost);
  cv.addEventListener('webglcontextrestored', restored);
  return {
    draw,
    point: (x, y) => {
      pointer = [x, y];
    },
    dispose() {
      dead = true;
      cv.removeEventListener('webglcontextlost', lost);
      cv.removeEventListener('webglcontextrestored', restored);
      g.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
