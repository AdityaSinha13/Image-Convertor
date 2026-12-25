/* The pieces the account forms are made of. */
import { motion, useAnimationControls } from 'framer-motion';
import { CircleAlert, CircleCheck, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { isApiError } from '@/lib/api';

const box =
  'min-h-[52px] w-full rounded-xl border bg-white/[.045] px-4 text-base text-foreground transition-[border-color,background-color,box-shadow] duration-150 outline-none placeholder:text-[#8f86ad] hover:border-[#6d5fa3] focus:border-[#a27bff] focus:bg-white/[.07] focus:shadow-[0_0_0_4px_#8450ff38]';

interface TextProps extends Omit<ComponentProps<'input'>, 'onChange' | 'value'> {
  label: string;
  value: string;
  onChange(value: string): void;
  error?: ReactNode;
  /** Shows that the field is finished. */
  good?: boolean;
  children?: ReactNode;
  /** Beside the label. */
  aside?: ReactNode;
}

export function Text({ label, value, onChange, error, good, children, aside, className, ...props }: TextProps) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {aside}
      </div>
      <div className="relative">
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}e` : undefined}
          className={cn(box, error ? 'border-destructive' : 'border-[#4d4374]', good && 'pr-12', className)}
          {...props}
        />
        {good && !children && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute inset-y-0 right-4 grid place-items-center"
          >
            <CircleCheck aria-hidden className="size-5 text-success" />
          </motion.span>
        )}
        {children}
      </div>
      <Problem id={`${id}e`}>{error}</Problem>
    </div>
  );
}

export const Problem = ({ id, children }: { id?: string; children: ReactNode }) => (
  <div id={id} aria-live="polite" className="text-sm leading-snug text-destructive empty:hidden">
    {children}
  </div>
);

export function Password(props: Omit<TextProps, 'type' | 'children' | 'good'>) {
  const [shown, setShown] = useState(false);
  return (
    <Text {...props} type={shown ? 'text' : 'password'} spellCheck={false} autoCapitalize="none" className="pr-14">
      <button
        type="button"
        aria-label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        onClick={() => setShown(!shown)}
        className="absolute top-1 right-1 grid size-11 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
      >
        {shown ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </Text>
  );
}

export function Submit({
  busy,
  done,
  children,
  ...props
}: ComponentProps<'button'> & { busy?: boolean; done?: boolean }) {
  return (
    <button
      type="submit"
      aria-disabled={busy || done}
      className="group relative inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-xl bg-(image:--volt) bg-[length:180%_100%] px-6 text-base font-semibold text-white shadow-[0_10px_34px_-14px_#a14bff] transition-[background-position,box-shadow,transform] duration-300 ease-out-soft hover:bg-[position:85%_0] hover:shadow-[0_14px_44px_-10px_#a14bff] active:scale-[.985] aria-disabled:cursor-default"
      {...props}
    >
      {busy && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
      {done && <CircleCheck aria-hidden className="size-5" />}
      {children}
    </button>
  );
}

/** A form that shivers a little when it is refused, and puts the cursor on the first problem. */
export function Form({
  onSubmit,
  refused,
  children,
  className,
}: {
  onSubmit(): void;
  refused: number;
  children: ReactNode;
  className?: string;
}) {
  const controls = useAnimationControls();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!refused) return;
    void controls.start({ x: [0, -7, 6, -4, 2, 0], transition: { duration: 0.36 } });
    form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus();
  }, [refused, controls]);
  return (
    <motion.form
      ref={form}
      noValidate
      animate={controls}
      className={cn('grid gap-5', className)}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {children}
    </motion.form>
  );
}

export function Alert({ children, good }: { children: ReactNode; good?: boolean }) {
  if (!children) return null;
  const Icon = good ? CircleCheck : CircleAlert;
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      role={good ? 'status' : 'alert'}
      className={cn(
        'flex gap-3 rounded-xl border px-4 py-3 text-[15px] leading-snug',
        good ? 'border-success/35 bg-success/10' : 'border-destructive/40 bg-destructive-soft',
      )}
    >
      <Icon aria-hidden className={cn('mt-px size-5 shrink-0', good ? 'text-success' : 'text-destructive')} />
      <div>{children}</div>
    </motion.div>
  );
}

export const link = 'font-medium text-accent-foreground underline-offset-[3px] hover:underline';

/** Runs a request once at a time and keeps what went wrong. */
export function useSend() {
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState(0);
  const [problem, setProblem] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const refuse = () => setRefused((n) => n + 1);
  /** `other` may deal with an error itself, and then returns true. */
  const send = async (work: () => Promise<void>, other?: (e: unknown) => boolean) => {
    if (busy) return;
    setBusy(true);
    setProblem('');
    setFields({});
    try {
      await work();
    } catch (e) {
      if (!other?.(e)) {
        if (!isApiError(e)) console.error(e);
        const named = isApiError(e) ? e.fields : {};
        setFields(named);
        if (!Object.keys(named).length) setProblem(isApiError(e) ? e.message : 'Something went wrong. Try again.');
        refuse();
      }
    } finally {
      setBusy(false);
    }
  };
  return { busy, problem, setProblem, fields, setFields, refused, refuse, send };
}
