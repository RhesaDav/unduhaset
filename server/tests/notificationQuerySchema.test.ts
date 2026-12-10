import { describe, expect, test } from 'bun:test';
import { notificationQuerySchema } from '../modules/notifications/notifications.schema';

describe('notificationQuerySchema', () => {
  test('applies pagination defaults', () => {
    expect(notificationQuerySchema.parse({})).toEqual({
      page: 1,
      limit: 20,
      unreadOnly: false,
    });
  });

  test.each([
    ['true', true],
    ['false', false],
  ] as const)('parses unreadOnly=%s as %s', (raw, expected) => {
    expect(notificationQuerySchema.parse({ unreadOnly: raw }).unreadOnly).toBe(expected);
  });

  test('accepts a real boolean from a trusted caller', () => {
    expect(notificationQuerySchema.parse({ unreadOnly: true }).unreadOnly).toBe(true);
  });

  test('coerces page and limit from query strings', () => {
    expect(notificationQuerySchema.parse({ page: '2', limit: '5' })).toMatchObject({
      page: 2,
      limit: 5,
    });
  });

  test('rejects a limit above the cap', () => {
    expect(() => notificationQuerySchema.parse({ limit: '51' })).toThrow();
  });
});
