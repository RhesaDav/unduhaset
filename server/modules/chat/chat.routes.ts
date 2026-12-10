import { Router } from 'express';
import { authenticate, requirePermission } from '@server/middleware/auth';
import { rateLimit } from '@server/middleware/rateLimit';
import { validate } from '@server/middleware/validate';
import * as chatController from './chat.controller';
import {
  adminConversationQuerySchema,
  chatConversationIdParamSchema,
  sendChatMessageSchema,
} from './chat.schema';

const router = Router();

router.use(authenticate);

// Member / merchant endpoints.
router.get('/', chatController.getUserConversation);
router.get('/unread-count', chatController.userUnreadCount);
router.post('/read', chatController.markUserConversationRead);
router.post(
  '/messages',
  rateLimit(30, 60_000),
  validate({ body: sendChatMessageSchema }),
  chatController.sendUserMessage,
);

// Admin shared-inbox endpoints.
router.get(
  '/admin/conversations',
  requirePermission('chat:manage'),
  validate({ query: adminConversationQuerySchema }),
  chatController.listAdminConversations,
);
router.get(
  '/admin/unread-count',
  requirePermission('chat:manage'),
  chatController.adminUnreadCount,
);
router.get(
  '/admin/conversations/:id',
  requirePermission('chat:manage'),
  validate({ params: chatConversationIdParamSchema }),
  chatController.getAdminConversation,
);
router.post(
  '/admin/conversations/:id/messages',
  requirePermission('chat:manage'),
  rateLimit(60, 60_000),
  validate({ params: chatConversationIdParamSchema, body: sendChatMessageSchema }),
  chatController.sendAdminMessage,
);
router.post(
  '/admin/conversations/:id/claim',
  requirePermission('chat:manage'),
  validate({ params: chatConversationIdParamSchema }),
  chatController.claimConversation,
);
router.post(
  '/admin/conversations/:id/close',
  requirePermission('chat:manage'),
  validate({ params: chatConversationIdParamSchema }),
  chatController.closeConversation,
);

export default router;
