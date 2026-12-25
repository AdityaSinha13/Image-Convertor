'use strict';
/* Opens storage in the right order: database, then older work, then settings, then last time's workspace. */

const Startup = {
  ready: null, tab: 'main',
  go() { return this.ready ??= this.open().then(() => { emit('saved', ''); for (const k in KIT) emit('kit', k); this.workspace(); }); },
  async open() {
    await Store.open();
    if (Store.mem) toast('Storage is blocked or damaged here, so work is kept for this visit only. Open Storage for help.');
    else try {
      const before = await Store.get('meta', 'moved-1.0'), r = await Migration.run();
      if (r && !before?.done && r.done && r.projects) toast(`${many(r.projects, 'project')} moved to the new storage. The old copy is untouched.`);
      if (r && !r.done) toast('Some older projects could not be moved yet. The originals are safe, and PixelVolt will try again next time.');
    } catch (e) { toast(explain(e)); }
    await SettingsRepo.load().catch(() => {});
  },
  // Only one tab keeps the workspace, or two tabs would undo each other's changes
  async workspace() {
    try {
      let mine = true;
      if (navigator.locks) for (let i = 0; i < 4; i++) { mine = await new Promise(ok => navigator.locks.request('pixelvolt-workspace', { ifAvailable: true }, l => { ok(!!l); return l ? new Promise(() => {}) : null; }).catch(() => ok(true))); if (mine) break; await pause(300); }
      this.tab = mine ? 'main' : 'extra'; if (mine) await Session.start();
    } catch { /* the workspace simply starts empty */ }
    emit('session'); Offline.start();
    setTimeout(() => { if (!Store.mem) (globalThis.requestIdleCallback || setTimeout)(() => Promise.all([Blobs.sweep(), TaskRepo.trim()]).catch(() => {})); }, 20000);
  },
};
Startup.go();
