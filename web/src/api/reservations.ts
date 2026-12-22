import { client, extractData } from './client';
import type {
  ApiEnvelope,
  AvailableSlotsResponse,
  CreateReservationPayload,
  CreateReservationResult,
  FloorPlanResponse,
  HoldPayload,
  HoldResult,
  MyReservationsResponse,
  Receipt,
  SearchPayload,
  Reservation,
} from '../types';

export const reservationsApi = {
  async availability(payload: SearchPayload, signal?: AbortSignal): Promise<AvailableSlotsResponse> {
    const response = await client.get<ApiEnvelope<AvailableSlotsResponse>>(
      '/reservations/available-tables',
      {
        params: {
          date: payload.date,
          time: payload.time,
          partySize: payload.partySize,
          ...(payload.zoneId ? { zoneId: payload.zoneId } : {}),
        },
        signal,
      },
    );
    return extractData(response);
  },

  async floorPlan(payload: SearchPayload, signal?: AbortSignal): Promise<FloorPlanResponse> {
    const response = await client.get<ApiEnvelope<FloorPlanResponse>>('/reservations/floor-plan', {
      params: {
        date: payload.date,
        time: payload.time,
        partySize: payload.partySize,
        ...(payload.zoneId ? { zoneId: payload.zoneId } : {}),
      },
      signal,
    });
    return extractData(response);
  },

  async hold(payload: HoldPayload): Promise<HoldResult> {
    const response = await client.post<ApiEnvelope<HoldResult>>('/reservations/hold', payload);
    return extractData(response);
  },

  async create(payload: CreateReservationPayload): Promise<CreateReservationResult> {
    const response = await client.post<ApiEnvelope<CreateReservationResult>>('/reservations', payload);
    return extractData(response);
  },

  async myReservations(): Promise<MyReservationsResponse> {
    const response = await client.get<ApiEnvelope<MyReservationsResponse>>('/reservations/my-reservations');
    return extractData(response);
  },

  async receipt(reservationId: string): Promise<Receipt> {
    const response = await client.get<ApiEnvelope<Receipt>>(`/reservations/${reservationId}/receipt`);
    return extractData(response);
  },

  async cancel(reservationId: string): Promise<{ reservation: Reservation }> {
    const response = await client.patch<ApiEnvelope<{ reservation: Reservation }>>(
      `/reservations/${reservationId}/cancel`,
    );
    return extractData(response);
  },
};