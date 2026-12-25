import { Check, ChevronDown } from 'lucide-react';
import { Select as S } from 'radix-ui';
import { cn } from '@/lib/cn';

interface SelectProps<T extends string> {
  id?: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange(value: NoInfer<T>): void;
  'aria-label'?: string;
  className?: string;
}

/* Radix keeps the empty string for "nothing chosen", so an empty value travels under another name */
const EMPTY = '__none';

export function Select<T extends string>({ id, value, options, onChange, className, ...aria }: SelectProps<T>) {
  return (
    <S.Root value={value || EMPTY} onValueChange={(v) => onChange((v === EMPTY ? '' : v) as T)}>
      <S.Trigger
        id={id}
        className={cn(
          'flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-3 text-left text-base text-foreground pointer-fine:text-[15px]',
          className,
        )}
        {...aria}
      >
        <span className="truncate">
          <S.Value />
        </span>
        <S.Icon>
          <ChevronDown className="size-4 text-muted-foreground" />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content
          position="popper"
          sideOffset={4}
          collisionPadding={8}
          className="z-60 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) animate-pop overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-lift"
        >
          <S.Viewport className="p-1">
            {options.map(([v, label]) => (
              <S.Item
                key={v}
                value={v || EMPTY}
                className="relative flex min-h-10 cursor-pointer items-center rounded-sm py-1.5 pr-9 pl-2.5 text-[15px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
              >
                <S.ItemText>{label}</S.ItemText>
                <S.ItemIndicator className="absolute right-2.5">
                  <Check className="size-4" />
                </S.ItemIndicator>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
