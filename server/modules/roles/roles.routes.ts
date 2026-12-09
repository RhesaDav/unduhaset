import { Router } from 'express';
import { authenticate, requirePermission } from '@server/middleware/auth';
import { validate } from '@server/middleware/validate';
import * as rolesController from './roles.controller';
import { createRoleSchema, roleIdParamSchema, updateRoleSchema } from './roles.schema';

const router = Router();

router.use(authenticate);

router.get('/', requirePermission('roles:read'), rolesController.list);
router.get('/permissions', requirePermission('roles:read'), rolesController.listPermissions);

router.post(
  '/',
  requirePermission('roles:create'),
  validate({ body: createRoleSchema }),
  rolesController.create,
);

router.patch(
  '/:id',
  requirePermission('roles:update'),
  validate({ params: roleIdParamSchema, body: updateRoleSchema }),
  rolesController.update,
);

router.delete(
  '/:id',
  requirePermission('roles:delete'),
  validate({ params: roleIdParamSchema }),
  rolesController.remove,
);

export default router;
