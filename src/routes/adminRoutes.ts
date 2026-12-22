import { Role } from '@prisma/client';
import { Router } from 'express';
import { adminController, bearerTokenFromQuery } from '../controllers/adminController';
import { authenticateToken } from '../middlewares/auth';
import { authorizeRoles } from '../middlewares/authorizeRoles';
import { validateBody, validateQuery } from '../middlewares/validateRequest';
import {
  todayOpsQuerySchema,
  updateReservationStatusSchema,
  updateTableStatusSchema,
  walkInSchema,
} from '../validators/admin';
import { createStaffSchema } from '../validators/auth';

const router = Router();

const staffRoles = [Role.HOSTESS, Role.MANAGER, Role.SUPER_ADMIN];

router.post(
  '/staff',
  authenticateToken,
  authorizeRoles(Role.MANAGER, Role.SUPER_ADMIN),
  validateBody(createStaffSchema),
  adminController.createStaff,
);

router.get(
  '/reservations/today',
  authenticateToken,
  authorizeRoles(...staffRoles),
  validateQuery(todayOpsQuerySchema),
  adminController.operationsToday,
);

router.patch(
  '/reservations/:id/status',
  authenticateToken,
  authorizeRoles(...staffRoles),
  validateBody(updateReservationStatusSchema),
  adminController.updateReservationStatus,
);

router.patch(
  '/tables/:id/status',
  authenticateToken,
  authorizeRoles(...staffRoles),
  validateBody(updateTableStatusSchema),
  adminController.updateTableStatus,
);

router.post(
  '/walk-in',
  authenticateToken,
  authorizeRoles(...staffRoles),
  validateBody(walkInSchema),
  adminController.walkIn,
);

router.get(
  '/guests/:guestId/reservations',
  authenticateToken,
  authorizeRoles(...staffRoles),
  adminController.guestHistory,
);

router.get(
  '/live',
  bearerTokenFromQuery,
  authenticateToken,
  authorizeRoles(...staffRoles),
  adminController.stream,
);

export default router;