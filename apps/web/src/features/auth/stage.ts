/* The crystal behind the account pages. It comes apart into its six shards, and what the person fills in puts it together:
   one shard for each finished field, and one for each digit of the code. */
import { useEffect, type RefObject } from 'react';
import { create } from 'zustand';
import { createCrystal } from '@/features/home/crystal';
import { calm } from '@/features/home/crystal-stage';

interface Stage {
  /** Which shards are in place. */
  placed: boolean[];
  /** The mark inside shows, and the crystal is lit. */
  whole: boolean;
  /** Going through the glass, into the app. */
  fly: boolean;
}
export const WHOLE: Stage = { placed: Array(6).fill(true), whole: true, fly: false };
export const useStage = create<Stage>()(() => WHOLE);

/** Shows how far the person has come. */
export function usePieces(done: readonly boolean[], whole = false): void {
  const key = done.map(Number).join('');
  useEffect(() => {
    const placed = Array.from({ length: 6 }, (_, i) => key[i] === '1');
    useStage.setState({ placed, whole, fly: false });
  }, [key, whole]);
}
export function useWholeCrystal(): void {
  useEffect(() => useStage.setState(WHOLE), []);
}
export const flyThrough = (): Promise<void> => {
  if (calm()) return Promise.resolve();
  useStage.setState({ ...WHOLE, fly: true });
  return new Promise((ok) => setTimeout(ok, 900));
};

const toward = (now: number, to: number, by: number) => (Math.abs(to - now) < 0.001 ? to : now + (to - now) * by);

/** Draws the crystal in the middle of `slot`, behind everything. */
export function useAuthCrystal(
  root: RefObject<HTMLElement | null>,
  host: RefObject<HTMLElement | null>,
  slot: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.id = 'gl';
    canvas.ariaHidden = 'true';
    canvas.className = 'absolute inset-0 size-full';
    host.current!.append(canvas);
    const crystal = createCrystal(canvas);
    root.current!.classList.toggle('nogl', !crystal);
    if (!crystal) return () => canvas.remove();

    const start = useStage.getState();
    const apart: number[] = start.placed.map((p) => (p ? 0 : 1));
    let solid = 0;
    let fly = 0;
    let last = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      frame = 0;
      const still = calm();
      const step = still ? 1 : 1 - Math.exp(-Math.min(60, now - last) / 210);
      last = now;
      const to = useStage.getState();
      to.placed.forEach((p, i) => (apart[i] = toward(apart[i], p ? 0 : 1, step)));
      solid = toward(solid, to.whole ? 1 : 0, step * 0.7);
      fly = to.fly ? Math.min(1, fly + (still ? 1 : 0.02)) : 0;
      const b = slot.current?.getBoundingClientRect();
      if (b?.width && !document.hidden) {
        const at = {
          x: b.left + b.width / 2,
          y: b.top + b.height / 2,
          size: Math.min(b.width * 0.78, b.height * 0.8),
        };
        crystal.draw(
          {
            at,
            split: 0,
            apart,
            solid,
            hero: 0.35 + solid * 0.65,
            fly: fly * fly,
            still,
            slots: apart.map((_, i) => {
              const a = (i * Math.PI) / 3 + 0.26;
              return {
                x: at.x + Math.cos(a) * at.size * 0.66,
                y: at.y - Math.sin(a) * at.size * 0.43,
                size: at.size * 0.27,
                lit: 0.35,
              };
            }),
          },
          now,
        );
      }
      if (!still) wake();
    };
    const wake = () => {
      frame ||= requestAnimationFrame(draw);
    };
    const point = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') crystal.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    };
    wake();
    const stop = useStage.subscribe(wake);
    addEventListener('resize', wake);
    addEventListener('pointermove', point, { passive: true });
    return () => {
      stop();
      cancelAnimationFrame(frame);
      frame = -1;
      removeEventListener('resize', wake);
      removeEventListener('pointermove', point);
      crystal.dispose();
      canvas.remove();
    };
  }, [root, host, slot]);
}
