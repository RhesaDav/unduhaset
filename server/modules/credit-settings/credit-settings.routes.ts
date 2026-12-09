import { Router } from 'express';
import { authenticate, requirePermission } from '@server/middleware/auth';
import { validate } from '@server/middleware/validate';
import { sendSuccess } from '@server/utils/apiResponse';
import { creditSettingSchema } from './credit-settings.schema';
import { getCreditSetting, saveCreditSetting } from './credit-settings.service';

const router = Router();
router.use(authenticate, requirePermission('products:manage'));

router.get('/', async (_req, res) => {
  sendSuccess(res, await getCreditSetting(), 'Credit setting retrieved');
});

router.put('/', validate({ body: creditSettingSchema }), async (req, res) => {
  sendSuccess(res, await saveCreditSetting(req.body), 'Credit setting saved');
});

export default router;
