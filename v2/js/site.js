'use strict';
/* The home page: scroll and pointer motion, the six shards, and the way into the app. */

gsap.registerPlugin(ScrollTrigger);
const home = $('home'), q1 = (s, r = home) => r.querySelector(s), qs = (s, r = home) => [...r.querySelectorAll(s)];
const wideMouse = matchMedia('(min-width:941px) and (hover:hover)');

/* ---------- The crystal follows real places on the page ---------- */
let glOn = false, flyAt = 0, solidIn = 1, raf = 0;
try { glOn = Crystal.init($('gl')); } catch (e) { glOn = false; }
html.classList.toggle('nogl', !glOn);
const zone = { hero: q1('.hero'), six: q1('.six'), final: q1('.final') }, spots = { hero: q1('.hero .cslot'), final: q1('.final .cslot') }, slots = qs('.slot'), cards = qs('.shard');
const mid = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 }), cl01 = v => Math.min(1, Math.max(0, v));
function frame1(now) {
  raf = 0; if (inApp()) return; const vh = innerHeight, six = zone.six.getBoundingClientRect(), fin = zone.final.getBoundingClientRect(), upper = six.bottom > 0, lower = fin.top < vh && fin.bottom > 0;
  if (glOn && !document.hidden && (upper || lower)) {
    if (upper) {
      const r = spots.hero.getBoundingClientRect(), split = cl01((vh * .92 - six.top) / (vh * .7));
      Crystal.draw({ at: { ...mid(r), size: r.width }, split, solid: cl01(1 - split * 2.4) * solidIn, hero: 1 - cl01(split * 1.4), fly: flyAt, still: calm(), drift: -scrollY / vh * .25, slots: slots.map((s, i) => { const b = s.getBoundingClientRect(); return { ...mid(b), size: Math.min(b.height, b.width * 1.3), lit: cards[i].classList.contains('on') ? 1 : cards[i].matches(':hover') ? .8 : .28 }; }) }, now);
    } else { const r = spots.final.getBoundingClientRect(), v = cl01((vh - fin.top) / (vh * .8)); Crystal.draw({ at: { ...mid(r), size: r.width * (.7 + .3 * v) }, split: 0, solid: v, hero: v, fly: flyAt, still: calm(), slots: [] }, now); }
  }
  if (!calm() || flyAt) raf = requestAnimationFrame(frame1);
}
const wake = () => { if (!raf && !inApp()) raf = requestAnimationFrame(frame1); };
addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake); document.addEventListener('visibilitychange', wake);
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { Crystal.point(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); wake(); } }, { passive: true });

/* ---------- Into the app: through the glass ---------- */
let flying = false;
function flyIn(then) {
  if (flying) return; flying = true; const near = Object.values(spots).some(s => { const r = s.getBoundingClientRect(); return r.bottom > 80 && r.top < innerHeight * .8; });
  if (calm()) { flying = false; return then(); }
  const go = async () => { await then(); scrollTo(0, 0); gsap.to('#flash', { opacity: 0, duration: .5, ease: 'power2.out' }); gsap.set('#hmain, .hnav, .foot', { clearProps: 'opacity' }); flyAt = 0; flying = false; };
  const t = gsap.timeline({ onComplete: go }), o = { v: 0 }; loadPart('app').catch(() => {});
  if (near && glOn) t.to('#hmain, .hnav', { opacity: 0, duration: .3 }, 0).to(o, { v: 1, duration: 1.05, ease: 'power2.in', onUpdate: () => { flyAt = o.v; wake(); } }, 0).to('#flash', { opacity: 1, duration: .3, ease: 'power2.in' }, .78); else t.to('#flash', { opacity: 1, duration: .28, ease: 'power2.in' });
}

