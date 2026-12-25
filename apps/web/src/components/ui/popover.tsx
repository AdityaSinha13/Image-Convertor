import { Popover as P } from 'radix-ui';
import type { ReactNode } from 'react';

interface PopoverProps {
  trigger: ReactNode;
  label: string;
  children: ReactNode;
  /** Leave out to let it look after itself. */
  open?: boolean;
  onOpenChange?(open: boolean): void;
}

export function Popover({ trigger, label, children, open, onOpenChange }: PopoverProps) {
  return (
    <P.Root open={open} onOpenChange={onOpenChange}>
      <P.Trigger asChild>{trigger}</P.Trigger>
      <P.Portal>
        <P.Content
          aria-label={label}
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="z-60 max-h-[min(70vh,560px)] w-[min(380px,calc(100vw-24px))] animate-pop overflow-y-auto overscroll-contain rounded-lg border bg-popover text-popover-foreground shadow-lift outline-none"
        >
          {children}
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}
