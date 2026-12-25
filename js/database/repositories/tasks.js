'use strict';
/* A record of finished work: what ran, how long it took, and why anything failed. Names and pictures are not kept. */

const TaskRepo = {
  wait: [],
  add(t) { this.wait.push(t); this.flush(); },
  flush: debounce(async () => { const l = TaskRepo.wait.splice(0); try { await Store.putMany('taskHistory', l); if (++TaskRepo.n % 20 === 0) await TaskRepo.trim(); } catch { /* history is a convenience; losing a row must not stop work */ } }, 800), n: 0,
  async recent(n = 200) { return (await Store.all('taskHistory')).sort((a, b) => b.startedAt - a.startedAt).slice(0, n); },
  async trim(keep = 500) { const l = (await Store.all('taskHistory')).sort((a, b) => b.startedAt - a.startedAt).slice(keep); await Store.del('taskHistory', l.map(r => r.id)); },
};
