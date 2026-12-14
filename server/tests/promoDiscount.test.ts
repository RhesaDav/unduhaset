process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test?schema=public';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-123456';
process.env.QRIS_GATEWAY_WEBHOOK_SECRET = 'test-webhook-secret';
process.env.QRIS_GATEWAY_PRIVATE_KEY = '';

const {
  applyPromoRedemption,
  claimDownloadPromo,
  computeDownloadPromoRemaining,
  getClaimedDownloadPromosForProducts,
  isDownloadPromo,
  isFirstTopupPromo,
  resolveDownloadDiscount,
  resolveDownloadPromoCode,
} = await import('../modules/promos/promos.service');
const { promoCodeSchema } = await import('../modules/promos/promos.schema');

describe('resolveDownloadDiscount', () => {
  it('discounts the whole price for a free-product promo', () => {
    expect(resolveDownloadDiscount({ type: 'PRODUCT_FREE', value: 100 }, 80)).toBe(80);
  });

  it('floors percentage discounts', () => {
    expect(resolveDownloadDiscount({ type: 'PRODUCT_PERCENT', value: 25 }, 81)).toBe(20);
  });

  it('never discounts more than the product price', () => {
    expect(resolveDownloadDiscount({ type: 'PRODUCT_PERCENT', value: 150 }, 80)).toBe(80);
  });

  it('ignores top-up promo types', () => {
    expect(resolveDownloadDiscount({ type: 'BONUS_CREDITS', value: 10 }, 80)).toBe(0);
    expect(resolveDownloadDiscount({ type: 'PERCENT', value: 10 }, 80)).toBe(0);
  });
});

describe('computeDownloadPromoRemaining', () => {
  const base = { maxUses: null, userUses: 0, totalUses: 0 };

  it('returns the per-account remaining when global quota is unlimited', () => {
    expect(computeDownloadPromoRemaining({ ...base, maxUsesPerUser: 3, userUses: 1 })).toBe(2);
  });

  it('never returns a negative number when the account quota is used up', () => {
    expect(computeDownloadPromoRemaining({ ...base, maxUsesPerUser: 1, userUses: 2 })).toBe(0);
  });

  it('caps the per-account remaining by the global quota', () => {
    expect(
      computeDownloadPromoRemaining({
        maxUsesPerUser: 5,
        maxUses: 10,
        userUses: 0,
        totalUses: 9,
      }),
    ).toBe(1);
  });

  it('returns zero when the global quota is exhausted', () => {
    expect(
      computeDownloadPromoRemaining({
        maxUsesPerUser: 5,
        maxUses: 10,
        userUses: 0,
        totalUses: 10,
      }),
    ).toBe(0);
  });
});

describe('isDownloadPromo', () => {
  it('separates product promos from top-up promos', () => {
    expect(isDownloadPromo('PRODUCT_FREE')).toBe(true);
    expect(isDownloadPromo('PRODUCT_PERCENT')).toBe(true);
    expect(isDownloadPromo('PERCENT')).toBe(false);
    expect(isDownloadPromo('BONUS_CREDITS')).toBe(false);
    expect(isDownloadPromo('FIRST_TOPUP_BONUS')).toBe(false);
  });
});

describe('isFirstTopupPromo', () => {
  it('only matches the first-top-up bonus type', () => {
    expect(isFirstTopupPromo('FIRST_TOPUP_BONUS')).toBe(true);
    expect(isFirstTopupPromo('BONUS_CREDITS')).toBe(false);
    expect(isFirstTopupPromo('PERCENT')).toBe(false);
  });
});

describe('promoCodeSchema', () => {
  it('keeps isActive=false instead of dropping it', () => {
    const parsed = promoCodeSchema.parse({
      code: 'hemat',
      type: 'PERCENT',
      value: 10,
      isActive: false,
    });
    expect(parsed.isActive).toBe(false);
    expect(parsed.code).toBe('HEMAT');
  });

  it('accepts productId for download promos', () => {
    const parsed = promoCodeSchema.parse({
      code: 'gratis',
      type: 'PRODUCT_FREE',
      value: 100,
      productId: 'prod_1',
    });
    expect(parsed.productId).toBe('prod_1');
    expect(parsed.isActive).toBeUndefined();
  });

  it('accepts the first-top-up bonus type without a product', () => {
    const parsed = promoCodeSchema.parse({
      code: 'awal',
      type: 'FIRST_TOPUP_BONUS',
      value: 25,
    });
    expect(parsed.type).toBe('FIRST_TOPUP_BONUS');
    expect(parsed.productId).toBeUndefined();
  });
});

