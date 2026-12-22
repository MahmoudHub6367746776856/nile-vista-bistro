import type { ReservationStatus, Role } from './index';

export type LiveTableStatus =
  | 'AVAILABLE'
  | 'HELD'
  | 'RESERVED'
  | 'SEATED'
  | 'OCCUPIED'
  | 'CLEANING'
  | 'MAINTENANCE';

export type StaffReservationStatus = Extract<ReservationStatus, 'SEATED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'>;

export interface StaffGuest {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  vipStatus: boolean;
  dietaryNotes: string | null;
}

export interface StaffReservation {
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
  table: {
    id: string;
    tableNumber: string;
    minCapacity: number;
    maxCapacity: number;
    combinationGroupId: string | null;
    zone: { id: string; name: string };
  };
  tableIsVip: boolean;
  guest?: StaffGuest | null;
  seatedAt?: string | null;
}

export interface StaffZone {
  id: string;
  name: string;
  isVip: boolean;
  tableIds: string[];
}

export interface StaffTableState {
  id: string;
  tableNumber: string;
  zoneId: string;
  zoneName: string;
  isVip: boolean;
  minCapacity: number;
  maxCapacity: number;
  liveStatus: LiveTableStatus;
  seatedAt: string | null;
  holdingExpiresAt: string | null;
  currentGuest: {
    id: string;
    fullName: string;
    vipStatus: boolean;
    dietaryNotes: string | null;
    partySize: number;
    specialRequests: string | null;
  } | null;
  reservationIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface StaffMetrics {
  activeTables: number;
  totalCoversToday: number;
  currentSeatedGuests: number;
  upcomingReservations: number;
  availableTables: number;
  heldTables: number;
  reservedTables: number;
  seatedTables: number;
  occupancyPercent: number;
}

export interface TodayOperations {
  serviceDate: string;
  shift: string;
  serverNow: string;
  timezone: string;
  timezoneOffsetMinutes: number;
  wallClock: { hour: number; minute: number };
  metrics: StaffMetrics;
  zones: StaffZone[];
  tables: StaffTableState[];
  reservations: StaffReservation[];
}

export interface WalkInPayload {
  partySize: number;
  guestName?: string;
  phone?: string;
  zoneId?: string;
  tableId?: string;
  specialRequests?: string;
}

export interface WalkInResult {
  reservation: StaffReservation;
  table: { id: string; tableNumber: string; liveStatus: LiveTableStatus };
  guest: { id: string; fullName: string; vipStatus: boolean };
}

export interface StaffGuestProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  vipStatus: boolean;
  dietaryNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GuestHistory {
  guest: StaffGuestProfile;
  reservations: Array<StaffReservation & { tableIsVip: boolean }>;
  summary: {
    visits: number;
    totalCovers: number;
    upcoming: number;
    lastVisitedAt: string | null;
  };
}

export type StaffLiveEvent =
  | 'table:updated'
  | 'reservation:created'
  | 'reservation:status_changed';

export interface TableUpdatedEvent {
  tableId: string;
  liveStatus: LiveTableStatus;
}

export interface ReservationCreatedEvent {
  reservationId: string;
  tableId: string;
  partySize: number;
  guestName: string;
}

export interface ReservationStatusChangedEvent {
  reservationId: string;
  status: StaffReservationStatus;
  tableId: string;
}