import { Prisma, ReservationStatus, Role, TableStatus } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import {
  CREATE_LOCK_SECONDS,
  HOLD_LOCK_SECONDS,
  RESERVATION_SLOT_MINUTES,
  endTimeOf,
  isFuture,
  parseUtcInstant,
  zonedDateTimeToUtc,
} from '../utils/dateUtils';
import { depositAmountFor, depositRequiredFor } from '../utils/depositPolicy';
import { AppError } from '../utils/AppError';
import { enqueueNotificationJob } from '../queues/notificationQueue';
import { lockService, tableSlotKey } from './lockService';
import type {
  CreateReservationDTO,
  HoldTableDTO,
  SearchAvailabilityDTO,
  UpdateReservationStatusDTO,
} from '../validators/reservation';

const BOOKING_CONFLICT_MESSAGE =
  'This table is currently being reserved by another guest. Please choose another table or time.';

const NON_BLOCKING_RESERVATION_STATUSES: Prisma.Sql[] = [
  ReservationStatus.CANCELLED,
  ReservationStatus.NO_SHOW,
].map((status) => Prisma.sql`${status}::"ReservationStatus"`);

const RESERVATION_ID_PATTERN = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

type ReservationWithRelations = Prisma.ReservationGetPayload<{
  include: { table: { include: { zone: true } } };
}>;

interface AvailableTable {
  id: string;
  tableNumber: string;
  minCapacity: number;
  maxCapacity: number;
  combinationGroupId: string | null;
}

interface AvailableZone {
  zoneId: string;
  zoneName: string;
  tables: AvailableTable[];
}

function overlapQuery(tableIdRef: Prisma.Sql, start: Date, end: Date): Prisma.Sql {
  return Prisma.sql`
    ${tableIdRef}
    AND "status" NOT IN (${Prisma.join(NON_BLOCKING_RESERVATION_STATUSES)})
    AND "reservation_time" < ${end}
    AND ("reservation_time" + "duration_minutes" * interval '1 minute') > ${start}
  `;
}

async function findOverlappingTableIds(
  tableIds: string[],
  start: Date,
  end: Date,
): Promise<Set<string>> {
  const rows = await prisma.$queryRaw<Array<{ tableId: string }>>(Prisma.sql`
    SELECT DISTINCT "table_id" AS "tableId"
    FROM "reservations"
    WHERE ${overlapQuery(
      Prisma.sql`"table_id" IN (${Prisma.join(tableIds.map((id) => Prisma.sql`${id}::uuid`))})`,
      start,
      end,
    )}
  `);
  return new Set(rows.map((row) => row.tableId));
}

async function findTableForParty(tableId: string, partySize: number) {
  const table = await prisma.diningTable.findFirst({
    where: {
      id: tableId,
      isActive: true,
      zone: { isActive: true },
    },
    include: { zone: true },
  });

  if (!table) {
    throw new AppError(404, 'Table not found or currently inactive');
  }

  if (table.status !== TableStatus.AVAILABLE) {
    throw new AppError(
      409,
      `Table ${table.tableNumber} is currently unavailable (cleaning, occupied or under maintenance)`,
    );
  }

  if (partySize < table.minCapacity || partySize > table.maxCapacity) {
    throw new AppError(
      400,
      `Table ${table.tableNumber} accommodates ${table.minCapacity} to ${table.maxCapacity} guests`,
    );
  }

  return table;
}

export function serializeReservation(reservation: ReservationWithRelations) {
  return {
    id: reservation.id,
    partySize: reservation.partySize,
    reservationTime: reservation.reservationTime.toISOString(),
    durationMinutes: reservation.durationMinutes,
    status: reservation.status,
    depositRequired: reservation.depositRequired,
    depositAmount: reservation.depositAmount.toFixed(2),
    depositPaid: reservation.depositPaid,
    specialRequests: reservation.specialRequests,
    createdAt: reservation.createdAt.toISOString(),
    updatedAt: reservation.updatedAt.toISOString(),
    table: {
      id: reservation.table.id,
      tableNumber: reservation.table.tableNumber,
      minCapacity: reservation.table.minCapacity,
      maxCapacity: reservation.table.maxCapacity,
      combinationGroupId: reservation.table.combinationGroupId,
      zone: {
        id: reservation.table.zone.id,
        name: reservation.table.zone.name,
      },
    },
  };
}

