/* A list of images beside a panel of options. The Compressor and Resizer will use this too. */
import { FolderOpen, Pause, Play, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { DropZone } from '@/components/DropZone';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { IconButton } from '@/components/ui/tooltip';
import { many, timeLeft } from '@/lib/text';
import { canPickFolder, pickFiles } from '@/stores/intake';
import { useLibrary } from '@/stores/library';
import { useWholeQueue, type ImageQueue, type Job } from '@/stores/queue';
import { CompareDialog } from './CompareDialog';
import { JobRow } from './JobRow';
import { QueueActions } from './QueueActions';

interface QueueScreenProps {
  queue: ImageQueue;
  onImages(ids: string[]): void;
  emptyTitle: string;
  emptyText: string;
  options: ReactNode;
}

export function QueueScreen({ queue, onImages, emptyTitle, emptyText, options }: QueueScreenProps) {
  const state = useWholeQueue(queue);
  const items = useLibrary((s) => s.items);
  const order = useLibrary((s) => s.order);
  const [comparing, setComparing] = useState<string | null>(null);
  const names = useMemo(() => queue.names(state, items), [queue, state, items]);

  const listed = new Set(state.order.map((id) => state.jobs[id].imageId));
  const others = order.filter((id) => items[id].state !== 'bad' && !listed.has(id));
  const finished = queue.list(state).filter((j) => j.state === 'done');
  const compared = comparing ? state.jobs[comparing] : undefined;

  return (
    <div className="grid items-start gap-5 max-lg:gap-3.5 lg:grid-cols-[minmax(0,1fr)_340px]">
      {state.order.length ? (
        <Card className="@container">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-3 pr-3 pl-[18px]">
            <h2>{many(state.order.length, 'image')}</h2>
            <span className="flex-1" />
            {others.length > 0 && (
              <Button variant="link" onClick={() => onImages(others)}>
                Add {others.length} from workspace
              </Button>
            )}
            {finished.length > 0 && state.phase === 'idle' && (
              <Button variant="link" onClick={() => queue.remove(finished)}>
                Clear finished
              </Button>
            )}
            {canPickFolder && (
              <IconButton label="Add a folder" onClick={() => pickFiles('folder', onImages)}>
                <FolderOpen />
              </IconButton>
            )}
          </div>
          {state.phase !== 'idle' && <RunProgress queue={queue} />}
          <ul aria-label="Images">
            {state.order.map((id) => (
              <JobRow key={id} queue={queue} jobId={id} name={names.get(id)!} onCompare={setComparing} />
            ))}
          </ul>
        </Card>
      ) : (
        <DropZone title={emptyTitle} text={emptyText} onImages={onImages} />
      )}
      <aside
        aria-label="Options"
        className="max-lg:contents lg:sticky lg:top-[88px] lg:flex lg:max-h-[calc(100dvh-112px)] lg:flex-col lg:rounded-lg lg:border lg:bg-card lg:shadow-card"
      >
        <div className="grid gap-4 p-[18px] max-lg:rounded-lg max-lg:border max-lg:bg-card lg:overflow-y-auto">
          {options}
        </div>
        <QueueActions queue={queue} />
      </aside>
      {compared?.out && (
        <CompareDialog
          queue={queue}
          job={compared as Job & { out: NonNullable<Job['out']> }}
          name={names.get(compared.id)!}
          onClose={() => setComparing(null)}
        />
      )}
    </div>
  );
}

function RunProgress({ queue }: { queue: ImageQueue }) {
  const { jobs, order, phase } = useWholeQueue(queue);
  const [left, setLeft] = useState(0);
  // The estimate changes with time, not only when an image finishes
  useEffect(() => {
    const t = setInterval(() => setLeft(queue.left()), 500);
    return () => clearInterval(t);
  }, [queue]);
  const list = order.map((id) => jobs[id]);
  const all = list.filter((j) => j.state !== 'idle' && j.state !== 'stopped').length;
  const done = list.filter((j) => j.state === 'done' || j.state === 'bad').length;
  const paused = phase === 'paused';
  return (
    <div className="grid gap-2.5 border-t bg-accent px-[18px] py-3.5">
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        <b className="font-semibold">
          {paused ? 'Paused' : `${queue.words.doing} ${Math.min(done + 1, all)} of ${all}`}
        </b>
        <span className="text-muted-foreground">
          {paused ? 'Images in progress finish first.' : left ? timeLeft(left) : ''}
        </span>
      </div>
      <Progress label="Images finished" value={done} max={all} />
      <div className="flex flex-wrap gap-2">
        {paused ? (
          <Button onClick={() => queue.resume()}>
            <Play /> Resume
          </Button>
        ) : (
          <Button onClick={() => queue.pause()}>
            <Pause /> Pause
          </Button>
        )}
        <Button onClick={() => queue.cancel()}>
          <X /> Cancel
        </Button>
      </div>
    </div>
  );
}
