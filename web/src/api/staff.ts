import { client, extractData } from './client';
import type { ApiEnvelope } from '../types';
import type {
  GuestHistory,
  LiveTableStatus,
  StaffReservation,
  StaffReservationStatus,
  TodayOperations,
  WalkInPayload,
  WalkInResult,
} from '../types/staff';

export interface ReservationStatusTarget {
  id: string;
  liveStatus: LiveTableStatus;
  status?: LiveTableStatus;
}

export interface TableStatusResult {
  table: {
    id: string;
    tableNumber: string;
    status: LiveTableStatus;
    liveStatus: LiveTableStatus;
  };
}

export const staffApi = {
  async today(shift = 'dinner', signal?: AbortSignal): Promise<TodayOperations> {
    const response = await client.get<ApiEnvelope<TodayOperations>>('/admin/reservations/today', {
      params: { shift },
      signal,
    });
    return extractData(response);
  },

  async setReservationStatus(
    reservationId: string,
    status: StaffReservationStatus,
  ): Promise<{ reservation: StaffReservation; table: ReservationStatusTarget }> {
    const response = await client.patch<
      ApiEnvelope<{ reservation: StaffReservation; table: ReservationStatusTarget }>
    >(`/admin/reservations/${reservationId}/status`, { status });
    return extractData(response);
  },

  async setTableStatus(tableId: string, status: LiveTableStatus): Promise<TableStatusResult> {
    const response = await client.patch<ApiEnvelope<TableStatusResult>>(
      `/admin/tables/${tableId}/status`,
      { status },
    );
    return extractData(response);
  },

  async walkIn(payload: WalkInPayload): Promise<WalkInResult> {
    const response = await client.post<ApiEnvelope<WalkInResult>>('/admin/walk-in', payload);
    return extractData(response);
  },

  async guestHistory(guestId: string, signal?: AbortSignal): Promise<GuestHistory> {
    const response = await client.get<ApiEnvelope<GuestHistory>>(
      `/admin/guests/${guestId}/reservations`,
      { signal },
    );
    return extractData(response);
  },
};