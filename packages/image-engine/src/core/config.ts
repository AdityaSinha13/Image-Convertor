import { clamp } from './util';

export interface EngineConfig {
  /** Longest side, in pixels, when an SVG becomes a picture. */
  svgSide: number;
  /** How many images to work on at once. */
  lanes: 'auto' | number;
  gpu: 'auto' | 'on' | 'off';
  /** Off makes every image take the page route. Useful only for finding faults. */
  workers: boolean;
}

export const config: EngineConfig = { svgSide: 2000, lanes: 'auto', gpu: 'auto', workers: true };

export const configure = (changes: Partial<EngineConfig>): void => void Object.assign(config, changes);

const touch = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;

export const LIMITS = {
  file: 500 * 1048576,
  count: 2000,
  pixels: touch ? 64e6 : 268e6,
  side: 32767,
  svg: 20 * 1048576,
};

/**
 * How much work may run at once. Browsers do not report free memory reliably,
 * so this counts what the engine itself has decoded.
 */
export const machine = {
  cores: globalThis.navigator?.hardwareConcurrency || 2,
  /** A rough, capped figure that only Chromium gives. 0 means unknown. */
  ram: (globalThis.navigator as (Navigator & { deviceMemory?: number }) | undefined)?.deviceMemory || 0,
  squeeze: 1,

  lanes(): number {
    if (config.lanes !== 'auto') return clamp(config.lanes, 1, 8);
    const most = Math.max(1, Math.min(8, this.cores > 4 ? this.cores - 1 : this.cores));
    return Math.min(most, this.ram && this.ram <= 2 ? 2 : 8);
  },
  budget(): number {
    return clamp((this.ram || 4) * 1024 * 0.22, 300, 2400) * 1048576 * this.squeeze;
  },
  /** A decoded picture needs 4 bytes a pixel, and a job holds about three of them at its peak. */
  cost: (w: number, h: number): number => Math.max(1, w * h) * 12,
  /** After an allocation fails, do less at once. */
  tighten(): void {
    this.squeeze = Math.max(0.25, this.squeeze / 2);
  },
};
