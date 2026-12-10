import { describe, expect, test } from 'bun:test';
import { decideAdminReply, shouldReopenConversation } from '../modules/chat/chatRules';

describe('decideAdminReply', () => {
  test('rejects replies to a closed conversation', () => {
    expect(decideAdminReply({ status: 'closed', assignedToId: null }, 'admin-1')).toEqual({
      allowed: false,
      reason: 'closed',
    });
  });

  test('rejects replies when another admin claimed the thread', () => {
    expect(decideAdminReply({ status: 'open', assignedToId: 'admin-2' }, 'admin-1')).toEqual({
      allowed: false,
      reason: 'claimed',
    });
  });

  test('claims an unassigned thread on first reply', () => {
    expect(decideAdminReply({ status: 'open', assignedToId: null }, 'admin-1')).toEqual({
      allowed: true,
      assignToAdmin: true,
    });
  });

  test('lets the assigned admin keep replying without reassignment', () => {
    expect(decideAdminReply({ status: 'open', assignedToId: 'admin-1' }, 'admin-1')).toEqual({
      allowed: true,
      assignToAdmin: false,
    });
  });
});

describe('shouldReopenConversation', () => {
  test('reopens closed threads so a member keeps their history', () => {
    expect(shouldReopenConversation('closed')).toBe(true);
  });

  test('leaves an already open thread untouched', () => {
    expect(shouldReopenConversation('open')).toBe(false);
  });
});
