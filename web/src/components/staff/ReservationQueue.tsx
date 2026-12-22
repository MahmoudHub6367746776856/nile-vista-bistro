import { motion } from 'framer-motion';
import { Armchair, History, Inbox, UserX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useStaffOperations } from '../../hooks/useStaffOperations';
import { Badge } from '../ui/Badge';
import {
  formatElapsed,
  formatHoldRemaining,
  formatVenueTime,
  formatSlotRange,
  inNextTwoHours,
} from '../../utils/staffFormat';
import type { StaffReservation } from '../../types/staff';
import { cn } from '../lib/cn';

type QueueTab = 'arrivals' | 'seated' | 'completed' | 'history';

interface ReservationQueueProps {
  nowIso: string;
  onSeat: (reservation: StaffReservation) => void;
  onNoShow: (reservation: StaffReservation) => void;
  onComplete: (reservation: StaffReservation) => void;
  onOpenGuest: (guestId: string) => void;
}

export function ReservationQueue({
  nowIso,
  onSeat,
  onNoShow,
  onComplete,
  onOpenGuest,
}: ReservationQueueProps) {
  const { reservations, tables } = useStaffOperations();
  const [tab, setTab] = useState<QueueTab>('arrivals');

  const buckets = useMemo(() => {
    const arrivals = reservations.filter(
      (reservation) =>
        (reservation.status === 'CONFIRMED' ||
          reservation.status === 'PENDING' ||
          reservation.status === 'PENDING_PAYMENT') &&
        inNextTwoHours(reservation, nowIso),
    );
    const seated = reservations.filter((reservation) => reservation.status === 'SEATED');
    const completed = reservations.filter((reservation) => reservation.status === 'COMPLETED');
    const history = reservations.filter(
      (reservation) =>
        reservation.status === 'NO_SHOW' || reservation.status === 'CANCELLED',
    );
    return {
      arrivals: [...arrivals].sort(
        (a, b) => Date.parse(a.reservationTime) - Date.parse(b.reservationTime),
      ),
      seated: [...seated].sort((a, b) => Date.parse(a.reservationTime) - Date.parse(b.reservationTime)),
      completed: [...completed].sort(
        (a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt),
      ),
      history: [...history].sort((a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt)),
    };
  }, [reservations, nowIso]);

  const tabs: Array<{ key: QueueTab; label: string; count: number }> = [
    { key: 'arrivals', label: 'Arrivals', count: buckets.arrivals.length },
    { key: 'seated', label: 'Seated', count: buckets.seated.length },
    { key: 'completed', label: 'Completed', count: buckets.completed.length },
    { key: 'history', label: 'No-show · X', count: buckets.history.length },
  ];

  const activeList = buckets[tab];

  return (
    <section className="flex max-h-[560px] flex-col rounded-3xl border border-line bg-surface shadow-soft">
      <div className="flex items-center justify-between px-4 pt-4 sm:px-5">
        <div>
          <h2 className="font-serif text-lg font-medium tracking-tight text-ink">Reservation Queue</h2>
          <p className="text-xs text-ink-muted">Tonight’s arrivals &amp; active seatings</p>
        </div>
        <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink-muted ring-1 ring-inset ring-line">
          {reservations.filter((r) => r.status === 'PENDING_PAYMENT').length} awaiting deposit
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 px-4 sm:px-5">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
              tab === item.key
                ? 'bg-ink text-[#F5F5F7] shadow-soft'
                : 'text-ink-muted hover:bg-ink/5 hover:text-ink',
            )}
          >
            {item.key === 'arrivals' ? <Inbox className="h-3.5 w-3.5" /> : null}
            {item.key === 'seated' ? <Armchair className="h-3.5 w-3.5" /> : null}
            {item.key === 'completed' ? <History className="h-3.5 w-3.5" /> : null}
            {item.key === 'history' ? <UserX className="h-3.5 w-3.5" /> : null}
            {item.label}
            <span
              className={cn(
                'rounded-full px-1.5 text-[10px] font-bold',
                tab === item.key ? 'bg-white/20 text-white' : 'bg-ink/[0.06] text-ink-muted',
              )}
            >
              {item.count}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-3 flex-1 space-y-2 overflow-y-auto px-4 pb-4 sm:px-5">
        {activeList.length === 0 ? (
          <EmptyState tab={tab} />
        ) : (
          activeList.map((reservation, index) => {
            const table = tables.find((t) => t.id === reservation.table.id);
            return (
              <motion.div
                key={reservation.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03, duration: 0.25 }}
                className="rounded-2xl border border-line bg-paper/60 p-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => reservation.guest && onOpenGuest(reservation.guest.id)}
                    className="flex items-center gap-2 text-left"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold/15 text-xs font-bold text-[#8A6D1F]">
                      {initials(reservation.guest?.fullName ?? 'Guest')}
                    </span>
                    <span>
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                        {reservation.guest?.fullName ?? 'Guest'}
                        {reservation.guest?.vipStatus ? (
                          <span className="rounded-full bg-gold/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#8A6D1F]">
                            VIP
                          </span>
                        ) : null}
                      </span>
                      <span className="text-[11px] text-ink-muted">
                        {tab === 'seated' || tab === 'completed'
                          ? formatSlotRange(reservation.reservationTime, reservation.durationMinutes)
                          : formatVenueTime(reservation.reservationTime)}
                        {reservation.guest?.dietaryNotes ? (
                          <span className="ml-1.5 text-pink-600">· Dietary alert</span>
                        ) : null}
                      </span>
                    </span>
                  </button>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge
                      tone={
                        reservation.status === 'PENDING_PAYMENT'
                          ? 'amber'
                          : reservation.status === 'SEATED'
                            ? 'violet'
                            : reservation.status === 'COMPLETED'
                              ? 'emerald'
                              : reservation.status === 'CANCELLED' || reservation.status === 'NO_SHOW'
                                ? 'muted'
                                : 'gold'
                      }
                    >
                      {formattedStatus(reservation)}
                    </Badge>
                    <span className="text-[11px] text-ink-muted">
                      {reservation.partySize} pax · {reservation.table.tableNumber}
                    </span>
                  </div>
                </div>

                {tab === 'arrivals' && table?.holdingExpiresAt ? (
                  <p className="mt-2 text-[11px] font-medium text-amber-700">
                    Hold {formatHoldRemaining(table.holdingExpiresAt, nowIso)} — seat them now
                  </p>
                ) : null}
                {tab === 'seated' ? (
                  <p className="mt-2 text-[11px] font-medium text-violet-700">
                    Seated {formatElapsed(reservation.seatedAt ?? reservation.updatedAt, nowIso)}
                  </p>
                ) : null}

                {tab === 'arrivals' ? (
                  <div className="mt-3 flex gap-2">
                    <ActionButton tone="primary" onClick={() => onSeat(reservation)}>
                      Seat
                    </ActionButton>
                    <ActionButton tone="danger" onClick={() => onNoShow(reservation)}>
                      No-show
                    </ActionButton>
                    {reservation.guest ? (
                      <ActionButton tone="ghost" onClick={() => onOpenGuest(reservation.guest!.id)}>
                        Guest
                      </ActionButton>
                    ) : null}
                  </div>
                ) : null}
                {tab === 'seated' ? (
                  <div className="mt-3 flex gap-2">
                    <ActionButton tone="primary" onClick={() => onComplete(reservation)}>
                      Complete
                    </ActionButton>
                    {reservation.guest ? (
                      <ActionButton tone="ghost" onClick={() => onOpenGuest(reservation.guest!.id)}>
                        Guest
                      </ActionButton>
                    ) : null}
                  </div>
                ) : null}
              </motion.div>
            );
          })
        )}
      </div>
    </section>
  );
}