/* ---------- Navigation bar ---------- */
const bar = q1('.hnav'), burger = $('hburger'), setMenu = o => { bar.classList.toggle('open', o); burger.setAttribute('aria-expanded', String(o)); burger.setAttribute('aria-label', o ? 'Close menu' : 'Menu'); };
qs('#hmenu a').forEach((a, i) => a.style.setProperty('--n', i)); burger.onclick = () => setMenu(!bar.classList.contains('open')); $('hmenu').addEventListener('click', () => setMenu(false));
addEventListener('keydown', e => { if (e.key === 'Escape' && bar.classList.contains('open')) { setMenu(false); burger.focus(); } }); document.addEventListener('pointerdown', e => { if (!bar.contains(e.target)) setMenu(false); });
const sections = qs('#hmain > section'), spy = { top: '#top', features: '#features', showcase: '#features', about: '#about', uses: '#about', tools: '#tools', start: '' };
const look = () => { if (inApp()) return; bar.classList.toggle('stuck', scrollY > 30); const at = sections.findLast(s => s.getBoundingClientRect().top < 90) || sections[0]; bar.classList.toggle('night', at.classList.contains('night')); let to = spy[at.id]; if (at.id === 'features' && cards[2].classList.contains('on')) to = '#studio-ai'; if (at.id === 'features' && cards[3].classList.contains('on')) to = '#studio-3d'; for (const a of qs('#hmenu a')) a.getAttribute('href') === to ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); };
addEventListener('scroll', look, { passive: true });

/* ---------- Six shards ---------- */
function openShard(i) { cards.forEach((c, n) => { c.classList.toggle('on', n === i); q1('button', c).setAttribute('aria-expanded', String(n === i)); }); look(); wake(); if (i === 3) spin.load(); }
cards.forEach((c, i) => { q1('h3 button', c).onclick = () => openShard(i); let t; c.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && wideMouse.matches) t = setTimeout(() => openShard(i), 140); }); c.addEventListener('pointerleave', () => clearTimeout(t)); });
// A link to a workspace opens its panel first, without motion, so that the page scrolls to the right place
function beforeJump(id) { const i = cards.findIndex(c => c.id === id); if (i < 0) return; const box = q1('.shards'); box.classList.add('snap'); openShard(i); box.offsetHeight; requestAnimationFrame(() => box.classList.remove('snap')); }

for (const w of qs('.wipe')) q1('input', w).addEventListener('input', e => w.style.setProperty('--x', e.target.value + '%'));
const follow = (el, fn) => el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); fn((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); });
const stack = q1('.stack'); follow(stack, (x, y) => { stack.style.setProperty('--rx', (x - .5) * 30); stack.style.setProperty('--ry', (.5 - y) * 22); stack.style.setProperty('--spread', 1.35); }); stack.addEventListener('pointerleave', () => ['--rx', '--ry', '--spread'].forEach(p => stack.style.removeProperty(p)));
const torch = q1('.torch'); follow(torch, (x, y) => { torch.style.setProperty('--mx', x * 100 + '%'); torch.style.setProperty('--my', y * 100 + '%'); });
const spin = {   // a turntable of 24 frames rendered in the 3D Studio
  at: 0, load() { if (this.img) return; this.img = new Image(); this.img.src = 'img/knot.webp'; this.img.onload = () => { this.draw(); if (!calm()) gsap.to(this, { at: 24, duration: 2.4, ease: 'power2.inOut', onUpdate: () => this.draw() }); }; },
  draw() { const x = this.cx ||= q1('.spin3 canvas').getContext('2d'), f = (Math.round(this.at) % 24 + 24) % 24; x.drawImage(this.img, f % 6 * 400, Math.floor(f / 6) * 400, 400, 400, 0, 0, 400, 400); },
};
{ const s = q1('.spin3'); let x0 = null, a0 = 0; s.addEventListener('pointerdown', e => { x0 = e.clientX; a0 = spin.at; gsap.killTweensOf(spin); s.setPointerCapture(e.pointerId); }); s.addEventListener('pointermove', e => { if (x0 != null && spin.img?.complete) { spin.at = a0 + (e.clientX - x0) / 18; spin.draw(); } }); for (const n of ['pointerup', 'pointercancel']) s.addEventListener(n, () => { x0 = null; }); }
{ const b = qs('.chainkeys button'), pic = q1('.chainpic'); b.forEach((k, i) => { k.onclick = () => { b.forEach(o => o.setAttribute('aria-pressed', String(o === k))); const n = new Image(560, 560); n.alt = ''; n.src = `img/flow-${i}.webp`; n.onload = () => { pic.append(n); if (calm()) while (pic.children.length > 1) pic.firstChild.remove(); else gsap.fromTo(n, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: .6, ease: 'power3.inOut', onStart: () => { while (pic.children.length > 2) pic.firstChild.remove(); }, onComplete: () => { while (pic.children.length > 1 && pic.lastChild === n) pic.firstChild.remove(); } }); }; }; }); }
for (const b of qs('[data-sample]')) b.onclick = async () => { b.disabled = true; try { await loadPart('app'); await loadPart('demos'); await openExample(b.dataset.sample); } catch { toast('That example could not be opened. Check that all the app’s files are in place.'); } b.disabled = false; };

