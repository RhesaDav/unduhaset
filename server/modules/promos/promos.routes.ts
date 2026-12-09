import { Router } from 'express';
import { authenticate, requirePermission } from '@server/middleware/auth';
import { validate } from '@server/middleware/validate';
import { sendSuccess } from '@server/utils/apiResponse';
import {
  promoCodeSchema,
  promoIdParamSchema,
  promoUpdateSchema,
  validatePromoSchema,
} from './promos.schema';
import {
  createPromo,
  deletePromo,
  listPromos,
  previewPromoForUser,
  updatePromo,
} from './promos.service';

const router = Router();
router.use(authenticate);

router.post(
  '/validate',
  requirePermission('wallet:read'),
  validate({ body: validatePromoSchema }),
  async (req, res) => {
    const { code, amount } = req.body as { code: string; amount?: number };
    sendSuccess(res, await previewPromoForUser(req.user!.id, code, amount), 'Promo valid');
  },
);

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
