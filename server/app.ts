import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from '@server/config/env';
import { prisma } from '@server/lib/prisma';
import { errorHandler } from '@server/middleware/errorHandler';
import authRoutes from '@server/modules/auth/auth.routes';
import analyticsRoutes from '@server/modules/analytics/analytics.routes';
import chatRoutes from '@server/modules/chat/chat.routes';
import downloadsRoutes from '@server/modules/downloads/downloads.routes';
import notificationsRoutes from '@server/modules/notifications/notifications.routes';
import realtimeRoutes from '@server/modules/realtime/realtime.routes';
import productsRoutes from '@server/modules/products/products.routes';
import creditSettingsRoutes from '@server/modules/credit-settings/credit-settings.routes';
import promosRoutes from '@server/modules/promos/promos.routes';
import referralsRoutes from '@server/modules/referrals/referrals.routes';
import bundlesRoutes from '@server/modules/bundles/bundles.routes';
import rewardsRoutes from '@server/modules/rewards/rewards.routes';
import statsRoutes from '@server/modules/stats/stats.routes';
import rolesRoutes from '@server/modules/roles/roles.routes';
import usersRoutes from '@server/modules/users/users.routes';
import walletRoutes from '@server/modules/wallet/wallet.routes';
import { sendSuccess } from '@server/utils/apiResponse';
import { AppError } from '@server/utils/AppError';

export function createApp() {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  );
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buffer) => {
        if (req.url?.startsWith(`${env.API_PREFIX}/wallet/webhook/qris`)) {
          (req as express.Request).rawBody = buffer.toString('utf8');
        }
      },
    }),
  );
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  app.get(`${env.API_PREFIX}/health`, async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    sendSuccess(
      res,
      {
        status: 'ok',
        appName: env.APP_NAME,
        environment: env.NODE_ENV,
        timestamp: new Date().toISOString(),
      },
      'Service is healthy',
    );
  });

  app.use(`${env.API_PREFIX}/auth`, authRoutes);
  app.use(`${env.API_PREFIX}/analytics`, analyticsRoutes);
  app.use(`${env.API_PREFIX}/chat`, chatRoutes);
  app.use(`${env.API_PREFIX}/downloads`, downloadsRoutes);
  app.use(`${env.API_PREFIX}/notifications`, notificationsRoutes);
  app.use(`${env.API_PREFIX}/realtime`, realtimeRoutes);
  app.use(`${env.API_PREFIX}/products`, productsRoutes);
  app.use(`${env.API_PREFIX}/settings/credit`, creditSettingsRoutes);
  app.use(`${env.API_PREFIX}/referrals`, referralsRoutes);
  app.use(`${env.API_PREFIX}/bundles`, bundlesRoutes);
  app.use(`${env.API_PREFIX}/promos`, promosRoutes);
  app.use(`${env.API_PREFIX}/rewards`, rewardsRoutes);
  app.use(`${env.API_PREFIX}/stats`, statsRoutes);
  app.use(`${env.API_PREFIX}/wallet`, walletRoutes);
  app.use(`${env.API_PREFIX}/users`, usersRoutes);
  app.use(`${env.API_PREFIX}/roles`, rolesRoutes);

  app.use((_req, _res, next) => {
    next(new AppError('Route not found', 404));
  });

  app.use(errorHandler);

  return app;
}
