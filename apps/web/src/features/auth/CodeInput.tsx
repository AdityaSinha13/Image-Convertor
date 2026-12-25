import { CODE_LENGTH } from '@pixelvolt/shared';
import { motion } from 'framer-motion';
import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';

interface CodeInputProps {
  value: string;
  onChange(value: string): void;
  onComplete(value: string): void;
  invalid: boolean;
  good: boolean;
  describedBy: string;
}

/** Six boxes that behave like one: typing moves on, Backspace moves back, and a pasted code fills them all. */
export function CodeInput({ value, onChange, onComplete, invalid, good, describedBy }: CodeInputProps) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  // The boxes that are filled right now. A handler that runs before the next drawing would see the old value.
  const filled = useRef(0);
  const focus = (i: number) => boxes.current[Math.max(0, Math.min(CODE_LENGTH - 1, i))]?.focus();
  useEffect(() => focus(0), []);
  useEffect(() => {
    filled.current = value.length;
    // After a wrong code the person starts again at the first box
    if (!value && invalid) focus(0);
  }, [value, invalid]);

  const put = (digits: string, at: number) => {
    const next = (value.slice(0, at) + digits + value.slice(at + digits.length)).slice(0, CODE_LENGTH);
    filled.current = next.length;
    onChange(next);
    focus(at + digits.length);
    if (next.length === CODE_LENGTH && next !== value) onComplete(next);
  };
  const keys = (e: KeyboardEvent, i: number) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      // The boxes always fill from the left, so there is never a gap
      const at = value[i] ? i : i - 1;
      filled.current = Math.max(0, at);
      onChange(value.slice(0, filled.current));
      focus(at);
    } else if (e.key === 'ArrowLeft') focus(i - 1);
    else if (e.key === 'ArrowRight') focus(Math.min(i + 1, value.length));
  };
  const paste = (e: ClipboardEvent) => {
    e.preventDefault();
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH);
    if (!digits) return;
    filled.current = digits.length;
    onChange(digits);
    focus(digits.length);
    if (digits.length === CODE_LENGTH) onComplete(digits);
  };
  return (
    <div role="group" aria-label="Verification code" className="grid grid-cols-6 gap-2 sm:gap-2.5">
      {Array.from({ length: CODE_LENGTH }, (_, i) => (
        <motion.div
          key={i}
          animate={value[i] ? { y: [0, -5, 0], scale: [1, 1.05, 1] } : { y: 0, scale: 1 }}
          transition={{ duration: 0.24, delay: good ? i * 0.05 : 0 }}
        >
          <input
            ref={(e) => void (boxes.current[i] = e)}
            value={value[i] ?? ''}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, '');
              // A phone may put the whole code from the message into the first box
              if (digits.length > 2) return put(digits.slice(0, CODE_LENGTH), 0);
              const typed = digits.length > 1 ? (digits[0] === value[i] ? digits[1] : digits[0]) : digits;
              if (typed) put(typed, Math.min(i, value.length));
            }}
            onKeyDown={(e) => keys(e, i)}
            onPaste={paste}
            onFocus={(e) => (i > filled.current ? focus(filled.current) : e.target.select())}
            inputMode="numeric"
            autoComplete={i ? 'off' : 'one-time-code'}
            aria-label={`Digit ${i + 1} of ${CODE_LENGTH}`}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={cn(
              'aspect-[5/6] w-full rounded-xl border bg-white/[.045] text-center font-display text-[clamp(22px,6vw,30px)] font-bold transition-[border-color,background-color,box-shadow] duration-200 outline-none focus:border-[#a27bff] focus:shadow-[0_0_0_4px_#8450ff38]',
              good
                ? 'border-success bg-success/15 text-success'
                : invalid
                  ? 'border-destructive'
                  : value[i]
                    ? 'border-[#8f78d8] bg-white/[.09]'
                    : 'border-[#4d4374]',
            )}
          />
        </motion.div>
      ))}
    </div>
  );
}
