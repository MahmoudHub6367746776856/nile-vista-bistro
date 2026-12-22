import { TIMEZONE } from './format';
import type { LiveTableStatus, StaffReservation } from '../types/staff';

export interface LiveStatusMeta {
  label: string;
  text: string;
  bg: string;
  border: string;
  dot: string;
  hex: string;
}

export const LIVE_STATUS_META: Record<LiveTableStatus, LiveStatusMeta> = {
  AVAILABLE: {
    label: 'Available',
    text: 'text-emerald-700',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200/70',
    dot: 'bg-emerald-500',
    hex: '#10B981',
  },
  RESERVED: {
    label: 'Reserved',
    text: 'text-blue-700',
    bg: 'bg-blue-50',
    border: 'border-blue-200/70',
    dot: 'bg-blue-500',
    hex: '#3B82F6',
  },
  SEATED: {
    label: 'Seated',
    text: 'text-violet-700',
    bg: 'bg-violet-50',
    border: 'border-violet-200/70',
    dot: 'bg-violet-500',
    hex: '#8B5CF6',
  },
  HELD: {
    label: 'Held',
    text: 'text-amber-700',
    bg: 'bg-amber-50',
    border: 'border-amber-200/70',
    dot: 'bg-amber-500',
    hex: '#F59E0B',
  },
  OCCUPIED: {
    label: 'Occupied',
    text: 'text-slate-700',
    bg: 'bg-slate-100',
    border: 'border-slate-200/80',
    dot: 'bg-slate-500',
    hex: '#64748B',
  },
  CLEANING: {
    label: 'Cleaning',
    text: 'text-pink-700',
    bg: 'bg-pink-50',
    border: 'border-pink-200/70',
    dot: 'bg-pink-500',
    hex: '#EC4899',
  },
  MAINTENANCE: {
    label: 'Maintenance',
    text: 'text-slate-700',
    bg: 'bg-slate-50',
    border: 'border-slate-200/80',
    dot: 'bg-slate-500',
    hex: '#64748B',
  },
};

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const clockSeconds = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const venueDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIMEZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/** Format a UTC ISO timestamp as Cairo wall-clock time, e.g. "19:42". */
export function formatVenueTime(isoUtc: string): string {
  return clock.format(new Date(isoUtc));
}

export function formatVenueClockSeconds(isoUtc: string): string {
  return clockSeconds.format(new Date(isoUtc));
}

export function formatVenueDate(isoUtc: string): string {
  return venueDate.format(new Date(isoUtc));
}

export function formatVenueDateParts(isoUtc: string): { date: string; clock: string } {
  return {
    date: venueDate.format(new Date(isoUtc)),
    clock: clock.format(new Date(isoUtc)),
  };
}

/** Fractional minute-of-day in Cairo for a UTC ISO instant (0–1439.999). */
export function cairoMinutesOfDay(isoUtc: string): number {
  const date = new Date(isoUtc);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return Number(values.hour) * 60 + Number(values.minute) + Number(values.second) / 60;
}

/** Minutes elapsed between a start ISO time and now (Cairo-anchored instants). */
export function elapsedMinutes(startIso: string, nowIso: string): number {
  return Math.max(0, Math.floor((Date.parse(nowIso) - Date.parse(startIso)) / 60_000));
}

export function formatElapsed(startIso: string, nowIso: string): string {
  const mins = elapsedMinutes(startIso, nowIso);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

/** Countdown label for holds, e.g. "4:12 left". */
export function formatHoldRemaining(expiresAtIso: string, nowIso: string): string {
  const ms = Date.parse(expiresAtIso) - Date.parse(nowIso);
  if (ms <= 0) return 'expiring now';
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Half-hour slot label covering a reservation, e.g. "19:30–20:00". */
export function formatSlotRange(isoUtc: string, durationMinutes: number): string {
  const start = new Date(isoUtc);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  return `${clock.format(start)}–${clock.format(end)}`;
}

export interface GanttBar {
  reservation: StaffReservation;
  startMinutesFromOpen: number;
  endMinutesFromOpen: number;
  overlap: boolean;
}

export const GANTT_OPEN_HOUR = 17;
export const GANTT_CLOSE_HOUR = 24;

/**
 * Day-starts in Cairo for a UTC ISO instant, returned as a local "according to
 * UTC" ms value usable purely for minute-of-day math (never displayed raw).
 */
function cairoDayStartMs(isoUtc: string): number {
  const date = new Date(isoUtc);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const offset = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  );
  return date.getTime() - (date.getTime() - offset);
}

export function reservationDayInCairo(isoUtc: string): string {
  const ms = cairoDayStartMs(isoUtc);
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Convert a reservation window into Gantt coordinates measured in minutes
 * since dinner open (17:00 Cairo). Returns null when the window falls
 * entirely outside the open–close span.
 */
export function ganttStartAndEnd(
  reservation: Pick<StaffReservation, 'reservationTime' | 'durationMinutes'>,
): { start: number; end: number } {
  const nowMinutes = cairoMinutesOfDay(reservation.reservationTime);
  const openMinutes = GANTT_OPEN_HOUR * 60;
  const closeMinutes = (GANTT_CLOSE_HOUR - GANTT_OPEN_HOUR) * 60;
  const start = Math.max(0, nowMinutes - openMinutes);
  if (start >= closeMinutes) {
    return { start: 0, end: 0 };
  }
  const end = Math.min((nowMinutes + reservation.durationMinutes) % (24 * 60) - openMinutes, closeMinutes);
  if (end <= start) {
    return { start, end: start };
  }
  return { start, end };
}

export function inNextTwoHours(reservation: StaffReservation, nowIso: string): boolean {
  const time = Date.parse(reservation.reservationTime);
  const now = Date.parse(nowIso);
  const horizon = now + 2 * 60 * 60_000;
  return time >= now - 15 * 60_000 && time <= horizon;
}

export const STAFF_RESERVATION_LABELS: Record<string, string> = {
  CONFIRMED: 'Arriving',
  PENDING: 'Pending',
  PENDING_PAYMENT: 'Awaiting deposit',
  SEATED: 'Seated',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-show',
};

export function staffErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message.replace(/^Request failed with status code \d+.*$/i, 'Request failed').replace(/^\d+ /, '');
  }
  return 'Something went wrong. Please try again.';
}