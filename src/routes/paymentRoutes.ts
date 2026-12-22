import { Role } from '@prisma/client';
import { Router } from 'express';
import { paymentController } from '../controllers/paymentController';
import { authenticateToken } from '../middlewares/auth';
import { authorizeRoles } from '../middlewares/authorizeRoles';
import { validateBody } from '../middlewares/validateRequest';
import { createCheckoutSchema } from '../validators/payment';

const router = Router();

router.post(
  '/create-checkout',
  authenticateToken,
  authorizeRoles(Role.CUSTOMER),
  validateBody(createCheckoutSchema),
  paymentController.createCheckout,
);

router.post('/webhook', paymentController.webhook);

export default router;