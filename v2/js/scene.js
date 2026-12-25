'use strict';
/* 3D engine. A scene is plain data; Stage3D turns it into three.js objects and keeps the two in step.
   Kept apart from the 2D tools: nothing here touches the image library. */

/* ---------- Scene description ---------- */
const GEO = {   // name, parameters: key, label, min, max, default, step
  box: ['Cube', [['w', 'Width', .1, 10, 1.6], ['h', 'Height', .1, 10, 1.6], ['d', 'Depth', .1, 10, 1.6], ['round', 'Rounded edges', 0, .5, .06, .01]]],
  sphere: ['Sphere', [['r', 'Radius', .1, 6, 1], ['seg', 'Smoothness', 3, 128, 64, 1]]],
  cylinder: ['Cylinder', [['r', 'Top radius', 0, 6, .8], ['r2', 'Bottom radius', 0, 6, .8], ['h', 'Height', .05, 10, 1.6], ['seg', 'Sides', 3, 128, 64, 1]]],
  cone: ['Cone', [['r', 'Radius', .1, 6, .9], ['h', 'Height', .1, 10, 1.8], ['seg', 'Sides', 3, 128, 64, 1]]],
  torus: ['Torus', [['r', 'Radius', .1, 6, .9], ['t', 'Thickness', .02, 2, .32], ['arc', 'Arc', 10, 360, 360, 1]]],
  plane: ['Plane', [['w', 'Width', .1, 40, 3], ['h', 'Height', .1, 40, 2]]],
  knot: ['Knot', [['r', 'Radius', .1, 4, .8], ['t', 'Thickness', .02, 1, .24], ['p', 'Twists', 1, 8, 2, 1], ['q', 'Loops', 1, 9, 3, 1]]],
  gem: ['Faceted gem', [['r', 'Radius', .1, 6, 1], ['n', 'Facets', 0, 4, 1, 1]]],
  capsule: ['Capsule', [['r', 'Radius', .05, 4, .5], ['h', 'Length', .05, 8, 1.1]]],
  star: ['Star', [['r', 'Radius', .1, 6, 1.1], ['r2', 'Inner radius', .05, 6, .5], ['n', 'Points', 3, 24, 5, 1], ['d', 'Depth', .02, 4, .4]]],
  gear: ['Gear', [['r', 'Radius', .2, 6, 1.1], ['n', 'Teeth', 4, 48, 14, 1], ['d', 'Depth', .02, 4, .4], ['hole', 'Hole', 0, .8, .35, .01]]],
  profile: ['Custom profile', [['h', 'Height', .2, 10, 2.2], ...[.5, .8, .75, .45, .3, .36].map((v, i) => ['p' + i, `Radius ${i + 1}`, 0, 3, v]), ['seg', 'Sides', 3, 128, 64, 1]]],
  bottle: ['Bottle', [['h', 'Height', .5, 8, 2.6], ['r', 'Radius', .1, 3, .55], ['neck', 'Neck radius', .05, 2, .2], ['shoulder', 'Shoulder height', .3, .9, .68, .01]]],
  terrain: ['Terrain', [['w', 'Size', 1, 40, 8], ['h', 'Height', 0, 6, 1.2], ['f', 'Detail', .2, 6, 1.6], ['seed', 'Variation', 1, 99, 7, 1]]],
  text: ['3D text', [['size', 'Size', .1, 4, .9], ['d', 'Depth', .01, 2, .25], ['bevel', 'Bevel', 0, .1, .02, .005]]],
};
const BEND = [['twist', 'Twist', -360, 360, 0, 1], ['taper', 'Taper', -1, 1, 0], ['bend', 'Bend', -180, 180, 0, 1], ['noise', 'Roughen', 0, 1, 0]];
const MAT0 = { color: '#d9dbe3', metal: 0, rough: .45, opacity: 1, trans: 0, ior: 1.5, coat: 0, sheen: 0, emis: '#000000', emisI: 0, tex: 'none', texScale: 1, bump: .5, map: '', normal: '', flat: false };
const MATS = {
  plastic: ['Plastic', { color: '#3f6fe8', rough: .32, coat: .3 }], matte: ['Matte', { color: '#e9e6df', rough: .95 }], glossy: ['Glossy', { color: '#d32f45', rough: .08, coat: 1 }], ceramic: ['Ceramic', { color: '#f4f1ea', rough: .22, coat: .8 }],
  chrome: ['Chrome', { color: '#eef0f3', metal: 1, rough: .04 }], brushed: ['Brushed metal', { color: '#b9bec6', metal: 1, rough: .36, tex: 'brushed', bump: .25 }], gold: ['Gold', { color: '#f2b544', metal: 1, rough: .2 }], copper: ['Copper', { color: '#d9805a', metal: 1, rough: .28 }],
  glass: ['Glass', { color: '#ffffff', rough: .03, trans: 1, ior: 1.5 }], frosted: ['Frosted glass', { color: '#e8f3ff', rough: .42, trans: 1, ior: 1.4 }],
  wood: ['Wood', { color: '#a8713f', rough: .62, tex: 'wood', bump: .5 }], concrete: ['Concrete', { color: '#a7a7a3', rough: .92, tex: 'concrete', bump: .9 }], fabric: ['Fabric', { color: '#5b6b8c', rough: 1, sheen: .8, tex: 'fabric', bump: 1, texScale: 3 }], marble: ['Marble', { color: '#f3f1ed', rough: .16, coat: .6, tex: 'marble', bump: 0 }],
  glow: ['Glow', { color: '#101014', rough: .5, emis: '#6a4bff', emisI: 1.5 }], neon: ['Neon tube', { color: '#1b1b1f', rough: .3, emis: '#ff1f86', emisI: 2.2 }],
};
const WATERS = {
  ocean: ['Ocean', { color: '#1a86a8', deep: '#063a52', amp: .32, speed: 1, scale: 1, ripple: .3, opacity: .98, foam: .08, glow: 0, glowColor: '#7fe9ff', bendy: false, reflect: 1 }], lake: ['Lake', { color: '#2c6a62', deep: '#0d2b2c', amp: .06, speed: .5, scale: 1.2, ripple: .28, opacity: .94, foam: 0, glow: 0, glowColor: '#7fe9ff', bendy: false, reflect: 1.1 }],
  pool: ['Swimming pool', { color: '#39c6dd', deep: '#0f86b5', amp: .05, speed: .9, scale: 2, ripple: .5, opacity: .72, foam: 0, glow: .06, glowColor: '#a9f5ff', bendy: true, reflect: 1 }], night: ['Night water', { color: '#0c1730', deep: '#03060f', amp: .16, speed: .6, scale: 1, ripple: .4, opacity: 1, foam: 0, glow: 0, glowColor: '#7fb0ff', bendy: false, reflect: 1.6 }],
  magic: ['Magical glow', { color: '#24106b', deep: '#0d0433', amp: .2, speed: .7, scale: 1.4, ripple: .45, opacity: .95, foam: 0, glow: .55, glowColor: '#5af2ff', bendy: false, reflect: 1 }],
};
const PARTS = {
  fireflies: ['Fireflies', { shape: 'dot', count: 160, size: .11, speed: .35, dir: [0, .4, 0], gravity: 0, color: '#d8ff7a', opacity: 1, life: 6, spread: 5, chaos: 1, glow: 1.5, twinkle: 1 }], sparks: ['Sparks', { shape: 'streak', count: 260, size: .1, speed: 4.2, dir: [0, 1, 0], gravity: 5, color: '#ffb14a', opacity: 1, life: 1.5, spread: .25, chaos: .8, glow: 2, twinkle: 0 }],
  dust: ['Floating dust', { shape: 'dot', count: 500, size: .035, speed: .12, dir: [.4, .3, 0], gravity: 0, color: '#fff2dc', opacity: .6, life: 12, spread: 6, chaos: .7, glow: .6, twinkle: .3 }], snow: ['Snow', { shape: 'flake', count: 1400, size: .09, speed: .9, dir: [.15, -1, 0], gravity: 0, color: '#ffffff', opacity: .95, life: 9, spread: 9, chaos: .35, glow: 0, twinkle: 0 }],
  rain: ['Rain', { shape: 'streak', count: 2200, size: .22, speed: 11, dir: [.08, -1, 0], gravity: 0, color: '#b6cdea', opacity: .5, life: .9, spread: 9, chaos: .02, glow: 0, twinkle: 0 }], smoke: ['Smoke', { shape: 'smoke', count: 110, size: 1.5, speed: .75, dir: [.12, 1, 0], gravity: -.05, color: '#aeb2bd', opacity: .2, life: 5, spread: .35, chaos: .3, glow: 0, twinkle: 0 }],
  magic: ['Magical', { shape: 'star', count: 320, size: .16, speed: .6, dir: [0, 1, 0], gravity: -.15, color: '#c79bff', opacity: 1, life: 3.5, spread: 2.2, chaos: .8, glow: 1.2, twinkle: .8 }], stars: ['Glowing stars', { shape: 'star', count: 700, size: .12, speed: .02, dir: [0, 0, 0], gravity: 0, color: '#eaf1ff', opacity: 1, life: 8, spread: 14, chaos: 1, glow: 2, twinkle: 1 }],
  energy: ['Energy', { shape: 'dot', count: 900, size: .07, speed: 1.6, dir: [0, 1, 0], gravity: 0, color: '#4fd8ff', opacity: 1, life: 2, spread: 1.3, chaos: .15, glow: 1.4, twinkle: .4, swirl: 2.2 }], confetti: ['Confetti', { shape: 'square', count: 420, size: .13, speed: 1.6, dir: [0, -1, 0], gravity: .4, color: '#ffffff', opacity: 1, life: 5, spread: 5, chaos: .5, glow: 0, twinkle: 0, party: true }],
};
const ENVS = { studio: 'Studio softboxes', soft: 'Soft daylight', sunset: 'Warm sunset', night: 'Night', neon: 'Neon', blue: 'Futuristic blue', dark: 'Dark studio', none: 'None' };
const POST0 = { on: true, bloom: { on: false, strength: .6, radius: .5, threshold: .85 }, dof: { on: false, focus: 8, aperture: 3 }, blur: { on: false, amount: .6 }, grade: { on: true, exposure: 1, contrast: 0, saturation: 0, gamma: 1, temp: 0, tint: 0, shadows: '#000000', highs: '#ffffff', mix: 0 }, vignette: { on: false, amount: .4 }, grain: { on: false, amount: .2 } };
const LOOKS = { neutral: ['Neutral', {}], teal: ['Teal and orange', { contrast: 14, saturation: 8, shadows: '#0d4a5c', highs: '#ffb877', mix: .4 }], noir: ['Noir', { saturation: -100, contrast: 30 }], faded: ['Faded film', { contrast: -16, saturation: -22, gamma: 1.1, shadows: '#3a3550', highs: '#fff0d8', mix: .35 }], warm: ['Warm film', { temp: 26, contrast: 8, saturation: 6, highs: '#ffdca8', mix: .2 }], cold: ['Cold steel', { temp: -28, contrast: 12, saturation: -14, shadows: '#0f2444', mix: .25 }], dream: ['Dream', { contrast: -10, saturation: 12, gamma: 1.12, shadows: '#51306b', highs: '#ffd9ec', mix: .35 }] };
const RIGS = {   // lights, surroundings and effects set together
  volt: ['Violet stage', { env: 'studio', envI: .5, bg: ['#6a35ef', '#170a3d'], ground: '#5a2fd0', L: [['directional', '#efe6ff', 1.7, [-5, 7, 3]], ['point', '#ff3fd0', 60, [-5, 2.4, -1]], ['point', '#38c6ff', 60, [5, 3, 1]]], post: { bloom: { on: true, strength: .16, radius: .6, threshold: .95 }, vignette: { on: true, amount: .35 }, grade: { contrast: 8, saturation: 8 } } }],
  product: ['Product photography', { env: 'studio', envI: .42, bg: ['#d9dce1', '#b9bdc6'], ground: '#c4c7cd', L: [['directional', '#ffffff', 2.1, [-5, 7, 2.5]], ['spot', '#dfe9ff', 45, [6, 5, 3]]], post: {} }],
  neon: ['Neon studio', { env: 'neon', envI: .5, bg: ['#120a20', '#050308'], ground: '#17131f', L: [['point', '#ff2f8f', 45, [-4, 3, 2.5]], ['point', '#23c8ff', 45, [4, 3, 1.5]], ['spot', '#a08cff', 60, [0, 7, -4]]], post: { bloom: { on: true, strength: .28, radius: .55, threshold: .9 }, vignette: { on: true, amount: .45 } } }],
  gold: ['Golden cinematic', { env: 'sunset', envI: .55, bg: ['#3a2415', '#120a06'], ground: '#3a2a1d', L: [['spot', '#ffc37a', 260, [5, 6, 4]], ['directional', '#ff9a4d', .8, [-6, 3, -4]]], post: { bloom: { on: true, strength: .18, radius: .5, threshold: .95 }, vignette: { on: true, amount: .5 }, grade: { contrast: 12, highs: '#ffdca8', mix: .2 } } }],
  blue: ['Futuristic blue', { env: 'blue', envI: .8, bg: ['#16294a', '#070d1a'], ground: '#1c2a42', L: [['spot', '#d3e8ff', 200, [4, 6, 4]], ['point', '#2a6bff', 80, [-4, 2, -2]]], post: { bloom: { on: true, strength: .2, radius: .5, threshold: .95 }, grade: { temp: -14, contrast: 10 } } }],
  sunset: ['Warm sunset', { env: 'sunset', envI: 1, bg: ['#f6a878', '#6c5a8d'], ground: '#a9826e', L: [['directional', '#ffc08c', 2.4, [-7, 2.6, 3]]], post: { grade: { temp: 12, saturation: 8 } } }],
  night: ['Night scene', { env: 'night', envI: .5, bg: ['#101a33', '#05070f'], ground: '#1a2134', L: [['directional', '#9db9ff', 1.2, [-4, 7, -3]], ['point', '#ffb765', 40, [2.5, 2, 2.5]]], post: { bloom: { on: true, strength: .2, radius: .5, threshold: .95 }, vignette: { on: true, amount: .5 } } }],
};
let nodeN = 1;
const nid = () => 'n' + Date.now().toString(36) + (nodeN++).toString(36);
const node = (type, name, o = {}) => ({ id: nid(), type, name, parent: null, pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1], hidden: false, locked: false, keys: {}, ...o });
const geoParams = (kind, o = {}) => Object.fromEntries([...GEO[kind][1], ...BEND].map(([k, , , , d]) => [k, d]).concat(Object.entries(o)));
const meshNode = (kind, o = {}, mat = {}) => { const { geo, name, ...r } = o, n = node('mesh', name || GEO[kind][0], { geo: { kind, ...geoParams(kind, geo) }, mat: { ...MAT0, ...mat }, inst: { on: false, mode: 'grid', nx: 5, ny: 1, nz: 5, count: 40, gap: 2.4, radius: 4, rise: 0, face: true, jp: 0, jr: 0, js: 0, tone: 0, seed: 1 }, ...r }); if (kind === 'text') n.geo.text ??= 'ULTRA'; return n; };
const lightNode = (kind, color, power, pos, o = {}) => node('light', { point: 'Point light', spot: 'Spotlight', directional: 'Directional light', ambient: 'Ambient light' }[kind], { pos, light: { kind, color, power, aim: [0, .6, 0], angle: 38, blur: .6, reach: 0, shadow: kind !== 'ambient', ...o } });
const blankScene = () => applyRig({ v: 1, nodes: [], cam: { type: 'perspective', pos: [5.5, 3.6, 7.5], target: [0, .9, 0], fov: 35, zoom: 1 }, views: [], env: { kind: 'studio', power: 1, turn: 0 }, bg: { type: 'gradient', a: '#d9dce1', b: '#b9bdc6' }, ground: { on: true, mode: 'solid', color: '#eceef1', rough: .9, mirror: 0, y: 0, fade: true }, shadow: { on: true, soft: 4, power: .8, bias: 2, res: 2048, contact: .5 }, post: structuredClone(POST0), time: { len: 6, fps: 30 }, camKeys: {} }, 'product');
function applyRig(doc, id) {
  const r = RIGS[id][1]; doc.nodes = doc.nodes.filter(n => n.type !== 'light').concat(r.L.map(([k, c, p, pos]) => lightNode(k, c, p, pos)));
  doc.env = { ...doc.env, kind: r.env, power: r.envI }; doc.bg = { ...doc.bg, type: 'gradient', a: r.bg[0], b: r.bg[1] }; doc.ground.color = r.ground;
  const p = structuredClone(POST0); for (const k in r.post) Object.assign(p[k], r.post[k]); doc.post = p; return doc;
}

