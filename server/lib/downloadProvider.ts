import { env } from '@server/config/env';
import { AppError } from '@server/utils/AppError';

export interface ProviderOption {
  source: string;
  description: string;
  productId: string;
  chargePrice: number;
  selected: boolean;
  stable?: boolean;
}

export interface ProviderStockInfo {
  title: string;
  thumbnail: string | null;
  options: ProviderOption[];
}

/**
 * Provider task status codes, taken from the provider's own API schema:
 * "[status code] ON_QUEUE: 0, ON_PROGRESS: 1, DOWNLOADING_ASSETS: 2,
 * DONE: 3, ERROR: -1" and its UI additionally exposes PARTIAL_FAILED: -2.
 * Do not treat any other value as success or failure without a contract.
 */
export { ProviderTaskStatus } from './providerTaskStatus';
export type { ProviderTaskStatus as ProviderTaskStatusCode } from './providerTaskStatus';

export interface ProviderTask {
  title?: string;
  thumbnail?: string | null;
  status?: number;
  output?: Array<{
    url: string;
    ext: string;
    sizeKb: number;
    width: number;
    height: number;
  }> | null;
  source?: string;
}

interface ProviderEnvelope<T> {
  ok: boolean;
  data?: T;
  message?: string;
  trace_id?: string;
}

export class ProviderRequestError extends Error {
  constructor(
    message: string,
    readonly uncertain: boolean,
    readonly statusCode?: number,
  ) {
    super(message);
    this.name = 'ProviderRequestError';
  }
}

async function requestProvider<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: unknown; ambiguousOnServerError?: boolean } = {},
): Promise<T> {
  if (!env.DOWNLOAD_API_TOKEN) {
    throw new AppError(
      'Download provider is not configured. Add DOWNLOAD_API_TOKEN on the API server.',
      503,
    );
  }

  const baseUrl = env.DOWNLOAD_API_URL.replace(/\/+$/, '');
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${env.DOWNLOAD_API_TOKEN}`,
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Network request failed';
    throw new ProviderRequestError(message, options.method === 'POST');
  }

  let payload: ProviderEnvelope<T>;
  try {
    payload = (await response.json()) as ProviderEnvelope<T>;
  } catch {
    throw new ProviderRequestError(
      'Download provider returned an invalid response.',
      options.method === 'POST',
    );
  }

  if (!response.ok || !payload.ok || payload.data === undefined) {
    const message = payload.message || 'Download provider rejected the request.';
    const uncertain = Boolean(options.ambiguousOnServerError && response.status >= 500);
    throw new ProviderRequestError(message, uncertain, response.status);
  }

  return payload.data;
}

export function getStockInfo(url: string): Promise<ProviderStockInfo> {
  const query = new URLSearchParams({ url });
  return requestProvider<ProviderStockInfo>(`/v1/stock/info?${query.toString()}`);
}

export function createProviderOrder(input: {
  url: string;
  productId: string;
}): Promise<{ taskId: string; isDuplicated: boolean }> {
  return requestProvider('/v1/stock/order', {
    method: 'POST',
    body: input,
    ambiguousOnServerError: true,
  });
}

export function getProviderTask(taskId: string): Promise<ProviderTask> {
  return requestProvider<ProviderTask>(`/v1/stock/task/${encodeURIComponent(taskId)}`);
}

export function getProviderBalance(): Promise<{ balance: number; holdBalance: number }> {
  return requestProvider('/v1/me/balance');
}
