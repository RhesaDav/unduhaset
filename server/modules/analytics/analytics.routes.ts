import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '@server/middleware/auth';
import { validate } from '@server/middleware/validate';
import { sendSuccess } from '@server/utils/apiResponse';
import { AppError } from '@server/utils/AppError';
import {
  getAdminAnalytics,
  getMerchantAnalytics,
  type AnalyticsRange,
} from './analytics.service';

const router = Router();
router.use(authenticate);

const rangeQuerySchema = z.object({
  range: z.enum(['7d', '30d', '90d', 'all']).optional().default('30d'),
});

router.get('/overview', validate({ query: rangeQuerySchema }), async (req, res) => {
  const { range } = req.query as { range: AnalyticsRange };
  const roleName = req.user!.role.name;

  if (roleName === 'admin' || req.user!.permissions.includes('wallet:manage')) {
    const data = await getAdminAnalytics(range);
    sendSuccess(res, data, 'Analytics overview retrieved');
    return;
  }

  if (roleName === 'merchant' || req.user!.permissions.includes('referrals:read')) {
    const data = await getMerchantAnalytics(req.user!.id, range);
    sendSuccess(res, data, 'Merchant analytics overview retrieved');
    return;
  }

  throw new AppError('Anda tidak memiliki akses ke dashboard performa.', 403);
});

export default router;