/* ---------- Procedural surfaces: a tone map and a matching normal map, both seamless ---------- */
const surfaceCache = new Map();
function rng(seed) { let s = seed * 2654435761 >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
function noiseTable(seed) { const r = rng(seed), t = new Float32Array(65536); for (let i = 0; i < t.length; i++) t[i] = r(); return (x, y, per) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), g = (a, b) => t[(((b % per) + per) % per * 256 + ((a % per) + per) % per) & 65535], a = g(xi, yi), b = g(xi + 1, yi), c = g(xi, yi + 1), d = g(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; }
function surface(kind) {
  if (surfaceCache.has(kind)) return surfaceCache.get(kind);
  const N = 512, no = noiseTable(11), fbm = (x, y, p, o = 5) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += no(x * p, y * p, p) * a; t += a; a *= .5; p *= 2; } return s / t; }, H = new Float32Array(N * N), T = new Float32Array(N * N), r = rng(5);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i / N, y = j / N, k = j * N + i; let hh = 0, t = 1;
    if (kind === 'wood') { const g = fbm(x, y * .25, 4, 3), ring = Math.sin((x * 10 + g * 3.2) * Math.PI * 2) * .5 + .5, f = no(x * 128, y * 8, 128); hh = ring * .35 + f * .4; t = .62 + ring * .26 + f * .14; }
    else if (kind === 'concrete') { const g = fbm(x, y, 6, 6), s = no(x * 128, y * 128, 128); hh = g * .8 + (s > .86 ? -.7 : 0); t = .78 + g * .28 - (s > .9 ? .16 : 0); }
    else if (kind === 'fabric') { const u = x * 32, v = y * 32, over = (Math.floor(u) + Math.floor(v)) % 2, a = Math.sin((u % 1) * Math.PI), b = Math.sin((v % 1) * Math.PI); hh = over ? a * (.6 + .4 * b) : b * (.6 + .4 * a); t = .66 + hh * .34; }
    else if (kind === 'brushed') { hh = no(x * 4, y * 256, 256) * .6 + no(x * 8, y * 128, 128) * .4; t = .86 + hh * .14; }
    else if (kind === 'marble') { const g = fbm(x, y, 3, 6), v = Math.abs(Math.sin((x + y) * Math.PI * 2 + g * 9)); t = .58 + Math.pow(v, .38) * .42; }
    else if (kind === 'checker') t = (Math.floor(x * 8) + Math.floor(y * 8)) % 2 ? 1 : .22;
    else if (kind === 'hammered') { hh = 1; const s = 8; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const cx = Math.floor(x * s) + a, cy = Math.floor(y * s) + b, px = cx + no(cx + 40, cy, s), py = cy + no(cx, cy + 40, s); hh = Math.min(hh, Math.hypot(x * s - px, y * s - py)); } t = .9 + hh * .1; }
    H[k] = hh; T[k] = t;
  }
  const tone = canvas(N, N), nm = canvas(N, N), a = tone.x.createImageData(N, N), b = nm.x.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, p = k * 4, g = clamp(T[k], 0, 1) * 255, dx = (H[j * N + (i + 1) % N] - H[j * N + (i + N - 1) % N]) * 3, dy = (H[(j + 1) % N * N + i] - H[(j + N - 1) % N * N + i]) * 3, L = Math.hypot(dx, dy, 1); a.data[p] = a.data[p + 1] = a.data[p + 2] = g; a.data[p + 3] = b.data[p + 3] = 255; b.data[p] = (-dx / L * .5 + .5) * 255; b.data[p + 1] = (dy / L * .5 + .5) * 255; b.data[p + 2] = (1 / L * .5 + .5) * 255; }
  tone.x.putImageData(a, 0, 0); nm.x.putImageData(b, 0, 0); const s = { tone, nm, bump: !['marble', 'checker'].includes(kind) }; surfaceCache.set(kind, s); return s;
}

