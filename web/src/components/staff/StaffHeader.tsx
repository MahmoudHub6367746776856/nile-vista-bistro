import { motion } from 'framer-motion';
import { CheckCircle2, RefreshCcw, UserPlus, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../ui/Button';
import { useStaffOperations } from '../../hooks/useStaffOperations';
import { formatVenueClockSeconds, formatVenueDate, LIVE_STATUS_META } from '../../utils/staffFormat';
import { cn } from '../lib/cn';

interface StaffHeaderProps {
  nowIso: string;
  onWalkIn: () => void;
  onRefresh: () => void;
  refreshing: boolean;
}

export function StaffHeader({ nowIso, onWalkIn, onRefresh, refreshing }: StaffHeaderProps) {
  const { data, metrics } = useStaffOperations();
  const [live, setLive] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setLive((current) => !current), 600);
    return () => window.clearInterval(timer);
  }, []);

  const cleaningCount = data
    ? data.tables.filter((table) => table.liveStatus === 'CLEANING').length
    : 0;

  const chips = data
    ? [
        { label: 'Reserved', value: metrics?.reservedTables ?? 0, status: 'RESERVED' as const },
        { label: 'Seated', value: metrics?.seatedTables ?? 0, status: 'SEATED' as const },
        { label: 'Held', value: metrics?.heldTables ?? 0, status: 'HELD' as const },
        { label: 'Available', value: metrics?.availableTables ?? 0, status: 'AVAILABLE' as const },
        { label: 'Cleaning', value: cleaningCount, status: 'CLEANING' as const },
      ]
    : [];

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-surface/80 px-5 py-4 backdrop-blur-xl"
    >
      <div className="flex items-center gap-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-[#F5F5F7] shadow-soft">
          <span className="font-serif text-lg font-medium">NV</span>
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-serif text-xl font-medium tracking-tight text-ink">Live Operations</h1>
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700 ring-1 ring-inset ring-emerald-500/30">
              <span className={cn('h-1.5 w-1.5 rounded-full bg-emerald-500', live && 'animate-pulse')} />
              Dinner shift
            </span>
          </div>
          <p className="flex items-center gap-2 text-xs text-ink-muted">
            <span className="font-mono text-base font-medium tabular-nums text-ink">
              {formatVenueClockSeconds(nowIso)}
            </span>
            <span className="text-line">·</span>
            <span>{formatVenueDate(nowIso)}</span>
            <span className="text-line">·</span>
            <span className="flex items-center gap-1">
              {live ? <Wifi className="h-3 w-3 text-emerald-600" /> : <WifiOff className="h-3 w-3 text-slate-400" />}
              {live ? 'Live' : 'Syncing'}
            </span>
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {chips.map((chip) => {
          const meta = LIVE_STATUS_META[chip.status];
          return (
            <div
              key={chip.status}
              className={cn(
                'flex items-center gap-2 rounded-full border px-3 py-1.5',
                meta.border,
                meta.bg,
              )}
            >
              <span className={cn('h-2 w-2 rounded-full', meta.dot)} />
              <span className={cn('text-xs font-semibold', meta.text)}>
                {chip.value} {chip.label}
              </span>
            </div>
          );
        })}
        <div className="flex items-center gap-2 border-l border-line pl-3">
          <Button variant="secondary" size="sm" onClick={onRefresh} loading={refreshing}>
            <RefreshCcw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button variant="primary" size="sm" onClick={onWalkIn}>
            <UserPlus className="h-3.5 w-3.5" />
            Walk-in
          </Button>
        </div>
      </div>

      {data && (
        <div className="flex w-full items-center gap-5 border-t border-line pt-3 text-xs text-ink-muted sm:hidden">
          <span>
            Covers today <b className="font-semibold text-ink">{metrics?.totalCoversToday ?? 0}</b>
          </span>
          <span>
            Seated now <b className="font-semibold text-ink">{metrics?.currentSeatedGuests ?? 0}</b>
          </span>
          <span>
            Upcoming 2h <b className="font-semibold text-ink">{metrics?.upcomingReservations ?? 0}</b>
          </span>
          <span className="flex items-center gap-1 text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {metrics?.occupancyPercent ?? 0}% occupied
          </span>
        </div>
      )}
    </motion.div>
  );
}