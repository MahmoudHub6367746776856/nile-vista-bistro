import type { ReactNode } from 'react';
import type { ReservationStatus } from '../../types';
import { STATUS_LABELS, STATUS_TONES } from '../../utils/format';
import { cn } from '../lib/cn';

type BadgeTone = 'gold' | 'muted' | 'emerald' | 'amber' | 'slate' | 'violet';

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const TONES: Record<BadgeTone, string> = {
  gold: 'text-[#8A6D1F] bg-gold/15 ring-gold/40',
  muted: 'text-ink-muted bg-paper ring-line',
  emerald: 'text-emerald-700 bg-emerald-500/10 ring-emerald-500/40',
  amber: 'text-amber-700 bg-amber-500/10 ring-amber-500/40',
  slate: 'text-sky-700 bg-sky-500/10 ring-sky-500/40',
  violet: 'text-violet-700 bg-violet-500/10 ring-violet-500/40',
};

export function Badge({ children, tone = 'gold', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status, className }: { status: ReservationStatus; className?: string }) {
  const tone = STATUS_TONES[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider',
        tone.bg,
        tone.text,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} />
      {STATUS_LABELS[status]}
    </span>
  );
}