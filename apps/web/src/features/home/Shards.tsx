import { gsap } from 'gsap';
import { ArrowRight, Blocks, Box, Images, Palette, Sparkles, Workflow, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { appPath, WORKSPACES } from '@/app/tools';
import { useMedia } from '@/lib/use-media';
import { art } from './art';
import { calm } from './crystal-stage';
import { WIDE_MOUSE } from './home-motion';

interface Shard {
  id: string;
  name: string;
  icon: LucideIcon;
  text: string;
  preview(open: boolean): ReactNode;
}

export const SHARDS: Shard[] = [
  {
    id: 'studio-image',
    name: 'Image Studio',
    icon: Images,
    text: 'Convert, resize, compress and edit photos, one at a time or hundreds together.',
    preview: () => <Wipe />,
  },
  {
    id: 'studio-creative',
    name: 'Creative Studio',
    icon: Palette,
    text: 'Lay out posters, banners and listings with layers, type, blend modes and templates.',
    preview: () => <Stack />,
  },
  {
    id: 'studio-ai',
    name: 'AI Lab',
    icon: Sparkles,
    text: 'Cut out subjects, select objects by click, and enlarge or clean photos with models that run on your device.',
    preview: () => <Torch />,
  },
  {
    id: 'studio-3d',
    name: '3D Studio',
    icon: Box,
    text: 'Model shapes, dress them in metal, glass or neon, light them, add water and particles, then render up to 4K.',
    preview: (open) => <Turntable open={open} />,
  },
  {
    id: 'studio-automation',
    name: 'Automation Lab',
    icon: Workflow,
    text: 'Chain steps into a workflow once, then run it on a whole folder.',
    preview: () => <Chain />,
  },
  {
    id: 'studio-projects',
    name: 'Projects & Assets',
    icon: Blocks,
    text: 'Designs and scenes save themselves with version history. Palettes, materials and templates wait in the library.',
    preview: () => <Examples />,
  },
];

export function Shards({ open, onOpen }: { open: number; onOpen(index: number): void }) {
  const wide = useMedia(WIDE_MOUSE);
  const timer = useRef(0);
  return (
    <div className="shards">
      {SHARDS.map((s, i) => (
        <article
          key={s.id}
          id={s.id}
          tabIndex={-1}
          className={open === i ? 'shard on' : 'shard'}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse' && wide) timer.current = window.setTimeout(() => onOpen(i), 140);
          }}
          onPointerLeave={() => clearTimeout(timer.current)}
        >
          <h3>
            <button type="button" aria-expanded={open === i} aria-controls={`${s.id}-b`} onClick={() => onOpen(i)}>
              <i className="slot" aria-hidden />
              <s.icon className="ic" aria-hidden />
              <span>{s.name}</span>
            </button>
          </h3>
          <div className="sbody" id={`${s.id}-b`}>
            <div>
              <p>{s.text}</p>
              {s.preview(open === i)}
              <Link className="btn go" to={appPath(WORKSPACES[i].path)}>
                Explore {s.name} <ArrowRight className="ic" aria-hidden />
              </Link>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

const lazy = { loading: 'lazy', decoding: 'async' } as const;

function Wipe() {
  const [at, setAt] = useState(50);
  return (
    <div className="wipe" style={{ '--x': `${at}%` } as CSSProperties}>
      <img
        src={art('room-edit')}
        alt="An armchair beside a lamp, before and after a warmer edit made in PixelVolt"
        width={900}
        height={728}
        {...lazy}
      />
      <img className="top" src={art('room')} alt="" width={900} height={728} {...lazy} />
      <i />
      <span>Original</span>
      <span>Edited</span>
      <input
        type="range"
        min={0}
        max={100}
        step={0.5}
        value={at}
        onChange={(e) => setAt(+e.target.value)}
        aria-label="Slide between original and edited"
      />
    </div>
  );
}

/** Where the pointer is over an element, from 0 to 1 each way. */
const within = (e: PointerEvent<HTMLElement>): [number, number] => {
  const r = e.currentTarget.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
};

function Stack() {
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const [x, y] = within(e);
    const { style } = e.currentTarget;
    style.setProperty('--rx', String((x - 0.5) * 30));
    style.setProperty('--ry', String((0.5 - y) * 22));
    style.setProperty('--spread', '1.35');
  };
  const rest = (e: PointerEvent<HTMLDivElement>) => {
    for (const p of ['--rx', '--ry', '--spread']) e.currentTarget.style.removeProperty(p);
  };
  return (
    <div
      className="stack"
      role="img"
      aria-label="A design made of four layers"
      onPointerMove={move}
      onPointerLeave={rest}
    >
      <i className="l0" />
      <img className="l1" src={art('headphones-cut')} alt="" {...lazy} />
      <b className="l2">
        Hear
        <br />
        the glow.
      </b>
      <em className="l3">New season</em>
    </div>
  );
}

function Torch() {
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const [x, y] = within(e);
    e.currentTarget.style.setProperty('--mx', `${x * 100}%`);
    e.currentTarget.style.setProperty('--my', `${y * 100}%`);
  };
  return (
    <div className="torch" onPointerMove={move}>
      <img src={art('headphones')} alt="Headphones on a violet backdrop" width={1000} height={796} {...lazy} />
      <img
        className="cut"
        src={art('headphones-cut')}
        alt="The same headphones with the background removed by PixelVolt"
        width={1000}
        height={796}
        {...lazy}
      />
      <p>Move across the picture to remove the background</p>
    </div>
  );
}

/** A turntable of 24 frames rendered in the 3D Studio. */
function Turntable({ open }: { open: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const turn = useRef({
    at: 0,
    sheet: null as HTMLImageElement | null,
    from: null as { x: number; at: number } | null,
  });
  const draw = () => {
    const { sheet, at } = turn.current;
    const x = canvas.current?.getContext('2d');
    if (!sheet?.complete || !x) return;
    const f = ((Math.round(at) % 24) + 24) % 24;
    x.drawImage(sheet, (f % 6) * 400, Math.floor(f / 6) * 400, 400, 400, 0, 0, 400, 400);
  };
  // The sheet of frames is fetched when the panel first opens
  useEffect(() => {
    const t = turn.current;
    if (!open || t.sheet) return;
    const sheet = (t.sheet = new Image());
    sheet.onload = () => {
      draw();
      if (!calm()) gsap.to(t, { at: 24, duration: 2.4, ease: 'power2.inOut', onUpdate: draw });
    };
    sheet.src = art('knot');
  }, [open]);
  const release = () => {
    turn.current.from = null;
  };
  return (
    <div
      className="spin3"
      role="img"
      aria-label="A chrome knot rendered in the 3D Studio. Drag to turn it."
      onPointerDown={(e) => {
        gsap.killTweensOf(turn.current);
        turn.current.from = { x: e.clientX, at: turn.current.at };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const { from } = turn.current;
        if (!from) return;
        turn.current.at = from.at + (e.clientX - from.x) / 18;
        draw();
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <canvas ref={canvas} width={400} height={400} />
      <p>Drag to turn</p>
    </div>
  );
}

const STEPS = ['Original', 'Cut out', 'Centre', 'Backdrop', 'Watermark'];

function Chain() {
  const [step, setStep] = useState(0);
  const [under, setUnder] = useState(0);
  const top = useRef<HTMLImageElement>(null);
  const go = (i: number) => {
    setStep(i);
    if (calm()) setUnder(i);
  };
  useEffect(() => {
    if (step === under) return;
    const wipe = gsap.fromTo(
      top.current,
      { clipPath: 'inset(0 100% 0 0)' },
      { clipPath: 'inset(0 0% 0 0)', duration: 0.6, ease: 'power3.inOut', onComplete: () => setUnder(step) },
    );
    return () => void wipe.kill();
  }, [step, under]);
  return (
    <div className="chain">
      <div className="chainpic">
        <img src={art(`flow-${under}`)} alt="" width={560} height={560} {...lazy} />
        {step !== under && <img key={step} ref={top} src={art(`flow-${step}`)} alt="" width={560} height={560} />}
      </div>
      <div className="chainkeys" role="group" aria-label="Workflow steps">
        {STEPS.map((s, i) => (
          <button key={s} type="button" aria-pressed={step === i} onClick={() => go(i)}>
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}

const Examples = () => (
  <div className="samples">
    {[
      ['ex-banner', 'Promotional banner'],
      ['ex-neon-sign', 'Neon sign'],
      ['ex-sunset-sea', 'Sunset sea'],
      ['ex-bottle-mockup', 'Bottle mockup'],
    ].map(([file, name]) => (
      <div className="ex" key={file}>
        <img src={art(file)} alt="" width={480} height={300} {...lazy} />
        <span>{name}</span>
      </div>
    ))}
  </div>
);
