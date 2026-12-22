import { motion } from 'framer-motion';
import { Hourglass, ShieldCheck, X } from 'lucide-react';
import { Button } from '../ui/Button';

interface HoldTickerBarProps {
  tableNumber: string;
  heldFor: string;
  fractionLeft: number;
  onRelease: () => void;
  onReserve: () => void;
}

export function HoldTickerBar({ tableNumber, heldFor, fractionLeft, onRelease, onReserve }: HoldTickerBarProps) {
  const isBlocked = fractionLeft <= 0.3;

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed inset-x-0 top-16 z-30 flex justify-center px-4"
    >
      <div className="flex w-full max-w-2xl items-center gap-3 overflow-hidden rounded-2xl border border-hold-border/40 bg-[#FFFDF9] px-4 py-3 shadow-hold-glow backdrop-blur-md">
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
          <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full -rotate-90">
            <circle cx="20" cy="20" r="16" fill="none" stroke="#F3D9B0" strokeWidth="3" />
            <motion.circle
              cx="20"
              cy="20"
              r="16"
              fill="none"
              stroke={isBlocked ? '#F97316' : '#D4AF37'}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="100.5"
              animate={{ strokeDashoffset: 100.5 * (1 - fractionLeft) }}
              transition={{ duration: 1, ease: 'linear' }}
            />
          </svg>
          <Hourglass className="h-4 w-4 text-[#B45309]" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">
            Table {tableNumber} held for{' '}
            <span className={cnTabular(isBlocked)}>{heldFor}</span>
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Complete your reservation before the timer runs out
          </p>
        </div>

        <Button size="sm" onClick={onReserve} className="shrink-0">
          Reserve now
        </Button>
        <button
          type="button"
          onClick={onRelease}
          className="shrink-0 rounded-full p-2 text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink"
          aria-label="Release hold"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
  );
}

function cnTabular(isBlocked: boolean): string {
  return `tabular-nums font-bold ${isBlocked ? 'text-hold-border' : 'text-[#B45309]'}`;
}