type FakePromo = {
  id: string;
  code: string;
  type: 'BONUS_CREDITS' | 'PERCENT' | 'FIRST_TOPUP_BONUS' | 'PRODUCT_FREE' | 'PRODUCT_PERCENT';
  maxUses: number | null;
  maxUsesPerUser: number;
};

function fakePromoClient(options: {
  promo: FakePromo | null;
  paidCount?: number;
  usageCount: number;
}) {
  const updates: Array<{ promoBonusCredits?: number }> = [];
  const redemptions: unknown[] = [];
  const walletBonuses: number[] = [];
  const tx = {
    promoCode: { findUnique: async () => options.promo },
    topupTransaction: {
      count: async ({ where }: { where?: { status?: string } }) =>
        where?.status === 'PAID' ? (options.paidCount ?? 0) : options.usageCount,
      update: async ({ data }: { data: { promoBonusCredits: number } }) => {
        updates.push(data);
        return { id: 'topup_1' };
      },
    },
    promoRedemption: {
      create: async ({ data }: { data: unknown }) => {
        redemptions.push(data);
        return data;
      },
    },
    wallet: {
      upsert: async ({
        create,
        update,
      }: {
        create: { balance: number };
        update: { balance: { increment: number } };
      }) => {
        const bonus = update?.balance?.increment ?? create.balance;
        walletBonuses.push(bonus);
        return { balance: bonus };
      },
    },
    walletTransaction: { create: async () => ({}) },
  };
  return { tx, updates, redemptions, walletBonuses };
}

function baseTopup() {
  return {
    id: 'topup_1',
    userId: 'user_1',
    promoCodeId: 'promo_1',
    promoDiscount: 0,
    promoBonusCredits: 100,
  };
}

type PromoClient = Parameters<typeof applyPromoRedemption>[0];

describe('resolveDownloadPromoCode', () => {
  type CheckPromo = {
    id: string;
    code: string;
    type: 'BONUS_CREDITS' | 'PERCENT' | 'FIRST_TOPUP_BONUS' | 'PRODUCT_FREE' | 'PRODUCT_PERCENT';
    value: number;
    productId: string | null;
    isActive: boolean;
    maxUses: number | null;
    maxUsesPerUser: number;
    startsAt: Date | null;
    expiresAt: Date | null;
  };

  function promo(overrides: Partial<CheckPromo> = {}): CheckPromo {
    return {
      id: 'promo_1',
      code: 'GRATIS',
      type: 'PRODUCT_FREE',
      value: 100,
      productId: 'product_1',
      isActive: true,
      maxUses: 10,
      maxUsesPerUser: 2,
      startsAt: null,
      expiresAt: null,
      ...overrides,
    };
  }

  function client(record: CheckPromo | null, uses: { total: number; mine: number }) {
    return {
      promoCode: { findUnique: async () => record },
      promoRedemption: {
        groupBy: async ({ where }: { where: { userId?: string } }) => {
          const count = where.userId ? uses.mine : uses.total;
          return [{ promoCodeId: record?.id ?? 'promo_1', _count: { _all: count } }];
        },
      },
    };
  }

  const check = (record: CheckPromo | null, code: string, uses = { total: 0, mine: 0 }) =>
    resolveDownloadPromoCode('user_1', code, client(record, uses) as unknown as PromoClient);

  it('matches a download promo case-insensitively and reports remaining quota', async () => {
    const result = await check(promo(), '  gratis ', { total: 8, mine: 1 });
    expect(result.status).toBe('ok');
    if (result.status === 'ok') expect(result.remainingUses).toBe(1);
  });

  it('rejects unknown codes', async () => {
    expect((await check(null, 'UNKNOWN')).status).toBe('not-found');
  });

  it('rejects blank codes', async () => {
    expect((await check(promo(), '   ')).status).toBe('not-found');
  });

  it('rejects top-up promo codes on the download page', async () => {
    const result = await check(promo({ type: 'BONUS_CREDITS' }), 'GRATIS');
    expect(result.status).toBe('not-download');
  });

  it('rejects inactive promos', async () => {
    expect((await check(promo({ isActive: false }), 'GRATIS')).status).toBe('inactive');
  });

  it('rejects promos outside their validity window', async () => {
    const past = new Date(Date.now() - 60_000);
    expect((await check(promo({ expiresAt: past }), 'GRATIS')).status).toBe('expired');
  });

  it('rejects promos that are not bound to a product', async () => {
    expect((await check(promo({ productId: null }), 'GRATIS')).status).toBe('product-mismatch');
  });

  it('rejects exhausted per-account quota', async () => {
    const result = await check(promo(), 'GRATIS', { total: 1, mine: 2 });
    expect(result.status).toBe('quota-exhausted');
  });

  it('rejects exhausted global quota', async () => {
    const result = await check(promo(), 'GRATIS', { total: 10, mine: 0 });
    expect(result.status).toBe('quota-exhausted');
  });
});

