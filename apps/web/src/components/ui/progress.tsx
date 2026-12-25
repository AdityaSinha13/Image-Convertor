export function Progress({ value, max = 1, label }: { value: number; max?: number; label: string }) {
  const part = max ? Math.min(1, value / max) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className="h-1.5 overflow-hidden rounded-full bg-input"
    >
      <div
        className="h-full origin-left bg-primary transition-transform duration-200"
        style={{ transform: `scaleX(${part})` }}
      />
    </div>
  );
}
