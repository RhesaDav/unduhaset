import { describe, expect, test } from 'bun:test';
import { ProviderTaskStatus } from '../lib/providerTaskStatus';
import { classifyProviderTask } from '../modules/downloads/providerOrderStatus';

describe('classifyProviderTask', () => {
  test('marks a finished task with output as ready without a refund', () => {
    expect(classifyProviderTask(ProviderTaskStatus.DONE, true)).toMatchObject({
      status: 'ready',
      refund: false,
      failureMessage: null,
    });
  });

  test('does not silently refund a finished task that has no usable output', () => {
    expect(classifyProviderTask(ProviderTaskStatus.DONE, false)).toMatchObject({
      status: 'needs_review',
      refund: false,
    });
  });

  test('keeps in-progress provider states as processing', () => {
    for (const status of [
      ProviderTaskStatus.ON_QUEUE,
      ProviderTaskStatus.ON_PROGRESS,
      ProviderTaskStatus.DOWNLOADING_ASSETS,
    ]) {
      expect(classifyProviderTask(status, false)).toMatchObject({
        status: 'processing',
        refund: false,
      });
    }
  });

  test('fails and refunds an errored provider task', () => {
    expect(classifyProviderTask(ProviderTaskStatus.ERROR, false)).toMatchObject({
      status: 'failed',
      refund: true,
    });
  });

  test('delivers whatever a partially failed task produced', () => {
    expect(classifyProviderTask(ProviderTaskStatus.PARTIAL_FAILED, true)).toMatchObject({
      status: 'ready',
      refund: false,
    });
  });

  test('never auto-refunds a partially failed task without output', () => {
    expect(classifyProviderTask(ProviderTaskStatus.PARTIAL_FAILED, false)).toMatchObject({
      status: 'needs_review',
      refund: false,
    });
  });

  test('routes unrecognised numeric statuses to manual review instead of refunding', () => {
    expect(classifyProviderTask(42, false)).toMatchObject({
      status: 'needs_review',
      refund: false,
    });
    expect(classifyProviderTask(42, true).status).toBe('needs_review');
  });

  test('treats a missing status as still processing', () => {
    expect(classifyProviderTask(undefined, false)).toMatchObject({ status: 'processing' });
    expect(classifyProviderTask(null, false)).toMatchObject({ status: 'processing' });
  });
});
