import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { API_PREFIX, API_ROUTES } from '@sater/shared';
import { env } from './config/env';
import { registerErrorHandler } from './core/error-handler';
import { accountsRoutes } from './modules/accounts/accounts.routes';
import { categoriesRoutes } from './modules/categories/categories.routes';
import { clientsRoutes } from './modules/clients/clients.routes';
import { companiesRoutes } from './modules/companies/companies.routes';
import { dashboardRoutes } from './modules/dashboard/dashboard.routes';
import { debtsRoutes } from './modules/debts/debts.routes';
import { invoicesRoutes } from './modules/invoices/invoices.routes';
import { movementsRoutes } from './modules/movements/movements.routes';
import { transfersRoutes } from './modules/transfers/transfers.routes';

const API_MODULES = [
  companiesRoutes,
  accountsRoutes,
  categoriesRoutes,
  clientsRoutes,
  invoicesRoutes,
  movementsRoutes,
  transfersRoutes,
  debtsRoutes,
  dashboardRoutes,
];

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: env.LOG_LEVEL } });

  await app.register(cors, { origin: env.CORS_ORIGIN });
  registerErrorHandler(app);

  await app.register(
    async (api) => {
      api.get(API_ROUTES.health, async () => ({ status: 'ok' }));
      for (const module of API_MODULES) await api.register(module);
    },
    { prefix: API_PREFIX },
  );

  // In produzione l'API serve anche la build del frontend (SPA).
  const webDist = env.WEB_DIST_PATH ? resolve(process.cwd(), env.WEB_DIST_PATH) : null;
  if (webDist && existsSync(webDist)) {
    await app.register(fastifyStatic, { root: webDist, wildcard: false });
    app.get('/*', async (request, reply) => {
      if (request.url.startsWith(API_PREFIX)) return reply.callNotFound();
      return reply.sendFile('index.html');
    });
  }

  return app;
}
