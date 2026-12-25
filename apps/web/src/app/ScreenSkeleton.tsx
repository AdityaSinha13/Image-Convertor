import { Skeleton } from '@/components/ui/skeleton';

/** Shown while a screen's code is on its way. */
export const ScreenSkeleton = () => (
  <div aria-hidden className="grid gap-5 p-6 md:grid-cols-[1fr_340px]">
    <Skeleton className="h-[60vh]" />
    <Skeleton className="h-[60vh] max-md:hidden" />
  </div>
);
