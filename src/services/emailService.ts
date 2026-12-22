import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import type { SendMailOptions, Transporter } from 'nodemailer';
import { env } from '../config/env';
import { getWallClock } from '../utils/dateUtils';
import { buildReservationCalendarEvent, type ReservationCalendarDetails } from './calendarService';

const fromAddress = env.SMTP_FROM;

function createTransporter(): Transporter {
  if (env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER
        ? {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          }
        : undefined,
    });
  }

  return {
    sendMail: async (options: SendMailOptions) => {
      console.log(`[email:mock] to="${options.to}" subject="${options.subject}" attachments=${options.attachments?.length ?? 0}`);
      return { messageId: `mock-${randomUUID()}`, accepted: [], rejected: [], envelope: { from: fromAddress, to: [] } };
    },
  } as unknown as Transporter;
}

export const emailTransporter = createTransporter();

export interface BookingSnapshot {
  reservationId: string;
  guestName: string;
  guestEmail: string;
  partySize: number;
  start: Date;
  durationMinutes: number;
  zoneName: string;
  zoneIsVip: boolean;
  tableNumber: string;
  specialRequests: string | null;
  depositRequired: boolean;
  depositAmount: string | null;
  depositPaid: boolean;
}

function localTimeLabel(start: Date): string {
  const wall = getWallClock(start, env.TIMEZONE);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${wall.year}-${pad(wall.month)}-${pad(wall.day)} at ${pad(wall.hour)}:${pad(wall.minute)} (${env.TIMEZONE})`;
}

function wrapHtml(body: string): string {
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
  </head>
  <body style="margin:0;padding:0;background:#f4f1ea;font-family:Georgia,serif;color:#2b2118;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ea;padding:24px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.08);">
            <tr>
              <td style="background:#1f3a2d;padding:24px 32px;color:#f4d35e;">
                <h1 style="margin:0;font-size:22px;letter-spacing:1px;">NILE VISTA BISTRO</h1>
                <p style="margin:4px 0 0;color:#e8e0d0;font-size:13px;">Reservations & Concierge</p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">${body}</td>
            </tr>
            <tr>
              <td style="padding:20px 32px;border-top:1px solid #e5dccf;color:#8a7d6b;font-size:12px;">
                <p style="margin:0;">Thank you for choosing Nile Vista Bistro. For any changes, contact our concierge team.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function bookingDetailsBlock(snapshot: BookingSnapshot, depositFragment: string): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  const wall = getWallClock(snapshot.start, env.TIMEZONE);
  const dateLabel = `${wall.year}-${pad(wall.month)}-${pad(wall.day)}`;
  const timeLabel = `${pad(wall.hour)}:${pad(wall.minute)}`;

  return `
    <h2 style="margin:0 0 8px;font-size:18px;color:#1f3a2d;">${snapshot.guestName.split(' ')[0] ?? 'Guest'}, your table is waiting.</h2>
    <p style="margin:0 0 20px;color:#5b4f42;font-size:14px;line-height:1.6;">Confirming the details below — please keep this email or the attached calendar event handy.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5dccf;border-radius:8px;">
      <tr style="background:#faf7f1;">
        <td style="padding:12px 16px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#8a7d6b;width:40%;">Booking reference</td>
        <td style="padding:12px 16px;font-family:monospace;font-size:13px;">${snapshot.reservationId}</td>
      </tr>
      <tr>
        <td style="padding:12px 16px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#8a7d6b;">Date</td>
        <td style="padding:12px 16px;font-size:14px;">${dateLabel}</td>
      </tr>
      <tr style="background:#faf7f1;">
        <td style="padding:12px 16px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#8a7d6b;">Time</td>
        <td style="padding:12px 16px;font-size:14px;">${timeLabel}</td>
      </tr>
      <tr>
        <td style="padding:12px 16px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#8a7d6b;">Party size</td>
        <td style="padding:12px 16px;font-size:14px;">${snapshot.partySize} guest(s)</td>
      </tr>
      <tr style="background:#faf7f1;">
        <td style="padding:12px 16px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#8a7d6b;">Area / Table</td>
        <td style="padding:12px 16px;font-size:14px;">${snapshot.zoneName}${snapshot.zoneIsVip ? ' · VIP' : ''} — Table ${snapshot.tableNumber}</td>
      </tr>
      <tr>
        <td style="padding:12px 16px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#8a7d6b;">Duration</td>
        <td style="padding:12px 16px;font-size:14px;">${snapshot.durationMinutes} minutes</td>
      </tr>
      ${snapshot.specialRequests ? `<tr style="background:#faf7f1;"><td style="padding:12px 16px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#8a7d6b;">Requests</td><td style="padding:12px 16px;font-size:14px;">${snapshot.specialRequests}</td></tr>` : ''}
      ${depositFragment}
    </table>
    <p style="margin:20px 0 0;color:#5b4f42;font-size:13px;line-height:1.6;">The attached calendar file adds this reservation to Google Calendar, Outlook, or Apple Calendar in one click.</p>`;
}

function depositRow(snapshot: BookingSnapshot): string {
  return `<tr>
        <td style="padding:12px 16px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#8a7d6b;">Deposit</td>
        <td style="padding:12px 16px;font-size:14px;">${snapshot.depositAmount !== null ? `$${snapshot.depositAmount}` : '—'}${snapshot.depositPaid ? ' · Paid' : ' · Pending'}</td>
      </tr>`;
}

export function buildConfirmationEmail(snapshot: BookingSnapshot): { html: string; ics: string } {
  const html = wrapHtml(bookingDetailsBlock(snapshot, depositRow(snapshot)));

  const details: ReservationCalendarDetails = {
    reservationId: snapshot.reservationId,
    guestName: snapshot.guestName,
    partySize: snapshot.partySize,
    start: snapshot.start,
    durationMinutes: snapshot.durationMinutes,
    zoneName: snapshot.zoneName,
    tableNumber: snapshot.tableNumber,
    status: 'CONFIRMED',
  };

  return { html, ics: buildReservationCalendarEvent(details) };
}

export function buildCancellationEmail(snapshot: BookingSnapshot): { html: string } {
  const html = wrapHtml(`
    <h2 style="margin:0 0 8px;font-size:18px;color:#7a1f1f;">This reservation has been cancelled.</h2>
    <p style="margin:0 0 20px;color:#5b4f42;font-size:14px;line-height:1.6;">
      ${snapshot.guestName}, your reservation for ${snapshot.partySize} guest(s) at
      <strong>${snapshot.zoneName} — Table ${snapshot.tableNumber}</strong> on
      ${localTimeLabel(snapshot.start)} has been cancelled${snapshot.depositRequired ? '. Any deposit policy details are shown below' : ''}.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5dccf;border-radius:8px;">
      <tr>
        <td style="padding:12px 16px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#8a7d6b;width:40%;">Booking reference</td>
        <td style="padding:12px 16px;font-family:monospace;font-size:13px;">${snapshot.reservationId}</td>
      </tr>
      ${snapshot.depositRequired ? `<tr style="background:#faf7f1;"><td style="padding:12px 16px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#8a7d6b;">Deposit status</td><td style="padding:12px 16px;font-size:14px;">Not received — no charge was applied${snapshot.depositPaid ? ' but a payment was recorded' : ''}.</td></tr>` : ''}
    </table>
    <p style="margin:20px 0 0;color:#5b4f42;font-size:13px;line-height:1.6;">We look forward to hosting you another time.</p>`);

  return { html };
}

async function deliver(options: {
  to: string;
  subject: string;
  html: string;
  ics?: string;
  calendarSummary?: string;
}): Promise<void> {
  const attachments = options.ics
    ? [
        {
          filename: `${(options.calendarSummary ?? 'reservation').toLowerCase().replace(/\s+/g, '-')}.ics`,
          content: options.ics,
          contentType: 'text/calendar; charset=utf-8; method=REQUEST',
        },
      ]
    : [];

  try {
    await emailTransporter.sendMail({
      from: fromAddress,
      to: options.to,
      subject: options.subject,
      html: options.html,
      attachments,
    });
  } catch (error) {
    // Propagate to BullMQ so the job retries with exponential backoff.
    throw new Error(`Email dispatch failed: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
}

export const emailService = {
  async sendConfirmation(snapshot: BookingSnapshot): Promise<void> {
    const { html, ics } = buildConfirmationEmail(snapshot);
    await deliver({
      to: snapshot.guestEmail,
      subject: 'Your Nile Vista Bistro reservation is confirmed',
      html,
      ics,
      calendarSummary: 'nile-vista-bistro-reservation',
    });
  },

  async sendCancellation(snapshot: BookingSnapshot): Promise<void> {
    const { html } = buildCancellationEmail(snapshot);
    await deliver({
      to: snapshot.guestEmail,
      subject: 'Nile Vista Bistro reservation cancelled',
      html,
    });
  },
};