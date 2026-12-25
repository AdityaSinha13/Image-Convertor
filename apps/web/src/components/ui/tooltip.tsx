import { Tooltip as T } from 'radix-ui';
import type { ReactNode } from 'react';
import { Button, type ButtonProps } from './button';

export const TooltipProvider = T.Provider;

// A touch screen has nothing to hover with, and the label would cover what was just tapped
const hovers = matchMedia('(hover: hover)').matches;

export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  if (!hovers) return children;
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          sideOffset={4}
          collisionPadding={8}
          className="z-70 animate-fade rounded-[7px] bg-foreground px-2.5 py-1.5 text-[13px] leading-tight font-medium text-background"
        >
          {label}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}

/** A button that shows only an icon. Its label is read out and shown on hover. */
export function IconButton({ label, variant = 'ghost', ...props }: ButtonProps & { label: string }) {
  return (
    <Tooltip label={label}>
      <Button size="icon" variant={variant} aria-label={label} {...props} />
    </Tooltip>
  );
}
