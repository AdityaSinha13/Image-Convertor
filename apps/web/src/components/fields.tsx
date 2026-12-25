/* Labelled controls. Every tool builds its options from these. */
import { useId, useState, type ReactNode } from 'react';
import { clamp } from '@pixelvolt/image-engine';
import { Input } from './ui/input';
import { Segments } from './ui/segments';
import { Select } from './ui/select';
import { Slider } from './ui/slider';
import { Switch } from './ui/switch';

export const Hint = ({ children }: { children: ReactNode }) => (
  <p className="text-[13px] leading-snug text-muted-foreground">{children}</p>
);

interface FieldProps {
  label: string;
  hint?: ReactNode;
}

/** A label above a control. The control gets the id that ties them together. */
export function Field({ label, hint, children }: FieldProps & { children(id: string): ReactNode }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children(id)}
      {hint && <Hint>{hint}</Hint>}
    </div>
  );
}

interface ChoiceProps<T extends string> extends FieldProps {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange(value: NoInfer<T>): void;
}

export const SelectField = <T extends string>({ label, hint, ...props }: ChoiceProps<T>) => (
  <Field label={label} hint={hint}>
    {(id) => <Select id={id} {...props} />}
  </Field>
);

export function SegmentField<T extends string>({
  label,
  hint,
  look,
  ...props
}: ChoiceProps<T> & { look?: 'bar' | 'grid' }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <span id={id} className="text-sm font-medium">
        {label}
      </span>
      <Segments aria-labelledby={id} look={look} {...props} />
      {hint && <Hint>{hint}</Hint>}
    </div>
  );
}

interface SliderFieldProps extends FieldProps {
  value: number;
  min: number;
  max: number;
  format?(value: number): string;
  onChange(value: number): void;
  onCommit?(value: number): void;
}

export function SliderField({ label, hint, format = String, ...props }: SliderFieldProps) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <div className="flex justify-between gap-2 text-sm">
        <span id={`${id}l`} className="font-medium">
          {label}
        </span>
        <output htmlFor={id} className="text-muted-foreground tabular-nums">
          {format(props.value)}
        </output>
      </div>
      <Slider id={id} labelledBy={`${id}l`} valueText={format(props.value)} {...props} />
      {hint && <Hint>{hint}</Hint>}
    </div>
  );
}

export function SwitchField({
  label,
  hint,
  ...props
}: FieldProps & { checked: boolean; onChange(value: boolean): void }) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {hint && <small className="block text-[13px] leading-snug font-normal text-muted-foreground">{hint}</small>}
      </label>
      <Switch id={id} {...props} />
    </div>
  );
}

interface TextFieldProps extends FieldProps {
  value: string;
  onChange(value: string): void;
  maxLength?: number;
  /** Runs when the person leaves the box. */
  onDone?(): void;
}

export const TextField = ({ label, hint, value, onChange, onDone, maxLength = 80 }: TextFieldProps) => (
  <Field label={label} hint={hint}>
    {(id) => (
      <Input
        id={id}
        value={value}
        maxLength={maxLength}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onDone}
      />
    )}
  </Field>
);

interface NumberFieldProps extends FieldProps {
  value: number;
  onChange(value: number): void;
  min?: number;
  max?: number;
  placeholder?: string;
}

/** Whole numbers. What is typed is checked when the person leaves the box or presses Enter. 0 shows as empty. */
export function NumberField({ label, hint, value, onChange, min = 1, max = 30000, placeholder }: NumberFieldProps) {
  const [typed, setTyped] = useState<string | null>(null);
  const commit = () => {
    if (typed == null) return;
    const n = typed.trim() === '' ? 0 : Math.round(clamp(Number(typed), min, max));
    setTyped(null);
    if (Number.isFinite(n) && n !== value) onChange(n);
  };
  return (
    <Field label={label} hint={hint}>
      {(id) => (
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          placeholder={placeholder}
          value={typed ?? (value || '')}
          onChange={(e) => setTyped(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
        />
      )}
    </Field>
  );
}

/** Reads #abc, abc, #aabbcc or aabbcc. Returns null for anything else. */
export function readHex(text: string): string | null {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(text.trim());
  if (!m) return null;
  const x = m[1].toLowerCase();
  return '#' + (x.length === 3 ? [...x].map((c) => c + c).join('') : x);
}

export function ColourField({
  label,
  hint,
  value,
  onChange,
}: FieldProps & { value: string; onChange(value: string): void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const commit = () => {
    const hex = typed == null ? null : readHex(typed);
    setTyped(null);
    if (hex && hex !== value) onChange(hex);
  };
  return (
    <Field label={label} hint={hint}>
      {(id) => (
        <div className="flex gap-2">
          <input
            type="color"
            aria-label={`${label}, picker`}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="h-11 w-[52px] shrink-0 cursor-pointer rounded-md border border-input bg-card p-1"
          />
          <Input
            id={id}
            value={typed ?? value}
            maxLength={7}
            spellCheck={false}
            onChange={(e) => setTyped(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && commit()}
          />
        </div>
      )}
    </Field>
  );
}
