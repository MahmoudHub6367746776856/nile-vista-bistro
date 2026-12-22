import { motion } from 'framer-motion';
import { Armchair, Check, Users } from 'lucide-react';
import type { FloorPlanTable } from '../../types';
import { cn } from '../lib/cn';

interface TableListRowProps {
  table: FloorPlanTable;
  zoneName: string;
  partySize: number;
  selected: boolean;
  holdPending: boolean;
  onSelect: (table: FloorPlanTable) => void;
}

const STATUS_STYLE: Record<FloorPlanTable['status'], { label: string; text: string; dot: string }> = {
  AVAILABLE: { label: 'Available', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  HELD: { label: 'On hold', text: 'text-amber-700', dot: 'bg-amber-500 animate-pulse' },
  OCCUPIED: { label: 'Occupied', text: 'text-ink-muted', dot: 'bg-ink-faint' },
};

export function TableListRow({
  table,
  zoneName,
  partySize,
  selected,
  holdPending,
  onSelect,
}: TableListRowProps) {
  const status = STATUS_STYLE[table.status];
  const disabled = table.status !== 'AVAILABLE' || holdPending;
  const needsDeposit = partySize >= 6;
  const fit =
    partySize <= table.maxCapacity && partySize >= table.minCapacity
      ? 'perfect'
      : partySize < table.minCapacity
        ? 'tight'
        : 'shared';

  return (
    <motion.button
      type="button"
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={() => !disabled && onSelect(table)}
      disabled={disabled}
      className={cn(
        'w-full rounded-2xl border p-3.5 text-left transition-all',
        selected
          ? 'border-ink bg-ink text-white shadow-elevated'
          : disabled
            ? 'border-line/70 bg-paper/70 opacity-60'
            : 'border-line bg-surface shadow-soft hover:border-ink/30 hover:bg-paper',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Armchair className={cn('h-4 w-4', selected ? 'text-[#D4AF37]' : 'text-ink-muted')} />
            <span className={cn('font-serif text-base font-medium', selected ? 'text-white' : 'text-ink')}>
              Table {table.tableNumber}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-muted">{zoneName}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-medium text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" /> {table.minCapacity}–{table.maxCapacity}
            </span>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
                selected ? 'bg-white/10 text-white/80' : 'bg-ink/[0.05] text-ink-muted',
              )}
            >
              {fit === 'perfect' ? 'Fits you' : fit === 'tight' ? 'Romantic fit' : 'Shareable'}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold', selected ? 'text-amber-300' : status.text)}>
            <span className={cn('h-1.5 w-1.5 rounded-full', selected ? 'bg-amber-400' : status.dot)} />
            {selected ? 'Held' : status.label}
          </span>
          {table.status === 'AVAILABLE' ? (
            <span
              className={cn(
                'rounded-full border px-2.5 py-1 text-[10px] font-semibold',
                needsDeposit
                  ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#8A6D1F]'
                  : 'border-emerald-600/40 bg-emerald-500/10 text-emerald-700',
              )}
            >
              {needsDeposit ? 'Deposit required' : 'No deposit'}
            </span>
          ) : null}
        </div>
      </div>

      {selected ? (
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#1D1D1F]">
          <Check className="h-3.5 w-3.5" /> Selected · held 10 min
        </span>
      ) : null}
    </motion.button>
  );
}