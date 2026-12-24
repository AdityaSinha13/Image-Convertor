'use strict';
/* The PixelVolt crystal: a glass hexagon made of six shards, one for each workspace.
   Written straight in WebGL so the home page does not have to load the full 3D engine. */

const MARK = [{"p":[-0.242,0.848,0.379,0.848,0.517,0.835,0.634,0.797,0.726,0.735,0.795,0.652,0.837,0.55,0.852,0.43,0.839,0.294,0.8,0.158,0.738,0.037,0.655,-0.067,0.552,-0.151,0.433,-0.214,0.299,-0.253,0.152,-0.267,-0.076,-0.267,0.048,0.061,0.197,0.061,0.256,0.065,0.309,0.079,0.356,0.101,0.397,0.131,0.43,0.17,0.454,0.216,0.47,0.27,0.475,0.327,0.469,0.378,0.451,0.42,0.422,0.454,0.384,0.479,0.336,0.495,0.279,0.5,-0.121,0.5,-0.174,0.497,-0.222,0.487,-0.264,0.47,-0.302,0.446,-0.335,0.413,-0.365,0.373,-0.391,0.324,-0.479,0.133,-0.833,-0.07,-0.606,0.561,-0.574,0.637,-0.536,0.701,-0.492,0.754,-0.441,0.795,-0.383,0.825,-0.317,0.843],"t":[48,49,0,48,0,1,48,1,2,48,2,3,48,3,4,48,4,5,48,5,6,48,6,7,48,7,8,8,9,10,8,10,11,8,11,12,8,12,13,8,13,14,8,14,15,8,15,16,16,17,18,16,18,19,16,19,20,16,20,21,16,21,22,40,41,42,40,42,43,40,43,44,40,44,45,40,45,46,40,46,47,40,47,48,8,16,22,8,22,23,8,23,24,8,24,25,8,25,26,8,26,27,8,27,28,8,28,29,8,29,30,39,40,48,48,8,30,48,30,31,48,31,32,48,32,33,48,33,34,48,34,35,48,35,36,48,36,37,48,37,38,48,38,39]},{"p":[-0.045,0.324,-0.203,-0.097,-0.024,-0.097,-0.748,-0.864,-0.555,-0.282,-0.824,-0.282,-0.779,-0.145],"t":[5,6,0,5,0,1,5,1,2,2,3,4,2,4,5]}];

