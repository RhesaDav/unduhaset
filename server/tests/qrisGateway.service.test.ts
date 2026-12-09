import crypto from 'node:crypto';

// Must be set before the service (and its env module) is imported.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test?schema=public';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-123456';
process.env.QRIS_GATEWAY_WEBHOOK_SECRET = 'test-webhook-secret';
// Keep dotenv from overriding the secret with a real value from .env.
process.env.QRIS_GATEWAY_PRIVATE_KEY = '';

const { verifyWebhookSignature } = await import('../modules/wallet/qrisGateway.service');

function sign(rawBody: string, timestamp: string, secret = process.env.QRIS_GATEWAY_WEBHOOK_SECRET!) {
  const digest = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');
  return `t=${timestamp},v1=${digest}`;
}

describe('verifyWebhookSignature', () => {
  const body = JSON.stringify({ id: 'inv_1', status: 'paid', amount: 10000 });
  const now = () => String(Math.floor(Date.now() / 1000));

  test('accepts a valid signature', () => {
    const timestamp = now();
    expect(verifyWebhookSignature(body, sign(body, timestamp), timestamp)).toBe(true);
  });

  test('rejects a tampered body', () => {
    const timestamp = now();
    const signature = sign(body, timestamp);
    const tampered = body.replace('10000', '1');
    expect(verifyWebhookSignature(tampered, signature, timestamp)).toBe(false);
  });

  test('rejects a signature made with the wrong secret', () => {
    const timestamp = now();
    const signature = sign(body, timestamp, 'wrong-secret');
    expect(verifyWebhookSignature(body, signature, timestamp)).toBe(false);
  });

  test('rejects a mismatched timestamp header', () => {
    const timestamp = now();
    expect(verifyWebhookSignature(body, sign(body, timestamp), String(Number(timestamp) + 1))).toBe(
      false,
    );
  });

  test('rejects timestamps outside the 5 minute window', () => {
    const old = String(Math.floor(Date.now() / 1000) - 301);
    expect(verifyWebhookSignature(body, sign(body, old), old)).toBe(false);
  });

  test('rejects missing or malformed signatures', () => {
    const timestamp = now();
    expect(verifyWebhookSignature(body, undefined, timestamp)).toBe(false);
    expect(verifyWebhookSignature(body, 'garbage', timestamp)).toBe(false);
    expect(verifyWebhookSignature(body, `t=${timestamp},v1=zzzz`, timestamp)).toBe(false);
  });
});
