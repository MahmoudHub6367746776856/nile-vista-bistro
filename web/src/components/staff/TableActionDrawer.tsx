import { AnimatePresence, motion } from 'framer-motion';
import { Armchair, CalendarClock, Check, Hammer, Paintbrush, UserPlus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useToast } from '../../hooks/useToast';
import { useStaffOperations } from '../../hooks/useStaffOperations';
import { formatElapsed, formatHoldRemaining, formatVenueTime, LIVE_STATUS_META } from '../../utils/staffFormat';
import type { StaffReservation, StaffTableState } from '../../types/staff';
import { cn } from '../lib/cn';

interface TableActionDrawerProps {
  open: boolean;
  onClose: () => void;
  table: StaffTableState | null;
  onOpenGuest: (guestId: string) => void;
  onWalkInForTable: (tableId: string) => void;
}

export function TableActionDrawer({
  open,
  onClose,
  table,
  onOpenGuest,
  onWalkInForTable,
}: TableActionDrawerProps) {
  const { reservations, setTableStatus, seatGuest, completeSeating, markNoShow, cancelReservation } =
    useStaffOperations();
  const { toast } = useToast();
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const upcoming = useMemo(
    () =>
      reservations
        .filter(
          (reservation) =>
            reservation.table.id === table?.id &&
            ['PENDING', 'PENDING_PAYMENT', 'CONFIRMED'].includes(reservation.status),
        )
        .sort((a, b) => Date.parse(a.reservationTime) - Date.parse(b.reservationTime))
        .slice(0, 3),
    [reservations, table?.id],
  );

  const seated = useMemo(
    () =>
      reservations.find(
        (reservation) => reservation.table.id === table?.id && reservation.status === 'SEATED',
      ),
    [reservations, table?.id],
  );

  if (!table) {
    return null;
  }

  const meta = LIVE_STATUS_META[table.liveStatus];

  const run = async (key: string, fn: () => Promise<{ ok: boolean; message: string }>) => {
    setBusyAction(key);
    const result = await fn();
    setBusyAction(null);
    toast(result.message, result.ok ? undefined : 'The server rejected this change.', result.ok ? 'success' : 'error');
    if (result.ok && (key === 'seat' || key === 'complete' || key === 'no-show' || key === 'cancel')) {
      onClose();
    }
  };

  const seatable = upcoming.length > 0;
  const firstUpcoming = upcoming[0];

  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            className="fixed inset-0 z-50 bg-ink/25 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`Table ${table.tableNumber}`}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col border-l border-line bg-surface shadow-elevated"
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    'flex h-12 w-12 items-center justify-center rounded-2xl border text-lg font-bold',
                    meta.border,
                    meta.bg,
                    meta.text,
                  )}
                >
                  {table.tableNumber}
                </span>
                <div>
                  <h2 className="font-serif text-lg font-medium tracking-tight text-ink">
                    Table {table.tableNumber}
                  </h2>
                  <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <span className={cn('h-2 w-2 rounded-full', meta.dot)} />
                    {meta.label} · {table.zoneName}
                    {table.isVip ? ' · VIP' : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1.5 text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink"
                aria-label="Close drawer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {table.currentGuest || seated ? (
                <div className="rounded-2xl border border-line bg-paper/70 p-4">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Guest
                  </h3>
                  <button
                    type="button"
                    onClick={() => table.currentGuest && onOpenGuest(table.currentGuest.id)}
                    className="mt-2 flex w-full items-center gap-3 text-left"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gold/15 text-sm font-bold text-[#8A6D1F]">
                      {initials(table.currentGuest?.fullName ?? 'G')}
                    </span>
                    <span>
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                        {table.currentGuest?.fullName}
                        {table.currentGuest?.vipStatus ? (
                          <span className="rounded-full bg-gold/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#8A6D1F]">
                            VIP
                          </span>
                        ) : null}
                      </span>
                      <span className="block text-[11px] text-ink-muted">
                        {table.currentGuest?.partySize ?? ''} guests
                        {table.currentGuest?.dietaryNotes ? (
                          <span className="ml-1.5 text-pink-600">· Dietary alert</span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                  {table.currentGuest?.specialRequests ? (
                    <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800">
                      “{table.currentGuest.specialRequests}”
                    </p>
                  ) : null}
                  {seated ? (
                    <p className="mt-3 text-xs text-violet-700">
                      Seated {formatElapsed(seated.seatedAt ?? seated.updatedAt, new Date().toISOString())} ·{' '}
                      reserved {formatVenueTime(seated.reservationTime)}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {table.liveStatus === 'HELD' && table.holdingExpiresAt ? (
                <div className="rounded-2xl bg-amber-500/10 px-4 py-3">
                  <p className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                    <CalendarClock className="h-4 w-4" />
                    Guest hold expiring in {formatHoldRemaining(table.holdingExpiresAt, new Date().toISOString())}
                  </p>
                  <p className="mt-0.5 text-[11px] text-amber-700/80">
                    Seat the party before it lapses or the table is released.
                  </p>
                </div>
              ) : null}

              {table.liveStatus === 'RESERVED' || table.liveStatus === 'HELD' ? (
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Upcoming reservation{table.liveStatus === 'HELD' ? '' : 's'}
                  </h3>
                  <div className="mt-2 space-y-2">
                    {upcoming.map((reservation) => (
                      <UpcomingRow
                        key={reservation.id}
                        reservation={reservation}
                        onOpenGuest={onOpenGuest}
                      />
                    ))}
                    {upcoming.length === 0 ? (
                      <p className="text-xs text-ink-muted">No upcoming reservation on this table.</p>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Actions</h3>
                <div className="mt-2 grid gap-2">
                  {table.liveStatus === 'HELD' && seatable ? (
                    <PrimaryAction
                      icon={<Check className="h-4 w-4" />}
                      label={`Seat ${firstUpcoming.guest?.fullName ?? 'guest'} now`}
                      busy={busyAction === 'seat'}
                      onClick={() => void run('seat', () => seatGuest(firstUpcoming.id))}
                    />
                  ) : null}
                  {table.liveStatus === 'RESERVED' && seatable ? (
                    <PrimaryAction
                      icon={<Armchair className="h-4 w-4" />}
                      label={`Seat ${firstUpcoming.guest?.fullName ?? 'guest'}`}
                      busy={busyAction === 'seat'}
                      onClick={() => void run('seat', () => seatGuest(firstUpcoming.id))}
                    />
                  ) : null}
                  {table.liveStatus === 'SEATED' && seated ? (
                    <PrimaryAction
                      icon={<Check className="h-4 w-4" />}
                      label="Complete dining"
                      busy={busyAction === 'complete'}
                      onClick={() => void run('complete', () => completeSeating(seated.id))}
                    />
                  ) : null}
                  {table.liveStatus === 'OCCUPIED' ? (
                    <GhostAction
                      label="Mark as complete & cleaning"
                      busy={busyAction === 'complete'}
                      onClick={() => {
                        const candidate = seated ?? activeReservationFor(reservations, table.id);
                        if (candidate) {
                          void run('complete', () => completeSeating(candidate.id));
                        } else {
                          void run('clean', () => setTableStatus(table.id, 'CLEANING'));
                        }
                      }}
                    />
                  ) : null}
                  {(table.liveStatus === 'HELD' || table.liveStatus === 'RESERVED') && seatable ? (
                    <GhostAction
                      label="Mark no-show"
                      busy={busyAction === 'no-show'}
                      onClick={() => void run('no-show', () => markNoShow(firstUpcoming.id))}
                    />
                  ) : null}
                  {(table.liveStatus === 'HELD' || table.liveStatus === 'RESERVED') && seatable ? (
                    <GhostActionDanger
                      label="Cancel reservation"
                      busy={busyAction === 'cancel'}
                      onClick={() => void run('cancel', () => cancelReservation(firstUpcoming.id))}
                    />
                  ) : null}
                  {table.liveStatus === 'CLEANING' ? (
                    <PrimaryAction
                      icon={<Check className="h-4 w-4" />}
                      label="Mark available"
                      busy={busyAction === 'available'}
                      onClick={() => void run('available', () => setTableStatus(table.id, 'AVAILABLE'))}
                    />
                  ) : null}
                  {table.liveStatus === 'MAINTENANCE' ? (
                    <PrimaryAction
                      icon={<Check className="h-4 w-4" />}
                      label="Return to service"
                      busy={busyAction === 'service'}
                      onClick={() => void run('service', () => setTableStatus(table.id, 'AVAILABLE'))}
                    />
                  ) : null}
                  {table.liveStatus === 'AVAILABLE' ? (
                    <>
                      <PrimaryAction
                        icon={<UserPlus className="h-4 w-4" />}
                        label="Seat a walk-in here"
                        onClick={() => onWalkInForTable(table.id)}
                      />
                      <GhostAction
                        label="Send to maintenance"
                        busy={busyAction === 'maint'}
                        onClick={() => void run('maint', () => setTableStatus(table.id, 'MAINTENANCE'))}
                      />
                    </>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="border-t border-line px-6 py-4">
              <p className="text-center text-[11px] text-ink-faint">
                Changes sync live across the floor in real time
              </p>
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}

function activeReservationFor(
  reservations: StaffReservation[],
  tableId: string,
): StaffReservation | undefined {
  return reservations.find(
    (reservation) => reservation.table.id === tableId && reservation.status !== 'COMPLETED',
  );
}

function UpcomingRow({
  reservation,
  onOpenGuest,
}: {
  reservation: StaffReservation;
  onOpenGuest: (guestId: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => reservation.guest && onOpenGuest(reservation.guest.id)}
      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3 text-left transition-colors hover:bg-paper"
    >
      <div>
        <p className="text-sm font-semibold text-ink">{reservation.guest?.fullName ?? 'Guest'}</p>
        <p className="text-[11px] text-ink-muted">
          {reservation.partySize} pax · {formatVenueTime(reservation.reservationTime)}
          {reservation.status === 'PENDING_PAYMENT' ? ' · deposit pending' : ''}
        </p>
      </div>
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-paper text-xs font-semibold text-ink-muted ring-1 ring-inset ring-line">
        {reservation.partySize}
      </span>
    </button>
  );
}

function PrimaryAction({
  icon,
  label,
  busy,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="flex items-center justify-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm font-semibold text-[#F5F5F7] transition-colors hover:bg-ink/90 disabled:opacity-60"
    >
      {busy ? <Spinner /> : icon}
      {label}
    </button>
  );
}

function GhostAction({
  label,
  busy,
  onClick,
  icon,
}: {
  label: string;
  busy?: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="flex items-center justify-center gap-2 rounded-2xl bg-paper px-4 py-3 text-sm font-semibold text-ink-muted ring-1 ring-inset ring-line transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-60"
    >
      {busy ? <Spinner /> : (icon ?? <Paintbrush className="h-4 w-4" />)}
      {label}
    </button>
  );
}

function GhostActionDanger({
  label,
  busy,
  onClick,
}: {
  label: string;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="flex items-center justify-center gap-2 rounded-2xl bg-red-600/10 px-4 py-3 text-sm font-semibold text-red-700 ring-1 ring-inset ring-red-600/25 transition-colors hover:bg-red-600/15 disabled:opacity-60"
    >
      {busy ? <Spinner /> : <Hammer className="h-4 w-4" />}
      {label}
    </button>
  );
}

function Spinner() {
  return (
    <span
      className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
      aria-hidden="true"
    />
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}