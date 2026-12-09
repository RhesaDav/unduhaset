import crypto from 'node:crypto';
import { env } from '@server/config/env';
import { AppError } from '@server/utils/AppError';

export interface QrisInvoice {
  id: string;
  order_id: string;
  amount: number;
  unique_code: number;
  total_amount: number;
  status: 'pending' | 'paid' | 'expired' | 'cancelled';
  qris_string: string;
  qr_image_url: string;
  expires_at: string;
  paid_at: string | null;
}

function ensureConfigured(): void {
  if (!env.QRIS_GATEWAY_API_KEY) {
    throw new AppError('Layanan pembayaran QRIS belum dikonfigurasi.', 503);
  }
}

function getWebhookSecret(): string {
  return env.QRIS_GATEWAY_PRIVATE_KEY || env.QRIS_GATEWAY_WEBHOOK_SECRET;
}

type JsonObject = Record<string, unknown>;

function asObject(value: unknown): JsonObject | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonObject) : null;
}

function getProviderMessage(value: unknown): string | null {
  const object = asObject(value);
  const error = asObject(object?.error);
  const message = error?.message ?? object?.message;
  if (typeof message === 'string' && message.trim()) return message.trim();
  return getProviderMessage(object?.data ?? object?.result ?? object?.invoice);
}

function parseAmount(value: unknown): number {
  if (typeof value !== 'number' && typeof value !== 'string') return Number.NaN;
  if (typeof value === 'string' && !value.trim()) return Number.NaN;
  const amount = Number(value);
  return Number.isSafeInteger(amount) && amount > 0 ? amount : Number.NaN;
}

async function requestGateway(path: string, init?: RequestInit): Promise<unknown> {
  ensureConfigured();

  const response = await fetch(`${env.QRIS_GATEWAY_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.QRIS_GATEWAY_API_KEY}`,
      'x-api-key': env.QRIS_GATEWAY_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...init?.headers,
    },
    signal: AbortSignal.timeout(15_000),
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new AppError(
      `Respons layanan QRIS bukan JSON yang valid (HTTP ${response.status}).`,
      502,
    );
  }

  if (!response.ok) {
    const providerMessage = getProviderMessage(payload);
    throw new AppError(
      providerMessage
        ? `QRISApi menolak request (HTTP ${response.status}): ${providerMessage}`
        : `Gagal berkomunikasi dengan layanan QRIS (HTTP ${response.status}).`,
      502,
    );
  }

  return payload;
}

function normalizeInvoice(payload: unknown): QrisInvoice {
  let invoice = asObject(payload);
  for (let depth = 0; depth < 3; depth += 1) {
    if (!invoice) break;
    if (invoice.id !== undefined) break;
    invoice = asObject(invoice.invoice) ?? asObject(invoice.data) ?? asObject(invoice.result);
  }

  const missing: string[] = [];
  const id = invoice?.id;
  const orderId = invoice?.ref_id ?? invoice?.order_id;
  const amount = parseAmount(invoice?.amount);
  const totalAmount = parseAmount(invoice?.total_amount);
  const expiresAt = invoice?.expires_at;
  const status = invoice?.status;
  const qrisString = invoice?.qris_content ?? invoice?.qris_string;
  const qrImageUrl = invoice?.qr_image_url;

  if (typeof id !== 'string' || !id) missing.push('id');
  if (typeof orderId !== 'string' || !orderId) missing.push('order_id');
  if (!Number.isFinite(amount)) missing.push('amount');
  if (!Number.isFinite(totalAmount)) missing.push('total_amount');
  if (typeof expiresAt !== 'string' || !Number.isFinite(new Date(expiresAt).getTime()))
    missing.push('expires_at');
  if (!['pending', 'paid', 'expired', 'cancelled'].includes(String(status))) missing.push('status');
  if (typeof qrisString !== 'string' || !qrisString) missing.push('qris_string');
  if (typeof qrImageUrl !== 'string' || !qrImageUrl) missing.push('qr_image_url');

  if (missing.length) {
    const providerMessage = getProviderMessage(payload);
    const responseKeys = Object.keys(asObject(payload) ?? {}).join(', ') || 'tidak ada';
    throw new AppError(
      providerMessage
        ? `QRISApi: ${providerMessage}`
        : `Format respons QRISApi tidak sesuai; field tidak tersedia: ${missing.join(', ')}. Field respons: ${responseKeys}.`,
      502,
    );
  }

  return {
    id: id as string,
    order_id: orderId as string,
    amount,
    unique_code: Number(invoice?.unique_code ?? 0),
    total_amount: totalAmount,
    status: status as QrisInvoice['status'],
    qris_string: qrisString as string,
    qr_image_url: qrImageUrl as string,
    expires_at: expiresAt as string,
    paid_at: typeof invoice?.paid_at === 'string' ? invoice.paid_at : null,
  };
}

export async function createQrisInvoice(amount: number, orderId: string): Promise<QrisInvoice> {
  const payload = await requestGateway('/invoices', {
    method: 'POST',
    body: JSON.stringify({ amount, order_id: orderId }),
  });
  return normalizeInvoice(payload);
}

export async function getQrisInvoice(providerRef: string): Promise<QrisInvoice> {
  const payload = await requestGateway(`/invoices/${encodeURIComponent(providerRef)}`, {
    method: 'GET',
  });
  return normalizeInvoice(payload);
}

export async function cancelQrisInvoice(providerRef: string): Promise<QrisInvoice> {
  const payload = await requestGateway(`/invoices/${encodeURIComponent(providerRef)}/cancel`, {
    method: 'POST',
  });
  return normalizeInvoice(payload);
}

export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader?: string,
  timestampHeader?: string,
): boolean {
  const webhookSecret = getWebhookSecret();
  if (!webhookSecret) {
    return false;
  }
  if (!signatureHeader) {
    return false;
  }
  const signature = Object.fromEntries(
    signatureHeader.split(',').map((part) => {
      const [key, ...value] = part.trim().split('=');
      return [key, value.join('=')];
    }),
  );
  const timestamp = signature.t;
  const received = signature.v1;
  if (
    !timestamp ||
    !/^\d+$/.test(timestamp) ||
    !received ||
    Math.abs(Date.now() / 1000 - Number(timestamp)) > 300
  ) {
    return false;
  }
  if (!timestampHeader || timestampHeader !== timestamp) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');

  const a = Buffer.from(received, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}
