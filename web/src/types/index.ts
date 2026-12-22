export type Role = 'CUSTOMER' | 'HOSTESS' | 'MANAGER' | 'SUPER_ADMIN';

export type ReservationStatus =
  | 'PENDING'
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'SEATED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED';

export type TableOccupancyStatus = 'AVAILABLE' | 'HELD' | 'OCCUPIED';

export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
  vipStatus: boolean;
  dietaryNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ZoneRef {
  id: string;
  name: string;
}

export interface TableRef {
  id: string;
  tableNumber: string;
  minCapacity: number;
  maxCapacity: number;
  combinationGroupId: string | null;
  zone: ZoneRef;
}

export interface Reservation {
  id: string;
  partySize: number;
  reservationTime: string;
  durationMinutes: number;
  status: ReservationStatus;
  depositRequired: boolean;
  depositAmount: string;
  depositPaid: boolean;
  specialRequests: string | null;
  createdAt: string;
  updatedAt: string;
  table: TableRef;
}

export interface AvailableTable {
  id: string;
  tableNumber: string;
  minCapacity: number;
  maxCapacity: number;
  combinationGroupId: string | null;
}

export interface AvailableZone {
  zoneId: string;
  zoneName: string;
  tables: AvailableTable[];
}

export interface SlotWindow {
  startTime: string;
  endTime: string;
}

export interface AvailableSlotsResponse {
  requestedSlot: SlotWindow;
  zones: AvailableZone[];
}

export interface FloorPlanTable extends AvailableTable {
  status: TableOccupancyStatus;
}

export interface FloorPlanZone {
  zoneId: string;
  zoneName: string;
  isVip: boolean;
  tables: FloorPlanTable[];
}

export interface FloorPlanResponse {
  requestedSlot: SlotWindow;
  zones: FloorPlanZone[];
}

export interface HoldResult {
  holdToken: string;
  expiresAt: string;
  tableId: string;
  tableNumber: string;
  reservationTime: string;
  partySize: number;
}

export interface CreateReservationResult {
  reservation: Reservation;
}

export interface MyReservationsResponse {
  count: number;
  reservations: Reservation[];
}

export interface CheckoutResult {
  checkoutUrl: string;
  sessionId: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  dietaryNotes?: string;
}

export interface SearchPayload {
  date: string;
  time: string;
  partySize: number;
  zoneId?: string;
}

export interface HoldPayload {
  tableId: string;
  reservationTime: string;
  partySize: number;
}

export interface CreateReservationPayload {
  tableId: string;
  reservationTime: string;
  partySize: number;
  specialRequests?: string;
  holdToken?: string;
}

export interface Receipt {
  reservation: Reservation;
  guest: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    vipStatus: boolean;
  };
  deposit: {
    required: boolean;
    perGuest: number;
    total: string;
    paid: boolean;
    policy: { minPartySize: number; vipZone: string };
  };
  payment: {
    id: string;
    stripeSessionId: string;
    stripePaymentIntentId: string | null;
    amount: string;
    currency: string;
    status: PaymentStatus;
    paidAt: string | null;
    createdAt: string;
  } | null;
}

export interface ApiErrorShape {
  status?: number;
  message: string;
  fieldErrors?: Record<string, string[]>;
}