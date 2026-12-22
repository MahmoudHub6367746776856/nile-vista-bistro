import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { reservationsApi } from '../api/reservations';
import type {
  AvailableSlotsResponse,
  FloorPlanZone,
  SearchPayload,
} from '../types';

export interface AvailabilityState {
  zones: AvailableSlotsResponse['zones'];
  floorPlan: FloorPlanZone[];
  slotWindow: { startTime: string; endTime: string } | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

interface Options {
  debounceMs?: number;
  enabled?: boolean;
}

const DEFAULT_DEBOUNCE_MS = 400;

/**
 * Debounced query of the availability and floor-plan endpoints. Both share the
 * same search payload so the search results list and the interactive floor map
 * always render the same window.
 */
export function useAvailability(
  payload: SearchPayload | null,
  options: Options = {},
): AvailabilityState {
  const { debounceMs = DEFAULT_DEBOUNCE_MS, enabled = true } = options;

  const [zones, setZones] = useState<AvailableSlotsResponse['zones']>([]);
  const [floorPlan, setFloorPlan] = useState<FloorPlanZone[]>([]);
  const [slotWindow, setSlotWindow] = useState<AvailabilityState['slotWindow']>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestSeq = useRef(0);
  const controllers = useRef<AbortController[]>([]);

  useEffect(() => {
    setError(null);
  }, [payload?.date, payload?.time, payload?.partySize, payload?.zoneId]);

  const run = useCallback(
    async (current: SearchPayload, seq: number) => {
      controllers.current.forEach((controller) => controller.abort());
      const availableController = new AbortController();
      const floorController = new AbortController();
      controllers.current = [availableController, floorController];

      try {
        const [available, floor] = await Promise.all([
          reservationsApi.availability(current, availableController.signal),
          reservationsApi.floorPlan(current, floorController.signal),
        ]);

        if (requestSeq.current !== seq) return;

        setZones(available.zones);
        setFloorPlan(floor.zones);
        setSlotWindow(available.requestedSlot);
        setLoading(false);
        setError(null);
      } catch (caught) {
        if (caught instanceof ApiError && caught.message === 'request cancelled') return;
        if (requestSeq.current !== seq) return;
        setLoading(false);
        setError(
          caught instanceof ApiError ? caught.message : 'Unable to reach the reservation service.',
        );
      }
    },
    [],
  );

  useEffect(() => {
    const active = enabled && payload !== null && payload.date.length > 0;
    if (!active || payload === null) {
      setLoading(false);
      return undefined;
    }

    const seq = ++requestSeq.current;
    setLoading(true);

    const timer = window.setTimeout(() => void run(payload, seq), debounceMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [enabled, payload, debounceMs, run]);

  const refetch = useCallback(() => {
    if (!payload) return;
    const seq = ++requestSeq.current;
    setLoading(true);
    void run(payload, seq);
  }, [payload, run]);

  return { zones, floorPlan, slotWindow, loading, error, refetch };
}