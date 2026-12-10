import { Prisma, type ChatMessage, type Notification } from '@prisma/client';
import { prisma } from '@server/lib/prisma';
import { sendToAdmins, sendToUser } from '@server/lib/realtime';
import {
  publishNotifications,
  type NotificationInput,
} from '@server/modules/notifications/notifications.service';
import { AppError } from '@server/utils/AppError';
import type { AdminConversationQueryInput } from './chat.schema';
import { decideAdminReply, shouldReopenConversation } from './chatRules';

const MESSAGE_LIMIT = 100;
const NOTIFICATION_PREVIEW_LENGTH = 140;

function preview(body: string): string {
  const singleLine = body.replace(/\s+/g, ' ').trim();
  return singleLine.length > NOTIFICATION_PREVIEW_LENGTH
    ? `${singleLine.slice(0, NOTIFICATION_PREVIEW_LENGTH - 1)}…`
    : singleLine;
}

/**
 * Creates one unread chat notification per conversation.
 *
 * Without the unread check every single message would add a notification and
 * the bell badge would inflate while a conversation is active. One unread entry
 * per thread keeps the inbox calm and still lights up the bell.
 */
async function createChatNotificationInTx(
  tx: Prisma.TransactionClient,
  input: Omit<NotificationInput, 'type'> & { conversationId: string },
): Promise<Notification | null> {
  const existing = await tx.notification.findFirst({
    where: {
      userId: input.userId,
      type: 'chat.message',
      readAt: null,
      data: { path: ['conversationId'], equals: input.conversationId },
    },
    select: { id: true },
  });
  if (existing) return null;

  return tx.notification.create({
    data: {
      userId: input.userId,
      type: 'chat.message',
      title: input.title,
      body: input.body,
      data: { conversationId: input.conversationId },
    },
  });
}

async function chatAdminIds(): Promise<string[]> {
  const admins = await prisma.user.findMany({
    where: {
      isActive: true,
      role: { permissions: { some: { permission: { name: 'chat:manage' } } } },
    },
    select: { id: true },
  });
  return admins.map((admin) => admin.id);
}

async function markChatNotificationsRead(
  tx: Prisma.TransactionClient,
  userId: string,
  conversationId: string,
): Promise<void> {
  await tx.notification.updateMany({
    where: {
      userId,
      type: 'chat.message',
      readAt: null,
      data: { path: ['conversationId'], equals: conversationId },
    },
    data: { readAt: new Date() },
  });
}

type ConversationRecord = {
  id: string;
  userId: string;
  status: string;
  assignedToId: string | null;
};

function serializeMessage(message: ChatMessage) {
  return {
    id: message.id,
    conversationId: message.conversationId,
    senderId: message.senderId,
    body: message.body,
    readAt: message.readAt,
    createdAt: message.createdAt,
  };
}

function publishMessage(userId: string, message: ChatMessage, senderIsAdmin: boolean): void {
  const payload = { ...serializeMessage(message), senderIsAdmin };
  sendToUser(userId, 'chat.message.created', payload);
  sendToAdmins('chat.message.created', payload);
}

function publishConversationUpdate(
  userId: string,
  conversation: { id: string; status: string; assignedToId: string | null; lastMessageAt: Date },
): void {
  const payload = {
    conversationId: conversation.id,
    status: conversation.status,
    assignedToId: conversation.assignedToId,
    lastMessageAt: conversation.lastMessageAt,
  };
  sendToUser(userId, 'chat.conversation.updated', payload);
  sendToAdmins('chat.conversation.updated', payload);
}

async function findOpenConversation(userId: string) {
  return prisma.chatConversation.findFirst({
    where: { userId, status: 'open' },
    orderBy: { createdAt: 'desc' },
  });
}

/**
 * Returns the member's single open conversation, reopening the most recent
 * closed one (to preserve history) or creating a brand new thread.
 */
async function getOrCreateOpenConversation(userId: string) {
  const open = await findOpenConversation(userId);
  if (open) return open;

  const latest = await prisma.chatConversation.findFirst({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });

  if (latest) {
    return prisma.chatConversation.update({
      where: { id: latest.id },
      data: { status: 'open', openKey: userId, assignedToId: null },
    });
  }

  try {
    return await prisma.chatConversation.create({
      data: { userId, openKey: userId },
    });
  } catch (error) {
    // A concurrent request created the open thread first.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const raced = await findOpenConversation(userId);
      if (raced) return raced;
    }
    throw error;
  }
}

