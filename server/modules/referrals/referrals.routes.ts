import { Router } from 'express';
import { authenticate, requirePermission } from '@server/middleware/auth';
import { validate } from '@server/middleware/validate';
import { sendSuccess } from '@server/utils/apiResponse';
import { referralProgramSettingSchema } from './referrals.schema';
import {
  getMyReferralSummary,
  getReferralProgramSetting,
  saveReferralProgramSetting,
} from './referrals.service';

const router = Router();
router.use(authenticate);

router.get('/me', requirePermission('referrals:read'), async (req, res) => {
  sendSuccess(res, await getMyReferralSummary(req.user!.id), 'Referral summary retrieved');
});

router.get('/admin/settings', requirePermission('referrals:manage'), async (_req, res) => {
  sendSuccess(res, await getReferralProgramSetting(), 'Referral program settings retrieved');
});

router.put(
  '/admin/settings',
  requirePermission('referrals:manage'),
  validate({ body: referralProgramSettingSchema }),
  async (req, res) => {
    sendSuccess(res, await saveReferralProgramSetting(req.body), 'Referral program settings saved');
  },
);

export default router;
