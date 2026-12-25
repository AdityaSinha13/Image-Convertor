import { fileSize } from '@pixelvolt/image-engine';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { Hint } from '@/components/fields';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { change, many } from '@/lib/text';
import { useLibrary } from '@/stores/library';
import { useWholeQueue, type ImageQueue } from '@/stores/queue';
import { useSettings } from '@/stores/settings';

const duration = (ms: number) => (ms < 10000 ? (ms / 1000).toFixed(1) : String(Math.round(ms / 1000)));

/** The result, and the one or two things there are to do next. */
export function QueueActions({ queue }: { queue: ImageQueue }) {
  const state = useWholeQueue(queue);
  const items = useLibrary((s) => s.items);
  const saveAs = useSettings((s) => s.saveAs);
  const [saving, setSaving] = useState<number | null>(null);

  const jobs = queue.list(state);
  const done = jobs.filter((j) => j.state === 'done' && j.out);
  const bad = jobs.filter((j) => j.state === 'bad');
  const again = bad.filter((j) => items[j.imageId]?.state === 'ready');
  const todo = queue.todo(state);
  const stale = jobs.filter((j) => queue.isStale(j, items[j.imageId], state.options)).length;
  const idle = state.phase === 'idle';
  const before = done.reduce((s, j) => s + (items[j.imageId]?.file.size ?? 0), 0);
  const after = done.reduce((s, j) => s + j.out!.blob.size, 0);
  const longest = Math.max(before, after, 1);

  if (!idle) return null;
  const save = async () => {
    setSaving(0);
    await queue.download(setSaving);
    setSaving(null);
  };
  return (
    <div className="grid gap-2 border-t px-[18px] py-3.5 max-lg:sticky max-lg:bottom-2.5 max-lg:z-[8] max-lg:rounded-lg max-lg:border max-lg:border-input max-lg:bg-card max-lg:shadow-[0_12px_32px_-10px_#0006]">
      {!jobs.length && <Hint>Add images to begin.</Hint>}
      {done.length > 0 && (
        <div className="grid gap-2">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <b className="text-[17px] font-semibold">{many(done.length, 'image')} ready</b>
            {state.took > 0 && state.finished > 0 && (
              <span className="text-[13px] text-muted-foreground">in {duration(state.took)} seconds</span>
            )}
            {bad.length > 0 && <span className="text-destructive">{bad.length} failed</span>}
          </p>
          <div aria-hidden className="grid gap-1 max-lg:hidden">
            <i className="h-1.5 rounded-full bg-input" style={{ width: `${(before / longest) * 100}%` }} />
            <i className="h-1.5 rounded-full bg-primary" style={{ width: `${(after / longest) * 100}%` }} />
          </div>
          <p className="text-sm">
            {fileSize(before)} before, {fileSize(after)} now.{' '}
            <strong className={cn('font-semibold', after < before && 'text-success')}>{change(before, after)}</strong>.
          </p>
          {stale > 0 && (
            <Hint>{stale === 1 ? 'One image was' : `${stale} images were`} made with earlier options.</Hint>
          )}
        </div>
      )}
      {again.length > 1 && (
        <Button variant="link" className="justify-start" onClick={() => queue.start(again)}>
          Retry all failed
        </Button>
      )}
      {todo.length > 0 && (
        <Button variant={done.length && !stale ? 'outline' : 'default'} onClick={() => queue.start()}>
          {queue.words.do}{' '}
          {stale === todo.length ? (todo.length === 1 ? 'again' : `${todo.length} again`) : many(todo.length, 'image')}
        </Button>
      )}
      {done.length > 0 && (
        <Button variant={stale ? 'outline' : 'default'} disabled={saving != null} onClick={() => void save()}>
          <Download />
          {saving
            ? `Preparing ZIP, ${Math.round(saving * 100)}%`
            : done.length === 1
              ? 'Download'
              : saveAs === 'zip'
                ? 'Download all as ZIP'
                : `Download ${done.length} files`}
        </Button>
      )}
    </div>
  );
}
