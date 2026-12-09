/**
 * Provider task status codes, taken from the provider's own API schema:
 * "[status code] ON_QUEUE: 0, ON_PROGRESS: 1, DOWNLOADING_ASSETS: 2,
 * DONE: 3, ERROR: -1" and its UI additionally exposes PARTIAL_FAILED: -2.
 * Do not treat any other value as success or failure without a contract.
 *
 * Kept free of runtime config imports so it can be used by pure logic and tests.
 */
export const ProviderTaskStatus = {
  ON_QUEUE: 0,
  ON_PROGRESS: 1,
  DOWNLOADING_ASSETS: 2,
  DONE: 3,
  ERROR: -1,
  PARTIAL_FAILED: -2,
} as const;

export type ProviderTaskStatus = (typeof ProviderTaskStatus)[keyof typeof ProviderTaskStatus];
