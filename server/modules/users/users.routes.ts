import { Router } from 'express';
import { authenticate, requirePermission } from '@server/middleware/auth';
import { validate } from '@server/middleware/validate';
import * as usersController from './users.controller';
import {
  createUserSchema,
  updateUserSchema,
  userIdParamSchema,
  userQuerySchema,
} from './users.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requirePermission('users:read'),
  validate({ query: userQuerySchema }),
  usersController.list,
);

router.get(
  '/:id',
  requirePermission('users:read'),
  validate({ params: userIdParamSchema }),
  usersController.getById,
);

router.post(
  '/',
  requirePermission('users:create'),
  validate({ body: createUserSchema }),
  usersController.create,
);

router.patch(
  '/:id',
  requirePermission('users:update'),
  validate({ params: userIdParamSchema, body: updateUserSchema }),
  usersController.update,
);

router.delete(
  '/:id',
  requirePermission('users:delete'),
  validate({ params: userIdParamSchema }),
  usersController.remove,
);

export default router;
