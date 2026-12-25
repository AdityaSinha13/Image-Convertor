/* Scroll and pointer motion. None of it runs when the person asked for less motion, and the page reads the same without it. */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { RefObject } from 'react';
import type { Stage } from './crystal-stage';

gsap.registerPlugin(ScrollTrigger);

const MOVING = '(prefers-reduced-motion:no-preference)';
export const WIDE_MOUSE = '(min-width:941px) and (hover:hover)';

/** Starts everything and returns the way to stop it. */
export function startMotion(root: HTMLElement, stage: RefObject<Stage>): () => void {
  const all = <T extends Element = HTMLElement>(selector: string) => [...root.querySelectorAll<T>(selector)];
  const mm = gsap.matchMedia(root);

  mm.add(MOVING, () => {
    // Arrival: the mark lands, the headline rises line by line, the glass lights up
    const formed = { v: 0 };
    gsap
      .timeline({ defaults: { ease: 'power4.out' } })
      .from('.hnav .vm', { scale: 0, rotation: -40, duration: 0.8, ease: 'back.out(2)' }, 0.05)
      .from('.hnav .wm', { clipPath: 'inset(0 100% 0 0)', duration: 0.7 }, 0.25)
      .from('#hmenu > a, .hright > *', { opacity: 0, y: -8, duration: 0.5, stagger: 0.035, clearProps: 'all' }, 0.35)
      .from('.hero .ln > *', { yPercent: 108, duration: 1.05, stagger: 0.11 }, 0.2)
      .from('.lede, .ctas, .fact', { opacity: 0, y: 18, duration: 0.8, stagger: 0.09, clearProps: 'all' }, 0.62)
      .to(
        formed,
        { v: 1, duration: 1.5, ease: 'expo.out', onUpdate: () => void (stage.current.formed = formed.v) },
        0.1,
      );
    gsap.to('.hero .wrap', {
      yPercent: -14,
      opacity: 0.15,
      ease: 'none',
      scrollTrigger: { trigger: '.hero', start: '30% top', end: 'bottom top', scrub: true },
    });
    // Headlines wipe in. Supporting text stays put.
    for (const e of all('.shead h2, .uses h2, .final h2 > *'))
      gsap.from(e, {
        clipPath: 'inset(0 0 100% 0)',
        y: 34,
        duration: 0.95,
        ease: 'power4.out',
        clearProps: 'all',
        scrollTrigger: { trigger: e, start: 'top 86%', once: true },
      });
    gsap.from('.bench', {
      rotateX: 9,
      y: 70,
      transformPerspective: 1500,
      transformOrigin: '50% 100%',
      ease: 'none',
      scrollTrigger: { trigger: '.bench', start: 'top bottom', end: 'top 45%', scrub: 0.6 },
    });
    ScrollTrigger.batch(all('.facts article'), {
      start: 'top 88%',
      once: true,
      onEnter: (list) =>
        gsap.fromTo(
          list,
          { opacity: 0, y: 46, scale: 0.97 },
          { opacity: 1, y: 0, scale: 1, duration: 0.85, stagger: 0.08, ease: 'power3.out', clearProps: 'all' },
        ),
    });
    gsap.fromTo(
      '.f-3d img',
      { yPercent: -5 },
      { yPercent: 5, ease: 'none', scrollTrigger: { trigger: '.f-3d', scrub: true } },
    );
    for (const b of all('[data-count]')) {
      const c = { v: 0 };
      gsap.to(c, {
        v: Number(b.dataset.count),
        duration: 1.2,
        ease: 'power2.out',
        onUpdate: () => void (b.textContent = String(Math.round(c.v))),
        scrollTrigger: { trigger: b, start: 'top 92%', once: true },
      });
    }
    for (const s of all('.tgrid section'))
      gsap.from(s.querySelectorAll('li'), {
        opacity: 0,
        x: -14,
        duration: 0.5,
        stagger: 0.035,
        ease: 'power2.out',
        clearProps: 'all',
        scrollTrigger: { trigger: s, start: 'top 90%', once: true },
      });
  });

  mm.add(`${MOVING} and ${WIDE_MOUSE}`, () => {
    const stops: (() => void)[] = [];
    const listen = <K extends keyof HTMLElementEventMap>(
      e: HTMLElement,
      type: K,
      f: (e: HTMLElementEventMap[K]) => void,
    ) => {
      e.addEventListener(type, f);
      stops.push(() => e.removeEventListener(type, f));
    };
    // The use cases travel sideways while the page scrolls down
    const reel = root.querySelector<HTMLElement>('.reel')!;
    const far = () => Math.max(0, reel.scrollWidth - innerWidth);
    const travel = gsap.to(reel, {
      x: () => -far(),
      ease: 'none',
      scrollTrigger: {
        trigger: '.uses',
        pin: '.upin',
        start: 'top top',
        end: () => `+=${far()}`,
        scrub: 0.5,
        invalidateOnRefresh: true,
        anticipatePin: 1,
      },
    });
    // Moving through the cards with the keyboard scrolls the page to the one in focus
    listen(reel, 'focusin', (e) => {
      const a = (e.target as HTMLElement).closest('a');
      const st = travel.scrollTrigger;
      if (!a?.matches(':focus-visible') || !st) return;
      reel.parentElement!.scrollLeft = 0;
      const k = Math.min(1, Math.max(0, (a.parentElement!.offsetLeft - innerWidth * 0.3) / far()));
      scrollTo(0, st.start + k * (st.end - st.start));
    });
    // Main buttons lean towards the pointer, and pictures tilt
    for (const b of all('.volt.big')) {
      listen(b, 'pointermove', (e) => {
        const r = b.getBoundingClientRect();
        gsap.to(b, {
          x: (e.clientX - r.left - r.width / 2) * 0.22,
          y: (e.clientY - r.top - r.height / 2) * 0.3,
          duration: 0.4,
        });
      });
      listen(b, 'pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1,.45)' }));
    }
    for (const a of all('.reel a')) {
      listen(a, 'pointermove', (e) => {
        const r = a.getBoundingClientRect();
        gsap.to(a, {
          rotateY: ((e.clientX - r.left) / r.width - 0.5) * 9,
          rotateX: (0.5 - (e.clientY - r.top) / r.height) * 7,
          transformPerspective: 900,
          duration: 0.4,
        });
      });
      listen(a, 'pointerleave', () => gsap.to(a, { rotateX: 0, rotateY: 0, duration: 0.6 }));
    }
    return () => stops.forEach((stop) => stop());
  });

  let stopped = false;
  void document.fonts?.ready.then(() => !stopped && ScrollTrigger.refresh());
  return () => {
    stopped = true;
    mm.revert();
  };
}

