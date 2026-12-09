import { Router } from 'express';
import { authenticate } from '@server/middleware/auth';
import { rateLimit } from '@server/middleware/rateLimit';
import { validate } from '@server/middleware/validate';
import * as authController from './auth.controller';
import { loginSchema, registerSchema } from './auth.schema';

const router = Router();

router.post(
  '/register',
  rateLimit(5, 15 * 60 * 1000),
  validate({ body: registerSchema }),
  authController.register,
);
router.post(
  '/login',
  rateLimit(10, 15 * 60 * 1000),
  validate({ body: loginSchema }),
  authController.login,
);
router.post('/logout', authController.logout);
router.get('/me', authenticate, authController.me);

export default router;
