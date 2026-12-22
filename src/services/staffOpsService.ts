import { randomUUID } from 'node:crypto';
import { Prisma, ReservationStatus, TableStatus } from '@prisma/client';
import { redis } from '../config/redis';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { reservationService, serializeReservation } from './reservationService';
import {
  getWallClock,
  HOLD_LOCK_SECONDS,
  endTimeOf,
} from '../utils/dateUtils';
import { AppError } from '../utils/AppError';
import { lockService, tableSlotKey } from './lockService';
import { publishLiveEvent } from './liveEvents';
import type {
  UpdateReservationStatusDTO,
  UpdateTableStatusDTO,
  WalkInDTO,
} from '../validators/admin';

const LOCK_KEY_PREFIX = 'lock:table:';
const WALK_IN_DURATION_MINUTES = 90;
const OPS_HORIZON_HOURS = 2;

const NON_BLOCKING_STATUSES: ReservationStatus[] = [
  ReservationStatus.CANCELLED,
  ReservationStatus.NO_SHOW,
];

const ACTIVE_RESERVATION_STATUSES: ReservationStatus[] = [
  ReservationStatus.PENDING,
  ReservationStatus.PENDING_PAYMENT,
  ReservationStatus.CONFIRMED,
  ReservationStatus.SEATED,
];

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function venueOffsetMs(instantMs: number): number {
  const wall = getWallClock(new Date(instantMs), env.TIMEZONE);
  const asUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, 0, 0);
  return asUtc - instantMs;
}

export function venueDateString(instant: Date): string {
  const wall = getWallClock(instant, env.TIMEZONE);
  return `${wall.year}-${pad2(wall.month)}-${pad2(wall.day)}`;
}

function venueDayStart(instant: Date): Date {
  const wall = getWallClock(instant, env.TIMEZONE);
  const naiveMidnight = Date.UTC(wall.year, wall.month - 1, wall.day, 0, 0, 0, 0);
  return new Date(naiveMidnight - venueOffsetMs(naiveMidnight));
}

type TodayReservation = Prisma.ReservationGetPayload<{
  include: {
    user: { select: { id: true; fullName: true; email: true; phone: true; vipStatus: true; dietaryNotes: true } };
    table: { include: { zone: true } };
  };
}>;

interface ActiveLock {
  key: string;
  tableId: string;
  slotMs: number;
  expiresAt: string;
}

type LiveTableStatus =
  | TableStatus
  | 'RESERVED'
  | 'HELD'
  | 'SEATED';

function serializeOpsReservation(reservation: TodayReservation) {
  const serialized = serializeReservation(reservation);
  return {
    ...serialized,
    tableIsVip: reservation.table.zone.isVip,
    guest: {
      id: reservation.user.id,
      fullName: reservation.user.fullName,
      email: reservation.user.email,
      phone: reservation.user.phone,
      vipStatus: reservation.user.vipStatus,
      dietaryNotes: reservation.user.dietaryNotes,
    },
    seatedAt:
      reservation.status === ReservationStatus.SEATED
        ? reservation.updatedAt.toISOString()
        : null,
  };
}

async function collectActiveLocks(): Promise<Map<string, ActiveLock>> {
  const byTable = new Map<string, ActiveLock>();
  try {
    const keys = (await redis.keys(`${LOCK_KEY_PREFIX}*`)) as string[];
    const now = Date.now();
    for (const key of keys) {
      const parts = key.split(':');
      if (parts.length !== 4) continue;
      const tableId = parts[2];
      if (!tableId) continue;
      const slotMs = Number(parts[3]);
      if (!Number.isFinite(slotMs) || slotMs < now) continue;

      let ttlSeconds = HOLD_LOCK_SECONDS;
      try {
        const ttl = await redis.ttl(key);
        ttlSeconds = ttl > 0 ? ttl : HOLD_LOCK_SECONDS;
      } catch {
        /* best-effort TTL */
      }

      const existing = byTable.get(tableId);
      if (!existing || slotMs < existing.slotMs) {
        byTable.set(tableId, {
          key,
          tableId,
          slotMs,
          expiresAt: new Date(now + ttlSeconds * 1000).toISOString(),
        });
      }
    }
  } catch (error) {
    console.warn(
      '[staffOps] Redis lock scan unavailable; treating holds as absent:',
      error instanceof Error ? error.message : error,
    );
  }
  return byTable;
}

