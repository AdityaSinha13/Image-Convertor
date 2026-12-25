import { RadioGroup as R } from 'radix-ui';
import { cn } from '@/lib/cn';

interface SegmentsProps<T extends string> {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange(value: NoInfer<T>): void;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  /** 'grid' shows separate boxes, four to a row. */
  look?: 'bar' | 'grid';
}

/** A few choices, one of which is always on. */
export function Segments<T extends string>({ value, options, onChange, look = 'bar', ...aria }: SegmentsProps<T>) {
  return (
    <R.Root
      value={value}
      onValueChange={(v) => onChange(v as T)}
      className={look === 'bar' ? 'flex gap-0.5 rounded-md bg-secondary p-[3px]' : 'grid grid-cols-4 gap-1.5'}
      {...aria}
    >
      {options.map(([v, label]) => (
        <R.Item
          key={v}
          value={v}
          className={cn(
            'grid min-h-10 flex-auto place-items-center rounded-sm px-2 text-center text-sm leading-tight font-medium',
            look === 'bar'
              ? 'text-muted-foreground data-[state=checked]:bg-card data-[state=checked]:text-foreground data-[state=checked]:shadow-[0_1px_3px_#0003]'
              : 'border border-input data-[state=checked]:border-primary data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground',
          )}
        >
          {label}
        </R.Item>
      ))}
    </R.Root>
  );
}