describe('claimDownloadPromo', () => {
  function promo(overrides: Record<string, unknown> = {}) {
    return {
      id: 'promo_1',
      code: 'GRATIS',
      description: 'Gratis satu produk',
      type: 'PRODUCT_FREE' as const,
      value: 100,
      productId: 'product_1',
      isActive: true,
      maxUses: 10,
      maxUsesPerUser: 2,
      startsAt: null,
      expiresAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      ...overrides,
    };
  }

  function product(overrides: Record<string, unknown> = {}) {
    return {
      id: 'product_1',
      name: 'Template A',
      providerId: 'template-a',
      priceCredits: 80,
      isActive: true,
      ...overrides,
    };
  }

  function claimClient(options: {
    record: ReturnType<typeof promo> | null;
    product?: ReturnType<typeof product> | null;
    existingClaim?: { id: string; createdAt: Date } | null;
    uses?: { total: number; mine: number };
  }) {
    const created: unknown[] = [];
    const client = {
      promoCode: { findUnique: async () => options.record },
      promoRedemption: {
        groupBy: async ({ where }: { where: { userId?: string } }) => {
          const uses = options.uses ?? { total: 0, mine: 0 };
          return [
            {
              promoCodeId: options.record?.id ?? 'promo_1',
              _count: { _all: where.userId ? uses.mine : uses.total },
            },
          ];
        },
      },
      product: {
        findUnique: async () => (options.product === undefined ? product() : options.product),
      },
      promoClaim: {
        findUnique: async () => options.existingClaim ?? null,
        findUniqueOrThrow: async () => options.existingClaim,
        create: async ({ data }: { data: unknown }) => {
          created.push(data);
          return {
            id: 'claim_1',
            createdAt: new Date('2026-02-01T00:00:00Z'),
            ...(data as object),
          };
        },
      },
    };
    return { client, created };
  }

  it('claims a valid promo without consuming quota', async () => {
    const { client, created } = claimClient({ record: promo() });

    const result = await claimDownloadPromo(
      'user_1',
      '  gratis ',
      client as unknown as PromoClient,
    );

    expect(result.alreadyClaimed).toBe(false);
    expect(result.promo.code).toBe('GRATIS');
    expect(result.promo.product.name).toBe('Template A');
    expect(result.promo.remainingUses).toBe(2);
    expect(created).toEqual([{ promoCodeId: 'promo_1', userId: 'user_1' }]);
  });

  it('is idempotent when the code was already claimed', async () => {
    const existingClaim = { id: 'claim_1', createdAt: new Date('2026-01-15T00:00:00Z') };
    const { client, created } = claimClient({ record: promo(), existingClaim });

    const result = await claimDownloadPromo('user_1', 'GRATIS', client as unknown as PromoClient);

    expect(result.alreadyClaimed).toBe(true);
    expect(result.promo.claimedAt).toEqual(existingClaim.createdAt);
    expect(created).toHaveLength(0);
  });

  it('rejects promos whose product is no longer available', async () => {
    const { client } = claimClient({ record: promo(), product: product({ isActive: false }) });

    await expect(
      claimDownloadPromo('user_1', 'GRATIS', client as unknown as PromoClient),
    ).rejects.toThrow('Produk untuk kode promo ini sedang tidak tersedia.');
  });

  it('rejects unknown codes', async () => {
    const { client } = claimClient({ record: null });

    await expect(
      claimDownloadPromo('user_1', 'TIDAKADA', client as unknown as PromoClient),
    ).rejects.toThrow('Kode promo tidak ditemukan.');
  });
});

