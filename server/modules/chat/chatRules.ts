/**
 * Pure chat policy helpers. Kept free of Prisma/env imports so they can be
 * unit tested without a database.
 */

export interface ConversationAccess {
  status: string;
  assignedToId: string | null;
}

export type AdminReplyDecision =
  { allowed: true; assignToAdmin: boolean } | { allowed: false; reason: 'closed' | 'claimed' };

/**
 * An admin may only reply to an open conversation and only when nobody else has
 * claimed it. Replying to an unclaimed conversation claims it in the same step.
 */
export function decideAdminReply(
  conversation: ConversationAccess,
  adminId: string,
): AdminReplyDecision {
  if (conversation.status === 'closed') {
    return { allowed: false, reason: 'closed' };
  }
  if (conversation.assignedToId && conversation.assignedToId !== adminId) {
    return { allowed: false, reason: 'claimed' };
  }
  return { allowed: true, assignToAdmin: conversation.assignedToId === null };
}

/** A member message on a closed thread reopens that same thread. */
export function shouldReopenConversation(status: string): boolean {
  return status !== 'open';
}
