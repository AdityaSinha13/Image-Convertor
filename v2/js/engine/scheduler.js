'use strict';
/* One queue for every heavy job in the app. It decides what runs next, how much runs at once, and records what happened. */

const STATUS = ['queued', 'running', 'paused', 'completed', 'failed', 'cancelled'];
class Task {
  constructor(o) { Object.assign(this, { id: newId(), type: 'image', label: '', group: '', cost: 0, priority: 0, lane: 'image', status: 'queued', progress: 0, tries: 0, addedAt: Date.now(), startedAt: 0, completedAt: 0, error: null, ...o }); this.done = new Promise((ok, no) => { this.ok = ok; this.no = no; }); this.done.catch(() => {}); }
  get alive() { return this.status === 'running'; }
  tick(p) { this.progress = clamp(p, 0, 1); emit('task', this); }
}
const Scheduler = {
  queue: [], running: new Set(), recent: [], held: new Set(), totals: { completed: 0, failed: 0, cancelled: 0, ms: 0 }, seq: 0,
  // spec: { type, label, group, cost, priority, lane, run(task) }. Lanes 'ai' and 'main' run one at a time unless a task says otherwise (par).
  add(spec) { const t = new Task(spec); t.seq = ++this.seq; this.queue.push(t); emit('task', t); this.pump(); return t; },
  room(t) { const same = [...this.running].filter(r => r.lane === t.lane); if (t.lane !== 'image') return same.length < (t.par || 1); if (same.length >= Machine.lanes()) return false; const used = [...this.running].reduce((s, r) => s + r.cost, 0); return !this.running.size || used + t.cost <= Machine.budget(); },
  pump() {
    for (;;) {
      const ready = this.queue.filter(t => !this.held.has(t.group)); if (!ready.length) return; let best = ready[0]; for (const t of ready) if (t.priority > best.priority || t.priority === best.priority && t.seq < best.seq) best = t;
      const t = this.room(best) ? best : ready.find(x => x.lane !== best.lane && this.room(x)); if (!t) return; this.queue.splice(this.queue.indexOf(t), 1); this.start(t);
    }
  },
  async start(t) {
    t.status = 'running'; t.startedAt = Date.now(); t.t0 = performance.now(); t.tries++; t.progress = 0; t.error = null; this.running.add(t); emit('task', t); let out, err;
    try { out = await t.run(t); } catch (e) { err = e; }
    this.running.delete(t); if (t.status === 'cancelled') { this.pump(); return; }
    // A worker that ran out of memory gets one quiet retry with less running beside it
    if (err && t.tries < 2 && /memory|allocation|worker stopped/i.test(err.message || '') && !(err instanceof Known)) { Machine.tight(); t.status = 'queued'; this.queue.unshift(t); emit('task', t); this.pump(); return; }
    if (err instanceof Stopped) return this.close(t, 'cancelled', err); if (err) return this.close(t, 'failed', err); t.out = out; this.close(t, 'completed');
  },
  close(t, status, err) {
    t.status = status; t.completedAt = Date.now(); t.ms = t.t0 ? performance.now() - t.t0 : 0; t.error = err ? explain(err) : null; if (status === 'completed') { t.progress = 1; this.totals.ms += t.ms; } this.totals[status]++;
    this.recent.unshift({ id: t.id, type: t.type, label: t.label, status, ms: t.ms, at: t.completedAt, error: t.error }); if (this.recent.length > 60) this.recent.length = 60;
    if (!t.quiet) TaskRepo.add({ id: t.id, taskType: t.type, status, progress: t.progress, startedAt: t.startedAt || t.addedAt, completedAt: t.completedAt, duration: Math.round(t.ms), error: t.error });
    emit('task', t); status === 'completed' ? t.ok(t.out) : t.no(err || new Stopped()); this.pump();
  },
  cancel(t) { const i = this.queue.indexOf(t); if (i >= 0) this.queue.splice(i, 1); else if (!this.running.has(t)) return; t.status = 'cancelled'; t.stop?.(); this.running.delete(t); this.close(t, 'cancelled', new Stopped()); },
  group(g) { return [...this.running, ...this.queue].filter(t => t.group === g); },
  cancelGroup(g) { for (const t of this.group(g).reverse()) this.cancel(t); this.held.delete(g); }, pause(g) { this.held.add(g); this.queue.forEach(t => { if (t.group === g) t.status = 'paused'; }); emit('task'); }, resume(g) { this.held.delete(g); this.queue.forEach(t => { if (t.group === g) t.status = 'queued'; }); emit('task'); this.pump(); },
  retry(t) { return this.add({ type: t.type, label: t.label, group: t.group, cost: t.cost, priority: t.priority, lane: t.lane, run: t.run, stop: t.stop }); },
  // Moves a waiting task in front of another one
  move(t, before) { const o = this.queue.filter(x => x.priority === t.priority).sort((a, b) => a.seq - b.seq), i = o.indexOf(t); if (i < 0) return; o.splice(i, 1); const j = before ? o.indexOf(before) : 0; o.splice(j < 0 ? o.length : j, 0, t); const s = o.map(x => x.seq).sort((a, b) => a - b); o.forEach((x, k) => { x.seq = s[k]; }); emit('task', t); },
  first(t) { t.priority = Math.max(0, ...this.queue.map(x => x.priority)) + 1; emit('task', t); this.pump(); },
};