function conversationMessagesWhere(conversationId: string): Prisma.ChatMessageWhereInput {
  return { conversationId };
}

async function loadMessages(conversationId: string) {
  const messages = await prisma.chatMessage.findMany({
    where: conversationMessagesWhere(conversationId),
    orderBy: { createdAt: 'desc' },
    take: MESSAGE_LIMIT,
  });
  return messages.reverse();
}

export async function getUserConversation(userId: string) {
  const conversation = await prisma.chatConversation.findFirst({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });

  if (!conversation) {
    return { conversation: null, messages: [] };
  }

  return {
    conversation: {
      id: conversation.id,
      status: conversation.status,
      assignedToId: conversation.assignedToId,
      lastMessageAt: conversation.lastMessageAt,
      unread: conversation.userUnread,
    },
    messages: await loadMessages(conversation.id),
  };
}

export async function sendUserMessage(userId: string, body: string) {
  const conversation = await getOrCreateOpenConversation(userId);
  const reopening = shouldReopenConversation(conversation.status);
  const adminIds = (await chatAdminIds()).filter((id) => id !== userId);

  const { message, notifications } = await prisma.$transaction(async (tx) => {
    const created = await tx.chatMessage.create({
      data: { conversationId: conversation.id, senderId: userId, body },
    });
    await tx.chatConversation.update({
      where: { id: conversation.id },
      data: {
        adminUnread: { increment: 1 },
        lastMessageAt: created.createdAt,
        ...(reopening ? { status: 'open', openKey: userId, assignedToId: null } : {}),
      },
    });

    const createdNotifications: Notification[] = [];
    for (const adminId of adminIds) {
      const notification = await createChatNotificationInTx(tx, {
        userId: adminId,
        conversationId: conversation.id,
        title: 'Pesan baru',
        body: `Member mengirim pesan: ${preview(body)}`,
      });
      if (notification) createdNotifications.push(notification);
    }

    return { message: created, notifications: createdNotifications };
  });

  publishMessage(conversation.userId, message, false);
  publishNotifications(notifications);
  return serializeMessage(message);
}

export async function markUserConversationRead(userId: string) {
  // The latest thread is the one the widget shows, even when an admin closed it
  // before the member could read the last reply. Using only the open thread here
  // would leave a permanent unread badge after a close.
  const conversation = await prisma.chatConversation.findFirst({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });
  if (!conversation) return { updated: 0 };

  const [updated] = await prisma.$transaction([
    prisma.chatMessage.updateMany({
      where: {
        conversationId: conversation.id,
        senderId: { not: userId },
        readAt: null,
      },
      data: { readAt: new Date() },
    }),
    prisma.chatConversation.update({
      where: { id: conversation.id },
      data: { userUnread: 0 },
    }),
  ]);
  await markChatNotificationsRead(prisma, userId, conversation.id);

  return { updated: updated.count };
}

export async function userUnreadCount(userId: string): Promise<number> {
  const result = await prisma.chatConversation.aggregate({
    where: { userId },
    _sum: { userUnread: true },
  });
  return result._sum.userUnread ?? 0;
}