/* ---------- Geometry ---------- */
function makeGeometry(g) {
  const T = THREE, bent = g.twist || g.taper || g.bend || g.noise, hi = bent ? 28 : 1; let o;
  const star = (n, a, b) => { const s = new T.Shape(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? b : a, q = i / n * Math.PI + Math.PI / 2; s[i ? 'lineTo' : 'moveTo'](Math.cos(q) * r, Math.sin(q) * r); } s.closePath(); return s; };
  const lathe = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(Math.max(0, p[0]), p[1])), Math.round(g.seg || 64)), ext = (s, d, b) => { const e = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 24, steps: bent ? 6 : 1 }); e.translate(0, 0, -d / 2); return e; };
  switch (g.kind) {
    case 'box': o = g.round > 0 && !bent ? new T.RoundedBoxGeometry(g.w, g.h, g.d, 4, Math.min(g.round, g.w / 2.01, g.h / 2.01, g.d / 2.01)) : new T.BoxGeometry(g.w, g.h, g.d, hi, hi, hi); break;
    case 'sphere': o = new T.SphereGeometry(g.r, Math.round(g.seg), Math.max(2, Math.round(g.seg / 2))); break;
    case 'cylinder': o = new T.CylinderGeometry(g.r, g.r2, g.h, Math.round(g.seg), hi); break;
    case 'cone': o = new T.ConeGeometry(g.r, g.h, Math.round(g.seg), hi); break;
    case 'torus': o = new T.TorusGeometry(g.r, g.t, 32, 96, g.arc * Math.PI / 180); break;
    case 'plane': o = new T.PlaneGeometry(g.w, g.h, hi, hi); break;
    case 'knot': o = new T.TorusKnotGeometry(g.r, g.t, 220, 28, Math.round(g.p), Math.round(g.q)); break;
    case 'gem': o = new T.IcosahedronGeometry(g.r, Math.round(g.n)); break;
    case 'capsule': o = new T.CapsuleGeometry(g.r, g.h, 16, 40); break;
    case 'star': o = ext(star(Math.round(g.n), g.r, g.r2), g.d, .03); break;
    case 'gear': { const s = new T.Shape(), n = Math.round(g.n); for (let i = 0; i < n * 4; i++) { const q = i / (n * 4) * Math.PI * 2, r = i % 4 < 2 ? g.r : g.r * .82; s[i ? 'lineTo' : 'moveTo'](Math.cos(q) * r, Math.sin(q) * r); } s.closePath(); if (g.hole > 0) { const c = new T.Path(); c.absarc(0, 0, g.r * g.hole, 0, Math.PI * 2, true); s.holes.push(c); } o = ext(s, g.d, .02); break; }
    case 'profile': { const p = [0, 1, 2, 3, 4, 5].map(i => new T.Vector2(g['p' + i], i / 5)), c = new T.SplineCurve(p).getPoints(48); o = lathe([[0, -g.h / 2], ...c.map(v => [v.x, (v.y - .5) * g.h]), [0, g.h / 2]]); break; }
    case 'bottle': { const y = g.h * g.shoulder, r = g.r, k = g.neck, pts = [[0, 0], [r * .86, 0], [r * .97, .02 * g.h], [r, .05 * g.h], [r, y]]; for (let i = 1; i <= 14; i++) { const t = i / 14, s = t * t * (3 - 2 * t); pts.push([r + (k - r) * s, y + (g.h * .86 - y) * t]); } pts.push([k, g.h * .87], [k * 1.22, g.h * .875], [k * 1.22, g.h * .985], [k * 1.12, g.h], [0, g.h]); o = lathe(pts); o.translate(0, -g.h / 2, 0); break; }
    case 'terrain': { const n = noiseTable(Math.round(g.seed)); o = new T.PlaneGeometry(g.w, g.w, 128, 128); o.rotateX(-Math.PI / 2); const p = o.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / g.w + 5, z = p.getZ(i) / g.w + 5; let s = 0, a = .55, f = g.f * 3; for (let k = 0; k < 5; k++) { s += n(x * f, z * f, 256) * a; a *= .48; f *= 2; } p.setY(i, Math.pow(s, 1.8) * g.h); } break; }
    case 'text': { Stage3D.font ??= new T.FontLoader().parse(ThreeFont); const t = String(g.text || ' ').slice(0, 60); o = new T.TextGeometry(t, { font: Stage3D.font, size: g.size, depth: g.d, curveSegments: 8, steps: bent ? 6 : 1, bevelEnabled: g.bevel > 0, bevelSize: g.bevel, bevelThickness: g.bevel, bevelSegments: 3 }); o.computeBoundingBox(); if (!isFinite(o.boundingBox.min.x)) o = new T.BoxGeometry(.01, .01, .01); else o.center(); break; }
    default: o = new T.BoxGeometry(1, 1, 1);
  }
  if (bent) {
    o.computeBoundingBox(); const b = o.boundingBox, H = b.max.y - b.min.y || 1, p = o.attributes.position, v = new T.Vector3(), no = noiseTable(3), D = Math.PI / 180;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const t = (v.y - b.min.y) / H, k = 1 - g.taper * t, a = g.twist * D * t; v.x *= k; v.z *= k; const x = v.x * Math.cos(a) - v.z * Math.sin(a), z = v.x * Math.sin(a) + v.z * Math.cos(a); v.x = x; v.z = z;
      if (g.bend) { const A = g.bend * D, R = H / A, q = A * t; const y = Math.sin(q) * (R - v.x), nx = R - Math.cos(q) * (R - v.x); v.x = nx; v.y = b.min.y + y; }
      if (g.noise) { const f = 3, n = no(v.x * f + 50, v.y * f + v.z * f + 50, 256) - .5, L = v.length() || 1; v.multiplyScalar(1 + n * g.noise * .6 / Math.max(L, .4)); } p.setXYZ(i, v.x, v.y, v.z);
    }
    o.computeVertexNormals();
  }
  if (g.kind === 'terrain') o.computeVertexNormals();
  return o;
}

/* ---------- Shaders ---------- */
const WAVE = `uniform float uT,uAmp,uScale,uRip; varying vec3 vWp; varying float vH;
vec3 wave(vec2 p){float t=uT;vec3 r=vec3(0.);vec2 d[5];d[0]=vec2(.8,.6);d[1]=vec2(-.5,.86);d[2]=vec2(.2,-.98);d[3]=vec2(.97,.22);d[4]=vec2(-.7,-.7);float f=.55*uScale,a=.5;for(int i=0;i<5;i++){float q=dot(d[i],p)*f+t*sqrt(f)*1.7+float(i)*1.7;r.x+=sin(q)*a;r.yz+=d[i]*cos(q)*a*f;f*=1.72;a*=.52;}return r*uAmp;}`;
const PVERT = `uniform float uT,uSize,uSpeed,uGrav,uLife,uSpread,uChaos,uPx,uTwk,uSwirl,uStreak;uniform vec3 uDir;attribute vec4 aS;attribute vec4 aR;varying float vA;varying vec3 vC;varying float vR;varying vec2 vDir;
void main(){float life=uLife*(.65+.7*aR.x);float cyc=uT/life+aR.y;float age=fract(cyc)*life,k=age/life;vec3 p0=aS.xyz*uSpread;vec3 rnd=normalize(aR.xyz-.5+1e-4);vec3 v=(uDir*(.7+.6*aR.z)+rnd*uChaos)*uSpeed;vec3 p=p0+v*age+vec3(0.,-.5*uGrav*age*age,0.);
p.x+=sin(uT*.7+aR.w*40.)*uChaos*.18*uSpread*.2;p.z+=cos(uT*.6+aR.x*40.)*uChaos*.18*uSpread*.2;if(uSwirl>0.){float q=age*uSwirl+aR.w*6.28;float R=uSpread*(1.-.5*k);p=vec3(cos(q)*R,p.y,sin(q)*R);}
vec4 mv=modelViewMatrix*vec4(p,1.);vec3 vel=v-vec3(0.,uGrav*age,0.);vec4 m2=modelViewMatrix*vec4(p+vel*.02,1.);vec4 a=projectionMatrix*mv,b=projectionMatrix*m2;vDir=normalize(b.xy/b.w-a.xy/a.w+1e-6);
vA=smoothstep(0.,.12,k)*(1.-smoothstep(.7,1.,k));vA*=mix(1.,.5+.5*sin(uT*(2.+aR.z*4.)+aR.w*30.),uTwk);vR=aR.w*6.28+uT*(aR.x-.5)*6.;vC=aR.xyz;gl_Position=a;gl_PointSize=clamp(uSize*(.6+.8*aR.y)*(uStreak>.5?2.4:1.)*uPx*projectionMatrix[1][1]/(isOrthographic?1.:-mv.z),1.,900.);}`;
const PFRAG = `uniform vec3 uCol;uniform float uOp,uGlow;uniform int uShape;uniform bool uParty;varying float vA;varying vec3 vC;varying float vR;varying vec2 vDir;
void main(){vec2 q=gl_PointCoord-.5;q.y=-q.y;float a=0.;float d=length(q)*2.;vec3 c=uCol;
if(uShape==0)a=pow(max(0.,1.-d),1.6);else if(uShape==1){float u=dot(q,vDir)*2.,w=dot(q,vec2(-vDir.y,vDir.x))*2.;a=smoothstep(.09,0.,abs(w))*smoothstep(1.,.2,abs(u));}else if(uShape==2){float s=.045/(abs(q.x*2.)+.03)*.045/(abs(q.y*2.)+.03);a=min(1.,s*1.4+pow(max(0.,1.-d*1.9),2.))*smoothstep(1.,.5,d);}
else if(uShape==3){float s=sin(vR),k=cos(vR);vec2 r=vec2(k*q.x-s*q.y,s*q.x+k*q.y);r.y/=.35+.65*abs(cos(vR*1.7));a=step(max(abs(r.x),abs(r.y)),.27);c*=.65+.35*abs(cos(vR*1.7));}
else if(uShape==4){float n=sin(q.x*9.+vR*3.)*sin(q.y*8.-vR*2.)*.2;a=pow(max(0.,1.-d-n*(1.-d)),1.5);}else{float g=atan(q.y,q.x)+vR;a=smoothstep(1.,.55,d*(1.+.35*abs(sin(g*3.))));}
if(uParty){c=.55+.45*cos(6.28*(vC.x+vec3(0.,.33,.67)));}a*=vA*uOp;if(a<.004)discard;gl_FragColor=vec4(c*(1.+uGlow),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const GRADE = { uniforms: { tDiffuse: { value: null }, uC: { value: 0 }, uS: { value: 0 }, uG: { value: 1 }, uTemp: { value: 0 }, uTint: { value: 0 }, uLo: { value: null }, uHi: { value: null }, uMix: { value: 0 }, uV: { value: 0 }, uN: { value: 0 }, uTime: { value: 0 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float uC,uS,uG,uTemp,uTint,uMix,uV,uN,uTime;uniform vec3 uLo,uHi;varying vec2 vUv;float rnd(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uTime)*43758.5453);}
void main(){vec4 t=texture2D(tDiffuse,vUv);vec3 c=max(t.rgb,0.);c=pow(c,vec3(1./uG));c*=vec3(1.+uTemp*.25,1.+uTint*.15,1.-uTemp*.25);c=(c-.5)*(1.+uC)+.5;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.+uS);
vec3 lo=c+uLo*(1.-smoothstep(0.,.6,l))*.6,hi=lo*mix(vec3(1.),uHi,smoothstep(.35,1.,l));c=mix(c,hi,uMix);vec2 q=vUv-.5;c*=1.-uV*smoothstep(.25,.85,length(q)*1.25);c+=(rnd(vUv*vec2(1920.,1080.))-.5)*uN*.18;gl_FragColor=vec4(clamp(c,0.,1.),t.a);}` };
const MIRROR = { name: 'FloorMirror', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uK: { value: .4 }, uB: { value: .004 } }, vertexShader: 'uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vP;void main(){vUv=textureMatrix*vec4(position,1.);vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D tDiffuse;uniform float uK,uB;uniform vec3 color;varying vec4 vUv;varying vec3 vP;void main(){vec2 u=vUv.xy/vUv.w;vec4 s=vec4(0.);float n=0.;for(int i=-2;i<3;i++)for(int j=-2;j<3;j++){s+=texture2D(tDiffuse,u+vec2(float(i),float(j))*uB);n+=1.;}s/=n;float f=1.-smoothstep(6.,18.,length(vP.xy));gl_FragColor=vec4(s.rgb+color*0.,uK*f*s.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' };

