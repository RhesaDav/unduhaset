import { AppError } from '@server/utils/AppError';

/**
 * Map known asset-site domains to the source key used for product pricing.
 * The download provider is the real gatekeeper — it validates whether it can
 * actually fetch the asset. This map only decides which admin price applies.
 */
const SOURCE_ALIASES: Record<string, string> = {
  'freepik.com': 'freepik',
  'magnific.com': 'freepik',
  'shutterstock.com': 'shutterstock',
  'envato.com': 'envato',
  'elements.envato.com': 'envato',
};

export type DownloadSource = string;

export function getDownloadSource(input: string): DownloadSource {
  let hostname: string;
  try {
    const url = new URL(input);
    if (url.protocol !== 'https:') throw new Error('HTTPS is required');
    hostname = url.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    throw new AppError('Enter a valid HTTPS asset URL.', 400);
  }

  for (const [domain, source] of Object.entries(SOURCE_ALIASES)) {
    if (hostname === domain || hostname.endsWith(`.${domain}`)) {
      return source;
    }
  }

  // Unknown domain: forward to the provider anyway and use the site name as
  // the pricing key. Admins can register a product with this providerId
  // (e.g. "vecteezy") to enable pricing for it.
  const site = hostname.split('.')[0];
  if (!site) {
    throw new AppError('Enter a valid HTTPS asset URL.', 400);
  }
  return site;
}
