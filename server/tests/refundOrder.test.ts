process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test?schema=public';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-123456';
process.env.QRIS_GATEWAY_WEBHOOK_SECRET = 'test-webhook-secret';
process.env.QRIS_GATEWAY_PRIVATE_KEY = '';

const { refundOrderInTransaction } = await import('../modules/downloads/downloads.service');

type RefundRecord = { downloadOrderId?: string | null; amount: number; type: string };

function createFakeTransaction(initialBalance: number) {
  let balance = initialBalance;
  const transactions: RefundRecord[] = [];

  const tx = {
    promoRedemption: {
      deleteMany: async () => ({ count: 0 }),
    },
    downloadOrder: {
      findUnique: async () => null,
    },
    walletTransaction: {
      findUnique: async ({ where }: { where: { userId_downloadOrderId_type: RefundRecord } }) => {
        const key = where.userId_downloadOrderId_type;
        return (
          transactions.find(
            (record) => record.downloadOrderId === key.downloadOrderId && record.type === key.type,
          ) ?? null
        );
      },
      create: async ({ data }: { data: RefundRecord }) => {
        transactions.push(data);
        return data;
      },
    },
    wallet: {
      update: async ({ data }: { data: { balance: { increment: number } } }) => {
        balance += data.balance.increment;
        return { balance };
      },
    },
  };

  return { tx, transactions, getBalance: () => balance };
}

describe('refundOrderInTransaction', () => {
  test('refunds a failed order exactly once', async () => {
    const { tx, transactions, getBalance } = createFakeTransaction(50);
    const client = tx as unknown as Parameters<typeof refundOrderInTransaction>[0];

    const first = await refundOrderInTransaction(client, 'order_1', 'user_1', 20, 'refund');
    const second = await refundOrderInTransaction(client, 'order_1', 'user_1', 20, 'refund');

    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(getBalance()).toBe(70);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]).toMatchObject({
      downloadOrderId: 'order_1',
      amount: 20,
      type: 'refund',
    });
  });
});