/* ---------- Quality ---------- */
// What the live view may spend. Saved pictures and video always use at least High, whatever is chosen here.
const TIERS = {
  low: { pr: .8, shadow: 1024, samples: 0, parts: .35, post: false, contact: false, mirror: 512, aniso: 1, detail: .5 },
  medium: { pr: 1, shadow: 1024, samples: 2, parts: .7, post: true, contact: true, mirror: 512, aniso: 4, detail: 1 },
  high: { pr: 1.5, shadow: 2048, samples: 4, parts: 1, post: true, contact: true, mirror: 1024, aniso: 8, detail: 1 },
  ultra: { pr: 2, shadow: 4096, samples: 8, parts: 1, post: true, contact: true, mirror: 2048, aniso: 16, detail: 1 },
};
const TIER_UP = ['low', 'medium', 'high', 'ultra'];

/* Shapes and surfaces are shared between objects that look the same, and freed when the last one goes */
class Shared {
  constructor() { this.map = new Map(); this.keys = new WeakMap(); }
  take(key, make) { let e = this.map.get(key); if (!e) { e = { v: make(), n: 0 }; this.map.set(key, e); this.keys.set(e.v, key); } e.n++; return e.v; }
  give(v) { const k = this.keys.get(v), e = k && this.map.get(k); if (!e) return v?.dispose?.(); if (--e.n <= 0) { this.map.delete(k); this.keys.delete(v); v.dispose(); } }
}
const sourceIds = new WeakMap(); let sourceN = 0;
const sourceId = s => { if (!sourceIds.has(s)) sourceIds.set(s, ++sourceN); return sourceIds.get(s); };

/* ---------- Stage ---------- */
const CHANNELS = { pos: ['Position', n => n.pos], rot: ['Rotation', n => n.rot], scale: ['Scale', n => n.scale], 'mat.emisI': ['Glow strength', n => n.mat], 'mat.rough': ['Roughness', n => n.mat], 'mat.metal': ['Metallic', n => n.mat], 'mat.opacity': ['Opacity', n => n.mat], 'light.power': ['Light power', n => n.light], 'water.amp': ['Wave height', n => n.water], 'parts.size': ['Particle size', n => n.parts], 'parts.opacity': ['Particle opacity', n => n.parts], 'parts.spread': ['Particle spread', n => n.parts] };
const EASE = { smooth: t => t * t * (3 - 2 * t), linear: t => t, in: t => t * t, out: t => 1 - (1 - t) ** 2, hold: () => 0 };
const readPath = (n, ch) => { const [a, b] = ch.split('.'); return b ? n[a]?.[b] : n[a]; };
function keyed(keys, t) { if (!keys?.length) return undefined; if (t <= keys[0].t) return keys[0].v; const z = keys[keys.length - 1]; if (t >= z.t) return z.v; const i = keys.findIndex(k => k.t > t), a = keys[i - 1], b = keys[i], f = (EASE[a.e] || EASE.smooth)((t - a.t) / (b.t - a.t)); return Array.isArray(a.v) ? a.v.map((v, j) => v + (b.v[j] - v) * f) : a.v + (b.v - a.v) * f; }