function overlapsNow(tableIdRef: Prisma.Sql, start: Date, end: Date): Prisma.Sql {
  return Prisma.sql`
    ${tableIdRef}
    AND "status" NOT IN (${Prisma.join(NON_BLOCKING_STATUSES.map((status) => Prisma.sql`${status}::"ReservationStatus"`))})
    AND "reservation_time" < ${end}
    AND ("reservation_time" + "duration_minutes" * interval '1 minute') > ${start}
  `;
}

async function overlappingTableIds(tableIds: string[], start: Date, end: Date): Promise<Set<string>> {
  const rows = await prisma.$queryRaw<Array<{ tableId: string }>>(Prisma.sql`
    SELECT DISTINCT "table_id" AS "tableId"
    FROM "reservations"
    WHERE ${overlapsNow(
      Prisma.sql`"table_id" IN (${Prisma.join(tableIds.map((id) => Prisma.sql`${id}::uuid`))})`,
      start,
      end,
    )}
  `);
  return new Set(rows.map((row) => row.tableId));
}

export const staffOperationsService = {
  async todayOverview(shift: 'lunch' | 'dinner' = 'dinner') {
    const now = new Date();
    const dayStart = venueDayStart(now);
    const dayEnd = endTimeOf(dayStart, 24 * 60);

    const [zones, reservations] = await Promise.all([
      prisma.diningZone.findMany({
        where: { isActive: true },
        include: {
          tables: {
            where: { isActive: true },
            orderBy: { tableNumber: 'asc' },
            include: { zone: true },
          },
        },
        orderBy: { name: 'asc' },
      }),
      prisma.reservation.findMany({
        where: { reservationTime: { gte: dayStart, lt: dayEnd } },
        include: {
          user: { select: { id: true, fullName: true, email: true, phone: true, vipStatus: true, dietaryNotes: true } },
          table: { include: { zone: true } },
        },
        orderBy: { reservationTime: 'asc' },
      }),
    ]);

    const activeLocks = await collectActiveLocks();

    const seatedByTable = new Map<string, TodayReservation>();
    const upcomingByTable = new Map<string, TodayReservation>();
    for (const reservation of reservations) {
      if (reservation.status === ReservationStatus.SEATED) {
        seatedByTable.set(reservation.tableId, reservation);
      } else if (ACTIVE_RESERVATION_STATUSES.includes(reservation.status)) {
        const existing = upcomingByTable.get(reservation.tableId);
        if (!existing || reservation.reservationTime.getTime() < existing.reservationTime.getTime()) {
          upcomingByTable.set(reservation.tableId, reservation);
        }
      }
    }

    const activeTables = zones.flatMap((zone) => zone.tables);
    const lockByTable = activeLocks;
    const occupiedByTable = new Set(
      activeTables.filter((table) => table.status === TableStatus.OCCUPIED).map((table) => table.id),
    );

    const liveStatusOf = (table: (typeof activeTables)[number]): LiveTableStatus => {
      if (table.status === TableStatus.MAINTENANCE) return 'MAINTENANCE';
      if (table.status === TableStatus.CLEANING) return 'CLEANING';
      if (seatedByTable.has(table.id)) return 'SEATED';
      if (occupiedByTable.has(table.id)) return 'OCCUPIED';
      if (upcomingByTable.has(table.id)) return 'RESERVED';
      if (lockByTable.has(table.id)) return 'HELD';
      return table.status;
    };

    const activeReservations = reservations.filter((reservation) =>
      ACTIVE_RESERVATION_STATUSES.includes(reservation.status),
    );

    const totalCoversToday = activeReservations.reduce(
      (sum, reservation) => sum + reservation.partySize,
      0,
    );
    const currentSeatedGuests = seatedByTable.size > 0
      ? reservations
          .filter((reservation) => reservation.status === ReservationStatus.SEATED)
          .reduce((sum, reservation) => sum + reservation.partySize, 0)
      : 0;

    const twoHourHorizon = new Date(now.getTime() + OPS_HORIZON_HOURS * 60 * 60 * 1000);
    const upcomingReservations = reservations.filter(
      (reservation) =>
        ACTIVE_RESERVATION_STATUSES.includes(reservation.status) &&
        reservation.status !== ReservationStatus.SEATED &&
        reservation.reservationTime.getTime() >= now.getTime() &&
        reservation.reservationTime.getTime() <= twoHourHorizon.getTime(),
    ).length;

    const tables = activeTables.map((table) => {
      const liveStatus = liveStatusOf(table);
      const seated = seatedByTable.get(table.id);
      const upcoming = upcomingByTable.get(table.id);
      const lock = lockByTable.get(table.id);
      const currentReservation = seated ?? (liveStatus === 'RESERVED' ? upcoming : null);

      return {
        id: table.id,
        tableNumber: table.tableNumber,
        zoneId: table.zoneId,
        zoneName: table.zone.name,
        isVip: table.zone.isVip,
        minCapacity: table.minCapacity,
        maxCapacity: table.maxCapacity,
        liveStatus,
        seatedAt: seated ? seated.updatedAt.toISOString() : null,
        holdingExpiresAt: lock ? lock.expiresAt : null,
        currentGuest: currentReservation
          ? {
              id: currentReservation.user.id,
              fullName: currentReservation.user.fullName,
              vipStatus: currentReservation.user.vipStatus,
              dietaryNotes: currentReservation.user.dietaryNotes,
              partySize: currentReservation.partySize,
              specialRequests: currentReservation.specialRequests,
            }
          : null,
        reservationIds: activeReservations
          .filter((reservation) => reservation.tableId === table.id)
          .map((reservation) => reservation.id),
        createdAt: table.createdAt.toISOString(),
        updatedAt: table.updatedAt.toISOString(),
      };
    });

    const availableTables = tables.filter((table) => table.liveStatus === 'AVAILABLE').length;
    const heldTables = tables.filter((table) => table.liveStatus === 'HELD').length;
    const reservedTables = tables.filter((table) => table.liveStatus === 'RESERVED').length;
    const seatedTables = tables.filter((table) => table.liveStatus === 'SEATED').length;
    const occupancyPercent =
      activeTables.length > 0
        ? Math.round((seatedTables / activeTables.length) * 100)
        : 0;

    const wall = getWallClock(now, env.TIMEZONE);
    const offsetMinutes = Math.round(venueOffsetMs(now.getTime()) / 60000);

    return {
      serviceDate: venueDateString(now),
      shift,
      serverNow: now.toISOString(),
      timezone: env.TIMEZONE,
      timezoneOffsetMinutes: offsetMinutes,
      wallClock: {
        hour: wall.hour,
        minute: wall.minute,
      },
      metrics: {
        activeTables: activeTables.length,
        totalCoversToday,
        currentSeatedGuests,
        upcomingReservations,
        availableTables,
        heldTables,
        reservedTables,
        seatedTables,
        occupancyPercent,
      },
      zones: zones.map((zone) => ({
        id: zone.id,
        name: zone.name,
        isVip: zone.isVip,
        tableIds: zone.tables.map((table) => table.id),
      })),
      tables,
      reservations: reservations.map(serializeOpsReservation),
    };
  },

  async setReservationStatus(reservationId: string, status: UpdateReservationStatusDTO['status']) {
    const result = await reservationService.updateStatus(reservationId, { status });
    const reservation = result.reservation;
    const tableId = reservation.table.id;
    const reservationTime = new Date(reservation.reservationTime);

    let stored: TableStatus;
    if (status === ReservationStatus.SEATED) {
      stored = TableStatus.OCCUPIED;
    } else if (status === ReservationStatus.COMPLETED) {
      stored = TableStatus.CLEANING;
    } else {
      const stillSeated = await prisma.reservation.count({
        where: { tableId, status: ReservationStatus.SEATED },
      });
      stored = stillSeated > 0 ? TableStatus.OCCUPIED : TableStatus.AVAILABLE;
    }

    await prisma.diningTable.update({ where: { id: tableId }, data: { status: stored } });

    if (status === ReservationStatus.NO_SHOW) {
      const key = tableSlotKey(tableId, reservationTime);
      await lockService.purgeLock(key).catch(() => undefined);
    }

    publishLiveEvent('reservation:status_changed', { reservationId, status, tableId });
    publishLiveEvent('table:updated', { tableId, liveStatus: stored });

    return {
      reservation,
      table: { id: tableId, liveStatus: stored, status: stored },
    };
  },

  async setTableStatus(tableId: string, dto: UpdateTableStatusDTO) {
    if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(tableId)) {
      throw new AppError(400, 'Invalid table id');
    }

    const existing = await prisma.diningTable.findUnique({ where: { id: tableId } });
    if (!existing) {
      throw new AppError(404, 'Table not found');
    }

    const updated = await prisma.diningTable.update({
      where: { id: tableId },
      data: { status: dto.status },
    });

    if (dto.status === TableStatus.AVAILABLE) {
      try {
        const keys = (await redis.keys(`${LOCK_KEY_PREFIX}${tableId}:*`)) as string[];
        if (keys.length > 0) {
          await redis.del(...keys);
        }
      } catch (error) {
        console.warn(
          '[staffOps] Unable to purge stale holds after clearing a table:',
          error instanceof Error ? error.message : error,
        );
      }
    }

    publishLiveEvent('table:updated', { tableId, liveStatus: dto.status });

    return {
      table: {
        id: updated.id,
        tableNumber: updated.tableNumber,
        status: updated.status,
        liveStatus: updated.status,
      },
    };
  },

  async walkIn(dto: WalkInDTO) {
    const now = new Date();
    const partySize = dto.partySize;
    const end = endTimeOf(now, WALK_IN_DURATION_MINUTES);

    const guest = await this.resolveWalkInGuest(dto);

    let table: Prisma.DiningTableGetPayload<{ include: { zone: true } }> | null = null;
    if (dto.tableId) {
      const candidate = await prisma.diningTable.findUnique({
        where: { id: dto.tableId },
        include: { zone: true },
      });
      if (!candidate || !candidate.isActive || !candidate.zone.isActive) {
        throw new AppError(404, 'Table not found or currently inactive');
      }
      if (partySize < candidate.minCapacity || partySize > candidate.maxCapacity) {
        throw new AppError(
          400,
          `Table ${candidate.tableNumber} accommodates ${candidate.minCapacity} to ${candidate.maxCapacity} guests`,
        );
      }
      if (candidate.status !== TableStatus.AVAILABLE) {
        throw new AppError(409, `Table ${candidate.tableNumber} is not available right now`);
      }
      table = candidate;
    } else {
      table = await this.suggestWalkInTable(partySize, dto.zoneId);
      if (!table) {
        throw new AppError(409, 'No suitable tables are available right now for this party size');
      }
    }

    const reservation = await prisma.$transaction(
      async (tx) => {
        const conflicts = await tx.$queryRaw<Array<{ tableId: string }>>(Prisma.sql`
          SELECT DISTINCT "table_id" AS "tableId"
          FROM "reservations"
          WHERE ${overlapsNow(Prisma.sql`"table_id" = ${table!.id}::uuid`, now, end)}
        `);
        if (conflicts.length > 0) {
          throw new AppError(409, 'That table was just taken by another seating');
        }

        const created = await tx.reservation.create({
          data: {
            userId: guest.id,
            tableId: table!.id,
            partySize,
            reservationTime: now,
            durationMinutes: WALK_IN_DURATION_MINUTES,
            status: ReservationStatus.CONFIRMED,
            depositRequired: false,
            depositAmount: 0,
            depositPaid: false,
          },
          include: { table: { include: { zone: true } } },
        });

        await tx.diningTable.update({
          where: { id: table!.id },
          data: { status: TableStatus.OCCUPIED },
        });

        return created;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10_000 },
    );

    publishLiveEvent('reservation:created', {
      reservationId: reservation.id,
      tableId: reservation.tableId,
      partySize,
      guestName: guest.fullName,
    });
    publishLiveEvent('table:updated', { tableId: reservation.tableId, liveStatus: 'OCCUPIED' });

    return {
      reservation: serializeReservation(reservation),
      table: {
        id: reservation.tableId,
        tableNumber: table!.tableNumber,
        liveStatus: TableStatus.OCCUPIED,
      },
      guest: { id: guest.id, fullName: guest.fullName, vipStatus: guest.vipStatus },
    };
  },

  async resolveWalkInGuest(dto: WalkInDTO) {
    const phone = dto.phone?.trim();
    if (phone) {
      const existing = await prisma.user.findUnique({ where: { phone } });
      if (existing) {
        return existing;
      }
    }

    const guestName = dto.guestName?.trim() || 'Walk-in Guest';
    const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
    return prisma.user.create({
      data: {
        fullName: guestName,
        email: `walkin.${suffix}@nilevista.local`,
        phone: phone ?? `+200${suffix.slice(0, 9)}`,
        passwordHash: randomUUID(),
        role: 'CUSTOMER',
      },
    });
  },

  async suggestWalkInTable(partySize: number, zoneId?: string): Promise<Prisma.DiningTableGetPayload<{ include: { zone: true } }> | null> {
    const candidates = await prisma.diningTable.findMany({
      where: {
        isActive: true,
        status: TableStatus.AVAILABLE,
        ...(zoneId !== undefined ? { zoneId } : {}),
        minCapacity: { lte: partySize },
        maxCapacity: { gte: partySize },
        zone: { isActive: true },
      },
      include: { zone: true },
      orderBy: [{ maxCapacity: 'asc' }, { tableNumber: 'asc' }],
    });

    if (candidates.length === 0) {
      if (zoneId !== undefined) {
        return this.suggestWalkInTable(partySize);
      }
      return null;
    }

    const now = new Date();
    const end = endTimeOf(now, WALK_IN_DURATION_MINUTES);
    const busy = await overlappingTableIds(
      candidates.map((table) => table.id),
      now,
      end,
    );
    const activeLocks = await collectActiveLocks();

    return (
      candidates.find(
        (table) => !busy.has(table.id) && !activeLocks.has(table.id),
      ) ?? null
    );
  },

  async guestHistory(guestId: string) {
    if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(guestId)) {
      throw new AppError(400, 'Invalid guest id');
    }

    const guest = await prisma.user.findUnique({ where: { id: guestId } });
    if (!guest) {
      throw new AppError(404, 'Guest not found');
    }

    const reservations = await prisma.reservation.findMany({
      where: { userId: guestId },
      include: { table: { include: { zone: true } } },
      orderBy: { reservationTime: 'desc' },
      take: 25,
    });

    const now = Date.now();
    const attended = reservations.filter(
      (reservation) =>
        reservation.status === ReservationStatus.SEATED ||
        reservation.status === ReservationStatus.COMPLETED,
    );
    const visitedAt = attended
      .map((reservation) => reservation.updatedAt)
      .sort((a, b) => b.getTime() - a.getTime())[0];

    return {
      guest: {
        id: guest.id,
        fullName: guest.fullName,
        email: guest.email,
        phone: guest.phone,
        role: guest.role,
        vipStatus: guest.vipStatus,
        dietaryNotes: guest.dietaryNotes,
        createdAt: guest.createdAt.toISOString(),
        updatedAt: guest.updatedAt.toISOString(),
      },
      reservations: reservations.map((reservation) => {
        const serialized = serializeReservation(reservation);
        return { ...serialized, tableIsVip: reservation.table.zone.isVip };
      }),
      summary: {
        visits: attended.length,
        totalCovers: attended.reduce((sum, reservation) => sum + reservation.partySize, 0),
        upcoming: reservations.filter(
          (reservation) =>
            ACTIVE_RESERVATION_STATUSES.includes(reservation.status) &&
            reservation.status !== ReservationStatus.SEATED &&
            reservation.reservationTime.getTime() > now,
        ).length,
        lastVisitedAt: visitedAt ? visitedAt.toISOString() : null,
      },
    };
  },
};
