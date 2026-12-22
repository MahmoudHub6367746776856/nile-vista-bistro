import { useEffect, useState } from 'react';
import { Crown, Mail, Users, StickyNote } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { staffApi } from '../../api/staff';
import { formatElapsed, formatVenueTime, formatSlotRange } from '../../utils/staffFormat';
import { STATUS_LABELS, STATUS_TONES } from '../../utils/format';
import type { GuestHistory, StaffReservation } from '../../types/staff';
import { cn } from '../lib/cn';

interface GuestDetailModalProps {
  open: boolean;
  onClose: () => void;
  guestId: string | null;
}

export function GuestDetailModal({ open, onClose, guestId }: GuestDetailModalProps) {
  const [history, setHistory] = useState<GuestHistory | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !guestId) return undefined;
    let active = true;
    const controller = new AbortController();

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await staffApi.guestHistory(guestId, controller.signal);
        if (active) {
          setHistory(result);
          setLoading(false);
        }
      } catch (caught) {
        if (active) {
          setError(caught instanceof Error ? caught.message : 'Could not load guest profile.');
          setLoading(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [open, guestId]);

  const guest = history?.guest ?? null;

  return (
    <Modal open={open} onClose={onClose} title="Guest profile" eyebrow="Guest history" size="lg">
      {loading ? (
        <div className="py-12 text-center">
          <span
            className="mx-auto block h-8 w-8 animate-spin rounded-full border-2 border-ink border-t-transparent"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm text-ink-muted">Loading profile…</p>
        </div>
      ) : error && !history ? (
        <div className="py-10 text-center">
          <p className="rounded-2xl bg-red-600/10 px-4 py-3 text-sm font-medium text-red-700">{error}</p>
        </div>
      ) : guest ? (
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold/15 text-lg font-bold text-[#8A6D1F]">
                {initials(guest.fullName)}
              </span>
              <div>
                <h2 className="flex items-center gap-2 font-serif text-lg font-medium tracking-tight text-ink">
                  {guest.fullName}
                  {guest.vipStatus ? (
                    <span className="flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#8A6D1F]">
                      <Crown className="h-3 w-3" /> VIP
                    </span>
                  ) : null}
                </h2>
                <p className="text-xs text-ink-muted">
                  {guest.phone} · {guest.email}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-ink">{history?.summary.visits ?? 0} visits</p>
              <p className="text-xs text-ink-muted">
                {history?.summary.totalCovers ?? 0} covers
                {history?.summary.upcoming ? ` · ${history.summary.upcoming} upcoming` : ''}
              </p>
            </div>
          </div>

          {guest.dietaryNotes ? (
            <div className="flex items-start gap-2 rounded-2xl bg-pink-500/10 px-4 py-3">
              <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-pink-600" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-pink-700">
                  Dietary alert
                </p>
                <p className="text-sm font-medium text-pink-800">{guest.dietaryNotes}</p>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <StatCard icon={<Users className="h-4 w-4" />} label="Avg party" value={averageParty(history)} />
            <StatCard
              icon={<Mail className="h-4 w-4" />}
              label="Last seated"
              value={
                history?.summary.lastVisitedAt
                  ? `${formatVenueTime(history.summary.lastVisitedAt)} · ${formatElapsed(history.summary.lastVisitedAt, new Date().toISOString())} ago`
                  : 'Never'
              }
            />
          </div>

          <div>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Past reservations
            </h3>
            <div className="space-y-2">
              {(history?.reservations ?? []).map((reservation) => (
                <HistoryRow key={reservation.id} reservation={reservation} />
              ))}
              {(history?.reservations?.length ?? 0) === 0 ? (
                <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-xs text-ink-muted">
                  No reservations on record yet.
                </p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

function averageParty(history: GuestHistory | null): string {
  if (!history || history.summary.visits === 0) return '—';
  return String(Math.round(history.summary.totalCovers / history.summary.visits));
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-paper/70 p-3.5">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
        {icon}
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}

function HistoryRow({ reservation }: { reservation: StaffReservation }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-ink">
          {formatSlotRange(reservation.reservationTime, reservation.durationMinutes)}
        </p>
        <p className="text-[11px] text-ink-muted">
          {reservation.table.tableNumber} · {reservation.table.zone.name}
          {reservation.tableIsVip ? ' · VIP' : ''} · {reservation.partySize} pax
        </p>
        {reservation.specialRequests ? (
          <p className="mt-1 truncate text-[11px] italic text-ink-muted">
            “{reservation.specialRequests}”
          </p>
        ) : null}
      </div>
      <StatusPill reservation={reservation} />
    </div>
  );
}

function StatusPill({ reservation }: { reservation: StaffReservation }) {
  const tone = STATUS_TONES[reservation.status];
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider',
        tone.bg,
        tone.text,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} />
      {STATUS_LABELS[reservation.status]}
    </span>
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