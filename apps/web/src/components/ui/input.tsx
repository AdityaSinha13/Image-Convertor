import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export const Input = ({ className, type = 'text', ...props }: ComponentProps<'input'>) => (
  <input
    type={type}
    className={cn(
      'min-h-11 w-full rounded-md border border-input bg-card px-3 text-base text-foreground pointer-fine:text-[15px]',
      className,
    )}
    {...props}
  />
);
