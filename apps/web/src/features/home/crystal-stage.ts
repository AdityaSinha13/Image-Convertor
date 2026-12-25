/* Keeps the crystal on the page: over the hero, spread across the six workspaces, and whole again at the end. */
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { createCrystal, type Crystal } from './crystal';
import { between01 } from './crystal-shapes';

export const calm = (): boolean => matchMedia('(prefers-reduced-motion:reduce)').matches;

/** Values the page's animations change. The crystal reads them on every frame. */
export interface Stage {
  /** How far the crystal has formed, 0 to 1. */
  formed: number;
  /** How far the viewer has flown into it, 0 to 1. */
  fly: number;
  /** Draws the next frame. */
  wake(): void;
  /** False when this browser cannot draw it. */
  works: boolean;
}

export function useCrystalStage(
  root: RefObject<HTMLElement | null>,
  host: RefObject<HTMLElement | null>,
): RefObject<Stage> {
  const stage = useRef<Stage>({ formed: 1, fly: 0, works: false, wake: () => {} });

  const paint = useCallback((crystal: Crystal, page: HTMLElement, now: number) => {
    const s = stage.current;
    const box = (selector: string) => page.querySelector(selector)!.getBoundingClientRect();
    const middle = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    const vh = innerHeight;
    const six = box('.six');
    const final = box('.final');
    const still = calm();
    if (six.bottom > 0) {
      const at = box('.hero .cslot');
      const split = between01((vh * 0.92 - six.top) / (vh * 0.7));
      const slots = [...page.querySelectorAll('.shard')].map((card) => {
        const b = card.querySelector('.slot')!.getBoundingClientRect();
        const lit = card.classList.contains('on') ? 1 : card.matches(':hover') ? 0.8 : 0.28;
        return { ...middle(b), size: Math.min(b.height, b.width * 1.3), lit };
      });
      crystal.draw(
        {
          at: { ...middle(at), size: at.width },
          split,
          solid: between01(1 - split * 2.4) * s.formed,
          hero: 1 - between01(split * 1.4),
          fly: s.fly,
          still,
          drift: (-scrollY / vh) * 0.25,
          slots,
        },
        now,
      );
    } else if (final.top < vh && final.bottom > 0) {
      const at = box('.final .cslot');
      const v = between01((vh - final.top) / (vh * 0.8));
      crystal.draw(
        {
          at: { ...middle(at), size: at.width * (0.7 + 0.3 * v) },
          split: 0,
          solid: v,
          hero: v,
          fly: s.fly,
          still,
          slots: [],
        },
        now,
      );
    }
  }, []);

  useEffect(() => {
    const page = root.current!;
    // A canvas gives up its graphics memory only when it is dropped, so each visit gets its own
    const canvas = document.createElement('canvas');
    canvas.id = 'gl';
    canvas.ariaHidden = 'true';
    host.current!.append(canvas);
    const crystal = createCrystal(canvas);
    page.classList.toggle('nogl', !crystal);
    const s = stage.current;
    s.works = !!crystal;
    let frame = 0;
    const tick = (now: number) => {
      frame = 0;
      if (crystal && !document.hidden) paint(crystal, page, now);
      if (!calm() || s.fly) wake();
    };
    const wake = () => {
      frame ||= requestAnimationFrame(tick);
    };
    s.wake = wake;
    const point = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      crystal?.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
      wake();
    };
    if (crystal) wake();
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', wake);
    addEventListener('pointermove', point, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      frame = -1;
      removeEventListener('scroll', wake);
      removeEventListener('resize', wake);
      removeEventListener('pointermove', point);
      crystal?.dispose();
      canvas.remove();
    };
  }, [root, host, paint]);

  return stage;
}