/* ---------- Live tools start when they come into view ---------- */
let bench = null; const tabs = qs('.btabs button');
async function openDemo(id) {
  tabs.forEach(t => { const o = t.dataset.d === id; t.setAttribute('aria-selected', String(o)); t.tabIndex = o ? 0 : -1; if (o) $('bench').setAttribute('aria-labelledby', t.id); });
  try { await loadPart('app'); await loadPart('demos'); } catch { q1('.bview').replaceChildren(h('p.empty', null, 'The live tools did not load. Check that the js folder is beside index.html.')); return; } bench = id; startDemo(id, q1('.bview'), q1('.bctl'));
}
tabs.forEach((t, i) => { t.onclick = () => openDemo(t.dataset.d); t.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); n.click(); } }); });
const benchSeen = new IntersectionObserver(l => { if (inApp()) return; const v = l[l.length - 1].isIntersecting; if (v && !bench) openDemo('edit'); if (typeof pauseDemo === 'function') pauseDemo(!v); }, { rootMargin: '160px' }); benchSeen.observe($('bench'));

/* ---------- Tool filter ---------- */
$('tq').addEventListener('input', () => { const t = $('tq').value.trim().toLowerCase(); let n = 0; for (const s of qs('.tgrid section')) { let k = 0; for (const li of qs('li', s)) { const v = !t || li.textContent.toLowerCase().includes(t) || q1('h3', s).textContent.toLowerCase().includes(t); li.hidden = !v; k += v; } s.hidden = !k; n += k; } $('tnone').hidden = n > 0; });

