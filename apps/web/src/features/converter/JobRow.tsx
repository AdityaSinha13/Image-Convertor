import { fileSize } from '@pixelvolt/image-engine';
import {
  ArrowUp,
  Check,
  CircleDashed,
  CirclePause,
  Columns2,
  Download,
  LoaderCircle,
  RotateCw,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react';
import { memo, useRef, useState } from 'react';
import { Thumb } from '@/components/Thumb';
import { IconButton } from '@/components/ui/tooltip';
import { cn } from '@/lib/cn';
import { saveFile } from '@/lib/save';
import { change } from '@/lib/text';
import { useLibrary } from '@/stores/library';
import { useQueue, type ImageQueue } from '@/stores/queue';

type Shown = 'load' | 'idle' | 'wait' | 'work' | 'done' | 'stale' | 'stopped' | 'bad';

const ICONS: Record<Shown, LucideIcon> = {
  load: LoaderCircle,
  idle: CircleDashed,
  wait: CircleDashed,
  work: LoaderCircle,
  done: Check,
  stale: RotateCw,
  stopped: CirclePause,
  bad: TriangleAlert,
};

interface JobRowProps {
  queue: ImageQueue;
  jobId: string;
  /** Finished name, extension included. */
  name: string;
  onCompare(jobId: string): void;
}

export const JobRow = memo(function JobRow({ queue, jobId, name, onCompare }: JobRowProps) {
  const job = useQueue(queue, (s) => s.jobs[jobId]);
  const item = useLibrary((s) => (job ? s.items[job.imageId] : undefined));
  const options = useQueue(queue, (s) => s.options);
  const row = useRef<HTMLLIElement>(null);
  if (!job || !item) return null;
  const stale = queue.isStale(job, item, options);

  const out = job.state === 'done' ? job.out : null;
  const s: Shown =
    job.state === 'idle' && item.state !== 'ready' ? (item.state as 'load' | 'bad') : stale ? 'stale' : job.state;
  const text = {
    load: 'Reading',
    idle: 'Ready',
    wait: 'Waiting',
    work: queue.words.doing,
    done: out?.kept ? 'Kept' : queue.words.done,
    stale: 'Options changed',
    stopped: 'Cancelled',
    bad: 'Failed',
  }[s];
  const message = s === 'bad' ? job.err || item.err : out?.note || item.note;
  const Icon = ICONS[s];

  const remove = () => {
    // Keyboard focus moves to the neighbour, so several can be removed in a row
    const next = (row.current?.nextElementSibling ?? row.current?.previousElementSibling)?.querySelector<HTMLElement>(
      '[data-remove]',
    );
    queue.remove([job]);
    requestAnimationFrame(() => next?.focus({ preventScroll: true }));
  };

  return (
    <li
      ref={row}
      data-state={s}
      className="grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 border-t py-3 pr-2 pl-[18px] [contain-intrinsic-size:auto_77px] [content-visibility:auto] @max-[660px]:pb-1.5 @[660px]:grid-cols-[52px_minmax(110px,1fr)_164px_138px_132px]"
    >
      <Thumb item={item} className={cn('size-[52px]', stale && 'opacity-65')} />
      <div className="@max-[660px]:col-span-2">
        <p className="truncate text-[13px] text-muted-foreground" title={item.file.name}>
          {item.file.name}
        </p>
        <NameBox name={name} original={item.file.name} onRename={(n) => queue.rename(jobId, n)} />
        {message && (
          <p className={cn('text-[13px] leading-snug', s === 'bad' ? 'text-destructive' : 'text-muted-foreground')}>
            {message}
          </p>
        )}
      </div>
      <div className="grid text-[13px] tabular-nums @max-[660px]:col-span-2">
        <span className="text-muted-foreground">
          {item.w ? `${item.kind}, ${item.w} × ${item.h}, ` : ''}
          {fileSize(item.file.size)}
        </span>
        {out && (
          <span className={stale ? 'text-muted-foreground' : 'font-medium'}>
            {out.w} × {out.h}, {fileSize(out.blob.size)}
          </span>
        )}
      </div>
      <div className="grid gap-0.5 @max-[660px]:justify-items-end @max-[660px]:pr-2.5">
        <span
          className={cn(
            'flex items-center gap-1.5 text-sm leading-tight font-medium text-muted-foreground',
            s === 'work' && 'text-accent-foreground',
            s === 'done' && 'text-success',
            s === 'bad' && 'text-destructive',
          )}
        >
          <Icon className={cn('size-[18px] shrink-0', (s === 'load' || s === 'work') && 'animate-spin')} />
          {text}
        </span>
        {out && (
          <span
            className={cn(
              'text-[13px] font-medium @[660px]:pl-6',
              out.blob.size < item.file.size && 'text-success',
              stale && 'opacity-65',
            )}
          >
            {change(item.file.size, out.blob.size)}
          </span>
        )}
      </div>
      <div className="flex justify-end @max-[660px]:col-span-3">
        {s === 'wait' && (
          <IconButton label="Do this one next" onClick={() => queue.first(jobId)}>
            <ArrowUp />
          </IconButton>
        )}
        {out && (
          <>
            <IconButton label="Compare" onClick={() => onCompare(jobId)}>
              <Columns2 />
            </IconButton>
            <IconButton
              label="Download"
              className="text-accent-foreground"
              onClick={() => void saveFile(name, out.blob)}
            >
              <Download />
            </IconButton>
          </>
        )}
        {s === 'bad' && item.state !== 'bad' && (
          <IconButton label="Try again" onClick={() => queue.start([job])}>
            <RotateCw />
          </IconButton>
        )}
        <IconButton label="Take off list" data-remove onClick={remove}>
          <X />
        </IconButton>
      </div>
    </li>
  );
});

/** The finished name. Typing replaces the naming pattern for this one file. Emptying it brings the pattern back. */
function NameBox({ name, original, onRename }: { name: string; original: string; onRename(name: string): void }) {
  const dot = name.lastIndexOf('.');
  const [typed, setTyped] = useState<string | null>(null);
  const base = name.slice(0, dot);
  return (
    <div className="flex items-center font-medium">
      <input
        type="text"
        aria-label={`Output name for ${original}`}
        maxLength={160}
        spellCheck={false}
        value={typed ?? base}
        onChange={(e) => setTyped(e.target.value)}
        onBlur={() => {
          if (typed != null && typed !== base) onRename(typed);
          setTyped(null);
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="-ml-[7px] min-h-[34px] max-w-[calc(100%-44px)] [field-sizing:content] rounded-[7px] border border-transparent bg-transparent px-1.5 hover:border-input focus:border-accent-foreground focus:bg-card"
      />
      <span className="-ml-[5px] text-muted-foreground">{name.slice(dot)}</span>
    </div>
  );
}
