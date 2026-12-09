import { Router } from 'express';
import { authenticate, requirePermission } from '@server/middleware/auth';
import { validate } from '@server/middleware/validate';
import { sendSuccess } from '@server/utils/apiResponse';
import { dailyRewardSettingSchema } from './rewards.schema';
import {
  claimDailyReward,
  getDailyRewardSetting,
  getDailyRewardStatus,
  saveDailyRewardSetting,
} from './rewards.service';

const router = Router();
router.use(authenticate);

router.get('/daily/status', requirePermission('wallet:read'), async (req, res) => {
  sendSuccess(res, await getDailyRewardStatus(req.user!.id), 'Status hadiah harian');
});

router.post('/daily/claim', requirePermission('wallet:read'), async (req, res) => {
  sendSuccess(res, await claimDailyReward(req.user!.id), 'Hadiah harian diklaim', 201);
});

router.get('/admin/daily', requirePermission('rewards:manage'), async (_req, res) => {
  sendSuccess(res, await getDailyRewardSetting(), 'Pengaturan hadiah harian');
});

router.put(
  '/admin/daily',
  requirePermission('rewards:manage'),
  validate({ body: dailyRewardSettingSchema }),
  async (req, res) => {
    sendSuccess(res, await saveDailyRewardSetting(req.body), 'Pengaturan hadiah harian disimpan');
  },
);

export default router;
