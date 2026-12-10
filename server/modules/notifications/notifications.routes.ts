import { Router } from 'express';
import { authenticate } from '@server/middleware/auth';
import { validate } from '@server/middleware/validate';
import * as notificationsController from './notifications.controller';
import { notificationIdParamSchema, notificationQuerySchema } from './notifications.schema';

const router = Router();

router.use(authenticate);

router.get('/', validate({ query: notificationQuerySchema }), notificationsController.list);
router.get('/unread-count', notificationsController.unreadCount);
router.post('/read-all', notificationsController.markAllRead);
router.post(
  '/:id/read',
  validate({ params: notificationIdParamSchema }),
  notificationsController.markRead,
);

export default router;