describe('getClaimedDownloadPromosForProducts', () => {
  function claimedPromo(id: string, overrides: Record<string, unknown> = {}) {
    return {
      id,
      code: id.toUpperCase(),
      type: 'PRODUCT_FREE' as const,
      value: 100,
      productId: 'product_1',
      isActive: true,
      maxUses: null,
      maxUsesPerUser: 2,
      startsAt: null,
      expiresAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      ...overrides,
    };
  }

  function usageClient(
    claims: Array<{ promoCodeId: string; promoCode: ReturnType<typeof claimedPromo> }>,
    uses: Record<string, { total: number; mine: number }>,
  ) {
    return {
      promoClaim: {
        findMany: async () => claims,
      },
      promoRedemption: {
        groupBy: async ({ where }: { where: { promoCodeId: { in: string[] }; userId?: string } }) =>
          where.promoCodeId.in
            .filter((id) => uses[id])
            .map((id) => ({
              promoCodeId: id,
              _count: { _all: where.userId ? uses[id]!.mine : uses[id]!.total },
            })),
      },
    };
  }

  it('picks the soonest-expiring claimed promo per product and skips exhausted ones', async () => {
    const claims = [
      {
        promoCodeId: 'later',
        promoCode: claimedPromo('later', { expiresAt: new Date('2026-06-01T00:00:00Z') }),
      },
      {
        promoCodeId: 'sooner',
        promoCode: claimedPromo('sooner', { expiresAt: new Date('2026-03-01T00:00:00Z') }),
      },
      { promoCodeId: 'empty', promoCode: claimedPromo('empty', { productId: 'product_2' }) },
    ];
    const client = usageClient(claims, { empty: { total: 2, mine: 2 } });

    const result = await getClaimedDownloadPromosForProducts(
      'user_1',
      ['product_1', 'product_2'],
      client as unknown as PromoClient,
    );

    expect(result.get('product_1')?.promo.id).toBe('sooner');
    expect(result.has('product_2')).toBe(false);
  });
});

describe('applyPromoRedemption', () => {
  it('skips the first-top-up bonus and revokes it when the user already paid', async () => {
    const topup = baseTopup();
    const { tx, updates, redemptions } = fakePromoClient({
      promo: {
        id: 'promo_1',
        code: 'AWAL',
        type: 'FIRST_TOPUP_BONUS',
        maxUses: null,
        maxUsesPerUser: 1,
      },
      paidCount: 1,
      usageCount: 1,
    });

    const outcome = await applyPromoRedemption(tx as unknown as PromoClient, topup);

    expect(outcome).toEqual({ status: 'skipped-ineligible', code: 'AWAL' });
    expect(topup.promoBonusCredits).toBe(0);
    expect(updates).toEqual([{ promoBonusCredits: 0 }]);
    expect(redemptions).toHaveLength(0);
  });

  it('revokes the bonus instead of granting it when quota is exhausted', async () => {
    const topup = baseTopup();
    const { tx, updates, redemptions } = fakePromoClient({
      promo: {
        id: 'promo_1',
        code: 'BONUS',
        type: 'BONUS_CREDITS',
        maxUses: null,
        maxUsesPerUser: 1,
      },
      usageCount: 2,
    });

    const outcome = await applyPromoRedemption(tx as unknown as PromoClient, topup);

    expect(outcome).toEqual({ status: 'skipped-quota', code: 'BONUS' });
    expect(topup.promoBonusCredits).toBe(0);
    expect(updates).toEqual([{ promoBonusCredits: 0 }]);
    expect(redemptions).toHaveLength(0);
  });

  it('grants the bonus and records the redemption when eligible', async () => {
    const topup = baseTopup();
    const { tx, updates, redemptions, walletBonuses } = fakePromoClient({
      promo: {
        id: 'promo_1',
        code: 'BONUS',
        type: 'BONUS_CREDITS',
        maxUses: null,
        maxUsesPerUser: 1,
      },
      usageCount: 1,
    });

    const outcome = await applyPromoRedemption(tx as unknown as PromoClient, topup);

    expect(outcome).toEqual({ status: 'applied' });
    expect(topup.promoBonusCredits).toBe(100);
    expect(updates).toHaveLength(0);
    expect(redemptions).toHaveLength(1);
    expect(walletBonuses).toEqual([100]);
  });
});
