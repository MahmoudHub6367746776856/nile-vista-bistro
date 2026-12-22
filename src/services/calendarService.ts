import { createEvent } from 'ics';
import { env } from '../config/env';
import { getWallClock } from '../utils/dateUtils';

export interface ReservationCalendarDetails {
  reservationId: string;
  guestName: string;
  partySize: number;
  start: Date;
  durationMinutes: number;
  zoneName: string;
  tableNumber: string;
  status: 'CONFIRMED' | 'CANCELLED';
}

/**
 * Builds a .ics iCalendar document that guests can import into Google/Outlook
 * with a single click.
 */
export function buildReservationCalendarEvent(details: ReservationCalendarDetails): string {
  const wall = getWallClock(details.start, 'UTC');
  const endWall = new Date(details.start.getTime() + details.durationMinutes * 60_000);
  const endUtc = {
    year: endWall.getUTCFullYear(),
    month: endWall.getUTCMonth() + 1,
    day: endWall.getUTCDate(),
    hour: endWall.getUTCHours(),
    minute: endWall.getUTCMinutes(),
  };

  const { error, value } = createEvent({
    start: [wall.year, wall.month, wall.day, wall.hour, wall.minute],
    startInputType: 'utc',
    end: [endUtc.year, endUtc.month, endUtc.day, endUtc.hour, endUtc.minute],
    endInputType: 'utc',
    title: `Nile Vista Bistro Reservation - ${details.guestName}`,
    description:
      `Reservation for ${details.partySize} guest(s) at ${details.zoneName}, Table ${details.tableNumber}.` +
      '\nBooking reference: ' +
      details.reservationId,
    location: `${details.zoneName} - Table ${details.tableNumber}`,
    url: env.APP_BASE_URL,
    uid: details.reservationId,
    status: details.status,
    categories: ['restaurant', 'reservation'],
    calName: 'Nile Vista Bistro',
  });

  if (error || !value) {
    throw error ?? new Error('Failed to generate calendar event');
  }

  return value;
}