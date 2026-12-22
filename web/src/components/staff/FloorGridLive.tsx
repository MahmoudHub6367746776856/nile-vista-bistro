import { motion } from 'framer-motion';
import { Grid3X3, LayoutGrid, MapPin } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useStaffOperations } from '../../hooks/useStaffOperations';
import {
  formatElapsed,
  formatHoldRemaining,
  LIVE_STATUS_META,
} from '../../utils/staffFormat';
import type { LiveTableStatus, StaffTableState } from '../../types/staff';
import { cn } from '../lib/cn';

type ViewMode = 'visual' | 'matrix';

interface FloorGridLiveProps {
  nowIso: string;
  onSelectTable: (table: StaffTableState) => void;
}

const STATUS_ORDER: LiveTableStatus[] = [
  'SEATED',
  'OCCUPIED',
  'HELD',
  'RESERVED',
  'CLEANING',
  'MAINTENANCE',
  'AVAILABLE',
];

function sortTables(tables: StaffTableState[]): StaffTableState[] {
  const rank = (status: LiveTableStatus) => {
    const index = STATUS_ORDER.indexOf(status);
    return index === -1 ? STATUS_ORDER.length : index;
  };
  return [...tables].sort((a, b) => rank(a.liveStatus) - rank(b.liveStatus));
}

export function FloorGridLive({ nowIso, onSelectTable }: FloorGridLiveProps) {
  const { tables, zones, loading } = useStaffOperations();
  const [view, setView] = useState<ViewMode>('visual');

  const grouped = useMemo(
    () =>
      zones.map((zone) => ({
        zone,
        tables: sortTables(tables.filter((table) => table.zoneId === zone.id)),
      })),
    [zones, tables],
  );

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-soft sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-lg font-medium tracking-tight text-ink">
            <MapPin className="h-4 w-4 text-ink-muted" />
            Floor Plan
          </h2>
          <p className="text-xs text-ink-muted">Tap a table to manage seating</p>
        </div>
        <div className="flex overflow-hidden rounded-full border border-line bg-paper p-0.5">
          <button
            type="button"
            onClick={() => setView('visual')}
            className={cn(
              'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
              view === 'visual' ? 'bg-surface text-ink shadow-soft' : 'text-ink-muted hover:text-ink',
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Visual
          </button>
          <button
            type="button"
            onClick={() => setView('matrix')}
            className={cn(
              'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
              view === 'matrix' ? 'bg-surface text-ink shadow-soft' : 'text-ink-muted hover:text-ink',
            )}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            Matrix
          </button>
        </div>
      </div>

      {grouped.map(({ zone, tables: zoneTables }) => (
        <div key={zone.id} className="mb-5 last:mb-0">
          <div className="mb-2 flex items-center gap-2">
            <h3 className="text-sm font-semibold text-ink">{zone.name}</h3>
            {zone.isVip ? (
              <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#8A6D1F]">
                VIP
              </span>
            ) : null}
            <span className="text-xs text-ink-faint">
              {zoneTables.filter((table) => table.liveStatus === 'AVAILABLE').length} of{' '}
              {zoneTables.length} free
            </span>
          </div>

          {view === 'visual' ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {zoneTables.map((table, index) => {
                const meta = LIVE_STATUS_META[table.liveStatus];
                return (
                  <motion.button
                    key={table.id}
                    type="button"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.02, duration: 0.25 }}
                    onClick={() => onSelectTable(table)}
                    className={cn(
                      'group flex flex-col rounded-2xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-soft',
                      meta.border,
                      meta.bg,
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className={cn('text-sm font-bold tracking-tight', meta.text)}>
                        {table.tableNumber}
                      </span>
                      <span className={cn('h-2.5 w-2.5 rounded-full', meta.dot)} />
                    </div>
                    <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                      {table.minCapacity}–{table.maxCapacity} guests
                    </span>
                    {table.currentGuest ? (
                      <div className="mt-2 border-t border-black/[0.06] pt-2">
                        <p className="truncate text-xs font-semibold text-ink">
                          {table.liveStatus === 'SEATED' || table.liveStatus === 'OCCUPIED'
                            ? 'Dining'
                            : 'Guest'}{' '}
                          · {table.currentGuest.fullName}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-muted">
                          <span className={cn('inline-block h-1.5 w-1.5 rounded-full', meta.dot)} />
                          {table.liveStatus === 'SEATED'
                            ? `Seated ${formatElapsed(table.seatedAt ?? nowIso, nowIso)}`
                            : table.liveStatus === 'HELD'
                              ? `Hold ${formatHoldRemaining(table.holdingExpiresAt ?? nowIso, nowIso)} left`
                              : `${table.currentGuest.partySize} guests`}
                        </p>
                      </div>
                    ) : table.liveStatus === 'CLEANING' || table.liveStatus === 'MAINTENANCE' ? (
                      <p className="mt-2 border-t border-black/[0.06] pt-2 text-[11px] font-medium text-ink-muted">
                        {meta.label} in progress
                      </p>
                    ) : null}
                  </motion.button>
                );
              })}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line bg-paper">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-surface/60">
                    <th className="px-3 py-2 font-semibold text-ink-muted">Table</th>
                    <th className="px-3 py-2 font-semibold text-ink-muted">State</th>
                    <th className="hidden px-3 py-2 font-semibold text-ink-muted sm:table-cell">Guest</th>
                    <th className="hidden px-3 py-2 font-semibold text-ink-muted md:table-cell">Party</th>
                    <th className="px-3 py-2 text-right font-semibold text-ink-muted">Next</th>
                  </tr>
                </thead>
                <tbody>
                  {zoneTables.map((table) => {
                    const meta = LIVE_STATUS_META[table.liveStatus];
                    return (
                      <tr
                        key={table.id}
                        onClick={() => onSelectTable(table)}
                        className="cursor-pointer border-b border-line last:border-b-0 transition-colors hover:bg-surface"
                      >
                        <td className="px-3 py-2 font-semibold text-ink">{table.tableNumber}</td>
                        <td className="px-3 py-2">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
                              meta.bg,
                              meta.text,
                            )}
                          >
                            <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
                            {meta.label}
                          </span>
                        </td>
                        <td className="hidden max-w-[160px] truncate px-3 py-2 text-ink-muted sm:table-cell">
                          {table.currentGuest?.fullName ?? '—'}
                        </td>
                        <td className="hidden px-3 py-2 text-ink-muted md:table-cell">
                          {table.currentGuest?.partySize ?? `${table.minCapacity}–${table.maxCapacity}`}
                        </td>
                        <td className="px-3 py-2 text-right text-ink-muted">
                          {table.liveStatus === 'SEATED'
                            ? formatElapsed(table.seatedAt ?? nowIso, nowIso)
                            : table.liveStatus === 'HELD' && table.holdingExpiresAt
                              ? formatHoldRemaining(table.holdingExpiresAt, nowIso)
                              : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}

      {tables.length === 0 && !loading && (
        <p className="py-10 text-center text-sm text-ink-muted">No tables available right now.</p>
      )}
    </section>
  );
}