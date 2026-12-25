'use strict';
/* How much work may run at once. Browsers do not report free memory reliably, so this counts what the app itself has decoded. */

const Machine = {
  cores: navigator.hardwareConcurrency || 2, ram: navigator.deviceMemory || 0,      // ram is a rough, capped figure, and only Chromium gives it
  lanes() { const p = settings.performance?.lanes || 'auto', most = Math.max(1, Math.min(8, this.cores > 4 ? this.cores - 1 : this.cores)), roof = this.ram && this.ram <= 2 ? 2 : 8; return p === 'auto' ? Math.min(most, roof) : clamp(+p, 1, 8); },
  budget() { return clamp((this.ram || 4) * 1024 * .22, 300, 2400) * 1048576 * this.squeeze; }, squeeze: 1,
  // A decoded picture needs 4 bytes a pixel, and a job holds about three of them at its peak
  cost: (w, h2) => Math.max(1, w * h2) * 12,
  tight() { this.squeeze = Math.max(.25, this.squeeze / 2); ImagePool.trim(); emit('memory', this.squeeze); },       // after a failed allocation, do less at once
};

/* Links to blobs, counted so that none are forgotten */
const Links = { n: 0, live: new Set(), make(b) { const u = URL.createObjectURL(b); this.live.add(u); return u; }, drop(u) { if (this.live.delete(u)) URL.revokeObjectURL(u); } };
