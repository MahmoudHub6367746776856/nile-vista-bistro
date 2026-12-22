import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { CalendarPlus, Check, Download, Wallet } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import type { Reservation } from '../../types';
import { useToast } from '../../hooks/useToast';
import { downloadIcs, googleCalendarUrl } from '../../utils/ics';
import {
  depositTotalFor,
  formatCairoDateLong,
  formatTimeOfSlot,
  reservationRefCode,
  zoneShortName,
} from '../../utils/format';
import { Button } from '../ui/Button';

interface ConfirmationCardProps {
  reservation: Reservation;
  depositPaid: boolean;
  onViewBookings: () => void;
  onStartOver: () => void;
}

export function ConfirmationCard({
  reservation,
  depositPaid,
  onViewBookings,
  onStartOver,
}: ConfirmationCardProps) {
  const { toast } = useToast();

  useEffect(() => {
    let active = true;
    const particles = (originX: number): confetti.Options => ({
      particleCount: 46,
      spread: 70,
      startVelocity: 34,
      ticks: 130,
      gravity: 0.9,
      scalar: 0.95,
      disableForReducedMotion: true,
      origin: { x: originX, y: 0.42 },
      colors: ['#D4AF37', '#8A6D1F', '#F4E8C8', '#FFFFFF'],
    });
    confetti(particles(0.32));
    window.setTimeout(() => {
      if (active) confetti(particles(0.68));
    }, 220);
    return () => {
      active = false;
    };
  }, []);

  const eventLink = useMemo(() => googleCalendarUrl(reservation), [reservation]);
  const zoneLabel = zoneShortName(reservation.table.zone.name);
  const refCode = reservationRefCode(reservation.id);
  const depositTotal = depositTotalFor(reservation.partySize);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto w-full max-w-[640px] overflow-hidden rounded-[28px] bg-surface shadow-elevated ring-1 ring-control-gray"
    >
      <div className="border-b border-control-gray bg-paper px-6 py-9 text-center sm:px-10">
        <motion.div
          initial={{ scale: 0, rotate: -12 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 16, delay: 0.1 }}
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 ring-1 ring-emerald-600/30"
        >
          <Check className="h-6 w-6 text-emerald-700" />
        </motion.div>

        <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-ink-muted ring-1 ring-inset ring-control-gray">
          Reservation {reservation.depositRequired && !depositPaid ? 'Pending Deposit' : 'Confirmed'} · #{refCode}
        </span>

        <h2 className="mt-4 text-[26px] font-semibold leading-[30px] tracking-[-0.015em] text-ink">
          We Look Forward to Welcoming You to the Nile.
        </h2>
        <p className="mt-3 text-sm text-ink-muted">
          {zoneLabel} · Table {reservation.table.tableNumber} · {formatCairoDateLong(reservation.reservationTime.split('T')[0]!)} ·{' '}
          {formatTimeOfSlot(reservation.reservationTime)}
        </p>
      </div>

      <div className="space-y-5 px-6 py-7 sm:px-10">
        <div className="flex items-center gap-3 rounded-2xl border border-control-gray bg-surface-container-low px-5 py-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-fixed text-primary">
            <Wallet className="h-4 w-4" />
          </span>
          <p className="text-xs leading-relaxed text-ink-muted">
            Culinary vignette — curated to the last detail: 12 silent courses, a river panorama,
            and a quiet glass of Seret on arrival.
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <ReceiptCell
            label="Date & Seating"
            value={formatCairoDateLong(reservation.reservationTime.split('T')[0]!)}
            sub={formatTimeOfSlot(reservation.reservationTime)}
          />
          <ReceiptCell
            label="Location & Table"
            value={zoneLabel}
            sub={`Table ${reservation.table.tableNumber}`}
          />
          <ReceiptCell label="Party Size" value={`${reservation.partySize}`} sub="Guests" />
          <ReceiptCell label="Curated Degustation" value="12 Silent" sub="Courses" />
        </dl>

        <div
          className={
            reservation.depositRequired
              ? 'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-amber-50 px-5 py-4'
              : 'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-600/25 bg-emerald-500/[0.05] px-5 py-4'
          }
        >
          {reservation.depositRequired ? (
            <>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-900">
                  Light Deposit
                </p>
                <p className="mt-0.5 text-lg font-semibold text-amber-900">
                  ${depositTotal.toFixed(2)} <span className="text-xs font-normal text-amber-800/70">· Credited to dining bill</span>
                </p>
              </div>
              <span
                className={
                  depositPaid
                    ? 'rounded-full bg-emerald-500/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700'
                    : 'rounded-full bg-amber-500/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-900'
                }
              >
                {depositPaid ? 'Payment received' : 'Payment awaiting'}
              </span>
            </>
          ) : (
            <>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-700">
                  Confirmed without deposit
                </p>
                <p className="mt-0.5 text-lg font-semibold text-emerald-700">Complimentary seating</p>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                Fully booked
              </span>
            </>
          )}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Button
            fullWidth
            onClick={() => toast('Apple Wallet', 'Wallet passes arrive with your email confirmation.', 'info')}
          >
            <Wallet className="h-4 w-4" /> Add to Apple Wallet
          </Button>
          <Button
            fullWidth
            variant="secondary"
            onClick={() => window.open(eventLink, '_blank', 'noopener,noreferrer')}
          >
            <CalendarPlus className="h-4 w-4" /> Google Calendar
          </Button>
          <Button fullWidth variant="ghost" onClick={() => downloadIcs(reservation)}>
            <Download className="h-4 w-4" /> Add .ics
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-control-gray pt-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-faint">
            Arrival · {formatTimeOfSlot(reservation.reservationTime)}{' '}
            <span className="text-azure">— check in 15 minutes prior</span>
          </p>
          <button
            type="button"
            onClick={onViewBookings}
            className="text-xs font-medium text-primary underline-offset-4 hover:underline"
          >
            Manage reservation ›
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-control-gray bg-paper px-6 py-5 sm:flex-row sm:px-10">
        <Button fullWidth onClick={onViewBookings}>View my bookings</Button>
        <Button fullWidth variant="secondary" onClick={onStartOver}>Book another table</Button>
      </div>
    </motion.div>
  );
}

function ReceiptCell({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-control-gray bg-paper p-3">
      <dt className="text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-faint">{label}</dt>
      <dd className="mt-1.5 text-sm font-semibold leading-tight text-ink">{value}</dd>
      <p className="mt-0.5 text-[10px] uppercase tracking-[0.12em] text-ink-faint">{sub}</p>
    </div>
  );
}