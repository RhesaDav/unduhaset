import type { Request, Response } from 'express';
import { sendSuccess } from '@server/utils/apiResponse';
import type { NotificationQueryInput } from './notifications.schema';
import * as notificationsService from './notifications.service';

export async function list(req: Request, res: Response): Promise<void> {
  const query = req.query as unknown as NotificationQueryInput;
  const { notifications, meta } = await notificationsService.listNotifications(req.user!.id, query);
  sendSuccess(res, notifications, 'Notifications retrieved', 200, meta);
}

export async function unreadCount(req: Request, res: Response): Promise<void> {
  const count = await notificationsService.unreadNotificationCount(req.user!.id);
  sendSuccess(res, { count }, 'Unread notification count retrieved');
}

export async function markRead(req: Request, res: Response): Promise<void> {
  await notificationsService.markNotificationRead(req.user!.id, req.params.id as string);
  sendSuccess(res, null, 'Notification marked as read');
}

export async function markAllRead(req: Request, res: Response): Promise<void> {
  const updated = await notificationsService.markAllNotificationsRead(req.user!.id);
  sendSuccess(res, { updated }, 'All notifications marked as read');
}
