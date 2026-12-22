import { Router } from 'express';
import { authController } from '../controllers/authController';
import { authenticateToken } from '../middlewares/auth';

const router = Router();

router.get('/me', authenticateToken, authController.me);

export default router;