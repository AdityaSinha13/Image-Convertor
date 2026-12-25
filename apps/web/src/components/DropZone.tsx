import { FolderOpen, Images, Upload } from 'lucide-react';
import { cn } from '@/lib/cn';
import { many } from '@/lib/text';
import { canPickFolder, pickFiles, useIntake } from '@/stores/intake';
import { useLibrary } from '@/stores/library';
import { Button } from './ui/button';

interface DropZoneProps {
  title: string;
  text: string;
  /** Gets the new images, or the ones already open. */
  onImages?(ids: string[]): void;
  className?: string;
}

const sheet =
  'absolute top-2 left-[66px] flex h-[88px] w-[68px] items-end rounded-[11px] border border-input bg-card p-[9px] text-[13px] leading-none font-semibold text-muted-foreground shadow-[0_6px_16px_-8px_#0004] transition-transform duration-250 ease-spring';

/** Dropping is handled for the whole window, so this only shows that it works and offers the other ways. */
export function DropZone({ title, text, onImages, className }: DropZoneProps) {
  const over = useIntake((s) => s.over);
  const ready = useLibrary((s) => s.order.filter((id) => s.items[id].state === 'ready').length);
  return (
    <div
      className={cn(
        'flex min-h-[min(520px,60vh)] flex-col items-center justify-center rounded-md border-[1.5px] border-dashed bg-card px-4 py-[clamp(28px,5vw,56px)] text-center',
        over ? 'border-accent-foreground bg-accent' : 'border-input',
        className,
      )}
    >
      <div aria-hidden className="relative h-[104px] w-[200px]">
        <i
          className={cn(sheet, 'not-italic', over ? '-translate-x-[7px] -rotate-3' : '-translate-x-[52px] -rotate-11')}
        >
          JPG
        </i>
        <i
          className={cn(
            sheet,
            'justify-end not-italic',
            over ? 'translate-x-[7px] rotate-3' : 'translate-x-[52px] rotate-11',
          )}
        >
          HEIC
        </i>
        <i className={cn(sheet, 'items-center justify-center border-transparent bg-primary text-primary-foreground')}>
          <Upload className="size-[30px]" />
        </i>
      </div>
      <h2 className="mt-6 text-[22px] tracking-[-.02em]">{title}</h2>
      <p className="mt-1.5 max-w-[46ch] text-balance text-muted-foreground">{text}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button variant="default" onClick={() => pickFiles('file', onImages)}>
          Choose images
        </Button>
        {canPickFolder && (
          <Button onClick={() => pickFiles('folder', onImages)}>
            <FolderOpen /> Choose folder
          </Button>
        )}
        {onImages && ready > 0 && (
          <Button
            onClick={() => {
              const { order, items } = useLibrary.getState();
              onImages(order.filter((id) => items[id].state === 'ready'));
            }}
          >
            <Images /> Use {many(ready, 'workspace image')}
          </Button>
        )}
      </div>
    </div>
  );
}
