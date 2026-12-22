import { useCallback, useEffect, useRef, useState } from 'react';
import { reservationsApi } from '../api/reservations';
import { ApiError } from '../api/client';
import type { FloorPlanTable, HoldResult } from '../types';

export interface TableHoldState {
  table: FloorPlanTable | null;
  holdToken: string | null;
  expiresAt: string | null;
  secondsLeft: number;
  heldFor: string;
  holding: boolean;
  acquire: (table: FloorPlanTable, reservationTime: string, partySize: number) => Promise<void>;
  release: () => void;
}

const HOLD_SECONDS = 600;

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Manages the distributed table hold: triggers POST /reservations/hold, keeps a
 * 10-minute countdown ticker synced to the Redis lock TTL, and reports expiry so
 * the wizard can release the UI and refresh availability.
 */
export function useTableHold(onExpire?: () => void): TableHoldState {
  const [table, setTable] = useState<FloorPlanTable | null>(null);
  const [hold, setHold] = useState<HoldResult | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [holding, setHolding] = useState(false);

  const expiryCallback = useRef(onExpire);
  useEffect(() => {
    expiryCallback.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!hold) return undefined;

    const tick = () => {
      const remaining = Math.ceil((Date.parse(hold.expiresAt) - Date.now()) / 1000);
      if (remaining <= 0) {
        setSecondsLeft(0);
        setHold(null);
        setTable(null);
        expiryCallback.current?.();
        return;
      }
      setSecondsLeft(remaining);
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [hold]);

  const acquire = useCallback(async (target: FloorPlanTable, reservationTime: string, partySize: number) => {
    setHolding(true);
    try {
      const result = await reservationsApi.hold({
        tableId: target.id,
        reservationTime,
        partySize,
      });
      setTable(target);
      setHold(result);
      setSecondsLeft(HOLD_SECONDS);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        throw new ApiError(
          'This table was just taken. Please select another table or time.',
          409,
        );
      }
      throw caught;
    } finally {
      setHolding(false);
    }
  }, []);

  const release = useCallback(() => {
    setHold(null);
    setTable(null);
    setSecondsLeft(0);
  }, []);

  return {
    table,
    holdToken: hold?.holdToken ?? null,
    expiresAt: hold?.expiresAt ?? null,
    secondsLeft,
    heldFor: hold ? formatCountdown(secondsLeft) : '00:00',
    holding,
    acquire,
    release,
  };
}