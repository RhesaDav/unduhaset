import { Router } from 'express';
import { prisma } from '@server/lib/prisma';
import { authenticate, requirePermission } from '@server/middleware/auth';
import { validate } from '@server/middleware/validate';
import { sendSuccess } from '@server/utils/apiResponse';
import { AppError } from '@server/utils/AppError';
import { getCreditSetting } from '@server/modules/credit-settings/credit-settings.service';
import {
  adminTopupQuerySchema,
  adminWalletQuerySchema,
  createTopupSchema,
  topupIdParamSchema,
  walletAdjustmentSchema,
  walletUserIdSchema,
  type AdminTopupQueryInput,
  type AdminWalletQueryInput,
} from './wallet.schema';
import {
  cancelTopup,
  createTopup,
  getTopupStatus,
  listAdminTopups,
  listTopups,
  processTopupWebhook,
} from './topup.service';
import { verifyWebhookSignature } from './qrisGateway.service';

const router = Router();

router.post('/webhook/qris', async (req, res) => {
  const rawBody = req.rawBody;
  if (
    !rawBody ||
    !verifyWebhookSignature(
      rawBody,
      req.header('X-APIQris-Signature'),
      req.header('X-APIQris-Timestamp'),
    )
  ) {
    throw new AppError('Tanda tangan webhook QRIS tidak valid.', 401);
  }
  const payload = req.body as {
    event?: string;
    id?: string;
    ref_id?: string;
    order_id?: string;
    status?: string;
    paid_at?: string | null;
    amount?: number;
    total_amount?: number;
    paid_amount?: number;
    data?: {
      id?: string;
      ref_id?: string;
      order_id?: string;
      status?: string;
      paid_at?: string | null;
      amount?: number;
      total_amount?: number;
      paid_amount?: number;
    };
  };
  if (payload.event !== 'ping') {
    const invoice = payload.data ?? payload;
    await processTopupWebhook({
      event: payload.event,
      id: invoice.id,
      order_id: ('ref_id' in invoice ? invoice.ref_id : undefined) ?? invoice.order_id,
      status: invoice.status,
      paid_at: invoice.paid_at,
      amount:
        typeof invoice.paid_amount === 'number'
          ? invoice.paid_amount
          : typeof invoice.amount === 'number'
            ? invoice.amount
            : typeof invoice.total_amount === 'number'
              ? invoice.total_amount
              : undefined,
    });
  }
  res.sendStatus(200);
});

router.use(authenticate);

router.post(
  '/topups',
  requirePermission('wallet:read'),
  validate({ body: createTopupSchema }),
  async (req, res) => {
    const { amount, promoCode } = req.body as { amount: number; promoCode?: string };
    const result = await createTopup(req.user!.id, amount, promoCode);
    sendSuccess(res, result, 'Tagihan QRIS dibuat', 201);
  },
);

router.get('/topups', requirePermission('wallet:read'), async (req, res) => {
  sendSuccess(res, await listTopups(req.user!.id), 'Riwayat top up QRIS');
});

router.get(
  '/topups/:id',
  requirePermission('wallet:read'),
  validate({ params: topupIdParamSchema }),
  async (req, res) => {
    const { id } = req.params as { id: string };
    sendSuccess(res, await getTopupStatus(req.user!.id, id), 'Status top up diperbarui');
  },
);

router.post(
  '/topups/:id/cancel',
  requirePermission('wallet:read'),
  validate({ params: topupIdParamSchema }),
  async (req, res) => {
    const { id } = req.params as { id: string };
    sendSuccess(res, await cancelTopup(req.user!.id, id), 'Top up dibatalkan');
  },
);

router.get('/me', requirePermission('wallet:read'), async (req, res) => {
  const wallet = await prisma.wallet.findUnique({ where: { userId: req.user!.id } });
  if (!wallet)
    throw new AppError('Wallet not found. Run database seed to initialize wallets.', 404);
  const [transactions, creditSetting] = await Promise.all([
    prisma.walletTransaction.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    getCreditSetting(),
  ]);
  sendSuccess(
    res,
    { balance: wallet.balance, rupiahPerCredit: creditSetting.rupiahPerCredit, transactions },
    'Wallet retrieved',
  );
});

router.get(
  '/admin/topups',
  requirePermission('wallet:manage'),
  validate({ query: adminTopupQuerySchema }),
  async (req, res) => {
    const { topups, meta } = await listAdminTopups(req.query as unknown as AdminTopupQueryInput);
    sendSuccess(res, topups, 'Daftar top up', 200, meta);
  },
);

router.get(
  '/admin',
  requirePermission('wallet:manage'),
  validate({ query: adminWalletQuerySchema }),
  async (req, res) => {
    const { page, limit, search, sortBy, sortDir } = req.query as unknown as AdminWalletQueryInput;
    const skip = (page - 1) * limit;

    const where = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const orderBy =
      sortBy === 'balance'
        ? { wallet: { balance: sortDir } }
        : sortBy === 'email'
          ? { email: sortDir }
          : { name: sortDir };

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          role: { select: { name: true } },
          wallet: { select: { balance: true } },
        },
        orderBy: [orderBy, { id: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    sendSuccess(res, users, 'Wallets retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  },
);

router.post(
  '/admin/:userId/adjustments',
  requirePermission('wallet:manage'),
  validate({ params: walletUserIdSchema, body: walletAdjustmentSchema }),
  async (req, res) => {
    const { userId } = req.params as { userId: string };
    const { amount, note } = req.body as { amount: number; note: string };
    const result = await prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({ where: { userId } });
      if (!wallet) throw new AppError('Wallet not found for this user.', 404);
      const updated = await tx.wallet.update({
        where: { userId },
        data: { balance: { increment: amount } },
      });
      const transaction = await tx.walletTransaction.create({
        data: {
          userId,
          type: 'admin_credit',
          amount,
          balanceAfter: updated.balance,
          note,
        },
      });
      return { balance: updated.balance, transaction };
    });
    sendSuccess(res, result, 'Credits added to wallet');
  },
);

export default router;
