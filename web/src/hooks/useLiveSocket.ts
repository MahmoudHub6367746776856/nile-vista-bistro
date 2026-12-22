import { useEffect, useRef } from 'react';
import { BASE_URL, tokenStore } from '../api/client';
import type { StaffLiveEvent } from '../types/staff';

const LIVE_EVENTS: StaffLiveEvent[] = [
  'table:updated',
  'reservation:created',
  'reservation:status_changed',
];

/**
 * Opens a server-sent-events stream to `/admin/live` using the stored access
 * token (EventSource cannot send Authorization headers, so the token travels
 * as a query parameter, which the backend lifts into the bearer header).
 * Reconnects are handled natively by EventSource; the consumer is expected to
 * also poll on an interval as a fallback.
 */
export function useLiveSocket(
  onEvent: (event: StaffLiveEvent, payload: string) => void,
  enabled = true,
): void {
  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;

  useEffect(() => {
    if (!enabled) return undefined;
    const token = tokenStore.get();
    if (!token) return undefined;

    let closed = false;
    let source: EventSource | null = null;

    const connect = () => {
      if (closed) return;
      source = new EventSource(`${BASE_URL}/admin/live?token=${encodeURIComponent(token)}`);

      for (const event of LIVE_EVENTS) {
        source.addEventListener(event, (message: MessageEvent<string>) => {
          handlerRef.current(event, message.data);
        });
      }
    };

    connect();

    return () => {
      closed = true;
      source?.close();
      source = null;
    };
  }, [enabled]);
}