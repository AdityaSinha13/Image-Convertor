import {
  copyCanvas,
  decodeFile,
  explain,
  fileSize,
  FORMAT_OF,
  FORMATS,
  loadSource,
  resized,
  sniff,
} from '@pixelvolt/image-engine';
import { useQuery } from '@tanstack/react-query';
import { Download, LoaderCircle } from 'lucide-react';
import { ZoomCompare } from '@/components/CompareView';
import { Hint } from '@/components/fields';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { saveFile } from '@/lib/save';
import { getItem } from '@/stores/library';
import { optionsFor, type ImageQueue, type Job } from '@/stores/queue';

interface CompareDialogProps {
  queue: ImageQueue;
  job: Job & { out: NonNullable<Job['out']> };
  name: string;
  onClose(): void;
}

/** Opens the original and the finished file, both as they really are, at the same size. */
export function CompareDialog({ queue, job, name, onClose }: CompareDialogProps) {
  const item = getItem(job.imageId);
  const { data, error } = useQuery({
    queryKey: ['compare', job.id, job.sign],
    gcTime: 0, // two full-size pictures are too large to keep
    enabled: !!item,
    queryFn: async () => {
      const source = await loadSource(item!);
      const kind = await sniff(job.out.blob);
      const after = (await decodeFile(job.out.blob, kind)).pic;
      const options = optionsFor(item!, queue.state.options);
      const same = resized(source, options);
      const format = FORMAT_OF[kind];
      return {
        before: same === source ? copyCanvas(source) : same,
        after,
        kind,
        loses: !!format && FORMATS[format].lossy,
      };
    },
  });
  return (
    <Dialog
      open
      onOpenChange={onClose}
      width="wide"
      title={item?.file.name ?? name}
      footer={
        <Button variant="default" onClick={() => void saveFile(name, job.out.blob)}>
          <Download /> Download
        </Button>
      }
    >
      {data && item ? (
        <div className="grid gap-3 text-center">
          <ZoomCompare
            before={data.before}
            after={data.after}
            beforeLabel={`Original, ${fileSize(item.file.size)}`}
            afterLabel={`${data.kind}, ${fileSize(job.out.blob.size)}`}
          />
          <Hint>
            {data.loses
              ? 'This version loses some detail. Look at edges, text and smooth skies at 100% to judge it.'
              : 'This version keeps every pixel.'}
          </Hint>
        </div>
      ) : (
        <p className="flex min-h-[40vh] items-center justify-center gap-2.5 text-muted-foreground">
          {error ? (
            explain(error)
          ) : (
            <>
              <LoaderCircle className="size-5 animate-spin" /> Preparing the comparison
            </>
          )}
        </p>
      )}
    </Dialog>
  );
}