function ActionButton({
  tone,
  onClick,
  children,
}: {
  tone: 'primary' | 'danger' | 'ghost';
  onClick: () => void;
  children: React.ReactNode;
}) {
  const tones = {
    primary:
      'bg-ink text-[#F5F5F7] hover:bg-ink/90',
    danger:
      'bg-red-600/10 text-red-700 ring-1 ring-inset ring-red-600/25 hover:bg-red-600/15',
    ghost:
      'text-ink-muted ring-1 ring-inset ring-line hover:bg-ink/5 hover:text-ink',
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
        tones[tone],
      )}
    >
      {children}
    </button>
  );
}

function formattedStatus(reservation: StaffReservation): string {
  if (reservation.status === 'CONFIRMED') return 'Arriving';
  if (reservation.status === 'PENDING_PAYMENT') return 'Awaiting deposit';
  if (reservation.status === 'PENDING') return 'Pending';
  if (reservation.status === 'SEATED') return 'Seated';
  if (reservation.status === 'COMPLETED') return 'Completed';
  if (reservation.status === 'NO_SHOW') return 'No-show';
  return 'Cancelled';
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function EmptyState({ tab }: { tab: QueueTab }) {
  const label = {
    arrivals: 'No arrivals in the next two hours',
    seated: 'Nobody is seated right now',
    completed: 'No completed seatings yet tonight',
    history: 'No no-shows or cancellations',
  }[tab];
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-paper text-ink-faint">
        <Inbox className="h-5 w-5" />
      </div>
      <p className="text-sm text-ink-muted">{label}</p>
    </div>
  );
}