export const reservationService = {
  async listAvailableTables(dto: SearchAvailabilityDTO) {
    const start = zonedDateTimeToUtc(dto.date, dto.time, env.TIMEZONE);
    const end = endTimeOf(start, RESERVATION_SLOT_MINUTES);

    if (!isFuture(start)) {
      throw new AppError(400, 'Reservation time must be in the future');
    }

    const candidateTables = await prisma.diningTable.findMany({
      where: {
        isActive: true,
        status: {
          notIn: [TableStatus.OCCUPIED, TableStatus.CLEANING, TableStatus.MAINTENANCE],
        },
        ...(dto.zoneId !== undefined && { zoneId: dto.zoneId }),
        minCapacity: { lte: dto.partySize },
        maxCapacity: { gte: dto.partySize },
        zone: { isActive: true },
      },
      select: {
        id: true,
        tableNumber: true,
        minCapacity: true,
        maxCapacity: true,
        combinationGroupId: true,
        zoneId: true,
        zone: { select: { id: true, name: true } },
      },
      orderBy: { tableNumber: 'asc' },
    });

    if (candidateTables.length === 0) {
      return {
        requestedSlot: { startTime: start.toISOString(), endTime: end.toISOString() },
        zones: [],
      };
    }

    const tableIds = candidateTables.map((table) => table.id);

    let lockedTableIds = new Set<string>();
    try {
      const lockKeys = candidateTables.map((table) => tableSlotKey(table.id, start));
      lockedTableIds = await lockService.findActiveLocks(lockKeys);
    } catch (error) {
      console.warn(
        '[reservationService] Redis lock check unavailable; falling back to database-only availability:',
        error instanceof Error ? error.message : error,
      );
    }

    const reservedTableIds = await findOverlappingTableIds(tableIds, start, end);

    const zones: AvailableZone[] = [];
    for (const table of candidateTables) {
      if (reservedTableIds.has(table.id) || lockedTableIds.has(tableSlotKey(table.id, start))) {
        continue;
      }

      let zone = zones.find((entry) => entry.zoneId === table.zoneId);
      if (!zone) {
        zone = { zoneId: table.zoneId, zoneName: table.zone.name, tables: [] };
        zones.push(zone);
      }
      zone.tables.push({
        id: table.id,
        tableNumber: table.tableNumber,
        minCapacity: table.minCapacity,
        maxCapacity: table.maxCapacity,
        combinationGroupId: table.combinationGroupId,
      });
    }

    return {
      requestedSlot: { startTime: start.toISOString(), endTime: end.toISOString() },
      zones,
    };
  },

  async listFloorPlan(dto: SearchAvailabilityDTO) {
    const start = zonedDateTimeToUtc(dto.date, dto.time, env.TIMEZONE);
    const end = endTimeOf(start, RESERVATION_SLOT_MINUTES);

    if (!isFuture(start)) {
      throw new AppError(400, 'Reservation time must be in the future');
    }

    const zones = await prisma.diningZone.findMany({
      where: { isActive: true },
      include: { tables: { where: { isActive: true }, orderBy: { tableNumber: 'asc' } } },
      orderBy: { name: 'asc' },
    });

    const requestedSlot = { startTime: start.toISOString(), endTime: end.toISOString() };
    if (zones.length === 0) {
      return { requestedSlot, zones: [] };
    }

    const tableIds = zones.flatMap((zone) => zone.tables.map((table) => table.id));
    const lockKeys = zones.flatMap((zone) =>
      zone.tables.map((table) => tableSlotKey(table.id, start)),
    );

    let lockedKeys = new Set<string>();
    try {
      lockedKeys = await lockService.findActiveLocks(lockKeys);
    } catch (error) {
      console.warn(
        '[reservationService] Redis lock check unavailable for floor plan; treating holds as unavailable:',
        error instanceof Error ? error.message : error,
      );
      lockedKeys = new Set(lockKeys);
    }

    const reservedTableIds = await findOverlappingTableIds(tableIds, start, end);

    return {
      requestedSlot,
      zones: zones.map((zone) => ({
        zoneId: zone.id,
        zoneName: zone.name,
        isVip: zone.isVip,
        tables: zone.tables.map((table) => ({
          id: table.id,
          tableNumber: table.tableNumber,
          minCapacity: table.minCapacity,
          maxCapacity: table.maxCapacity,
          combinationGroupId: table.combinationGroupId,
          status:
            table.status !== TableStatus.AVAILABLE
              ? 'OCCUPIED'
              : reservedTableIds.has(table.id)
                ? 'OCCUPIED'
                : lockedKeys.has(tableSlotKey(table.id, start))
                  ? 'HELD'
                  : 'AVAILABLE',
        })),
      })),
    };
  },

  async hold(dto: HoldTableDTO) {
    const reservationTime = parseUtcInstant(dto.reservationTime, 'reservationTime');
    if (!isFuture(reservationTime)) {
      throw new AppError(400, 'reservationTime must be in the future');
    }

    const table = await findTableForParty(dto.tableId, dto.partySize);
    const end = endTimeOf(reservationTime, RESERVATION_SLOT_MINUTES);

    const conflicting = await findOverlappingTableIds([dto.tableId], reservationTime, end);
    if (conflicting.has(dto.tableId)) {
      throw new AppError(409, BOOKING_CONFLICT_MESSAGE);
    }

    const key = tableSlotKey(dto.tableId, reservationTime);
    const { token, acquired } = await lockService.acquireLock(key, HOLD_LOCK_SECONDS);

    if (!acquired) {
      throw new AppError(409, BOOKING_CONFLICT_MESSAGE);
    }

    return {
      holdToken: token,
      expiresAt: new Date(Date.now() + HOLD_LOCK_SECONDS * 1000).toISOString(),
      tableId: table.id,
      tableNumber: table.tableNumber,
      reservationTime: reservationTime.toISOString(),
      partySize: dto.partySize,
    };
  },

  async create(dto: CreateReservationDTO, userId: string) {
    const reservationTime = parseUtcInstant(dto.reservationTime, 'reservationTime');
    if (!isFuture(reservationTime)) {
      throw new AppError(400, 'reservationTime must be in the future');
    }

    const table = await findTableForParty(dto.tableId, dto.partySize);
    const end = endTimeOf(reservationTime, RESERVATION_SLOT_MINUTES);
    const key = tableSlotKey(dto.tableId, reservationTime);

    const depositRequired = depositRequiredFor(dto.partySize, table.zone.isVip);
    const depositAmount = depositRequired ? depositAmountFor(dto.partySize) : 0;

    let ownToken: string | null = null;
    if (dto.holdToken !== undefined) {
      const validHold = await lockService.verifyHoldLock(key, dto.holdToken);
      if (!validHold) {
        throw new AppError(409, 'Your hold has expired or is invalid. Please hold the table again.');
      }
    } else {
      const lockTtlSeconds = depositRequired ? HOLD_LOCK_SECONDS : CREATE_LOCK_SECONDS;
      const { token, acquired } = await lockService.acquireLock(key, lockTtlSeconds);
      if (!acquired) {
        throw new AppError(409, BOOKING_CONFLICT_MESSAGE);
      }
      ownToken = token;
    }

    try {
      const reservation = await prisma.$transaction(
        async (tx) => {
          const conflicts = await tx.$queryRaw<Array<{ tableId: string }>>(Prisma.sql`
            SELECT DISTINCT "table_id" AS "tableId"
            FROM "reservations"
            WHERE ${overlapQuery(
              Prisma.sql`"table_id" = ${dto.tableId}::uuid`,
              reservationTime,
              end,
            )}
          `);

          if (conflicts.length > 0) {
            throw new AppError(409, 'This table is no longer available for the requested time');
          }

          return tx.reservation.create({
            data: {
              userId,
              tableId: table.id,
              partySize: dto.partySize,
              reservationTime,
              durationMinutes: RESERVATION_SLOT_MINUTES,
              status: depositRequired ? ReservationStatus.PENDING_PAYMENT : ReservationStatus.CONFIRMED,
              depositRequired,
              depositAmount,
              depositPaid: false,
              specialRequests: dto.specialRequests ?? null,
            },
            include: { table: { include: { zone: true } } },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10_000 },
      );

      // Deposit-required reservations keep the distributed lock alive for the
      // whole 10-minute payment window. Once the deposit clears (webhook) the
      // lock is purged; if the deposit is never paid the lock expires and the
      // CHECK_EXPIRED_DEPOSITS sweep cancels the reservation.
      if (!depositRequired) {
        if (dto.holdToken !== undefined) {
          await lockService.consumeHoldLock(key, dto.holdToken);
        } else if (ownToken !== null) {
          await lockService.releaseLock(key, ownToken);
        }

        await enqueueNotificationJob('SEND_CONFIRMATION_EMAIL', { reservationId: reservation.id });
        await enqueueNotificationJob('SEND_SMS_REMINDER', { reservationId: reservation.id });
      }

      return { reservation: serializeReservation(reservation) };
    } catch (error) {
      if (ownToken !== null) {
        await lockService.releaseLock(key, ownToken).catch(() => undefined);
      }

      if (error instanceof AppError) {
        throw error;
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new AppError(409, 'The table was booked concurrently. Please choose another table or time.');
      }

      throw error;
    }
  },

  async listByUser(userId: string) {
    const reservations = await prisma.reservation.findMany({
      where: { userId },
      orderBy: { reservationTime: 'desc' },
      include: { table: { include: { zone: true } } },
    });

    return reservations.map(serializeReservation);
  },

  async cancelAsOwner(reservationId: string, ownerId: string) {
    if (!RESERVATION_ID_PATTERN.test(reservationId)) {
      throw new AppError(400, 'Invalid reservation id');
    }

    const reservation = await prisma.reservation.findFirst({
      where: { id: reservationId, userId: ownerId },
      include: { table: { select: { id: true } } },
    });
    if (!reservation) {
      throw new AppError(404, 'Reservation not found');
    }

    if (
      reservation.status === ReservationStatus.CANCELLED ||
      reservation.status === ReservationStatus.COMPLETED ||
      reservation.status === ReservationStatus.NO_SHOW
    ) {
      throw new AppError(409, 'This reservation can no longer be cancelled');
    }

    const updated = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status: ReservationStatus.CANCELLED },
      include: { table: { include: { zone: true } } },
    });

    const key = tableSlotKey(reservation.tableId, reservation.reservationTime);
    await lockService.purgeLock(key);
    await enqueueNotificationJob('SEND_CANCELLATION_EMAIL', { reservationId });

    return { reservation: serializeReservation(updated) };
  },

  async updateStatus(reservationId: string, dto: UpdateReservationStatusDTO) {
    if (!RESERVATION_ID_PATTERN.test(reservationId)) {
      throw new AppError(400, 'Invalid reservation id');
    }

    const existing = await prisma.reservation.findUnique({
      where: { id: reservationId },
      include: { user: { select: { id: true, email: true, fullName: true, phone: true } } },
    });
    if (!existing) {
      throw new AppError(404, 'Reservation not found');
    }

    const targetStatus = dto.status;
    if (existing.status === ReservationStatus.PENDING_PAYMENT && targetStatus !== ReservationStatus.CANCELLED) {
      throw new AppError(400, 'This reservation is awaiting deposit payment and cannot change status yet');
    }

    const confirmedOrSeated =
      existing.status === ReservationStatus.CONFIRMED || existing.status === ReservationStatus.SEATED;
    const needsConfirmedBooking = [
      ReservationStatus.SEATED,
      ReservationStatus.COMPLETED,
      ReservationStatus.NO_SHOW,
    ].some((status) => status === targetStatus);
    if (needsConfirmedBooking && !confirmedOrSeated) {
      throw new AppError(400, `Reservation must be confirmed before it can be marked as ${targetStatus}`);
    }

    const updated = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status: targetStatus },
      include: { table: { include: { zone: true } } },
    });

    if (targetStatus === ReservationStatus.CANCELLED) {
      const key = tableSlotKey(existing.tableId, existing.reservationTime);
      await lockService.purgeLock(key);
      await enqueueNotificationJob('SEND_CANCELLATION_EMAIL', { reservationId });
    }

    return { reservation: serializeReservation(updated) };
  },

  async getReceipt(reservationId: string, user: { id: string; role: Role }) {
    if (!RESERVATION_ID_PATTERN.test(reservationId)) {
      throw new AppError(400, 'Invalid reservation id');
    }

    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      include: {
        user: true,
        table: { include: { zone: true } },
        payments: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!reservation) {
      throw new AppError(404, 'Reservation not found');
    }

    if (user.role === Role.CUSTOMER && reservation.userId !== user.id) {
      throw new AppError(404, 'Reservation not found');
    }

    const payment = reservation.payments[0] ?? null;

    return {
      reservation: serializeReservation(reservation),
      guest: {
        id: reservation.user.id,
        fullName: reservation.user.fullName,
        email: reservation.user.email,
        phone: reservation.user.phone,
        vipStatus: reservation.user.vipStatus,
      },
      deposit: {
        required: reservation.depositRequired,
        perGuest: env.DEPOSIT_PER_GUEST,
        total: reservation.depositAmount.toFixed(2),
        paid: reservation.depositPaid,
        policy: {
          minPartySize: env.DEPOSIT_MIN_PARTY_SIZE,
          vipZone: 'High-capacity parties (>=6) and VIP-zone tables require a deposit',
        },
      },
      payment: payment
        ? {
            id: payment.id,
            stripeSessionId: payment.stripeSessionId,
            stripePaymentIntentId: payment.stripePaymentIntentId,
            amount: payment.amount.toFixed(2),
            currency: payment.currency,
            status: payment.status,
            paidAt: payment.paidAt?.toISOString() ?? null,
            createdAt: payment.createdAt.toISOString(),
          }
        : null,
    };
  },
};