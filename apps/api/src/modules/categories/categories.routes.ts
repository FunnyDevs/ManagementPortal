import type { FastifyInstance } from 'fastify';
import { API_ROUTES, categoryInputSchema } from '@sater/shared';
import { registerCrudRoutes } from '../../core/crud-routes';
import { categoriesService } from './categories.service';

export async function categoriesRoutes(app: FastifyInstance): Promise<void> {
  registerCrudRoutes(app, API_ROUTES.categories, categoryInputSchema, categoriesService);
}
