import type { FastifyInstance } from 'fastify';
import { API_ROUTES, accountInputSchema } from '@sater/shared';
import { registerCrudRoutes } from '../../core/crud-routes';
import { accountsService } from './accounts.service';

export async function accountsRoutes(app: FastifyInstance): Promise<void> {
  registerCrudRoutes(app, API_ROUTES.accounts, accountInputSchema, accountsService);
}
