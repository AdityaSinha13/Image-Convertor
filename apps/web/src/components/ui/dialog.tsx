import { X } from 'lucide-react';
import { Dialog as D } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button } from './button';

const WIDTH = { narrow: 'max-w-[420px]', default: 'max-w-[560px]', wide: 'max-w-[1160px]' };

interface DialogProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: keyof typeof WIDTH;
}

export function Dialog({ open, onOpenChange, title, children, footer, width = 'default' }: DialogProps) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 animate-fade bg-[#080f19a6]" />
        <D.Content
          aria-describedby={undefined}
          className={cn(
            'fixed inset-0 z-50 m-auto flex h-fit max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] animate-pop flex-col overflow-hidden rounded-lg border bg-card text-foreground shadow-[0_24px_64px_-16px_#0008] outline-none',
            WIDTH[width],
          )}
        >
          <header className="flex items-center justify-between gap-3 border-b py-2.5 pr-2.5 pl-5">
            <D.Title className="[overflow-wrap:anywhere]">{title}</D.Title>
            <D.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X />
              </Button>
            </D.Close>
          </header>
          <div className="overflow-y-auto overscroll-contain p-5">{children}</div>
          {footer && <footer className="flex justify-end gap-2 border-t px-5 py-3">{footer}</footer>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

interface ConfirmProps extends Pick<DialogProps, 'open' | 'onOpenChange' | 'title'> {
  text: string;
  yes: string;
  onConfirm(): void;
}

export function ConfirmDialog({ text, yes, onConfirm, ...props }: ConfirmProps) {
  return (
    <Dialog
      {...props}
      width="narrow"
      footer={
        <>
          <Button onClick={() => props.onOpenChange(false)}>Cancel</Button>
          <Button
            variant="default"
            onClick={() => {
              props.onOpenChange(false);
              onConfirm();
            }}
          >
            {yes}
          </Button>
        </>
      }
    >
      <p>{text}</p>
    </Dialog>
  );
}
