import type { Pic } from '@pixelvolt/image-engine';
import { useCallback, useState, type CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { Segments } from './ui/segments';

/** Puts a canvas made by the engine into the page. */
function Canvas({ pic }: { pic: Pic }) {
  const place = useCallback(
    (host: HTMLSpanElement | null) => {
      host?.replaceChildren(pic as Pic & HTMLCanvasElement);
    },
    [pic],
  );
  return <span ref={place} aria-hidden className="[&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:size-full" />;
}

interface CompareProps {
  before: Pic;
  after: Pic;
  beforeLabel: string;
  afterLabel: string;
  /** Show it at its real size instead of fitting it in. */
  full?: boolean;
}

const tag =
  'pointer-events-none absolute top-2.5 rounded-[7px] bg-black/65 px-[9px] py-1 text-[13px] font-medium text-white';

/** Two pictures and a divider to drag. Its parent needs a size and `container-type: size`. */
export function CompareView({ before, after, beforeLabel, afterLabel, full }: CompareProps) {
  const [at, setAt] = useState(50);
  const ratio = after.width / after.height;
  const style = {
    aspectRatio: ratio,
    width: full ? after.width : `min(100cqw, 100cqh * ${ratio})`,
    '--x': `${at}%`,
  } as CSSProperties;
  return (
    <div className="group relative overflow-hidden checkerboard" style={style}>
      <Canvas pic={after} />
      <div className="absolute inset-0 checkerboard [clip-path:inset(0_calc(100%-var(--x))_0_0)]">
        <Canvas pic={before} />
      </div>
      <span className={cn(tag, 'left-2.5')}>{beforeLabel}</span>
      <span className={cn(tag, 'right-2.5')}>{afterLabel}</span>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-(--x) -ml-px w-0.5 bg-white shadow-[0_0_0_1px_#0005]"
      >
        <span className="absolute top-1/2 left-1/2 grid size-9 -translate-1/2 place-items-center rounded-full bg-white text-[#222] shadow-[0_2px_8px_#0006] group-has-focus-visible:outline-3 group-has-focus-visible:outline-primary">
          <svg
            viewBox="0 0 24 24"
            className="size-[22px] fill-none stroke-current stroke-2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m9 7-5 5 5 5M15 7l5 5-5 5" />
          </svg>
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        step={0.5}
        value={at}
        onChange={(e) => setAt(+e.target.value)}
        aria-label={`Slide between ${beforeLabel} and ${afterLabel}`}
        className="absolute inset-0 size-full cursor-ew-resize touch-none opacity-0"
      />
    </div>
  );
}

/** The same, with a choice between fitting the picture in and showing every pixel. */
export function ZoomCompare(props: Omit<CompareProps, 'full'>) {
  const [zoom, setZoom] = useState<'fit' | 'full'>('fit');
  return (
    <div className="grid justify-items-center gap-3">
      <div
        role="group"
        tabIndex={0}
        aria-label="Preview"
        className={cn(
          'grid h-[min(62vh,680px)] w-full overflow-auto rounded-md bg-stage [container-type:size]',
          zoom === 'fit' ? 'place-items-center' : 'place-items-start',
        )}
      >
        <CompareView {...props} full={zoom === 'full'} />
      </div>
      <div className="w-[200px]">
        <Segments
          aria-label="Zoom"
          value={zoom}
          onChange={setZoom}
          options={[
            ['fit', 'Fit'],
            ['full', '100%'],
          ]}
        />
      </div>
    </div>
  );
}
