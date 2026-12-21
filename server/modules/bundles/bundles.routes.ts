import { Router } from 'express';
import { authenticate, requirePermission } from '@server/middleware/auth';
import { bundleSchema, purchaseBundleSchema } from './bundles.schema';
import {
  createBundle,
  createBundleQrisInvoice,
  deleteBundle,
  getMyBundleEntitlements,
  getMyBundlePurchaseStatus,
  getMyBundlePurchases,
  listAdminBundles,
  listPublicBundles,
  purchaseBundleWithWallet,
  updateBundle,
} from './bundles.service';

const router = Router();

router.get('/', async (_req, res) => {
  const bundles = await listPublicBundles();
  res.json({ bundles });
});

router.get('/my/entitlements', authenticate, async (req, res) => {
  const entitlements = await getMyBundleEntitlements(req.user!.id);
  res.json({ entitlements });
});

router.get('/my/purchases', authenticate, async (req, res) => {
  const purchases = await getMyBundlePurchases(req.user!.id);
  res.json({ purchases });
});

router.get('/my/purchases/:id', authenticate, async (req, res) => {
  const purchase = await getMyBundlePurchaseStatus(req.user!.id, String(req.params.id));
  res.json({ purchase });
});

router.post('/:id/purchase', authenticate, async (req, res) => {
  const { paymentMethod } = purchaseBundleSchema.parse(req.body);
  const bundleId = String(req.params.id);
  if (paymentMethod === 'WALLET') {
    const purchase = await purchaseBundleWithWallet(req.user!.id, bundleId);
    res.status(201).json({ purchase });
    return;
  }
  const purchase = await createBundleQrisInvoice(req.user!.id, bundleId);
  res.status(201).json({ purchase });
});

router.get('/admin', authenticate, requirePermission('products:manage'), async (_req, res) => {
  const bundles = await listAdminBundles();
  res.json({ bundles });
});

router.post('/admin', authenticate, requirePermission('products:manage'), async (req, res) => {
  const input = bundleSchema.parse(req.body);
  const bundle = await createBundle(input);
  res.status(201).json({ bundle });
});

router.put('/admin/:id', authenticate, requirePermission('products:manage'), async (req, res) => {
  const input = bundleSchema.parse(req.body);
  const bundle = await updateBundle(String(req.params.id), input);
  res.json({ bundle });
});

router.delete('/admin/:id', authenticate, requirePermission('products:manage'), async (req, res) => {
  await deleteBundle(String(req.params.id));
  res.json({ ok: true });
});

export default router;
