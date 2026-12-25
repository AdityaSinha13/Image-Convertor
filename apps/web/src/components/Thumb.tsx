import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { ImageItem } from '@/stores/library';

export function Thumb({ item, className }: { item: ImageItem; className?: string }) {
  return (
    <span
      className={cn(
        'grid place-items-center overflow-hidden rounded-[9px] text-[13px] font-semibold',
        item.state === 'bad' ? 'bg-destructive-soft text-destructive' : 'bg-secondary text-muted-foreground',
        item.thumb && item.alpha && 'checkerboard-sm',
        className,
      )}
    >
      {item.thumb ? (
        <img src={item.thumb} alt="" draggable={false} className="size-full object-contain" />
      ) : item.state === 'load' ? (
        <LoaderCircle className="size-5 animate-spin" />
      ) : (
        (item.ext || '?').slice(0, 4).toUpperCase()
      )}
    </span>
  );
}
