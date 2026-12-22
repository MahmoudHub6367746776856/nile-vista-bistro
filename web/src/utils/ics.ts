import type { Reservation } from '../types';

function toYmd(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace('.', '').replace(/Z$/, '');
}

function escapeIcs(text: string): string {
  return text.replace(/[\\;,]/g, (match) => `\\${match}`).replace(/\r?\n/g, '\\n');
}

export interface CalendarEvent {
  reservation: Reservation;
}

export function buildIcs({ reservation }: CalendarEvent): string {
  const start = new Date(reservation.reservationTime);
  const end = new Date(start.getTime() + reservation.durationMinutes * 60000);
  const uid = `${reservation.id}@nile-vista-bistro`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nile Vista Bistro//Reservations//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${toYmd(new Date())}`,
    `DTSTART:${toYmd(start)}`,
    `DTEND:${toYmd(end)}`,
    `SUMMARY:${escapeIcs(`Nile Vista Bistro — Table ${reservation.table.tableNumber}`)}`,
    `DESCRIPTION:${escapeIcs(
      `Reservation for ${reservation.partySize} guest${reservation.partySize === 1 ? '' : 's'} in ${reservation.table.zone.name}.`,
    )}`,
    `LOCATION:${escapeIcs('Nile Vista Bistro, Corniche El Nil, Cairo')}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Reminder for your Nile Vista Bistro reservation',
    'TRIGGER:-PT3H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

export function downloadIcs(reservation: Reservation): void {
  const content = buildIcs({ reservation });
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `nile-vista-booking-${reservation.id.slice(0, 8)}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function googleCalendarUrl(reservation: Reservation): string {
  const start = new Date(reservation.reservationTime);
  const end = new Date(start.getTime() + reservation.durationMinutes * 60000);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Nile Vista Bistro — Table ${reservation.table.tableNumber}`,
    dates: `${start.toISOString().replace(/[-:]/g, '').replace('.', '')}/${end.toISOString().replace(/[-:]/g, '').replace('.', '')}`,
    details: `Reservation for ${reservation.partySize} guests in ${reservation.table.zone.name} (ref ${reservation.id}).`,
    location: 'Nile Vista Bistro, Corniche El Nil, Cairo',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}