export async function listAdminConversations(query: AdminConversationQueryInput) {
  const { page, limit, status, search } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.ChatConversationWhereInput = {
    ...(status === 'all' ? {} : { status }),
    ...(search
      ? {
          user: {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          },
        }
      : {}),
  };

  const [conversations, total] = await Promise.all([
    prisma.chatConversation.findMany({
      where,
      orderBy: [{ lastMessageAt: 'desc' }, { id: 'asc' }],
      skip,
      take: limit,
      select: {
        id: true,
        status: true,
        lastMessageAt: true,
        adminUnread: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: { select: { name: true } },
          },
        },
        assignedTo: { select: { id: true, name: true } },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true, body: true, senderId: true, createdAt: true },
        },
      },
    }),
    prisma.chatConversation.count({ where }),
  ]);

  return {
    conversations: conversations.map(({ messages, ...conversation }) => ({
      ...conversation,
      lastMessage: messages[0] ?? null,
    })),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getAdminConversation(adminId: string, conversationId: string) {
  const conversation = await prisma.chatConversation.findUnique({
    where: { id: conversationId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: { select: { name: true } },
        },
      },
      assignedTo: { select: { id: true, name: true } },
    },
  });

  if (!conversation) throw new AppError('Percakapan tidak ditemukan.', 404);

  const messages = await loadMessages(conversation.id);

  // Opening the thread marks the member's messages as read for admins.
  if (conversation.adminUnread > 0) {
    await prisma.$transaction([
      prisma.chatMessage.updateMany({
        where: {
          conversationId: conversation.id,
          senderId: conversation.userId,
          readAt: null,
        },
        data: { readAt: new Date() },
      }),
      prisma.chatConversation.update({
        where: { id: conversation.id },
        data: { adminUnread: 0 },
      }),
    ]);
  }

  // The bell mirrors the inbox: opening a thread clears its chat notifications.
  await markChatNotificationsRead(prisma, adminId, conversation.id);

  return { conversation, messages };
}

export async function sendAdminMessage(adminId: string, conversationId: string, body: string) {
  const conversation = await prisma.chatConversation.findUnique({
    where: { id: conversationId },
    select: { id: true, userId: true, status: true, assignedToId: true },
  });
  if (!conversation) throw new AppError('Percakapan tidak ditemukan.', 404);

  const decision = decideAdminReply(conversation, adminId);
  if (!decision.allowed) {
    throw new AppError(
      decision.reason === 'closed'
        ? 'Percakapan sudah ditutup.'
        : 'Percakapan sedang ditangani admin lain.',
      409,
    );
  }

  const { message, notification } = await prisma.$transaction(async (tx) => {
    const created = await tx.chatMessage.create({
      data: { conversationId: conversation.id, senderId: adminId, body },
    });
    await tx.chatConversation.update({
      where: { id: conversation.id },
      data: {
        userUnread: { increment: 1 },
        lastMessageAt: created.createdAt,
        ...(decision.assignToAdmin ? { assignedToId: adminId } : {}),
      },
    });

    const createdNotification = await createChatNotificationInTx(tx, {
      userId: conversation.userId,
      conversationId: conversation.id,
      title: 'Balasan customer service',
      body: preview(body),
    });

    return { message: created, notification: createdNotification };
  });

  publishMessage(conversation.userId, message, true);
  if (notification) publishNotifications([notification]);
  return serializeMessage(message);
}

export async function claimConversation(adminId: string, conversationId: string) {
  const conversation = await prisma.chatConversation.findUnique({
    where: { id: conversationId },
    select: { id: true, userId: true, status: true, assignedToId: true, lastMessageAt: true },
  });
  if (!conversation) throw new AppError('Percakapan tidak ditemukan.', 404);
  if (conversation.status === 'closed') throw new AppError('Percakapan sudah ditutup.', 409);
  if (conversation.assignedToId && conversation.assignedToId !== adminId) {
    throw new AppError('Percakapan sedang ditangani admin lain.', 409);
  }

  const updated = await prisma.chatConversation.update({
    where: { id: conversation.id },
    data: { assignedToId: adminId },
  });

  publishConversationUpdate(updated.userId, updated);
  return updated;
}

export async function closeConversation(adminId: string, conversationId: string) {
  const conversation = await prisma.chatConversation.findUnique({
    where: { id: conversationId },
    select: { id: true, userId: true, assignedToId: true },
  });
  if (!conversation) throw new AppError('Percakapan tidak ditemukan.', 404);
  if (conversation.assignedToId && conversation.assignedToId !== adminId) {
    throw new AppError('Percakapan sedang ditangani admin lain.', 409);
  }

  const updated = await prisma.chatConversation.update({
    where: { id: conversation.id },
    data: { status: 'closed', openKey: null },
  });

  publishConversationUpdate(updated.userId, updated);
  return updated;
}

export async function adminUnreadCount(): Promise<number> {
  const result = await prisma.chatConversation.aggregate({
    where: { status: 'open' },
    _sum: { adminUnread: true },
  });
  return result._sum.adminUnread ?? 0;
}

export type ChatConversationRecord = ConversationRecord;