/* ---------- Footer answers ---------- */
const pr = (...k) => h('div.prose', null, k), li = l => h('ul', null, l.map(t => h('li', null, t)));
const ASK = {
  keys: () => ['Keyboard shortcuts', keyList()],
  privacy: () => ['Privacy', pr(h('p', null, 'PixelVolt works on your device. It has no upload step, no account and no analytics, and it never sends your images or their names anywhere.'), h('p', null, 'The AI models, 3D engine, fonts and converters are part of the app, so it asks nothing of other companies while you use it.'), h('p', null, 'Projects, assets, settings and library items are saved in this browser, and so are the images open in your workspace, so they are still there next time. You can turn that off or erase them under Storage. Clearing browser data removes everything, so make a backup now and then.'), h('p', null, 'If this copy is on a website, its host can see ordinary page visits, but not your images.'))],
  docs: () => ['Documentation', pr(h('h3', null, 'Start'), h('p', null, 'Open the app, then drop in images, paste them, or choose a folder. They are ready in every tool.'), h('h3', null, 'Find anything'), h('p', null, 'Press Ctrl K, or Command K on a Mac, and type what you want to do, such as “compress image” or “create 3D text”.'), h('h3', null, 'Keep your work'), h('p', null, 'Designs and 3D scenes save themselves. Under Storage, one button makes a backup of everything, and another brings it back.'), h('h3', null, 'Make it faster'), h('p', null, 'Performance shows what is running, how long it took on your device, and settings for how many images are worked on at once.'), h('h3', null, 'Good to know'), li(['Fast cut-outs can lose parts of dark or busy photos. Better takes longer to load and keeps more.', 'The 3D Studio and the design canvas work on a phone, but a larger screen and a mouse are far more comfortable.', 'Animated GIF and WebP files open as their first frame.', 'Colour is sRGB. There is no CMYK.']), h('p.hint', null, 'The full guide, limits and test report come with the project, in README.md and the docs folder.'))],
  licences: () => ['Libraries and licences', pr(li(['three.js, onnxruntime-web, utif2, pako, upng-js, gifenc: MIT', 'U²-Netp, MobileSAM, jSquash AVIF and WebP: Apache-2.0', 'Silueta, from rembg: MIT', 'Real-ESRGAN: BSD-3-Clause', 'heic-to with libheif: LGPL-3.0', 'GSAP: standard no-charge licence', 'Dexie: Apache-2.0', 'Lucide icons: ISC', 'Archivo and Geist: SIL Open Font License. Helvetiker: MgOpen']), h('p.hint', null, 'Full texts are in vendor/LICENSES.txt. The LGPL and GSAP licences have conditions if you sell or redistribute the app.'))],
  version: () => ['Version 2.0', pr(h('p', null, 'A new storage system and a faster engine. Projects, settings and library items from earlier versions move over by themselves.'), li(['Images are read, edited and saved in the background, several at a time', 'Assets: keep files with folders, tags, favourites and duplicate search', 'Storage: backups, restore, space used and clean-up', 'Your open images and lists come back after you close the browser', 'Performance: what is running and how long it really took', 'Quality levels for the 3D view', 'Works offline once opened from a website']))],
};
for (const b of qs('[data-ask]')) b.onclick = async () => { try { await loadPart('app'); const [t, body] = ASK[b.dataset.ask](); dialog(t, body, [], 'narrow'); } catch { toast('That could not be opened. Reload the page and try again.'); } };

