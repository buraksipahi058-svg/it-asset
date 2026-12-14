import crypto from 'node:crypto';
import express, { Router } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { logger } from './lib/logger';
import { authenticate } from './middleware/auth';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { buildOpenApiDocument } from './openapi/registry';
import { authRouter } from './modules/auth/auth.routes';
import { usersRouter } from './modules/users/users.routes';
import { categoriesRouter, locationsRouter } from './modules/catalog/catalog.routes';
import { assetsRouter } from './modules/assets/asset.routes';
import { assignmentsRouter } from './modules/assignments/assignment.routes';
import { documentsRouter } from './modules/documents/document.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { auditRouter } from './modules/audit/audit.routes';
import { filesRouter } from './modules/files/files.routes';
import { labelsRouter } from './modules/labels/labels.routes';
import { transferRouter } from './modules/transfer/transfer.routes';
import {
  assetMaintenanceRouter,
  maintenanceRouter,
} from './modules/maintenance/maintenance.routes';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const id = (req.headers['x-request-id'] as string) || crypto.randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      autoLogging: { ignore: (req) => req.url === '/health' },
    })
  );
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(
    cors({ origin: env.CORS_ORIGINS, exposedHeaders: ['Content-Disposition', 'X-Request-Id'] })
  );
  app.use(express.json({ limit: '1mb' }));

  const health = (_req: express.Request, res: express.Response) =>
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  app.get('/health', health);

  const api = Router();
  api.get('/health', health);
  api.use('/auth', authRouter);
  api.use('/files', filesRouter); // imzalı URL ile korunur, token gerekmez

  const openapi = buildOpenApiDocument();
  api.get('/openapi.json', (_req, res) => res.json(openapi));
  api.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'IT Asset API' }));

  // Bundan sonraki tüm uçlar kimlik doğrulaması ister
  api.use(authenticate);
  api.use('/users', usersRouter);
  api.use('/categories', categoriesRouter);
  api.use('/locations', locationsRouter);
  // Özel /assets/... yolları, /assets/:id'den önce bağlanır
  api.use('/assets', transferRouter);
  api.use('/assets', labelsRouter);
  api.use('/assets/:id/maintenance', assetMaintenanceRouter);
  api.use('/assets', assetsRouter);
  api.use('/maintenance', maintenanceRouter);
  api.use('/assignments', assignmentsRouter);
  api.use('/user-assignments', documentsRouter);
  api.use('/dashboard', dashboardRouter);
  api.use('/audit-logs', auditRouter);

  app.use('/api/v1', api);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
