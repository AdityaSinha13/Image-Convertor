import { Slider as S } from 'radix-ui';

interface SliderProps {
  id: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Id of the element that names it. */
  labelledBy: string;
  /** What a screen reader says for the value. */
  valueText?: string;
  onChange(value: number): void;
  onCommit?(value: number): void;
}

export function Slider({ id, value, min, max, step = 1, labelledBy, valueText, onChange, onCommit }: SliderProps) {
  return (
    <S.Root
      value={[value]}
      min={min}
      max={max}
      step={step}
      onValueChange={([v]) => onChange(v)}
      onValueCommit={([v]) => onCommit?.(v)}
      className="relative flex h-7 w-full cursor-pointer touch-pan-y items-center select-none"
    >
      <S.Track className="relative h-1 grow overflow-hidden rounded-full bg-input">
        <S.Range className="absolute h-full bg-primary" />
      </S.Track>
      <S.Thumb
        id={id}
        aria-labelledby={labelledBy}
        aria-valuetext={valueText}
        className="block size-5 rounded-full border border-input bg-white shadow-[0_1px_4px_#0004]"
      />
    </S.Root>
  );
}
