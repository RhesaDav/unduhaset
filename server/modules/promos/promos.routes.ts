import { Router } from 'express';
import { authenticate, requirePermission } from '@server/middleware/auth';
import { rateLimit } from '@server/middleware/rateLimit';
import { validate } from '@server/middleware/validate';
import { sendSuccess } from '@server/utils/apiResponse';
import {
  claimDownloadPromoSchema,
  promoCodeSchema,
  promoIdParamSchema,
  promoUpdateSchema,
  validatePromoSchema,
} from './promos.schema';
import {
  claimDownloadPromo,
  createPromo,
  deletePromo,
  listClaimedDownloadPromos,
  listPromoProducts,
  listPromos,
  previewPromoForUser,
  updatePromo,
} from './promos.service';

const router = Router();
router.use(authenticate);

router.get('/downloads', requirePermission('downloads:create'), async (req, res) => {
  sendSuccess(
    res,
    { promos: await listClaimedDownloadPromos(req.user!.id) },
    'Promo unduhan yang diklaim',
  );
});

router.post(
  '/downloads/claim',
  rateLimit(20, 60_000),
  requirePermission('downloads:create'),
  validate({ body: claimDownloadPromoSchema }),
  async (req, res) => {
    const result = await claimDownloadPromo(req.user!.id, req.body.code);
    sendSuccess(
      res,
      result,
      result.alreadyClaimed ? 'Promo sudah ada di akun Anda' : 'Promo berhasil diklaim',
      result.alreadyClaimed ? 200 : 201,
    );
  },
);

router.post(
  '/validate',
  rateLimit(30, 60_000),
  requirePermission('wallet:read'),
  validate({ body: validatePromoSchema }),
  async (req, res) => {
    const { code, amount } = req.body as { code: string; amount?: number };
    sendSuccess(res, await previewPromoForUser(req.user!.id, code, amount), 'Promo valid');
  },
);

router.get('/admin/products', requirePermission('promos:manage'), async (_req, res) => {
  sendSuccess(res, await listPromoProducts(), 'Produk untuk promo');
});

router.get('/admin', requirePermission('promos:manage'), async (_req, res) => {
  sendSuccess(res, await listPromos(), 'Daftar kode promo');
});

router.post(
  '/admin',
  requirePermission('promos:manage'),
  validate({ body: promoCodeSchema }),
  async (req, res) => {
    sendSuccess(res, await createPromo(req.body), 'Kode promo dibuat', 201);
  },
);

router.patch(
  '/admin/:id',
  requirePermission('promos:manage'),
  validate({ params: promoIdParamSchema, body: promoUpdateSchema }),
  async (req, res) => {
    const { id } = req.params as { id: string };
    sendSuccess(res, await updatePromo(id, req.body), 'Kode promo diperbarui');
  },
);

router.delete(
  '/admin/:id',
  requirePermission('promos:manage'),
  validate({ params: promoIdParamSchema }),
  async (req, res) => {
    const { id } = req.params as { id: string };
    await deletePromo(id);
    sendSuccess(res, null, 'Kode promo dihapus');
  },
);

export default router;
