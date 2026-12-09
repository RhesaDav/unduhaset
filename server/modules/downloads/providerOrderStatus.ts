import { ProviderTaskStatus } from '@server/lib/providerTaskStatus';

type NextOrderStatus = 'processing' | 'ready' | 'failed' | 'needs_review';

export interface ProviderTaskDecision {
  status: NextOrderStatus;
  /** Whether the credits charged for this order must be returned. */
  refund: boolean;
  failureMessage: string | null;
}

const IN_PROGRESS_STATUSES: readonly number[] = [
  ProviderTaskStatus.ON_QUEUE,
  ProviderTaskStatus.ON_PROGRESS,
  ProviderTaskStatus.DOWNLOADING_ASSETS,
];

/**
 * Translate a provider task status into the next local order state.
 *
 * Only an explicit provider error triggers an automatic refund. Every other
 * ambiguous outcome (unknown code, finished without files, partial failure
 * without files) is surfaced as `needs_review` so an admin can decide instead
 * of the system guessing with real money.
 */
export function classifyProviderTask(
  providerStatus: number | null | undefined,
  hasDeliverableOutput: boolean,
): ProviderTaskDecision {
  if (providerStatus === ProviderTaskStatus.DONE) {
    return hasDeliverableOutput
      ? { status: 'ready', refund: false, failureMessage: null }
      : {
          status: 'needs_review',
          refund: false,
          failureMessage: 'Provider finished without a downloadable HTTPS file.',
        };
  }

  if (providerStatus === ProviderTaskStatus.ERROR) {
    return {
      status: 'failed',
      refund: true,
      failureMessage: 'Provider failed to process this order. Credits were returned.',
    };
  }

  if (providerStatus === ProviderTaskStatus.PARTIAL_FAILED) {
    return hasDeliverableOutput
      ? { status: 'ready', refund: false, failureMessage: null }
      : {
          status: 'needs_review',
          refund: false,
          failureMessage: 'Provider reported a partial failure without downloadable files.',
        };
  }

  if (providerStatus === undefined || providerStatus === null) {
    return { status: 'processing', refund: false, failureMessage: null };
  }

  if (IN_PROGRESS_STATUSES.includes(providerStatus)) {
    return { status: 'processing', refund: false, failureMessage: null };
  }

  return {
    status: 'needs_review',
    refund: false,
    failureMessage: `Provider returned unrecognised status ${providerStatus}.`,
  };
}