const Crystal = (() => {
  /* ---------- Small vector and quaternion helpers ---------- */
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a) || 1, unit = a => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; };
  const mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], cl = v => Math.min(1, Math.max(0, v)), ease = t => t * t * (3 - 2 * t), out3 = t => 1 - (1 - t) ** 3;
  const qa = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
  const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map(v => -v); d = -d; } if (d > .9995) { const r = a.map((v, i) => mix(v, b[i], t)), l = Math.hypot(...r); return r.map(v => v / l); } const o = Math.acos(d), s = Math.sin(o), u = Math.sin((1 - t) * o) / s, w = Math.sin(t * o) / s; return a.map((v, i) => v * u + b[i] * w); };
  const turn = (q, v) => { const u = [q[0], q[1], q[2]], t = cross(u, v).map(x => x * 2), c = cross(u, t); return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]]; };
  const matrix = (p, q, s) => { const a = turn(q, [s, 0, 0]), b = turn(q, [0, s, 0]), c = turn(q, [0, 0, s]); return new Float32Array([...a, 0, ...b, 0, ...c, 0, ...p, 1]); };
  const rnd = seed => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };

  /* ---------- Shapes. Each corner carries its distance to the edges of its face, which draws the lit edges ---------- */
  function face(o, pts, lit = pts.map(() => true)) {
    const n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))), d = pts.map(p => { const r = pts.map((a, i) => { if (!lit[i]) return 9; const b = pts[(i + 1) % pts.length]; return len(cross(sub(b, a), sub(p, a))) / len(sub(b, a)); }); while (r.length < 4) r.push(9); return r; });
    for (let i = 1; i < pts.length - 1; i++) for (const k of [0, i, i + 1]) o.push(...pts[k], ...n, ...d[k]);
  }
  function shard(i) {
    const o = [], r = rnd(91 + i * 37), R = 1.42, half = y => (R + y) * Math.tan(Math.PI / 6) * .972, sec = [[.21, .13], [.21, -.13], [.09, -.3], [-.11, -.3], [-.21, -.12], [-.21, .12], [-.11, .3], [.09, .3]], cuts = [-1, -.38, .3, 1];
    const rings = cuts.map((c, k) => sec.map(([y, z]) => { const m = k > 0 && k < 3, j = m ? .055 : 0, y1 = y * (m ? 1.06 : 1) + (r() - .5) * j, z1 = z + (r() - .5) * j; return [c * half(y1) + (m ? (r() - .5) * .16 : 0), y1, z1]; }));
    for (let k = 0; k < 3; k++) for (let a = 0; a < 8; a++) { const b = (a + 1) % 8, A = rings[k][a], B = rings[k][b], C = rings[k + 1][b], D = rings[k + 1][a]; face(o, [A, D, C], [true, true, false]); face(o, [A, C, B], [false, true, true]); }
    for (const [k, w] of [[0, 1], [3, -1]]) { const g = rings[k], c = g.reduce((s, p) => s.map((v, x) => v + p[x] / 8), [0, 0, 0]); for (let a = 0; a < 8; a++) { const p = [c, g[a], g[(a + 1) % 8]]; face(o, w > 0 ? p : [p[0], p[2], p[1]], w > 0 ? [false, true, false] : [false, true, false]); } }
    return o;
  }
  function gem(seed) { const o = [], r = rnd(seed), n = 6, up = [0, 1, 0], dn = [0, -1, 0], a = [], b = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, s = .5 + r() * .22; a.push([Math.cos(t) * s, .3 + r() * .2, Math.sin(t) * s]); b.push([Math.cos(t) * s * .9, -.32 - r() * .2, Math.sin(t) * s * .9]); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; face(o, [up, a[j], a[i]]); face(o, [a[i], a[j], b[j]], [true, true, false]); face(o, [a[i], b[j], b[i]], [false, true, true]); face(o, [dn, b[i], b[j]]); } return o; }
  function mark() {   // the logo with thickness
    const o = [], z = .2; for (const { p, t } of MARK) { const at = (i, s) => [p[i * 2], p[i * 2 + 1], s], n = p.length / 2;
      for (let i = 0; i < t.length; i += 3) { let f = [at(t[i], z), at(t[i + 1], z), at(t[i + 2], z)]; if (cross(sub(f[1], f[0]), sub(f[2], f[0]))[2] < 0) f = [f[0], f[2], f[1]]; face(o, f, [0, 0, 0]); face(o, [f[0], f[2], f[1]].map(v => [v[0], v[1], -z]), [0, 0, 0]); }
      let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, [a, b] = area > 0 ? [i, j] : [j, i]; face(o, [at(a, z), at(a, -z), at(b, -z), at(b, z)], [0, 1, 0, 1]); } } return o;
  }
  function ring(R, w) { const o = [], N = 160, S = 5; for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const P = (u, v) => { const a = u / N * Math.PI * 2, b = v / S * Math.PI * 2, c = R + Math.cos(b) * w; return [Math.cos(a) * c, Math.sin(b) * w, Math.sin(a) * c]; }; face(o, [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)], [0, 0, 0, 0]); } return o; }

  /* ---------- Shaders ---------- */
  const HEAD = 'precision highp float;\n', NOISE = 'float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}\n';
  const ENV = 'uniform vec3 uPtr;const vec3 MAG=vec3(.80,.22,1.),VIO=vec3(.42,.18,1.),CYA=vec3(.22,.68,1.);vec3 env(vec3 d){vec3 c=mix(vec3(.02,.012,.07),vec3(.13,.05,.36),smoothstep(-.7,.9,d.y));c+=CYA*pow(max(dot(d,normalize(vec3(-.75,.45,.5))),0.),14.)*1.7;c+=MAG*pow(max(dot(d,normalize(vec3(.8,-.15,.45))),0.),12.)*1.5;c+=VIO*pow(max(dot(d,normalize(vec3(.1,.95,-.3))),0.),6.)*1.3;c+=vec3(.95,.92,1.)*smoothstep(.07,.0,abs(d.x*.55+d.y-.42))*smoothstep(.0,.5,d.z)*1.1;c+=vec3(1.,.93,1.)*pow(max(dot(d,uPtr),0.),48.)*2.6;return c;}\n';
  const VS = HEAD + 'attribute vec3 p,n;attribute vec4 d;uniform mat4 uP,uM;varying vec3 vW,vN,vO;varying vec4 vD;void main(){vec4 w=uM*vec4(p,1.);vW=w.xyz;vN=mat3(uM)*n;vO=p;vD=d;gl_Position=uP*w;}';
  const GLASS = HEAD + NOISE + ENV + `uniform vec3 uEye;uniform float uHue,uLit,uGlow,uA,uT;uniform mat4 uM;varying vec3 vW,vN,vO;varying vec4 vD;
void main(){vec3 V=normalize(vW-uEye),N=normalize(vN);float back=1.;if(dot(N,V)>0.){N=-N;back=.55;}
 float a=vn(vO.xy*4.+uHue*9.)+vn(vO.yz*5.),b=vn(vO.zx*4.5+3.);N=normalize(N+(vec3(a,b,a*b)-vec3(1.,.5,.5))*.16);
 float F=pow(1.-abs(dot(N,V)),2.6);vec3 rl=env(reflect(V,N)),rr=env(refract(V,N,.74));
 float h=clamp(uHue+vO.x*.16+vO.y*.35,0.,1.);vec3 T=h<.5?mix(CYA,VIO,h*2.):mix(VIO,MAG,h*2.-1.);
 float e=min(min(vD.x,vD.y),min(vD.z,vD.w)),px=length(uEye-vW)*.0011;float line=smoothstep(.015+px,px*.3,e),halo=exp(-e*15.);
 float v=pow(1.-abs(vn(vO.xy*3.1+vO.z*2.+uHue*5.)*2.-1.),11.);
 vec3 c=rr*(.9+1.3*T)+rl*(.75+2.*F)+T*(halo*1.05+v*.6+.10)+mix(T,vec3(1.),.68)*line*1.25;
 c*=back*(1.05+uLit*.75);float al=clamp(.34+F*.6+halo*.35+line*.8+v*.25,0.,1.)*uA;
 if(uGlow>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.62,1.35,l);}
 gl_FragColor=vec4(c*al,al);}`;
  const SOLID = HEAD + ENV + `uniform vec3 uEye;uniform float uGlow,uA;varying vec3 vW,vN,vO;varying vec4 vD;
void main(){vec3 V=normalize(vW-uEye),N=normalize(vN);float g=clamp((vO.x+vO.y)*.36+.5,0.,1.);vec3 T=g<.45?mix(vec3(.93,.30,1.),vec3(.58,.20,1.),g/.45):mix(vec3(.58,.20,1.),vec3(.36,.36,1.),(g-.45)/.55);
 float side=1.-smoothstep(.5,.9,abs(normalize(vN).z)),l=.42+.55*max(dot(N,normalize(vec3(-.4,.7,.8))),0.)+.4*max(dot(N,uPtr),0.);float e=min(vD.y,vD.w);
 vec3 c=T*l*.92+env(reflect(V,N))*.22+side*(mix(T,vec3(1.),.5)*.55*exp(-e*16.)-T*.28);if(uGlow>.5)c*=.34;gl_FragColor=vec4(c*uA,uA);}`;
  const RING = HEAD + `uniform float uT,uA,uGlow;varying vec3 vW,vN,vO;varying vec4 vD;void main(){float a=atan(vO.z,vO.x);float s=pow(.5+.5*sin(a-uT*.7),9.)+.5*pow(.5+.5*sin(a*1.-uT*.35+2.6),14.);vec3 c=mix(vec3(.42,.2,1.),vec3(.86,.6,1.),s)*(.34+1.7*s);gl_FragColor=vec4(c*uA*(uGlow>.5?.9:1.),uA*.4);}`;
  const DOTV = HEAD + 'attribute vec4 p;uniform mat4 uP;uniform float uT,uPx,uY;varying float vA;varying float vH;void main(){vec3 w=p.xyz;w.x+=sin(uT*.11+p.w*40.)*.35;w.y+=mod(uT*(.03+p.w*.05)+p.w*13.,1.)*1.6-.8+uY;vA=.35+.65*pow(.5+.5*sin(uT*(.5+p.w*1.7)+p.w*50.),2.);vH=p.w;gl_Position=uP*vec4(w,1.);gl_PointSize=uPx*(.7+p.w*p.w*2.6)/gl_Position.w*8.;}';
  const DOTF = HEAD + 'varying float vA,vH;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*5.)*vA;vec3 c=vH>.93?vec3(1.,.72,.4):mix(vec3(.62,.42,1.),vec3(.8,.92,1.),fract(vH*7.));gl_FragColor=vec4(c*a,0.);}';
  const QV = HEAD + 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const SKY = HEAD + NOISE + `varying vec2 u;uniform vec2 uR;uniform float uT,uHero;uniform vec3 uPtr;void main(){vec2 q=(u-.5)*vec2(uR.x/uR.y,1.);float t=uT*.02;
 vec2 w=vec2(fb(q*1.6+t),fb(q*1.6-t+9.));float n=fb(q*2.1+w*1.5+vec2(t,-t*.6));float m=smoothstep(.42,.95,n);
 vec3 c=vec3(.026,.022,.058);c+=vec3(.20,.07,.46)*m*.8*(.5+.5*smoothstep(-.4,.7,q.x+q.y*.6));c+=vec3(.03,.13,.33)*smoothstep(.5,.95,fb(q*1.7+w+31.))*.7;
 vec2 o1=vec2(.52+.10*sin(t*5.),.06+.08*cos(t*4.)),o2=vec2(-.62+.07*cos(t*3.6),.34);c+=vec3(.26,.08,.62)*exp(-dot(q-o1,q-o1)*4.6)*.62;c+=vec3(.05,.12,.42)*exp(-dot(q-o2,q-o2)*6.)*.45;c+=vec3(.16,.08,.34)*exp(-dot(q-uPtr.xy*.55,q-uPtr.xy*.55)*9.)*.5;
 vec2 pc=q-vec2(.05,-2.52-.42*(1.-uHero)-.085*smoothstep(1.05,.75,uR.x/uR.y));float r=length(pc)-2.13;float top=exp(-pow(pc.x*1.05,2.));float land=smoothstep(.004,-.02,r);
 c=mix(c,vec3(.018,.012,.045)+vec3(.12,.05,.3)*exp(r*9.)*top*(.6+.6*fb(pc*9.)),land*uHero);c+=(vec3(.46,.24,1.)*exp(-abs(r)*16.)*.75+vec3(.8,.72,1.)*exp(-abs(r)*130.)*.8)*top*uHero;
 c*=1.-.35*dot(q*vec2(.55,1.),q*vec2(.55,1.));gl_FragColor=vec4(c,1.);}`;
  const COPY = HEAD + NOISE + 'varying vec2 u;uniform sampler2D uS;uniform float uK,uT;void main(){vec3 c=texture2D(uS,u).rgb*uK;c+=(h1(u*913.+fract(uT))-.5)/210.;gl_FragColor=vec4(c,1.);}';
  const BLUR = HEAD + 'varying vec2 u;uniform sampler2D uS;uniform vec2 uD;void main(){vec3 c=texture2D(uS,u).rgb*.196;c+=(texture2D(uS,u+uD*1.41).rgb+texture2D(uS,u-uD*1.41).rgb)*.297;c+=(texture2D(uS,u+uD*3.29).rgb+texture2D(uS,u-uD*3.29).rgb)*.094;c+=(texture2D(uS,u+uD*5.2).rgb+texture2D(uS,u-uD*5.2).rgb)*.011;gl_FragColor=vec4(c,1.);}';

  let g, cv, W = 0, H = 0, dpr = 1, prog = {}, buf = {}, tex = {}, glow = true, dead = false, slow = 0, last = 0, clock = 0, ptr = [0, 0], aim = [0, 0];
  function program(v, f, attrs) {
    const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); g.attachShader(p, o); }
    attrs.forEach((a, i) => g.bindAttribLocation(p, i, a)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return { p, u };
  }
  const upload = a => { const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(a), g.STATIC_DRAW); return { b, n: a.length / 10 }; };
  const target = (w, h) => { const t = g.createTexture(), f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  function build() {
    prog = { glass: program(VS, GLASS, ['p', 'n', 'd']), solid: program(VS, SOLID, ['p', 'n', 'd']), ring: program(VS, RING, ['p', 'n', 'd']), dots: program(DOTV, DOTF, ['p']), sky: program(QV, SKY, ['p']), copy: program(QV, COPY, ['p']), blur: program(QV, BLUR, ['p']) };
    buf = { shards: [0, 1, 2, 3, 4, 5].map(i => upload(shard(i))), mark: upload(mark()), ring: upload(ring(2.02, .0065)), gems: [3, 8, 21].map(s => upload(gem(s))) };
    const r = rnd(77), D = []; for (let i = 0; i < 240; i++) D.push((r() - .5) * 15, (r() - .5) * 8, -5 + r() * 7, r()); buf.dots = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf.dots); g.bufferData(g.ARRAY_BUFFER, new Float32Array(D), g.STATIC_DRAW);
    buf.quad = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf.quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); W = 0;
  }
  function init(canvas) {
    cv = canvas; g = cv.getContext('webgl', { alpha: false, antialias: true, depth: true, powerPreference: 'high-performance' }); if (!g) return false;
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; }); cv.addEventListener('webglcontextrestored', () => { build(); dead = false; });
    dpr = Math.min(devicePixelRatio || 1, matchMedia('(pointer:coarse)').matches ? 1.5 : 1.6); build(); return true;
  }
  function fit() {
    const w = cv.clientWidth, h = cv.clientHeight, a = Math.round(w * dpr), b = Math.round(h * dpr); if (!a || !b || a === W && b === H) return !!W; W = cv.width = a; H = cv.height = b;
    for (const k in tex) { g.deleteTexture(tex[k].t); g.deleteFramebuffer(tex[k].f); } const q = 4 * Math.max(1, dpr / 1.2); tex = { sky: target(Math.ceil(w / 3), Math.ceil(h / 3)), a: target(Math.ceil(a / q), Math.ceil(b / q)), b: target(Math.ceil(a / q), Math.ceil(b / q)) }; return true;
  }

  const FOV = 34 * Math.PI / 180, DIST = 9, TAN = Math.tan(FOV / 2);
  const lens = () => { const f = 1 / TAN, a = W / H, n = .1, z = 60; return new Float32Array([f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, -DIST * (z + n) / (n - z) + 2 * z * n / (n - z), DIST]); };
  // Places on the page become places in the scene, on the plane z = 0
  const place = (x, y) => [(x / cv.clientWidth * 2 - 1) * TAN * DIST * W / H, (1 - y / cv.clientHeight * 2) * TAN * DIST, 0], span = px => px / cv.clientHeight * 2 * TAN * DIST;
  const bindMesh = (m, p) => { g.useProgram(p.p); g.bindBuffer(g.ARRAY_BUFFER, m.b); for (let i = 0; i < 3; i++) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, [3, 3, 4][i], g.FLOAT, false, 40, [0, 12, 24][i]); } };
  const quad = p => { g.useProgram(p.p); g.disableVertexAttribArray(1); g.disableVertexAttribArray(2); g.enableVertexAttribArray(0); g.bindBuffer(g.ARRAY_BUFFER, buf.quad); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); };

  /* s: { at: {x, y, size}, slots: [{x, y, size, lit}], split, solid, hero, fly, still } in page pixels */
  function draw(s, now) {
    if (dead || !g || !fit()) return; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (!s.still) clock += dt; const T = clock + 4;
    aim[0] += (ptr[0] - aim[0]) * .06; aim[1] += (ptr[1] - aim[1]) * .06; const light = unit([aim[0] * 1.1, -aim[1] * .9 + .1, 1]), P = lens(), fly = s.fly || 0, f3 = fly ** 3;
    const mid = mix3(place(s.at.x, s.at.y), [0, 0, 0], ease(cl(fly * 1.5))), S = span(s.at.size) / 3.5 * (1 + f3 * 11), calm1 = 1 - ease(cl(fly * 1.6));
    const base = qm(qa(0, 1, 0, (-.42 + Math.sin(T * .33) * .16 + aim[0] * .5) * calm1), qm(qa(1, 0, 0, (.12 + Math.sin(T * .27) * .07 + aim[1] * .32) * calm1), qa(0, 0, 1, (Math.sin(T * .21) * .05 + s.split * .9) * calm1)));
    const list = buf.shards.map((m, i) => {
      const a = i * Math.PI / 3, t = ease(cl(s.split * 1.55 - i * .11)), home = turn(base, [Math.cos(a) * 1.42 * S, Math.sin(a) * 1.42 * S, 0]).map((v, k) => v + mid[k]), q0 = qm(base, qa(0, 0, 1, a - Math.PI / 2)), to = s.slots[i]; if (!to || !t) return { m, i, p: home, q: q0, s: S, lit: 0, a: 1 };
      const e = place(to.x, to.y), w = Math.sin(t * Math.PI), q1 = qm(qm(qa(0, 0, 1, -.95 + aim[0] * .1), qa(1, 0, 0, T * .5 + i * 1.1)), qa(0, 1, 0, .35 + aim[0] * .4)), p = mix3(home, e, t); p[0] += Math.cos(a) * w * .5; p[1] += Math.sin(a) * w * .4 + Math.sin(T * .8 + i) * .02 * t; p[2] += w * 1.4;
      return { m, i, p, q: slerp(q0, q1, t), s: mix(S, span(to.size) / 1.95, t), lit: (to.lit || 0) * t, a: mix(1, to.a ?? 1, t) };
    });
    const gems = s.solid > .01 ? [[-1.05, .92, .3, .13], [1.32, .72, -.4, .16], [1.22, -.62, .5, .19], [-1.24, -.72, .4, .2], [-.72, -1.14, .8, .1], [.72, -1.2, -.5, .12], [.55, 1.28, -.8, .09]].map(([x, y, z, k], i) => ({ m: buf.gems[i % 3], i: i % 6, p: turn(qa(0, 1, 0, aim[0] * .16), [x * 2 * S * (1 + (1 - s.solid) * .8), y * 1.7 * S + Math.sin(T * .5 + i * 2) * .05, z * S]).map((v, j) => v + mid[j]), q: qm(qa(.6, .8, 0, T * (.16 + i * .03) + i), qa(0, 0, 1, i)), s: k * 1.15 * S, lit: .2, a: s.solid * calm1 })) : [];

    const scene = glowPass => {
      const eye = [0, 0, DIST], set = (p, o) => { g.uniformMatrix4fv(p.u.uP, false, P); g.uniformMatrix4fv(p.u.uM, false, matrix(o.p, o.q, o.s)); if (p.u.uEye) g.uniform3fv(p.u.uEye, eye); if (p.u.uPtr) g.uniform3fv(p.u.uPtr, light); if (p.u.uGlow) g.uniform1f(p.u.uGlow, glowPass ? 1 : 0); if (p.u.uT) g.uniform1f(p.u.uT, T); if (p.u.uA) g.uniform1f(p.u.uA, o.a ?? 1); };
      g.enable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.enable(g.CULL_FACE); g.cullFace(g.BACK); g.depthMask(true);
      const mk = s.solid * cl(1 - fly * 2.2); if (mk > .02) { bindMesh(buf.mark, prog.solid); set(prog.solid, { p: turn(base, [.03 * S, 0, .05 * S]).map((v, k) => v + mid[k]), q: qm(base, qa(0, 1, 0, Math.sin(T * .5) * .16)), s: S * .86 * ease(mk), a: 1 }); g.drawArrays(g.TRIANGLES, 0, buf.mark.n); }
      g.depthMask(false); const all = [...gems, ...list].sort((a, b) => a.p[2] - b.p[2]);
      for (const o of all) { if (o.a < .02) continue; bindMesh(o.m, prog.glass); set(prog.glass, o); g.uniform1f(prog.glass.u.uHue, [.62, .8, .98, .5, .12, .3][o.i]); g.uniform1f(prog.glass.u.uLit, o.lit); g.cullFace(g.FRONT); g.drawArrays(g.TRIANGLES, 0, o.m.n); g.cullFace(g.BACK); g.drawArrays(g.TRIANGLES, 0, o.m.n); }
      g.disable(g.CULL_FACE); g.blendFunc(g.ONE, g.ONE); if (s.solid > .02) { bindMesh(buf.ring, prog.ring); for (const [k, tx, tz] of [[1, .22, .2], [1.06, -.2, -.3]]) { set(prog.ring, { p: mid, q: qm(qa(0, 0, 1, tz + aim[0] * .08), qa(1, 0, 0, tx + aim[1] * .12)), s: S * k * (1 + (1 - s.solid) * .6), a: s.solid * calm1 * (k > 1 ? .3 : 1) }); g.drawArrays(g.TRIANGLES, 0, buf.ring.n); } }
      if (!glowPass) { g.useProgram(prog.dots.p); g.disableVertexAttribArray(1); g.disableVertexAttribArray(2); g.bindBuffer(g.ARRAY_BUFFER, buf.dots); g.vertexAttribPointer(0, 4, g.FLOAT, false, 0, 0); g.uniformMatrix4fv(prog.dots.u.uP, false, P); g.uniform1f(prog.dots.u.uT, T); g.uniform1f(prog.dots.u.uPx, dpr * 1.7); g.uniform1f(prog.dots.u.uY, s.drift || 0); g.drawArrays(g.POINTS, 0, 240); }
      g.disable(g.DEPTH_TEST); g.disable(g.BLEND); g.depthMask(true);
    };
    g.bindFramebuffer(g.FRAMEBUFFER, tex.sky.f); g.viewport(0, 0, tex.sky.w, tex.sky.h); g.disable(g.BLEND); g.disable(g.DEPTH_TEST); quad(prog.sky); g.uniform2f(prog.sky.u.uR, W, H); g.uniform1f(prog.sky.u.uT, T); g.uniform1f(prog.sky.u.uHero, s.hero); g.uniform3fv(prog.sky.u.uPtr, light); g.drawArrays(g.TRIANGLES, 0, 3);
    if (glow) {
      g.bindFramebuffer(g.FRAMEBUFFER, tex.a.f); g.viewport(0, 0, tex.a.w, tex.a.h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); scene(true);
      for (let i = 0; i < 2; i++) for (const [a, b, x, y] of [[tex.a, tex.b, 1, 0], [tex.b, tex.a, 0, 1]]) { g.bindFramebuffer(g.FRAMEBUFFER, b.f); quad(prog.blur); g.bindTexture(g.TEXTURE_2D, a.t); g.uniform2f(prog.blur.u.uD, x * (1 + i * 1.7) / a.w, y * (1 + i * 1.7) / a.h); g.drawArrays(g.TRIANGLES, 0, 3); }
    }
    const lay = (t, k, add) => { if (add) { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); } quad(prog.copy); g.bindTexture(g.TEXTURE_2D, t); g.uniform1f(prog.copy.u.uK, k); g.uniform1f(prog.copy.u.uT, T); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.BLEND); };
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.clear(g.DEPTH_BUFFER_BIT); lay(tex.sky.t, 1); scene(false); if (glow) lay(tex.a.t, .95, true);
    // Slower devices get a lighter picture instead of a slow page
    if (dt > .026) slow++; else slow = Math.max(0, slow - .5); if (slow > 24) { slow = 0; if (dpr > 1) dpr = 1; else if (glow) glow = false; else if (dpr > .7) dpr = .7; }
  }
  return { init, draw, point: (x, y) => { ptr = [x, y]; }, get ok() { return !!g && !dead; } };
})();