class Stage3D {
  constructor(host, { onPick, onMove, onCam } = {}) {
    const T = THREE; this.geos = new Shared(); this.texs = new Shared(); this.tier = 'high'; this.cap = 'high'; this.dirty = true; this.host = host; this.map = new Map(); this.assets = new Map(); this.time = 0; this.clock = 0; this.sel = null; this.onPick = onPick; this.onMove = onMove; this.onCam = onCam;
    try { this.r = new T.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' }); } catch { throw new Known('3D needs WebGL, which is turned off or unavailable in this browser. Everything else in the app still works.'); }
    this.r.shadowMap.enabled = true; this.r.shadowMap.autoUpdate = false; this.r.shadowMap.type = T.PCFShadowMap; this.r.toneMapping = T.ACESFilmicToneMapping; this.r.setClearColor(0, 0);
    const el = this.r.domElement; el.className = 'gl'; el.tabIndex = 0; el.setAttribute('aria-label', '3D view. Drag to orbit, scroll to zoom, right drag to pan.'); el.setAttribute('role', 'application'); host.append(el);
    el.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; emit('gl-lost'); }); el.addEventListener('webglcontextrestored', () => { this.lost = false; this.envKey = this.bgKey = ''; this.redo(); emit('gl-back'); });
    this.scene = new T.Scene(); this.root = new T.Group(); this.extra = new T.Group(); this.scene.add(this.root, this.extra);
    this.persp = new T.PerspectiveCamera(35, 1, .05, 400); this.ortho = new T.OrthographicCamera(-1, 1, 1, -1, -200, 400); this.cam = this.persp;
    this.orbit = new T.OrbitControls(this.persp, el); this.orbit.enableDamping = false; this.orbit.maxDistance = 120; this.orbit.addEventListener('change', () => { if (!this.quiet) { this.keepCam(); this.watch(performance.now()); this.draw(false, true); } }); this.orbit.addEventListener('end', () => { this.settle(); this.onCam?.(); });
    this.giz = new T.TransformControls(this.persp, el); this.giz.addEventListener('change', () => this.draw()); this.giz.addEventListener('dragging-changed', e => { this.orbit.enabled = !e.value; this.dragging = e.value; if (!e.value) this.onMove?.(true); });
    this.giz.addEventListener('objectChange', () => { const o = this.giz.object, n = o?.userData.node; if (!n) return; const f = v => Math.round(v * 1000) / 1000, D = 180 / Math.PI; n.pos = o.position.toArray().map(f); n.rot = [o.rotation.x * D, o.rotation.y * D, o.rotation.z * D].map(f); n.scale = o.scale.toArray().map(f); this.onMove?.(false); });
    this.gizmo = this.giz.getHelper ? this.giz.getHelper() : this.giz; this.scene.add(this.gizmo); this.box = new T.BoxHelper(new T.Object3D(), 0x7a6cff); this.box.material.depthTest = false; this.box.material.transparent = true; this.box.visible = false; this.extra.add(this.box);
    this.ray = new T.Raycaster(); let down = null; el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; el.focus({ preventScroll: true }); }); el.addEventListener('pointerup', e => { if (down && e.button === 0 && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 4 && !this.dragging) this.onPick?.(this.pick(e), e); down = null; });
    this.pm = new T.PMREMGenerator(this.r); this.compose(); this.contact = this.makeContact(); this.scene.add(this.contact.group);
    this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(host);
  }
  compose() {
    const T = THREE, rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }), c = this.comp = new T.EffectComposer(this.r, rt), P = this.p = {};
    c.addPass(P.render = new T.RenderPass(this.scene, this.persp)); c.addPass(P.dof = new T.BokehPass(this.scene, this.persp, { focus: 8, aperture: .0003, maxblur: .012 })); c.addPass(P.bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), .6, .5, .85)); c.addPass(P.blur = new T.AfterimagePass(.6)); c.addPass(P.out = new T.OutputPass()); c.addPass(P.grade = new T.ShaderPass(GRADE));
    // Softer glow: the stock blur stops too early, which turned very bright highlights into visible squares
    for (const m of P.bloom.separableBlurMaterials) { const r = m.defines.KERNEL_RADIUS, q = r / 2.6; m.uniforms.gaussianCoefficients.value = Array.from({ length: r }, (_, i) => Math.exp(-.5 * i * i / (q * q))); }
    const hp = P.bloom.materialHighPassFilter; hp.fragmentShader = hp.fragmentShader.replace('mix( outputColor, texel, alpha )', 'min( mix( outputColor, texel, alpha ), vec4( 12.0 ) )'); hp.needsUpdate = true;
    P.grade.uniforms.uLo.value = new T.Color(); P.grade.uniforms.uHi.value = new T.Color();
  }
  /* ----- quality ----- */
  // choice: auto, low, medium, high or ultra. Auto starts at High and only steps down while something is moving too slowly.
  setQuality(choice) { this.choice = choice; this.cap = choice === 'auto' ? 'high' : choice; const was = TIERS[this.tier], now = TIERS[this.cap]; this.useTier(this.cap, true); if (this.doc && (was.detail !== now.detail || was.aniso !== now.aniso)) this.redo(); this.draw(); }
  useTier(name, whole) {
    if (name === this.tier && !whole) return; const Q = TIERS[this.tier = name]; for (const t of [this.comp.renderTarget1, this.comp.renderTarget2]) if (t.samples !== Q.samples) { t.samples = Q.samples; t.dispose(); }
    if (this.doc) { for (const [, e] of this.map) { const n = e.o.userData.node; if (n?.type === 'light' || n?.type === 'parts') this.dress(e.o, n); } this.surround(); this.effects(); } if (!this.busy) this.fit(); this.dirty = true; emit('scene-tier', name);
  }
  // Called for each frame while the view moves. Six slow frames in a row are enough to act on; one hiccup is not.
  watch(now) { const dt = now - (this.lastMove || 0); this.lastMove = now; if (dt > 1000) { this.slow = 0; return; } this.gap = this.gap ? this.gap * .85 + dt * .15 : dt; if (this.choice !== 'auto' || this.busy) return; this.slow = dt > 45 ? (this.slow || 0) + 1 : 0; const i = TIER_UP.indexOf(this.tier); if (this.slow > 5 && i > 0) { this.slow = 0; this.useTier(TIER_UP[i - 1]); } }
  settle() { clearTimeout(this.rest); if (this.choice === 'auto' && this.tier !== 'high') this.rest = setTimeout(() => { if (!this.playing && !this.busy && this.doc) { this.useTier('high'); this.draw(); } }, 350); }
  fit() { const w = this.host.clientWidth, h2 = this.host.clientHeight; if (!w || !h2 || this.busy) return; this.size(w, h2, Math.min(devicePixelRatio || 1, this.quality || 9, TIERS[this.tier].pr)); this.draw(true); }
  size(w, h2, pr) { this.w = w; this.h = h2; this.pr = pr; this.r.setPixelRatio(pr); this.r.setSize(w, h2, false); this.comp.setPixelRatio(pr); this.comp.setSize(w, h2); this.persp.aspect = w / h2; this.persp.updateProjectionMatrix(); this.orthoFit(); }
  orthoFit() { const d = this.persp.position.distanceTo(this.orbit.target) || 8, s = Math.tan((this.doc?.cam.fov || 35) * Math.PI / 360) * d, a = this.w / this.h; Object.assign(this.ortho, { left: -s * a, right: s * a, top: s, bottom: -s }); this.ortho.updateProjectionMatrix(); }

  /* ----- document ----- */
  load(doc, assets) { this.clear(); this.doc = doc; this.assets = assets || new Map(); this.setCam(doc.cam); this.sync(); }
  clear() { this.giz.detach(); this.box.visible = false; for (const [, e] of this.map) this.drop(e); this.map.clear(); this.sel = null; }
  redo() { this.dirty = true; const d = this.doc, s = this.sel; for (const [, e] of this.map) this.drop(e); this.map.clear(); this.sync(); this.select(s); this.doc = d; }
  drop(e) { e.o.parent?.remove(e.o); e.o.traverse(o => { if (o.userData.own || o.isMesh || o.isPoints) { if (o.geometry) this.geos.give(o.geometry); for (const m of [o.material].flat()) if (m) { this.freeMaterial(m); } } if (o.isLight) { o.shadow?.map?.dispose(); o.dispose?.(); } if (o.isInstancedMesh) o.dispose(); }); }
  freeMaterial(m) { for (const k in m) if (m[k]?.isTexture) this.texs.give(m[k]); m.dispose(); }
  keepCam() { const c = this.doc?.cam; if (!c) return; const f = v => Math.round(v * 1000) / 1000; c.pos = this.cam.position.toArray().map(f); c.target = this.orbit.target.toArray().map(f); c.zoom = f(this.cam.zoom); }
  setCam(c) {
    this.quiet = true; const cam = c.type === 'orthographic' ? this.ortho : this.persp; this.cam = cam; cam.position.fromArray(c.pos); this.persp.position.fromArray(c.pos); this.orbit.object = cam; this.giz.camera = cam; this.orbit.target.fromArray(c.target); this.persp.fov = c.fov; cam.zoom = c.zoom || 1; this.persp.updateProjectionMatrix(); this.orthoFit(); cam.updateProjectionMatrix(); this.orbit.update(); this.p.render.camera = this.p.dof.camera = cam; this.quiet = false; this.draw();
  }
  sync() {
    const d = this.doc, T = THREE, live = new Set(d.nodes.map(n => n.id)); if (this.lost) return;
    for (const [id, e] of this.map) if (!live.has(id)) { if (this.giz.object === e.o) this.giz.detach(); this.drop(e); this.map.delete(id); }
    for (const n of d.nodes) {
      const { id, pos, rot, scale, parent, hidden, name, keys, locked, mat, light, water, parts, ...form } = n, key = JSON.stringify([form, mat && [mat.trans > 0, mat.tex, mat.map, mat.normal, mat.texScale, mat.flat], light?.kind, parts && [parts.count, parts.shape], water && [water.bendy]]);
      let e = this.map.get(id);
      if (!e || e.key !== key) { const was = e; if (e) { for (const c of [...e.o.children]) if (c.userData.node) this.root.add(c); this.drop(e); } e = { key, o: this.build(n) }; this.map.set(id, e); if (was && this.giz.object === was.o) this.giz.attach(e.o); }
      e.o.userData.node = n; e.o.visible = !hidden; this.dress(e.o, n);
    }
    for (const n of d.nodes) { const o = this.map.get(n.id).o, p = n.parent && this.map.get(n.parent)?.o || this.root; if (o.parent !== p) p.add(o); }
    this.surround(); this.effects(); this.apply(); this.fresh = true; if (this.sel) this.select(this.sel); this.draw();
  }
  tex(src, srgb, rep = 1) { return this.texs.take(`${sourceId(src)}|${srgb}|${rep}`, () => this.newTex(src, srgb, rep)); }
  newTex(src, srgb, rep = 1) { const T = THREE, t = new T.CanvasTexture(src); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = Math.min(TIERS[this.cap].aniso, this.r.capabilities.getMaxAnisotropy()); if (srgb) t.colorSpace = T.SRGBColorSpace; return t; }
  material(m) {
    const T = THREE, r = new T.MeshPhysicalMaterial({ side: T.DoubleSide, flatShading: !!m.flat });
    if (m.tex !== 'none') { const s = surface(m.tex); r.map = this.tex(s.tone, true, m.texScale); if (s.bump) r.normalMap = this.tex(s.nm, false, m.texScale); }
    const a = m.map && this.assets.get(m.map); if (a?.img) { if (r.map) this.texs.give(r.map); r.map = this.tex(a.img, true, m.texScale); }
    const n = m.normal && this.assets.get(m.normal); if (n?.img) { if (r.normalMap) this.texs.give(r.normalMap); r.normalMap = this.tex(n.img, false, m.texScale); }
    if (m.trans > 0) { r.transmission = m.trans; r.thickness = .8; } return r;
  }
  paint(r, m) {
    r.color.set(m.color); r.metalness = m.metal; r.roughness = Math.max(.02, m.rough); r.opacity = m.opacity; r.transparent = m.opacity < 1; r.depthWrite = m.opacity > .4; r.clearcoat = m.coat; r.clearcoatRoughness = .06; r.sheen = m.sheen; if (m.sheen) { r.sheenColor.set(m.color).lerp(new THREE.Color('#fff'), .5); r.sheenRoughness = .5; }
    r.emissive.set(m.emis); r.emissiveIntensity = m.emisI; r.ior = m.ior; r.normalScale?.set(m.bump, m.bump); if (r.transmission > 0 || m.trans > 0) r.transmission = m.trans;
  }
  build(n) {
    const T = THREE; let o;
    if (n.type === 'mesh') {
      const k = TIERS[this.cap].detail, g = this.geos.take(JSON.stringify(n.geo) + k, () => makeGeometry(k < 1 && n.geo.seg ? { ...n.geo, seg: Math.max(12, n.geo.seg * k) } : n.geo)), m = this.material(n.mat); m.userData.main = true;
      if (n.inst.on) { const L = instances(n.inst); o = new T.InstancedMesh(g, m, Math.max(1, L.length)); const c = new T.Color(), r = rng(n.inst.seed + 9); L.forEach((x, i) => { o.setMatrixAt(i, x); if (n.inst.tone) { const k = 1 - r() * n.inst.tone; o.setColorAt(i, c.setRGB(k, k, k)); } }); o.count = L.length; o.computeBoundingSphere(); } else o = new T.Mesh(g, m);
      o.castShadow = o.receiveShadow = true;
    } else if (n.type === 'image') {
      const a = this.assets.get(n.asset), ar = a?.img ? a.img.width / a.img.height : 1, h2 = n.size || 2, m = new T.MeshStandardMaterial({ side: T.DoubleSide, transparent: true, alphaTest: .35, roughness: n.gloss ? .25 : .75, metalness: 0 }); if (a?.img) { m.map = this.newTex(a.img, true); m.map.wrapS = m.map.wrapT = T.ClampToEdgeWrapping; if (n.lit) { m.emissiveMap = m.map; m.emissive.set('#fff'); m.emissiveIntensity = n.lit; } } o = new T.Mesh(new T.PlaneGeometry(h2 * ar, h2), m); o.castShadow = true;
    } else if (n.type === 'model') {
      o = new T.Group(); const a = this.assets.get(n.asset); if (a?.gltf) { const s = a.gltf.clone(true), b = new T.Box3().setFromObject(s), z = b.getSize(new T.Vector3()), k = 2 / Math.max(z.x, z.y, z.z, 1e-6), c = b.getCenter(new T.Vector3()); s.scale.multiplyScalar(k); s.position.sub(new T.Vector3(c.x, b.min.y, c.z).multiplyScalar(k)); s.traverse(q => { if (q.isMesh) { q.castShadow = q.receiveShadow = true; q.material = Array.isArray(q.material) ? q.material.map(x => x.clone()) : q.material.clone(); if (n.over) { const m = this.material(n.mat); q.material = m; m.userData.main = true; } } }); o.add(s); }
    } else if (n.type === 'light') {
      const L = n.light, c = { point: () => new T.PointLight(), spot: () => new T.SpotLight(), directional: () => new T.DirectionalLight(), ambient: () => new T.AmbientLight() }[L.kind](); o = new T.Group(); o.add(c); o.userData.l = c; if (c.target) { this.extra.add(c.target); o.userData.target = c.target; }
      const b = new T.Mesh(new T.SphereGeometry(.13, 12, 8), new T.MeshBasicMaterial({ color: L.color, toneMapped: false })); b.userData.helper = true; o.add(b); o.userData.bulb = b;
    } else if (n.type === 'water') {
      const g = new T.PlaneGeometry(n.w || 24, n.w || 24, 200, 200); g.rotateX(-Math.PI / 2); const m = new T.MeshPhysicalMaterial({ roughness: .1, metalness: 0, transparent: true, side: T.DoubleSide }), u = { uT: { value: 0 }, uAmp: { value: 1 }, uScale: { value: 1 }, uRip: { value: 1 }, uDeep: { value: new T.Color() }, uFoam: { value: 0 }, uGl: { value: new T.Color() } }; if (n.water.bendy) { m.transmission = .85; m.thickness = 1.2; m.ior = 1.33; m.transparent = false; }
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + WAVE).replace('#include <beginnormal_vertex>', 'vec3 wv=wave(position.xz);vec3 objectNormal=normalize(vec3(-wv.y,1.,-wv.z));').replace('#include <begin_vertex>', 'vec3 transformed=position;transformed.y+=wv.x;vH=wv.x/max(uAmp,.001);vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uT,uRip,uFoam,uScale;uniform vec3 uDeep,uGl;varying vec3 vWp;varying float vH;float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y);}float rp(vec2 p){float t=uT;return vn(p*2.1+vec2(t*.5,t*.3))*.5+vn(p*4.7-vec2(t*.6,-t*.4))*.3+vn(p*10.+vec2(-t*.8,t*.7))*.2;}`)
          .replace('#include <color_fragment>', '#include <color_fragment>\nfloat hk=smoothstep(-.9,.9,vH);diffuseColor.rgb=mix(uDeep,diffuseColor.rgb,hk);float fm=smoothstep(.62,.95,hk*.75+rp(vWp.xz*uScale*1.6)*.5)*uFoam;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.97,1.),fm);')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec2 wq=vWp.xz*uScale;float e=.03,n0=rp(wq);vec2 gr=vec2(rp(wq+vec2(e,0.))-n0,rp(wq+vec2(0.,e))-n0)/e;float fd=1./(1.+dot(vViewPosition,vViewPosition)*.004);normal=normalize(normal-(viewMatrix*vec4(gr.x,0.,gr.y,0.)).xyz*uRip*.22*fd);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat cz=pow(1.-abs(rp(vWp.xz*uScale*.9)*2.-1.),7.);totalEmissiveRadiance+=uGl*(cz*1.3+smoothstep(.5,1.,hk)*.35);');
      };
      o = new T.Mesh(g, m); o.userData.u = u; o.receiveShadow = true;
    } else if (n.type === 'parts') {
      const N = Math.round(n.parts.count), r = rng(21), a = new Float32Array(N * 4), b = new Float32Array(N * 4), g = new T.BufferGeometry(); for (let i = 0; i < N * 4; i++) { a[i] = r() * 2 - 1; b[i] = r(); } g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aS', new T.BufferAttribute(a, 4)); g.setAttribute('aR', new T.BufferAttribute(b, 4));
      const v = x => ({ value: x }), u = { uT: v(0), uSize: v(.1), uSpeed: v(1), uGrav: v(0), uLife: v(3), uSpread: v(1), uChaos: v(0), uPx: v(400), uTwk: v(0), uSwirl: v(0), uStreak: v(0), uDir: v(new T.Vector3()), uCol: v(new T.Color()), uOp: v(1), uGlow: v(0), uShape: v(0), uParty: v(false) }; o = new T.Points(g, new T.ShaderMaterial({ uniforms: u, vertexShader: PVERT, fragmentShader: PFRAG, transparent: true, depthWrite: false })); o.frustumCulled = false; o.userData.u = u; o.renderOrder = 5;
    } else o = new T.Group();
    return o;
  }
  dress(o, n) {
    if (n.mat) o.traverse(q => { if (q.material?.userData?.main) this.paint(q.material, n.mat); });
    if (n.type === 'light') { const L = n.light, c = o.userData.l, S = this.doc.shadow; c.color.set(L.color); c.intensity = L.power; o.userData.bulb.material.color.set(L.color); o.userData.bulb.visible = L.kind !== 'ambient'; if (L.kind === 'spot') { c.angle = L.angle * Math.PI / 180; c.penumbra = L.blur; } if (L.kind === 'spot' || L.kind === 'point') { c.distance = L.reach; c.decay = 2; }
      if (c.shadow) { const on = S.on && L.shadow, s = c.shadow; if (c.castShadow !== on) { c.castShadow = on; } const Q = TIERS[this.tier], want = this.tier === 'ultra' ? S.res * 2 : S.res, res = Math.min(want, Q.shadow === 2048 ? 4096 : Q.shadow, L.kind === 'point' ? 1024 : 4096); if (s.mapSize.x !== res) { s.mapSize.set(res, res); s.map?.dispose(); s.map = null; } s.radius = S.soft; s.intensity = S.power; s.bias = -S.bias * .0001; s.normalBias = .02; if (L.kind === 'directional') { Object.assign(s.camera, { left: -11, right: 11, top: 11, bottom: -11, near: .1, far: 60 }); s.camera.updateProjectionMatrix(); } else { s.camera.near = .2; s.camera.far = 60; } } }
    if (n.type === 'water') { const w = n.water, u = o.userData.u, m = o.material; m.color.set(w.color); u.uDeep.value.set(w.deep); u.uAmp.value = w.amp; u.uScale.value = w.scale; u.uRip.value = w.ripple; u.uFoam.value = w.foam; u.uGl.value.set(w.glowColor).multiplyScalar(w.glow); m.opacity = w.bendy ? 1 : w.opacity; m.envMapIntensity = w.reflect; m.emissive.set('#000'); }
    if (n.type === 'parts') { const p = n.parts, u = o.userData.u; o.geometry.setDrawRange(0, Math.ceil(p.count * TIERS[this.tier].parts)); u.uSize.value = p.size; u.uSpeed.value = p.speed; u.uGrav.value = p.gravity; u.uLife.value = p.life; u.uSpread.value = p.spread; u.uChaos.value = p.chaos; u.uTwk.value = p.twinkle; u.uSwirl.value = p.swirl || 0; u.uStreak.value = +(p.shape === 'streak'); u.uDir.value.fromArray(p.dir); u.uCol.value.set(p.color); u.uOp.value = p.opacity; u.uGlow.value = p.glow; u.uShape.value = ['dot', 'streak', 'star', 'square', 'smoke', 'flake'].indexOf(p.shape); u.uParty.value = !!p.party; o.material.blending = p.glow > .5 ? THREE.AdditiveBlending : THREE.NormalBlending; }
  }
  /* ----- time ----- */
  pose(n, ch) { const k = n.keys?.[ch]; return k?.length ? keyed(k, this.time) : readPath(n, ch); }
  apply() {   // puts every object where the timeline says it is, without changing the scene data
    const D = Math.PI / 180; for (const n of this.doc.nodes) {
      const e = this.map.get(n.id); if (!e) continue; const o = e.o; if (!(this.dragging && this.giz.object === o)) { o.position.fromArray(this.pose(n, 'pos')); const r = this.pose(n, 'rot'); o.rotation.set(r[0] * D, r[1] * D, r[2] * D); o.scale.fromArray(this.pose(n, 'scale').map(v => v || 1e-4)); }
      const ks = Object.keys(n.keys || {}).filter(k => k.includes('.') && n.keys[k].length); if (ks.length) { const m = { ...n }; for (const k of ks) { const [a, b] = k.split('.'); m[a] = m[a] === n[a] ? { ...n[a] } : m[a]; m[a][b] = keyed(n.keys[k], this.time); } this.dress(o, m); }
      if (o.userData.u) o.userData.u.uT.value = (this.clock + 20) * (n.water ? n.water.speed : 1); if (o.userData.target) o.userData.target.position.fromArray(n.light.aim);
    }
    const c = this.doc.camKeys; if ((c?.pos?.length || c?.target?.length) && this.useCamKeys) { this.quiet = true; if (c.pos?.length) this.cam.position.fromArray(keyed(c.pos, this.time)); if (c.target?.length) this.orbit.target.fromArray(keyed(c.target, this.time)); this.cam.lookAt(this.orbit.target); this.orbit.update(); this.quiet = false; }
  }
  moves() { return this.doc?.nodes.some(n => Object.values(n.keys || {}).some(k => k?.length)); }      // does anything that casts a shadow change over time?
  seek(t) { this.time = t; this.clock = t; this.apply(); this.draw(); }
  alive() { return this.doc?.nodes.some(n => !n.hidden && (n.type === 'water' || n.type === 'parts')); }
  play(on, tick) { cancelAnimationFrame(this.loop); this.playing = on; let last = performance.now(); if (!on) return this.settle(); const moving = on === 'time' && this.moves(); this.lastMove = 0; const f = now => { const dt = Math.min(.1, (now - last) / 1000); last = now; this.clock += dt; if (on === 'time') { this.time += dt; if (this.time >= this.doc.time.len) { this.time %= this.doc.time.len; } } this.apply(); if (moving) this.dirty = true; this.watch(now); this.render(); tick?.(this.time); this.loop = requestAnimationFrame(f); }; this.loop = requestAnimationFrame(f); }
  /* ----- surroundings ----- */
  surround() {
    const T = THREE, d = this.doc, ek = d.env.kind; if (this.envKey !== ek) { this.envKey = ek; this.env?.dispose(); this.env = ek === 'none' ? null : this.makeEnv(ek); this.scene.environment = this.env?.texture || null; } this.scene.environmentIntensity = d.env.power; this.scene.environmentRotation.y = d.env.turn * Math.PI / 180;
    const img = d.bg.type === 'image' && this.assets.get(d.bg.img)?.img, bk = JSON.stringify([d.bg, !!img]); if (this.bgKey !== bk) { this.bgKey = bk; this.bgTex?.dispose(); this.bgTex = null; if (d.bg.type === 'gradient' || img) { const c = canvas(img ? 1024 : 8, img ? 1024 : 512); if (img) c.x.drawImage(img, 0, 0, 1024, 1024); else { const g = c.x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, d.bg.b); g.addColorStop(.62, d.bg.a); g.addColorStop(1, d.bg.a); c.x.fillStyle = g; c.x.fillRect(0, 0, 8, 512); } this.bgTex = new T.CanvasTexture(c); this.bgTex.colorSpace = T.SRGBColorSpace; } }
    this.back(); const G = d.ground; this.scene.fog = G.on && G.mode === 'solid' && G.fade && d.bg.type !== 'none' ? new T.Fog(d.bg.type === 'color' || d.bg.type === 'gradient' ? d.bg.a : G.color, 16, 46) : null;
    const gk = JSON.stringify([G.on, G.mode, G.mirror > 0, G.mirror > 0 && TIERS[this.cap].mirror]); if (this.gKey !== gk) { this.gKey = gk; if (this.floor) { this.scene.remove(this.floor); this.floor.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); o.getRenderTarget?.().dispose(); }); this.floor = null; this.mir = null; }
      if (G.on) { this.floor = new T.Group(); const g = new T.CircleGeometry(60, 64), m = G.mode === 'catcher' ? new T.ShadowMaterial() : new T.MeshStandardMaterial(), p = new T.Mesh(g, m); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; this.floor.add(p); this.floorMat = m; if (G.mirror > 0) { const r = new T.Reflector(new T.CircleGeometry(20, 48), { shader: MIRROR, textureWidth: TIERS[this.cap].mirror, textureHeight: TIERS[this.cap].mirror, multisample: 4, clipBias: .002 }); r.rotation.x = -Math.PI / 2; r.position.y = .002; r.material.transparent = true; r.material.depthWrite = false; r.renderOrder = 1; this.floor.add(r); this.mir = r; } this.scene.add(this.floor); } }
    if (G.on) { this.floor.position.y = G.y; if (G.mode === 'solid') { this.floorMat.color.set(G.color); this.floorMat.roughness = G.rough; } else this.floorMat.opacity = d.shadow.power * .75; if (this.mir) { this.mir.material.uniforms.uK.value = G.mirror; this.mir.material.uniforms.uB.value = .0012 + G.rough * .005; } }
  }
  back(clear) { const b = this.doc.bg; this.scene.background = clear || b.type === 'none' ? null : b.type === 'color' ? new THREE.Color(b.a) : this.bgTex || new THREE.Color(b.a); }
  makeEnv(kind) {   // a small lit room, blurred into reflections
    const T = THREE, s = new T.Scene(), C = { studio: ['#c9ccd3', '#8f939c'], soft: ['#dfeaf7', '#a9a49a'], sunset: ['#c9784d', '#3b2f4a'], night: ['#16213c', '#07090f'], neon: ['#1c0f2e', '#070510'], blue: ['#12325f', '#050b18'], dark: ['#26282d', '#0b0c0e'] }[kind];
    s.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: new T.Color(C[0]) }, b: { value: new T.Color(C[1]) } }, vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b;varying float h;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(-.3,.6,h)),1.);}' })));
    const card = (c, k, p, w, h2) => { const m = new T.Mesh(new T.PlaneGeometry(w, h2), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
    ({ studio: () => { card('#fff', 9, [0, 10, 2], 8, 6); card('#fff', 6, [-10, 4, 4], 4, 8); card('#eef4ff', 5, [10, 3, 2], 3, 9); card('#fff', 3, [2, 3, 11], 6, 2); }, soft: () => { card('#fff', 4, [4, 12, 2], 14, 12); }, sunset: () => { card('#ffb163', 16, [-11, 2.5, 3], 6, 4); card('#ff7d5a', 4, [-9, 1, -6], 14, 3); card('#8a7bd1', 1.5, [9, 7, 0], 10, 8); }, night: () => { card('#a9c2ff', 9, [-5, 10, -5], 3, 3); card('#ffb765', 5, [9, 1.5, 6], 2, 2); }, neon: () => { card('#ff2f8f', 12, [-10, 3, 3], 1.2, 11); card('#23c8ff', 12, [10, 3, 2], 1.2, 11); card('#9a6bff', 5, [0, 11, -4], 9, 1.2); }, blue: () => { card('#7fc4ff', 9, [8, 7, 5], 7, 2); card('#2a6bff', 7, [-9, 3, 0], 2, 10); card('#d6ecff', 4, [0, 11, 0], 10, 1.5); }, dark: () => { card('#fff', 10, [-9, 6, 4], 1.4, 10); card('#fff', 7, [9, 5, 3], 1.2, 10); card('#fff', 3, [0, 11, -2], 8, 1.4); } })[kind]();
    const t = this.pm.fromScene(s, .03); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
  }
  makeContact() {   // soft darkening where objects meet the ground, drawn from below
    const T = THREE, W = 14, a = new T.WebGLRenderTarget(512, 512), b = new T.WebGLRenderTarget(512, 512), g = new T.PlaneGeometry(W, W).rotateX(Math.PI / 2), group = new T.Group(), plane = new T.Mesh(g, new T.MeshBasicMaterial({ map: a.texture, transparent: true, depthWrite: false })); plane.renderOrder = 2; plane.scale.y = -1; group.add(plane);
    const cam = new T.OrthographicCamera(-W / 2, W / 2, W / 2, -W / 2, 0, 1.4); cam.rotation.x = Math.PI / 2; cam.position.y = -.08; group.add(cam); const dm = new T.MeshDepthMaterial({ side: T.DoubleSide }); dm.depthTest = dm.depthWrite = false; dm.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'gl_FragColor = vec4( vec3( 0.0 ), pow( 1.0 - fragCoordZ, 1.6 ) );'); };
    const blur = new T.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new T.Vector2() } }, depthTest: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D t;uniform vec2 d;varying vec2 u;void main(){vec4 s=vec4(0.);s+=texture2D(t,u-4.*d)*.051;s+=texture2D(t,u-3.*d)*.0918;s+=texture2D(t,u-2.*d)*.12245;s+=texture2D(t,u-d)*.1531;s+=texture2D(t,u)*.1633;s+=texture2D(t,u+d)*.1531;s+=texture2D(t,u+2.*d)*.12245;s+=texture2D(t,u+3.*d)*.0918;s+=texture2D(t,u+4.*d)*.051;gl_FragColor=s;}' }), q = new T.Mesh(new T.PlaneGeometry(2, 2), blur), qs = new T.Scene(), qc = new T.Camera(); q.frustumCulled = false; qs.add(q);
    return { group, plane, update: () => { const d = this.doc, on = d.shadow.on && d.shadow.contact > 0 && d.ground.on && TIERS[this.tier].contact; plane.visible = on; if (!on) return; group.position.y = d.ground.y + .004; plane.material.opacity = d.shadow.contact; const hide = [this.floor, plane, this.gizmo, this.extra]; for (const [, e] of this.map) { const n = e.o.userData.node; if (n && (/light|water|parts/.test(n.type) || n.type === 'mesh' && n.geo.kind === 'terrain')) hide.push(e.o); } const was = hide.map(o => o?.visible), bg = this.scene.background, fog = this.scene.fog; hide.forEach(o => { if (o) o.visible = false; }); this.scene.background = null; this.scene.fog = null; this.scene.overrideMaterial = dm; const R = this.r, au = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(a); R.clear(); R.render(this.scene, cam); this.scene.overrideMaterial = null; for (const k of [2.6, 1.1]) { blur.uniforms.t.value = a.texture; blur.uniforms.d.value.set(k / 512, 0); R.setRenderTarget(b); R.clear(); R.render(qs, qc); blur.uniforms.t.value = b.texture; blur.uniforms.d.value.set(0, k / 512); R.setRenderTarget(a); R.clear(); R.render(qs, qc); } R.setRenderTarget(null); R.shadowMap.autoUpdate = au; hide.forEach((o, i) => { if (o) o.visible = was[i]; }); this.scene.background = bg; this.scene.fog = fog; }, dispose: () => { a.dispose(); b.dispose(); g.dispose(); dm.dispose(); blur.dispose(); } };
  }
  effects(off = {}) {
    const q = this.doc.post, P = this.p, fancy = TIERS[this.tier].post, on = k => q.on && q[k].on && !off[k] && (fancy || !['dof', 'blur', 'bloom'].includes(k)), G = on('grade') ? q.grade : POST0.grade; P.bloom.enabled = on('bloom'); P.bloom.strength = q.bloom.strength; P.bloom.radius = q.bloom.radius; P.bloom.threshold = q.bloom.threshold; P.dof.enabled = on('dof') && this.cam === this.persp; P.dof.uniforms.focus.value = q.dof.focus; P.dof.uniforms.aperture.value = q.dof.aperture * .0004; P.dof.uniforms.maxblur.value = .004 + q.dof.aperture * .0016; P.blur.enabled = on('blur') && !!this.playing; P.blur.uniforms.damp.value = q.blur.amount;
    this.r.toneMappingExposure = G.exposure; const u = P.grade.uniforms; u.uC.value = G.contrast / 100; u.uS.value = G.saturation / 100; u.uG.value = G.gamma; u.uTemp.value = G.temp / 100; u.uTint.value = G.tint / 100; u.uLo.value.set(G.shadows).convertLinearToSRGB(); u.uHi.value.set(G.highs).convertLinearToSRGB(); u.uMix.value = G.mix; u.uV.value = on('vignette') ? q.vignette.amount : 0; u.uN.value = on('grain') ? q.grain.amount : 0;
  }
  /* ----- drawing ----- */
  // Shadows and the contact shadow are redrawn only when the scene changed. Turning the camera reuses them.
  draw(now, camera) { if (!camera) this.dirty = true; if (this.playing || this.busy || this.lost) return; if (now) return this.render(); if (!this.q) this.q = requestAnimationFrame(() => { this.q = 0; this.render(); }); }
  render() { if (this.lost || !this.doc) return; const px = this.h * this.pr / 2; for (const [, e] of this.map) if (e.o.userData.u?.uPx) e.o.userData.u.uPx.value = px * (this.cam.isOrthographicCamera ? this.cam.zoom : 1); if (this.box.visible && this.boxOf) this.box.setFromObject(this.boxOf); this.p.grade.uniforms.uTime.value = this.clock % 10; if (this.dirty) this.contact.update(); this.r.shadowMap.needsUpdate = this.dirty; this.dirty = false; const t = performance.now(); this.comp.render(); this.cpu = performance.now() - t; this.frames = (this.frames || 0) + 1; this.last = performance.now(); }
  helpers(v) { this.gizmo.visible = v && !!this.giz.object; this.extra.visible = v; for (const [, e] of this.map) if (e.o.userData.bulb) e.o.userData.bulb.visible = v && e.o.userData.node.light.kind !== 'ambient'; }
  select(id) { const e = id && this.map.get(id); this.sel = e ? id : null; if (!e) { this.giz.detach(); this.box.visible = false; } else { const n = e.o.userData.node; if (n.locked || n.hidden || n.light?.kind === 'ambient') this.giz.detach(); else this.giz.attach(e.o); this.box.visible = !['light', 'water', 'parts'].includes(n.type) && !n.hidden; this.boxOf = e.o; } this.gizmo.visible = !!this.giz.object; this.draw(); }
  pick(e) { const r = this.r.domElement.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); this.ray.setFromCamera(v, this.cam); const hit = this.ray.intersectObjects(this.root.children, true).filter(h2 => { let o = h2.object; if (o.isPoints) return false; while (o) { if (!o.visible) return false; o = o.parent; } return true; })[0]; let o = hit?.object; while (o && !o.userData.node) o = o.parent; return o?.userData.node.id || null; }
  focus(id) { const o = id ? this.map.get(id)?.o : this.root; if (!o) return; const b = new THREE.Box3(); if (id) b.setFromObject(o); else for (const [, e] of this.map) if (['mesh', 'image', 'model'].includes(e.o.userData.node.type) && e.o.visible) b.expandByObject(e.o); if (b.isEmpty()) return; const c = b.getCenter(new THREE.Vector3()), s = Math.max(.4, b.getSize(new THREE.Vector3()).length()), d = this.cam.position.clone().sub(this.orbit.target).normalize(); this.orbit.target.copy(c); this.cam.position.copy(c).addScaledVector(d, s / 2 / Math.tan(this.persp.fov * Math.PI / 360) * 1.15 / Math.min(1, this.persp.aspect)); this.orbit.update(); this.keepCam(); this.draw(); }
  /* ----- output ----- */
  maxSide() { const g = this.r.getContext(); return Math.min(g.getParameter(g.MAX_RENDERBUFFER_SIZE), g.getParameter(g.MAX_TEXTURE_SIZE), ...g.getParameter(g.MAX_VIEWPORT_DIMS)); }
  async still(w, h2, clear, t = null) {
    if (this.lost) throw new Known('The graphics driver stopped. Wait a moment, then try again.'); const m = this.maxSide(); if (w > m || h2 > m) throw new Known(`This device can render up to ${m} px on a side.`);
    const was = [this.w, this.h, this.pr, this.time, this.clock, this.playing]; const tier = this.tier, cap = this.cap; this.play(false); clearTimeout(this.rest); this.busy = true; this.helpers(false);
    try {
      if (TIER_UP.indexOf(this.tier) < 2 || TIERS[cap].detail < 1) { this.cap = 'high'; this.useTier('high', true); if (TIERS[cap].detail < 1) this.redo(); this.helpers(false); }      // never save a reduced view
      this.dirty = true;
      this.size(w, h2, 1); if (t != null) { this.time = this.clock = t; this.useCamKeys = true; this.apply(); } this.back(clear); const fog = this.scene.fog, G = this.doc.ground, fl = this.floor?.visible; if (clear) { this.scene.fog = null; if (this.floor && G.mode === 'solid') this.floorMat.visible = false; }
      this.effects(); this.render(); const c = canvas(w, h2, true); c.x.drawImage(this.r.domElement, 0, 0, w, h2);
      if (clear) {   // glow outside solid shapes becomes partial transparency
        const a = canvas(w, h2, true); this.r.setRenderTarget(null); this.r.clear(); this.r.render(this.scene, this.cam); a.x.drawImage(this.r.domElement, 0, 0, w, h2); const p = c.x.getImageData(0, 0, w, h2), q = a.x.getImageData(0, 0, w, h2).data, d = p.data, V = this.p.grade.uniforms.uV.value;
        for (let i = 0; i < d.length; i += 4) { const A0 = d[i + 3] / 255, r = d[i] * A0, g = d[i + 1] * A0, b = d[i + 2] * A0, k = q[i + 3] === 255 ? 255 : Math.max(q[i + 3], r, g, b); d[i] = k ? Math.min(255, r / k * 255) : 0; d[i + 1] = k ? Math.min(255, g / k * 255) : 0; d[i + 2] = k ? Math.min(255, b / k * 255) : 0; d[i + 3] = k; }
        c.x.putImageData(p, 0, 0); free(a); if (this.floorMat) this.floorMat.visible = true; this.scene.fog = fog;
      }
      if (this.r.getContext().getError() === 1285) throw new Known('The graphics card ran out of memory at this size. Try a smaller one.'); return c;
    } finally { this.useCamKeys = false; this.cap = cap; if (this.tier !== tier) { this.useTier(tier, true); if (TIERS[cap].detail < 1) this.redo(); } this.busy = false; this.dirty = true; [this.time, this.clock] = [was[3], was[4]]; this.back(); this.size(was[0], was[1], was[2]); this.helpers(true); this.apply(); this.select(this.sel); this.draw(true); }
  }
  async glb(binary) {   // solid objects and lights; effects that only exist in shaders are left out and reported
    const T = THREE, s = new T.Scene(), skipped = [], D = Math.PI / 180, make = (n, to) => { const src = this.map.get(n.id)?.o; if (!src || n.hidden) return; if (n.type === 'water' || n.type === 'parts') { skipped.push(n.name); return; } let o; if (n.type === 'light') { o = new T.Group(); if (n.light.kind !== 'ambient') { const l = src.userData.l.clone(false); l.target && (l.target = new T.Object3D(), l.target.position.set(0, 0, -1), l.add(l.target)); o.add(l); } else { skipped.push(n.name); return; } } else if (src.isInstancedMesh) { o = new T.Group(); const M = new T.Matrix4(); if (src.count > 3000) throw new Known('Export supports up to 3,000 copies of an object. Lower the count first.'); for (let i = 0; i < src.count; i++) { const c = new T.Mesh(src.geometry, src.material); src.getMatrixAt(i, M); c.applyMatrix4(M); o.add(c); } } else if (n.type === 'group') o = new T.Group(); else if (n.type === 'model') o = src.children[0]?.clone(true) ? (() => { const g = new T.Group(); g.add(src.children[0].clone(true)); return g; })() : new T.Group(); else o = new T.Mesh(src.geometry, src.material);
      o.name = n.name; o.position.fromArray(n.pos); o.rotation.set(...n.rot.map(v => v * D)); o.scale.fromArray(n.scale); to.add(o); o.uuid = n.id; for (const c of this.doc.nodes) if (c.parent === n.id) make(c, o); return o; };
    for (const n of this.doc.nodes) if (!n.parent) make(n, s);
    const clips = [], tr = []; for (const n of this.doc.nodes) for (const [ch, nm] of [['pos', 'position'], ['scale', 'scale'], ['rot', 'quaternion']]) { const k = n.keys?.[ch]; if (!k?.length) continue; const N = 1 + Math.ceil(this.doc.time.len * 12), ts = [], vs = [], q = new T.Quaternion(), e = new T.Euler(); for (let i = 0; i < N; i++) { const t = Math.min(this.doc.time.len, i / 12), v = keyed(k, t); ts.push(t); if (ch === 'rot') { q.setFromEuler(e.set(v[0] * D, v[1] * D, v[2] * D)); vs.push(q.x, q.y, q.z, q.w); } else vs.push(...v); } tr.push(new (ch === 'rot' ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack)(`${n.id}.${nm}`, ts, vs)); } if (tr.length) clips.push(new T.AnimationClip('Animation', this.doc.time.len, tr));
    const out = await new Promise((ok, no) => new T.GLTFExporter().parse(s, ok, no, { binary, animations: clips, onlyVisible: false, maxTextureSize: 2048 })); return { blob: binary ? new Blob([out], { type: 'model/gltf-binary' }) : new Blob([JSON.stringify(out)], { type: 'model/gltf+json' }), skipped };
  }
  dispose() { this.play(false); clearTimeout(this.rest); cancelAnimationFrame(this.q); this.ro.disconnect(); this.clear(); this.giz.dispose(); this.orbit.dispose(); this.contact.dispose(); this.env?.dispose(); this.bgTex?.dispose(); this.pm.dispose(); this.floor?.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); o.getRenderTarget?.().dispose(); }); this.comp.passes.forEach(p => p.dispose?.()); this.comp.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove(); this.doc = null; }
}
function instances(q) {
  const T = THREE, r = rng(q.seed), L = [], push = (x, y, z, ry = 0) => { const j = () => (r() - .5) * 2, D = Math.PI / 180, s = 1 + j() * q.js * .8, m = new T.Matrix4(); m.compose(new T.Vector3(x + j() * q.jp, y + j() * q.jp * (q.mode === 'random' ? 1 : .5), z + j() * q.jp), new T.Quaternion().setFromEuler(new T.Euler(j() * q.jr * D, ry + j() * q.jr * D, j() * q.jr * D)), new T.Vector3(s, s, s)); L.push(m); };
  if (q.mode === 'grid') { const [a, b, c] = [q.nx, q.ny, q.nz].map(Math.round); for (let y = 0; y < b; y++) for (let z = 0; z < c; z++) for (let x = 0; x < a; x++) push((x - (a - 1) / 2) * q.gap, y * q.gap, (z - (c - 1) / 2) * q.gap); }
  else if (q.mode === 'circle') for (let i = 0; i < q.count; i++) { const a = i / (q.rise ? 24 / Math.max(1, q.radius / 2) : q.count) * Math.PI * 2; push(Math.cos(a) * q.radius, i * q.rise, Math.sin(a) * q.radius, q.face ? -a : 0); }
  else for (let i = 0; i < q.count; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * q.radius; push(Math.cos(a) * d, r() * q.rise * 4, Math.sin(a) * d, r() * Math.PI * 2); }
  return L;
}
async function loadThree() { await loadScript('vendor/three.js'); await loadScript('vendor/three-font.js'); }
async function readModel(blob) {   // only self-contained files; links to other addresses are refused
  const buf = await blob.arrayBuffer(), head = String.fromCharCode(...new Uint8Array(buf.slice(0, 4))); if (head !== 'glTF' && !/^\s*\{/.test(new TextDecoder().decode(buf.slice(0, 40)))) throw new Known('This is not a GLB or GLTF model.');
  const m = new THREE.LoadingManager(); let outsideLink = false; m.setURLModifier(u => { if (/^(blob:|data:)/.test(u)) return u; outsideLink = true; return 'data:,'; });
  try { const g = await new Promise((ok, no) => new THREE.GLTFLoader(m).parse(buf, '', ok, no)); let tris = 0; g.scene.traverse(o => { if (o.isMesh) tris += (o.geometry.index?.count || o.geometry.attributes.position?.count || 0) / 3; }); if (!tris) throw new Known('This model has no visible shapes.'); if (tris > 5e6) throw new Known('This model has over 5 million triangles, which is too heavy for a browser.'); return g.scene; }
  catch (e) { if (e instanceof Known) throw e; throw new Known(outsideLink ? 'This model keeps its textures or shapes in separate files. Export it as a single GLB file instead.' : /draco|meshopt|ktx/i.test(e?.message) ? 'This model uses a compression this app cannot read. Export it again as an uncompressed GLB.' : 'This model could not be opened. It may be damaged.'); }
}
