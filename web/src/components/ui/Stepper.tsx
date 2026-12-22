import { Minus, Plus } from 'lucide-react';

interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}

export function Stepper({ value, onChange, min = 1, max = 20 }: StepperProps) {
  const step = (delta: number) => {
    const next = Math.min(max, Math.max(min, value + delta));
    if (next !== value) onChange(next);
  };

  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-line bg-paper p-1 shadow-soft">
      <button
        type="button"
        onClick={() => step(-1)}
        disabled={value <= min}
        className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
        aria-label="Decrease party size"
      >
        <Minus className="h-4 w-4" />
      </button>
      <span className="w-12 text-center text-lg font-semibold tabular-nums text-ink">
        {value}
      </span>
      <button
        type="button"
        onClick={() => step(1)}
        disabled={value >= max}
        className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
        aria-label="Increase party size"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}