/** Through the glass and into the app. The light stays on top while the page changes, then fades. */
export function flyIn(root: HTMLElement, stage: Stage, go: () => void): void {
  const near = [...root.querySelectorAll('.cslot')].some((s) => {
    const r = s.getBoundingClientRect();
    return r.bottom > 80 && r.top < innerHeight * 0.8;
  });
  const flash = document.createElement('div');
  flash.ariaHidden = 'true';
  flash.style.cssText =
    'position:fixed;inset:0;z-index:90;pointer-events:none;opacity:0;background:radial-gradient(circle,#fff 0,#e3ccff 22%,#7a3cff 60%,#1a0b48)';
  document.body.append(flash);
  const t = gsap.timeline({
    onComplete: () => {
      go();
      gsap.to(flash, { opacity: 0, duration: 0.5, delay: 0.1, ease: 'power2.out', onComplete: () => flash.remove() });
    },
  });
  if (!near || !stage.works) return void t.to(flash, { opacity: 1, duration: 0.28, ease: 'power2.in' });
  t.to(root.querySelectorAll('#hmain, .hnav'), { opacity: 0, duration: 0.3 }, 0)
    .to(stage, { fly: 1, duration: 1.05, ease: 'power2.in', onUpdate: () => stage.wake() }, 0)
    .to(flash, { opacity: 1, duration: 0.3, ease: 'power2.in' }, 0.78);
}
