import { CircleCheck, TriangleAlert } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';

/** Messages at the bottom of the screen, or at the top on a phone, where the buttons are at the bottom. */
export function Toaster({ top }: { top: boolean }) {
  return (
    <Sonner
      position={top ? 'top-center' : 'bottom-center'}
      offset={top ? { top: 70 } : { bottom: 22 }}
      mobileOffset={{ top: 70, left: 16, right: 16 }}
      visibleToasts={3}
      expand
      gap={8}
      icons={{
        success: <CircleCheck className="size-[19px] text-[#7fd6a4]" />,
        warning: <TriangleAlert className="size-[19px] text-[#ff9a6b]" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-full min-h-12 items-center gap-2.5 rounded-[13px] bg-[#0c1724] px-4 py-2 font-sans text-[15px] leading-snug text-white shadow-[0_12px_32px_-8px_#0007] sm:w-fit sm:max-w-[560px] sm:left-0 sm:right-0 sm:mx-auto',
          actionButton: '-mr-2 ml-auto min-h-10 shrink-0 rounded-md px-2.5 font-semibold text-[#f6cf73]',
        },
      }}
    />
  );
}
