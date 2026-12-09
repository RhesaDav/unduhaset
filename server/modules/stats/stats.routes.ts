import { Router } from 'express';
import { authenticate, requirePermission } from '@server/middleware/auth';
import { sendSuccess } from '@server/utils/apiResponse';
import { getOverviewStats } from './stats.service';

const router = Router();
router.use(authenticate);

router.get('/overview', requirePermission('dashboard:read'), async (req, res) => {
  sendSuccess(res, await getOverviewStats(req.user!.id), 'Ringkasan statistik');
});

export default router;
