import { describe, expect, test } from 'bun:test';
import { fulfillmentSnapshot, fulfillmentSnapshotSchema } from '../modules/bundles/bundleSnapshot';

describe('bundle fulfillment snapshot', () => {
  test('keeps the purchased quota and validity after the bundle changes', () => {
    const bundle = { name: 'Paket', validDays: 30, items: [{ productId: 'p1', quota: 3 }] };
    const snapshot = fulfillmentSnapshot(bundle);
    bundle.items[0].quota = 10;
    bundle.validDays = 60;
    expect(fulfillmentSnapshotSchema.parse(snapshot)).toEqual({
      name: 'Paket',
      validDays: 30,
      items: [{ productId: 'p1', quota: 3 }],
    });
  });

  test('rejects missing or empty fulfillment details', () => {
    expect(fulfillmentSnapshotSchema.safeParse(null).success).toBe(false);
    expect(fulfillmentSnapshotSchema.safeParse({ name: 'Paket', validDays: null, items: [] }).success).toBe(false);
  });
});
