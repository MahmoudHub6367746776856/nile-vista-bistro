import { useMemo } from 'react';
import { useStaffOperations } from '../../hooks/useStaffOperations';
import {
  cairoMinutesOfDay,
  formatElapsed,
  formatVenueTime,
  ganttStartAndEnd,
  GANTT_CLOSE_HOUR,
  GANTT_OPEN_HOUR,
} from '../../utils/staffFormat';
import type { StaffTableState } from '../../types/staff';
import { cn } from '../lib/cn';

interface TimelineGanttProps {
  nowIso: string;
  onSelectTable: (table: StaffTableState) => void;
}

const MINUTE_WIDTH = 1.6;
const SPAN_MINUTES = (24 - 17) * 60;

const ACTIVE = new Set(['PENDING', 'PENDING_PAYMENT', 'CONFIRMED', 'SEATED', 'COMPLETED']);

const BAR_TONES: Record<string, { bg: string; text: string }> = {
  CONFIRMED: { bg: 'bg-blue-500', text: 'text-white' },
  PENDING: { bg: 'bg-blue-300', text: 'text-blue-900' },
  PENDING_PAYMENT: { bg: 'bg-amber-400', text: 'text-amber-950' },
  SEATED: { bg: 'bg-violet-500', text: 'text-white' },
  COMPLETED: { bg: 'bg-emerald-400', text: 'text-emerald-950' },
};

export function TimelineGantt({ nowIso, onSelectTable }: TimelineGanttProps) {
  const { tables, reservations, zones, loading } = useStaffOperations();

  const rows = useMemo(
    () =>
      tables
        .map((table) => {
          const bars = reservations
            .filter(
              (reservation) => reservation.table.id === table.id && ACTIVE.has(reservation.status),
            )
            .map((reservation) => {
              const { start, end } = ganttStartAndEnd(reservation);
              return { reservation, start, end };
            })
            .filter((bar) => bar.end > bar.start);

          const withOverlap = bars.map((bar) => {
            const overlap = bars.some(
              (other) =>
                other.reservation.id !== bar.reservation.id &&
                Math.max(bar.start, other.start) < Math.min(bar.end, other.end),
            );
            return { ...bar.reservation, start: bar.start, end: bar.end, overlap };
          });

          return { table, busy: withOverlap };
        })
        .filter((row) => row.busy.length > 0 || row.table.liveStatus !== 'AVAILABLE'),
    [tables, reservations],
  );

  const hours = useMemo(() => {
    const list: Array<{ label: string; minute: number }> = [];
    for (let h = GANTT_OPEN_HOUR; h <= GANTT_CLOSE_HOUR; h += 1) {
      list.push({ label: `${h}:00`, minute: (h - GANTT_OPEN_HOUR) * 60 });
    }
    return list;
  }, []);

  const activeReservationCount = reservations.filter((r) => ACTIVE.has(r.status)).length;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-soft sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-medium tracking-tight text-ink">
            Evening Timeline · {GANTT_OPEN_HOUR}:00–{GANTT_CLOSE_HOUR}:00
          </h2>
          <p className="text-xs text-ink-muted">
            {activeReservationCount} active reservation{activeReservationCount === 1 ? '' : 's'} across{' '}
            {rows.length} tracked table{rows.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
          {[
            ['bg-blue-500', 'Reserved'],
            ['bg-amber-400', 'Deposit'],
            ['bg-violet-500', 'Seated'],
            ['bg-emerald-400', 'Completed'],
          ].map(([color, label]) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <span className={cn('h-2 w-2 rounded-full', color)} />
              {label}
            </span>
          ))}
        </div>
      </div>

      {rows.length === 0 && !loading ? (
        <p className="py-10 text-center text-sm text-ink-muted">No reservations scheduled for this evening.</p>
      ) : (
        <div className="overflow-x-auto">
          <div style={{ minWidth: `${hours.length * 60 + 120}px` }}>
            <div className="relative mb-1 flex h-7 text-[10px] font-semibold uppercase tracking-wider text-ink-faint">
              <div className="sticky left-0 z-10 w-28 shrink-0 bg-surface pl-1 pt-1.5">Zone / Table</div>
              {hours.map((hour) => (
                <div key={hour.label} className="w-[60px] shrink-0 pt-1.5" style={{ left: 0 }}>
                  {hour.label}
                </div>
              ))}
            </div>

            <div className="relative">
              <div
                className="pointer-events-none absolute inset-y-0 z-10 w-px bg-red-400/80"
                style={{
                  left: `${120 + Math.min(Math.max(cairoMinutesOfDay(nowIso) - GANTT_OPEN_HOUR * 60, 0), SPAN_MINUTES) * MINUTE_WIDTH}px`,
                }}
              />

              {rows.map(({ table, busy }) => {
                const zoneName = zoneLabel(zones, table.zoneId);
                return (
                  <div
                    key={table.id}
                    className="group relative mb-1 flex h-[34px] items-center"
                    onClick={() => onSelectTable(table)}
                  >
                    <div className="sticky left-0 z-10 flex w-28 shrink-0 items-center gap-2 bg-surface pl-1">
                      <span className="flex h-6 min-w-6 items-center justify-center rounded-md bg-paper px-1.5 text-[10px] font-bold text-ink ring-1 ring-inset ring-line">
                        {table.tableNumber}
                      </span>
                      <span className="truncate text-[10px] text-ink-muted">{zoneName}</span>
                    </div>
                    <div className="relative h-full flex-1 rounded-lg bg-paper/70">
                      {busy.map((bar) => (
                        <button
                          key={bar.id}
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onSelectTable(table);
                          }}
                          title={`${bar.guest?.fullName ?? 'Reservation'} · ${bar.partySize} guests · ${formatVenueTime(bar.reservationTime)}`}
                          className={cn(
                            'absolute top-1/2 z-20 flex h-[22px] -translate-y-1/2 items-center gap-1 overflow-hidden rounded-md px-1.5 text-[10px] font-semibold shadow-sm transition-transform hover:z-30 hover:-translate-y-1/2 hover:scale-[1.02]',
                            BAR_TONES[bar.status]?.bg ?? 'bg-slate-400',
                            BAR_TONES[bar.status]?.text ?? 'text-white',
                            bar.overlap && 'ring-2 ring-red-500',
                          )}
                          style={{
                            left: `${bar.start * MINUTE_WIDTH}px`,
                            width: `${Math.max((bar.end - bar.start) * MINUTE_WIDTH, 14)}px`,
                          }}
                        >
                          {bar.guest?.fullName ?? bar.table.tableNumber}
                          {bar.status === 'SEATED' ? (
                            <span className="ml-auto shrink-0 opacity-90">
                              {formatElapsed(bar.seatedAt ?? nowIso, nowIso)}
                            </span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function zoneLabel(zones: { id: string; name: string }[], zoneId?: string): string {
  return zones.find((zone) => zone.id === zoneId)?.name ?? '';
}