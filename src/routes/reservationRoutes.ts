import { Role } from '@prisma/client';
import { Router } from 'express';
import { reservationController } from '../controllers/reservationController';
import { authenticateToken } from '../middlewares/auth';
import { authorizeRoles } from '../middlewares/authorizeRoles';
import { validateBody, validateQuery } from '../middlewares/validateRequest';
import {
  createReservationSchema,
  holdTableSchema,
  searchAvailabilitySchema,
  updateReservationStatusSchema,
} from '../validators/reservation';

const router = Router();

router.get(
  '/available-tables',
  validateQuery(searchAvailabilitySchema),
  reservationController.availableTables,
);

router.get(
  '/floor-plan',
  validateQuery(searchAvailabilitySchema),
  reservationController.floorPlan,
);

router.post('/hold', validateBody(holdTableSchema), reservationController.hold);

router.post('/', authenticateToken, validateBody(createReservationSchema), reservationController.create);

router.patch('/:id/cancel', authenticateToken, reservationController.cancel);

router.get('/my-reservations', authenticateToken, reservationController.myReservations);

router.patch(
  '/:id/status',
  authenticateToken,
  authorizeRoles(Role.HOSTESS, Role.MANAGER, Role.SUPER_ADMIN),
  validateBody(updateReservationStatusSchema),
  reservationController.updateStatus,
);

router.get(
  '/:id/receipt',
  authenticateToken,
  authorizeRoles(Role.CUSTOMER, Role.HOSTESS, Role.MANAGER, Role.SUPER_ADMIN),
  reservationController.receipt,
);

export default router;