import type { FastifyInstance } from 'fastify';
import { API_ROUTES, currentMonth, monthQuerySchema } from '@sater/shared';
import { parse } from '../../core/validation';
import { dashboardService } from './dashboard.service';

export async function dashboardRoutes(app: FastifyInstance): Promise<void> {
  app.get(API_ROUTES.dashboard, async (request) => {
    const { month } = parse(monthQuerySchema, request.query);
    return dashboardService.get(month ?? currentMonth());
  });
}
