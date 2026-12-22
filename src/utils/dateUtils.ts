import { AppError } from './AppError';

export const RESERVATION_SLOT_MINUTES = 90;
export const HOLD_LOCK_SECONDS = 600;
export const CREATE_LOCK_SECONDS = 120;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(?:([01]\d)|(2[0-3])):([0-5]\d)$/;

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

const zoneFormatters = new Map<string, Intl.DateTimeFormat>();

function getZoneFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = zoneFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    zoneFormatters.set(timeZone, formatter);
  }
  return formatter;
}

export function getWallClock(instant: Date, timeZone: string): WallClock {
  const parts = getZoneFormatter(timeZone).formatToParts(instant);
  const value = (type: string): number => {
    const raw = parts.find((part) => part.type === type)?.value;
    return raw ? Number(raw) : NaN;
  };
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
  };
}

function zoneOffsetMs(instantMs: number, timeZone: string): number {
  const wall = getWallClock(new Date(instantMs), timeZone);
  const wallAsUtcMs = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, 0, 0);
  return wallAsUtcMs - instantMs;
}

export function zonedDateTimeToUtc(date: string, time: string, timeZone: string): Date {
  const dateMatch = DATE_PATTERN.exec(date);
  if (!dateMatch) {
    throw new AppError(400, 'date must be in YYYY-MM-DD format');
  }
  const timeMatch = TIME_PATTERN.exec(time);
  if (!timeMatch) {
    throw new AppError(400, 'time must be in HH:mm (24-hour) format');
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1] ?? timeMatch[2]);
  const minute = Number(timeMatch[3]);

  const naiveUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  let instantMs = naiveUtcMs - zoneOffsetMs(naiveUtcMs, timeZone);
  const refinedOffsetMs = zoneOffsetMs(instantMs, timeZone);
  if (refinedOffsetMs !== zoneOffsetMs(naiveUtcMs, timeZone)) {
    instantMs = naiveUtcMs - refinedOffsetMs;
  }

  const resolved = getWallClock(new Date(instantMs), timeZone);
  const matchesRequest =
    resolved.year === year &&
    resolved.month === month &&
    resolved.day === day &&
    resolved.hour === hour &&
    resolved.minute === minute;

  if (!matchesRequest) {
    throw new AppError(400, 'The requested local time does not exist in the configured timezone');
  }

  return new Date(instantMs);
}

export function parseUtcInstant(value: string, fieldName: string): Date {
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) {
    throw new AppError(400, `${fieldName} must be a valid ISO 8601 datetime`);
  }
  return instant;
}

export function endTimeOf(start: Date, durationMinutes: number): Date {
  return new Date(start.getTime() + durationMinutes * 60_000);
}

export function timeSlotsOverlap(
  aStart: Date,
  aDurationMinutes: number,
  bStart: Date,
  bDurationMinutes: number,
): boolean {
  return (
    aStart.getTime() < endTimeOf(bStart, bDurationMinutes).getTime() &&
    bStart.getTime() < endTimeOf(aStart, aDurationMinutes).getTime()
  );
}

export function isFuture(instant: Date): boolean {
  return instant.getTime() > Date.now();
}