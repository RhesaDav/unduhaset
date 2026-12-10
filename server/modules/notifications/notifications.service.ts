import { Prisma, type Notification } from '@prisma/client';
import { prisma } from '@server/lib/prisma';
import { sendToUser } from '@server/lib/realtime';

export interface NotificationInput {
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Prisma.InputJsonValue;
}

export interface NotificationQuery {
  page: number;
  limit: number;
  unreadOnly?: boolean;
}

/**
 * Creates a notification row inside an existing transaction.
 *
 * Use this when the notification must commit atomically with the domain change
 * it describes (a top-up being paid, an order transitioning). Publish it after
 * the transaction commits with `publishNotification`.
 */
export async function createNotificationInTx(
  tx: Prisma.TransactionClient,
  input: NotificationInput,
): Promise<Notification> {
  return tx.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      data: input.data ?? Prisma.JsonNull,
    },
  });
}

export function publishNotification(notification: Notification): void {
  sendToUser(notification.userId, 'notification.created', {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    body: notification.body,
    data: notification.data,
    readAt: notification.readAt,
    createdAt: notification.createdAt,
  });
}

/** Publishes notifications created inside a transaction once it commits. */
export function publishNotifications(notifications: Notification[]): void {
  for (const notification of notifications) publishNotification(notification);
}

export async function notify(input: NotificationInput): Promise<Notification> {
  const notification = await createNotificationInTx(prisma, input);
  publishNotification(notification);
  return notification;
}

/**
 * Best-effort notification for paths where a notification failure must never
 * mask the domain result (e.g. an order that was already refunded).
 */
export async function notifySafely(input: NotificationInput): Promise<void> {
  try {
    await notify(input);
  } catch (error) {
    console.error('Failed to persist notification:', error);
  }
}

export async function listNotifications(userId: string, query: NotificationQuery) {
  const { page, limit, unreadOnly } = query;
  const skip = (page - 1) * limit;
  const where: Prisma.NotificationWhereInput = {
    userId,
    ...(unreadOnly ? { readAt: null } : {}),
  };

  const [notifications, total] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.notification.count({ where }),
  ]);

  return {
    notifications,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function unreadNotificationCount(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, readAt: null } });
}

export async function markNotificationRead(userId: string, id: string): Promise<void> {
  await prisma.notification.updateMany({
    where: { id, userId, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function markAllNotificationsRead(userId: string): Promise<number> {
  const result = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return result.count;
}
