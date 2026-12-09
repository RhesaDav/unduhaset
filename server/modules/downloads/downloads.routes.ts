import { Router } from 'express';
import { authenticate, requirePermission } from '@server/middleware/auth';
import { validate } from '@server/middleware/validate';
import { sendSuccess } from '@server/utils/apiResponse';
import {
  createOrder,
  createQuote,
  listDownloadSources,
  listOrders,
  refreshOrder,
} from './downloads.service';
import {
  createOrderSchema,
  createQuoteSchema,
  downloadOrderIdSchema,
  orderQuerySchema,
  type OrderQueryInput,
} from './downloads.schema';

const router = Router();

router.get('/sources', async (_req, res) => {
  sendSuccess(res, await listDownloadSources(), 'Sumber unduhan tersedia');
});

router.post(
  '/quotes',
  authenticate,
  requirePermission('downloads:create'),
  validate({ body: createQuoteSchema }),
  async (req, res) => {
    const quote = await createQuote(req.user!.id, req.body);
    sendSuccess(res, quote, 'Quote created');
  },
);

router.post(
  '/orders',
  authenticate,
  requirePermission('downloads:create'),
  validate({ body: createOrderSchema }),
  async (req, res) => {
    const order = await createOrder(req.user!.id, req.body);
    sendSuccess(res, order, 'Download order created', 201);
  },
);

router.get(
  '/orders',
  authenticate,
  requirePermission('downloads:read'),
  validate({ query: orderQuerySchema }),
  async (req, res) => {
    const { orders, meta } = await listOrders(
      req.user!.id,
      req.query as unknown as OrderQueryInput,
    );
    sendSuccess(res, orders, 'Download history retrieved', 200, meta);
  },
);

router.get(
  '/orders/:id',
  authenticate,
  requirePermission('downloads:read'),
  validate({ params: downloadOrderIdSchema }),
  async (req, res) => {
    const order = await refreshOrder(req.user!.id, req.params.id as string);
    sendSuccess(res, order, 'Download order retrieved');
  },
);

export default router;
