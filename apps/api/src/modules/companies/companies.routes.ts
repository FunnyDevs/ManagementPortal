import type { FastifyInstance } from 'fastify';
import { API_ROUTES, companyInputSchema } from '@sater/shared';
import { registerCrudRoutes } from '../../core/crud-routes';
import { companiesService } from './companies.service';

export async function companiesRoutes(app: FastifyInstance): Promise<void> {
  registerCrudRoutes(app, API_ROUTES.companies, companyInputSchema, companiesService);
}
