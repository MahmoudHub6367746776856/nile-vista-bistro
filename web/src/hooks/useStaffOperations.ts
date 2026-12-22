import { useCallback, useEffect, useRef, useState } from 'react';
import { staffApi, type TableStatusResult } from '../api/staff';
import { staffErrorMessage } from '../utils/staffFormat';
import { useLiveSocket } from './useLiveSocket';
import type {
  LiveTableStatus,
  StaffReservation,
  StaffTableState,
  StaffReservationStatus,
  TodayOperations,
  WalkInPayload,
} from '../types/staff';

export interface MutationResult {
  ok: boolean;
  message: string;
}

interface UseStaffOperationsOptions {
  enabled?: boolean;
  pollIntervalMs?: number;
}

/**
 * Loads the live operations snapshot, keeps it fresh with "today's dinner"
 * → SSE events immediate refetches → 5s polling fallback, and exposes the
 * mutation helpers used across the dashboard.
 */
export function useStaffOperations({
  enabled = true,
  pollIntervalMs = 5000,
}: UseStaffOperationsOptions = {}) {
  const [data, setData] = useState<TodayOperations | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const refetch = useCallback(async (): Promise<void> => {
    const id = ++requestId.current;
    try {
      const ops = await staffApi.today('dinner');
      if (id === requestId.current) {
        setData(ops);
        setError(null);
      }
    } catch (caught) {
      if (id === requestId.current) {
        setError(staffErrorMessage(caught));
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;

    const boot = async () => {
      setLoading(true);
      await refetch();
      if (!cancelled) setLoading(false);
    };

    void boot();

    const timer = window.setInterval(() => {
      if (!cancelled) void refetch();
    }, pollIntervalMs);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [enabled, pollIntervalMs, refetch]);

  useLiveSocket(() => {
    void refetch();
  }, enabled);

  /** Optimistically flip a table's live status, then reconcile server-side. */
  const patchTableLiveStatus = (tableId: string, liveStatus: LiveTableStatus): void => {
    setData((current) => {
      if (!current) return current;
      return {
        ...current,
        tables: current.tables.map((table) =>
          table.id === tableId ? { ...table, liveStatus } : table,
        ),
      };
    });
  };

  const setReservationStatus = useCallback(
    async (reservationId: string, status: StaffReservationStatus): Promise<MutationResult> => {
      try {
        const result = await staffApi.setReservationStatus(reservationId, status);
        if (result.table) patchTableLiveStatus(result.table.id, result.table.liveStatus);
        await refetch();
        return { ok: true, message: `Reservation marked ${status.toLowerCase().replace('_', ' ')}` };
      } catch (caught) {
        await refetch();
        return { ok: false, message: staffErrorMessage(caught) };
      }
    },
    [refetch],
  );

  const setTableStatus = useCallback(
    async (tableId: string, status: LiveTableStatus): Promise<MutationResult> => {
      patchTableLiveStatus(tableId, status);
      try {
        const result: TableStatusResult = await staffApi.setTableStatus(tableId, status);
        if (result.table) patchTableLiveStatus(tableId, result.table.liveStatus);
        await refetch();
        return { ok: true, message: `Table set to ${status.toLowerCase()}` };
      } catch (caught) {
        await refetch();
        return { ok: false, message: staffErrorMessage(caught) };
      }
    },
    [refetch],
  );

  const seatGuest = useCallback(
    (reservationId: string) => setReservationStatus(reservationId, 'SEATED'),
    [setReservationStatus],
  );

  const completeSeating = useCallback(
    (reservationId: string) => setReservationStatus(reservationId, 'COMPLETED'),
    [setReservationStatus],
  );

  const markNoShow = useCallback(
    (reservationId: string) => setReservationStatus(reservationId, 'NO_SHOW'),
    [setReservationStatus],
  );

  const cancelReservation = useCallback(
    (reservationId: string) => setReservationStatus(reservationId, 'CANCELLED'),
    [setReservationStatus],
  );

  const createWalkIn = useCallback(
    async (payload: WalkInPayload): Promise<MutationResult> => {
      try {
        const result = await staffApi.walkIn(payload);
        await refetch();
        return {
          ok: true,
          message: `${result.guest.fullName} seated at ${result.table.tableNumber}`,
        };
      } catch (caught) {
        await refetch();
        return { ok: false, message: staffErrorMessage(caught) };
      }
    },
    [refetch],
  );

  return {
    data,
    loading,
    error,
    refetch,
    setTableStatus,
    seatGuest,
    completeSeating,
    markNoShow,
    cancelReservation,
    createWalkIn,
    tables: data?.tables ?? [],
    reservations: data?.reservations ?? [],
    zones: data?.zones ?? [],
    metrics: data?.metrics ?? null,
  };
}

export function reserveForTable(tables: StaffTableState[], tableId: string): StaffTableState | undefined {
  return tables.find((table) => table.id === tableId);
}

export function latestReservationForTable(
  reservations: StaffReservation[],
  tableId: string,
): StaffReservation | undefined {
  return reservations
    .filter((reservation) => reservation.table.id === tableId)
    .sort((a, b) => Date.parse(b.reservationTime) - Date.parse(a.reservationTime))[0];
}