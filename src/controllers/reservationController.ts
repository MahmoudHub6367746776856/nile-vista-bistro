import { asyncHandler } from '../utils/asyncHandler';
import { reservationService } from '../services/reservationService';
import type {
  CreateReservationDTO,
  HoldTableDTO,
  SearchAvailabilityDTO,
  UpdateReservationStatusDTO,
} from '../validators/reservation';

export const reservationController = {
  availableTables: asyncHandler(async (req, res) => {
    const dto = req.validatedQuery as SearchAvailabilityDTO;
    const data = await reservationService.listAvailableTables(dto);
    res.status(200).json({ success: true, data });
  }),

  floorPlan: asyncHandler(async (req, res) => {
    const dto = req.validatedQuery as SearchAvailabilityDTO;
    const data = await reservationService.listFloorPlan(dto);
    res.status(200).json({ success: true, data });
  }),

  hold: asyncHandler(async (req, res) => {
    const dto = req.body as HoldTableDTO;
    const data = await reservationService.hold(dto);
    res.status(200).json({
      success: true,
      message: 'Table held successfully',
      data,
    });
  }),

  create: asyncHandler(async (req, res) => {
    const dto = req.body as CreateReservationDTO;
    const userId = req.user!.id;
    const data = await reservationService.create(dto, userId);
    const awaitingPayment = data.reservation.status === 'PENDING_PAYMENT';
    res.status(201).json({
      success: true,
      message: awaitingPayment
        ? 'Reservation created. A deposit is required to confirm your table.'
        : 'Reservation confirmed',
      data,
    });
  }),

  myReservations: asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const reservations = await reservationService.listByUser(userId);
    res.status(200).json({
      success: true,
      data: { count: reservations.length, reservations },
    });
  }),

  receipt: asyncHandler(async (req, res) => {
    const { id } = req.params as { id: string };
    const data = await reservationService.getReceipt(id, req.user!);
    res.status(200).json({
      success: true,
      data,
    });
  }),

  updateStatus: asyncHandler(async (req, res) => {
    const dto = req.body as UpdateReservationStatusDTO;
    const { id } = req.params as { id: string };
    const data = await reservationService.updateStatus(id, dto);
    res.status(200).json({
      success: true,
      message: `Reservation status updated to ${dto.status}`,
      data,
    });
  }),

  cancel: asyncHandler(async (req, res) => {
    const { id } = req.params as { id: string };
    const data = await reservationService.cancelAsOwner(id, req.user!.id);
    res.status(200).json({
      success: true,
      message: 'Reservation cancelled',
      data,
    });
  }),
};