/* ---------- Motion. Everything below is skipped when reduced motion is on ---------- */
const mm = gsap.matchMedia();
mm.add('(prefers-reduced-motion:no-preference)', () => {
  // Arrival: the mark lands, the headline rises line by line, the glass lights up
  const o = { v: 0 };
  gsap.timeline({ defaults: { ease: 'power4.out' } }).from('.hnav .vm', { scale: 0, rotation: -40, duration: .8, ease: 'back.out(2)' }, .05).from('.hnav .wm', { clipPath: 'inset(0 100% 0 0)', duration: .7 }, .25).from('#hmenu > a, .hright > *', { opacity: 0, y: -8, duration: .5, stagger: .035, clearProps: 'all' }, .35)
    .from('.hero .ln > *', { yPercent: 108, duration: 1.05, stagger: .11 }, .2).from('.lede, .ctas, .fact', { opacity: 0, y: 18, duration: .8, stagger: .09, clearProps: 'all' }, .62).to(o, { v: 1, duration: 1.5, ease: 'expo.out', onUpdate: () => { solidIn = o.v; } }, .1);
  gsap.to('.hero .wrap', { yPercent: -14, opacity: .15, ease: 'none', scrollTrigger: { trigger: '.hero', start: '30% top', end: 'bottom top', scrub: true } });
  // Headlines wipe in; supporting text stays put
  for (const e of qs('.shead h2, .uses h2, .final h2 > *')) gsap.from(e, { clipPath: 'inset(0 0 100% 0)', y: 34, duration: .95, ease: 'power4.out', clearProps: 'all', scrollTrigger: { trigger: e, start: 'top 86%', once: true } });
  gsap.from('.bench', { rotateX: 9, y: 70, transformPerspective: 1500, transformOrigin: '50% 100%', ease: 'none', scrollTrigger: { trigger: '.bench', start: 'top bottom', end: 'top 45%', scrub: .6 } });
  ScrollTrigger.batch('.facts article', { start: 'top 88%', once: true, onEnter: l => gsap.fromTo(l, { opacity: 0, y: 46, scale: .97 }, { opacity: 1, y: 0, scale: 1, duration: .85, stagger: .08, ease: 'power3.out', clearProps: 'all' }) });
  gsap.fromTo('.f-3d img', { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: '.f-3d', scrub: true } });
  for (const b of qs('[data-count]')) { const n = +b.dataset.count, c = { v: 0 }; gsap.to(c, { v: n, duration: 1.2, ease: 'power2.out', onUpdate: () => { b.textContent = Math.round(c.v); }, scrollTrigger: { trigger: b, start: 'top 92%', once: true } }); }
  for (const s of qs('.tgrid section')) gsap.from(qs('li', s), { opacity: 0, x: -14, duration: .5, stagger: .035, ease: 'power2.out', clearProps: 'all', scrollTrigger: { trigger: s, start: 'top 90%', once: true } });
});
mm.add('(prefers-reduced-motion:no-preference) and (min-width:941px) and (hover:hover)', () => {
  // The use cases travel sideways while the page scrolls down
  const reel = q1('.reel'), far = () => Math.max(0, reel.scrollWidth - innerWidth);
  const tw = gsap.to(reel, { x: () => -far(), ease: 'none', scrollTrigger: { trigger: '.uses', pin: '.upin', start: 'top top', end: () => '+=' + far(), scrub: .5, invalidateOnRefresh: true, anticipatePin: 1 } });
  const reach = e => { const a = e.target.closest('a'); if (!a || !a.matches(':focus-visible')) return; reel.parentElement.scrollLeft = 0; const st = tw.scrollTrigger, k = cl01((a.parentElement.offsetLeft - innerWidth * .3) / far()); scrollTo(0, st.start + k * (st.end - st.start)); }; reel.addEventListener('focusin', reach);
  // Main buttons lean towards the pointer; pictures tilt
  const offs = [];
  for (const b of qs('.volt.big')) { const mv = e => { const r = b.getBoundingClientRect(); gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * .22, y: (e.clientY - r.top - r.height / 2) * .3, duration: .4 }); }, out = () => gsap.to(b, { x: 0, y: 0, duration: .7, ease: 'elastic.out(1,.45)' }); b.addEventListener('pointermove', mv); b.addEventListener('pointerleave', out); offs.push(() => { b.removeEventListener('pointermove', mv); b.removeEventListener('pointerleave', out); }); }
  for (const a of qs('.reel a')) { const mv = e => { const r = a.getBoundingClientRect(); gsap.to(a, { rotateY: ((e.clientX - r.left) / r.width - .5) * 9, rotateX: (.5 - (e.clientY - r.top) / r.height) * 7, transformPerspective: 900, duration: .4 }); }, out = () => gsap.to(a, { rotateX: 0, rotateY: 0, duration: .6 }); a.addEventListener('pointermove', mv); a.addEventListener('pointerleave', out); offs.push(() => { a.removeEventListener('pointermove', mv); a.removeEventListener('pointerleave', out); }); }
  return () => { offs.forEach(f => f()); reel.removeEventListener('focusin', reach); };
});
const swipe = () => q1('.uses').classList.toggle('swipe', !wideMouse.matches || calm()); swipe(); wideMouse.addEventListener('change', swipe);

/* ---------- Coming and going ---------- */
openShard(0); look(); wake();
on('home', here2 => { if (here2) { ScrollTrigger.getAll().forEach(t => t.enable(false)); requestAnimationFrame(() => { ScrollTrigger.refresh(); look(); wake(); }); } else { setMenu(false); if (typeof stopDemo === 'function') { stopDemo(); bench = null; } ScrollTrigger.getAll().forEach(t => t.disable(false)); } });
document.fonts?.ready.then(() => { if (!inApp()) ScrollTrigger.refresh(); });
