import type { ReservationStatus } from '../types';

export const TIMEZONE = 'Africa/Cairo';
export const DEPOSIT_PER_GUEST = 25;
export const DEPOSIT_MIN_PARTY_SIZE = 6;

export function cyrb58(value: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const num = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return num.toString(36).toUpperCase();
}

export function formatSlotLong(isoUtc: string): string {
  const date = new Date(isoUtc);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

export function formatSlotShort(isoUtc: string): string {
  const date = new Date(isoUtc);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

export function formatCairoDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const local = new Date(year, month - 1, day, 12, 0, 0);
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'long' }).format(local);
}

export function formatCairoDateLong(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const local = new Date(year, month - 1, day, 12, 0, 0);
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(local);
}

export function formatTimeOfSlot(isoUtc: string): string {
  const date = new Date(isoUtc);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

/** Collapse a phone input to digits, preserving a single leading `+`. */
export function normalizePhone(value: string): string {
  const trimmed = value.trim();
  const leadingPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^\d]/g, '');
  return `${leadingPlus ? '+' : ''}${digits}`;
}

/** Human-friendly booking reference for receipts: `NVB-<5 alphanumerics>`. */
export function reservationRefCode(reservationId: string): string {
  const suffix = reservationId.replace(/[^0-9A-Za-z]/g, '').slice(-5).toUpperCase();
  return `NVB-${suffix || '00000'}`;
}

/** Canonical short label for a seating zone. */
export function zoneShortName(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('nile') || n.includes('river') || n.includes('terrace') || n.includes('outdoor')) {
    return 'Nile Terrace';
  }
  if (n.includes('vip') || n.includes('booth') || n.includes('lounge') || n.includes('private')) {
    return 'VIP Lounge';
  }
  if (n.includes('indoor') || n.includes('main') || n.includes('grand')) {
    return 'Indoor Main';
  }
  return name;
}

export const STATUS_LABELS: Record<ReservationStatus, string> = {
  PENDING: 'Pending',
  PENDING_PAYMENT: 'Awaiting deposit',
  CONFIRMED: 'Confirmed',
  SEATED: 'Seated',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-show',
};

export const STATUS_TONES: Record<
  ReservationStatus,
  { text: string; bg: string; dot: string }
> = {
  PENDING: { text: 'text-ink-muted', bg: 'bg-paper', dot: 'bg-ink-faint' },
  PENDING_PAYMENT: { text: 'text-amber-700', bg: 'bg-amber-500/10', dot: 'bg-amber-500' },
  CONFIRMED: { text: 'text-emerald-700', bg: 'bg-emerald-500/10', dot: 'bg-emerald-500' },
  SEATED: { text: 'text-sky-700', bg: 'bg-sky-500/10', dot: 'bg-sky-500' },
  COMPLETED: { text: 'text-ink-muted', bg: 'bg-paper', dot: 'bg-ink-faint' },
  CANCELLED: { text: 'text-red-700', bg: 'bg-red-500/10', dot: 'bg-red-500' },
  NO_SHOW: { text: 'text-red-700', bg: 'bg-red-500/10', dot: 'bg-red-500' },
};

export function depositTotalFor(partySize: number): number {
  return partySize * DEPOSIT_PER_GUEST;
}

/** Cairo wall-clock offset in milliseconds at a given instant. */
function cairoOffsetMs(at: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const h = Number(values.hour);
  const m = Number(values.minute);
  const s = Number(values.second);
  const asUtc = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), h, m, s);
  return at.getTime() - asUtc;
}

/** Convert a Cairo-local `YYYY-MM-DD` + `HH:mm` slot into a UTC ISO timestamp. */
export function reservationTimeIso(date: string, time: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  const offset = cairoOffsetMs(new Date(wallAsUtc));
  return new Date(wallAsUtc - offset).toISOString();
}