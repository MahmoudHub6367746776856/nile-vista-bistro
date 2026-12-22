import { motion } from 'framer-motion';
import { CalendarX2, Inbox, Lock, MapPin, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { reservationsApi } from '../api/reservations';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import type { Reservation } from '../types';
import { formatSlotLong } from '../utils/format';
import { AuthModal } from '../components/booking/AuthModal';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { StatusBadge } from '../components/ui/Badge';
import { SkeletonFrame } from '../components/ui/Skeleton';

const CANCELLABLE: Reservation['status'][] = ['PENDING', 'PENDING_PAYMENT', 'CONFIRMED'];

export function MyReservationsPage() {
  const { authenticated, user, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingCancel, setPendingCancel] = useState<Reservation | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    if (!authenticated) {
      setReservations([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await reservationsApi.myReservations();
      setReservations(result.reservations);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load your bookings.');
    } finally {
      setLoading(false);
    }
  }, [authenticated]);

  useEffect(() => {
    void load();
  }, [load]);

  const cancel = async () => {
    if (!pendingCancel) return;
    setCancelling(true);
    try {
      await reservationsApi.cancel(pendingCancel.id);
      toast('Booking cancelled', `Table ${pendingCancel.table.tableNumber} has been released.`, 'success');
      setPendingCancel(null);
      void load();
    } catch (caught) {
      toast('Unable to cancel', caught instanceof Error ? caught.message : 'Please try again.', 'error');
      setPendingCancel(null);
    } finally {
      setCancelling(false);
    }
  };

  if (!authLoading && !authenticated) {
    return (
      <section className="mx-auto flex max-w-md flex-col items-center px-4 pt-24 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-[28px] border border-gold/40 bg-gold/10">
          <Lock className="h-7 w-7 text-[#8A6D1F]" />
        </div>
        <h1 className="mt-6 font-serif text-3xl text-ink">Your bookings, guarded</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          Sign in to review your reservations, access receipts, or cancel with a single tap.
        </p>
        <Button size="lg" className="mt-8" onClick={() => setAuthOpen(true)}>
          Sign in to continue
        </Button>
        <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-4xl px-4 pb-24 pt-14 sm:px-6">
      <header className="mb-10 text-center">
        <p className="section-eyebrow text-[#8A6D1F]">Guest portal</p>
        <h1 className="mt-2 font-serif text-4xl text-ink">My bookings</h1>
        <p className="mt-3 text-sm text-ink-muted">
          {user ? `Welcome back, ${user.fullName}.` : 'Everything reserved under your account.'}
        </p>
      </header>

      {loading ? (
        <SkeletonFrame />
      ) : error ? (
        <div className="rounded-[28px] border border-red-500/25 bg-red-500/[0.06] p-6 text-center text-sm text-red-700">
          {error}
        </div>
      ) : reservations.length === 0 ? (
        <div className="flex flex-col items-center rounded-[32px] border border-line bg-surface px-6 py-16 text-center shadow-soft">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-paper">
            <Inbox className="h-6 w-6 text-ink-faint" />
          </div>
          <h2 className="mt-5 font-serif text-2xl text-ink">No reservations yet</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-muted">
            When you reserve through our floor map, your evenings will appear here — ready to
            manage, rebook, or cancel.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reservations.map((reservation, index) => {
            const canCancel = CANCELLABLE.includes(reservation.status);
            const depositAmount = Number(reservation.depositAmount).toFixed(2);
            return (
              <motion.div
                key={reservation.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: index * 0.05 }}
                className="flex flex-col gap-5 rounded-[28px] border border-line bg-surface p-5 shadow-soft sm:flex-row sm:items-center sm:p-6"
              >
                <div className="flex min-w-0 flex-1 flex-wrap items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-gold/40 bg-gold/10">
                    <MapPin className="h-5 w-5 text-[#8A6D1F]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-serif text-xl text-ink">
                        Table {reservation.table.tableNumber}
                      </h2>
                      <StatusBadge status={reservation.status} />
                    </div>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      {reservation.table.zone.name} ·{' '}
                      {formatSlotLong(reservation.reservationTime)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" /> {reservation.partySize} guests
                      </span>
                      <span
                        className={
                          reservation.depositRequired
                            ? 'rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#8A6D1F]'
                            : 'rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700'
                        }
                      >
                        {reservation.depositRequired
                          ? `Deposit ${reservation.depositPaid ? 'paid' : 'due'} · $${depositAmount}`
                          : 'No deposit'}
                      </span>
                      {reservation.specialRequests ? (
                        <span className="max-w-[240px] truncate text-ink-faint">
                          “{reservation.specialRequests}”
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                {canCancel ? (
                  <Button
                    variant="danger"
                    size="sm"
                    className="shrink-0"
                    onClick={() => setPendingCancel(reservation)}
                  >
                    <CalendarX2 className="h-4 w-4" /> Cancel
                  </Button>
                ) : null}
              </motion.div>
            );
          })}
        </div>
      )}

      <Modal open={pendingCancel !== null} onClose={() => setPendingCancel(null)} size="sm" labelledBy="cancel-title">
        {pendingCancel ? (
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/10">
              <CalendarX2 className="h-5 w-5 text-red-700" />
            </div>
            <h3 id="cancel-title" className="mt-4 font-serif text-2xl text-ink">
              Cancel this booking?
            </h3>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-ink-muted">
              Table {pendingCancel.table.tableNumber} ·{' '}
              {formatSlotLong(pendingCancel.reservationTime)} will be released back to other guests.
              {pendingCancel.depositPaid
                ? ' Your deposit will be refunded in full.'
                : ' No charge applies.'}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Button variant="ghost" onClick={() => setPendingCancel(null)} disabled={cancelling}>
                Keep booking
              </Button>
              <Button
                variant="danger"
                onClick={() => void cancel()}
                loading={cancelling}
              >
                Cancel booking
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </section>
  );
}