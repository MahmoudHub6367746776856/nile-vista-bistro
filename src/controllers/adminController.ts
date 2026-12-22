import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { staffOperationsService } from '../services/staffOpsService';
import { userService } from '../services/userService';
import { liveEvents, type LiveEventName, type LiveEventPayload } from '../services/liveEvents';
import type {
  TodayOpsQueryDTO,
  UpdateReservationStatusDTO,
  UpdateTableStatusDTO,
  WalkInDTO,
} from '../validators/admin';
import type { CreateStaffDTO } from '../validators/auth';

/**
 * Turns a `?token=` query parameter (used by EventSource on the browser, which
 * cannot attach an Authorization header) into the standard bearer header the
 * auth middleware expects.
 */
export const bearerTokenFromQuery = (req: Request, _res: Response, next: () => void): void => {
  if (!req.headers.authorization && typeof req.query.token === 'string' && req.query.token.length > 0) {
    req.headers.authorization = `Bearer ${req.query.token}`;
  }
  next();
};

export const adminController = {
  createStaff: asyncHandler(async (req, res) => {
    const dto = req.body as CreateStaffDTO;
    const staff = await userService.createStaff(dto);
    res.status(201).json({
      success: true,
      message: `Staff account created with role ${dto.role}`,
      data: { user: staff },
    });
  }),

  operationsToday: asyncHandler(async (req, res) => {
    const dto = (req.validatedQuery ?? {}) as TodayOpsQueryDTO;
    const data = await staffOperationsService.todayOverview(dto.shift ?? 'dinner');
    res.status(200).json({ success: true, data });
  }),

  updateReservationStatus: asyncHandler(async (req, res) => {
    const dto = req.body as UpdateReservationStatusDTO;
    const { id } = req.params as { id: string };
    const data = await staffOperationsService.setReservationStatus(id, dto.status);
    res.status(200).json({
      success: true,
      message: `Reservation status updated to ${dto.status}`,
      data,
    });
  }),

  updateTableStatus: asyncHandler(async (req, res) => {
    const dto = req.body as UpdateTableStatusDTO;
    const { id } = req.params as { id: string };
    const data = await staffOperationsService.setTableStatus(id, dto);
    res.status(200).json({
      success: true,
      message: `Table status updated to ${dto.status}`,
      data,
    });
  }),

  walkIn: asyncHandler(async (req, res) => {
    const dto = req.body as WalkInDTO;
    const data = await staffOperationsService.walkIn(dto);
    res.status(201).json({
      success: true,
      message: 'Walk-in seated and the table is locked',
      data,
    });
  }),

  guestHistory: asyncHandler(async (req, res) => {
    const { guestId } = req.params as { guestId: string };
    const data = await staffOperationsService.guestHistory(guestId);
    res.status(200).json({ success: true, data });
  }),

  stream: asyncHandler(async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const events: LiveEventName[] = [
      'table:updated',
      'reservation:created',
      'reservation:status_changed',
    ];

    res.write(`event: hello\ndata: ${JSON.stringify({ at: new Date().toISOString() })}\n\n`);

    const heartbeat = setInterval(() => {
      res.write(': ping\n\n');
    }, 20_000);

    const onEvent = (event: LiveEventName, payload: LiveEventPayload): void => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    const listeners = events.map((event) => {
      const handler = (payload: LiveEventPayload): void => onEvent(event, payload);
      liveEvents.on(event, handler);
      return { event, handler };
    });

    const cleanup = () => {
      clearInterval(heartbeat);
      listeners.forEach(({ event, handler }) => liveEvents.removeListener(event, handler));
    };

    req.on('close', cleanup);
  }),
};