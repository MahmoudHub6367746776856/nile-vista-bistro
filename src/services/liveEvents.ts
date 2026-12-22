import { EventEmitter } from 'node:events';

export type LiveEventName = 'table:updated' | 'reservation:created' | 'reservation:status_changed';

/**
 * In-process event bus that fans mutable state changes out to every connected
 * staff dashboard (via the `/admin/live` Server-Sent Events channel). The
 * dashboard also polls every 5 seconds as a fallback, so a dropped SSE
 * connection never leaves a screen stale.
 */
export const liveEvents = new EventEmitter();

export type LiveEventPayload = Record<string, unknown>;

export function publishLiveEvent(event: LiveEventName, payload: LiveEventPayload): void {
  liveEvents.emit(event, payload);
}