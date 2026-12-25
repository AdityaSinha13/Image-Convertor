'use strict';
/* One page, two experiences. This file decides which one is showing, and loads only what that one needs.
   Addresses use a hash (#/app/3d) so that refresh and direct links work on any static host and from a folder. */

const PATHS = {
  dashboard: '', convert: 'image-studio/convert', edit: 'image-studio/edit', compress: 'image-studio/compress', resize: 'image-studio/resize', background: 'image-studio/background', colour: 'image-studio/colour', metadata: 'image-studio/metadata', utilities: 'image-studio/utilities',
  design: 'creative/design', templates: 'creative/templates', ecommerce: 'creative/ecommerce', colourlab: 'creative/colour-lab',
  'ai-cut': 'ai/background', 'ai-select': 'ai/select', 'ai-upscale': 'ai/upscale', 'ai-enhance': 'ai/enhance',
  '3d': '3d', mockups: '3d/mockups', workflows: 'automation/workflows', workspace: 'automation/workspace', presets: 'automation/presets',
  projects: 'projects', assets: 'projects/assets', library: 'projects/library', storage: 'projects/storage', performance: 'performance', 'app-settings': 'settings',
};
const FRONT = { 'image-studio': 'convert', creative: 'design', ai: 'ai-cut', automation: 'workflows' };   // a workspace address opens its main tool
const pathOf = id => '#/app' + (PATHS[id] ? '/' + PATHS[id] : '');
// The tool an address points at, or null for the home page. Addresses from older versions (#edit) still work.
function idOf(hash) {
  const p = decodeURIComponent(hash.replace(/^#/, '')).replace(/\/+$/, '');
  if (p === '/app') return 'dashboard';
  if (p.startsWith('/app/')) { const q = p.slice(5); return FRONT[q] || Object.keys(PATHS).find(k => PATHS[k] === q) || 'dashboard'; }
  return p && p in PATHS ? p : null;
}

const html = document.documentElement, inApp = () => html.classList.contains('app');
const FILES = {
  home: ['vendor/gsap.js', 'js/crystal.js', 'js/site.js'],
  demos: ['js/samples.js', 'js/demos.js'],
  app: ['../vendor/dexie', 'database/schema', 'database/db', 'database/repositories/blobs', 'database/repositories/projects', 'database/repositories/assets', 'database/repositories/library', 'database/repositories/settings', 'database/repositories/tasks', 'database/repositories/workspace', 'database/migrations', 'database/backup/export', 'database/backup/import', 'database/backup/recovery',
    'engine/memory', 'engine/scheduler', 'engine/gpu', 'engine/image-worker', 'engine/processor',
    'codecs', 'metadata', 'edits', 'components', 'queue', 'editor', 'tools', 'utilities', 'projects', 'ai', 'design', 'scene', 'webm', 'studio3d', 'flow', 'extras', 'app', 'storage', 'palette', 'start'].map(n => n.startsWith('../') ? n.slice(3) + '.js' : `js/${n}.js`),
};
const loads = {};
const loadFile = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.append(s); });
const loadPart = part => loads[part] ??= Promise.all(FILES[part].map(loadFile)).catch(e => { delete loads[part]; throw e; });

let homeY = 0, first = true;
async function visit(hash, { push = false, keep = false } = {}) {
  const id = idOf(hash), was = inApp();
  if (push) { try { history.pushState(null, '', hash || '#/'); } catch { /* the address stays as it is */ } }
  if (id) {
    if (!was) { homeY = scrollY; html.classList.add('app'); emit('home', false); }
    if (typeof route !== 'function') { $('title').textContent = 'Opening'; $('main').replaceChildren(h('div.boot', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'))); }
    try { await loadPart('app'); } catch { $('main').replaceChildren(h('p.empty', null, 'Part of the app did not load. Check that the js folder is beside index.html, then reload.')); return; }
    if (inApp()) route(id);
  } else {
    if (was) { html.classList.remove('app'); document.title = HOME_TITLE; if (typeof parkApp === 'function') parkApp(); scrollTo(0, keep ? homeY : 0); }
    try { await loadPart('home'); } catch { html.classList.add('still'); }   // the page still reads well without its motion
    if (was) emit('home', true);
    const a = /^#[a-z][\w-]*$/.test(hash) && $(hash.slice(1)); if (a) { if (typeof beforeJump === 'function') beforeJump(a.id); a.scrollIntoView({ behavior: first || was || calm() ? 'auto' : 'smooth' }); a.focus?.({ preventScroll: true }); } else if (push && !was) scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
  }
  first = false;
}
const HOME_TITLE = document.title;
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="#"]'); if (!a || a.classList.contains('skip') || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault(); const to = a.getAttribute('href');
  if ('fly' in a.dataset && !inApp() && typeof flyIn === 'function') flyIn(() => visit(to, { push: true })); else visit(to, { push: true });
});
let lastHash = location.hash;
const moved = () => { if (location.hash === lastHash && !first) return; lastHash = location.hash; visit(location.hash, { keep: true }); };
addEventListener('popstate', () => { lastHash = null; moved(); }); addEventListener('hashchange', moved);

/* ---------- Theme button, shared by both ---------- */
const paintTheme = () => { const d = isDark(), t = `Switch to ${d ? 'light' : 'dark'} theme`; for (const b of document.querySelectorAll('.themer')) { fill(b, icon(d ? 'moon' : 'sun')); b.dataset.tip = t; b.setAttribute('aria-label', t); } };
document.querySelectorAll('.themer').forEach(b => { b.onclick = () => setting('theme', isDark() ? 'light' : 'dark'); });
on('settings', paintTheme); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', paintTheme); new MutationObserver(paintTheme).observe(html, { attributes: true, attributeFilter: ['data-theme'] }); paintTheme();

/* ---------- Command centre: Ctrl K works on the home page too ---------- */
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); } });
async function openSearch(text = '') { try { await loadPart('app'); finder(text); } catch { /* the app could not load; opening it explains why */ } }

// Files dropped before the app has loaded still end up in it
addEventListener('dragover', e => { if (typeof route !== 'function') e.preventDefault(); });
addEventListener('drop', async e => { if (typeof route === 'function' || !e.dataTransfer?.files.length) return; e.preventDefault(); const f = [...e.dataTransfer.files]; await loadPart('app'); receive(f); });

visit(location.hash);
// Once the home page is quiet, fetch the app in the background so that Launch feels instant
if (!inApp() && !navigator.connection?.saveData) addEventListener('load', () => setTimeout(() => loadPart('app').catch(() => {}), 2500));
