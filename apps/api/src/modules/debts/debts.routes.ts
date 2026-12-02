import type { FastifyInstance } from 'fastify';
import { API_ROUTES, API_SUBROUTES, accountEntryInputSchema, debtInputSchema, idParamSchema } from '@sater/shared';
import { HTTP_CREATED, HTTP_NO_CONTENT, registerCrudRoutes } from '../../core/crud-routes';
import { parse } from '../../core/validation';
import { debtsService } from './debts.service';

export async function debtsRoutes(app: FastifyInstance): Promise<void> {
  registerCrudRoutes(app, API_ROUTES.debts, debtInputSchema, debtsService);

  app.post(`${API_ROUTES.debts}/:id/${API_SUBROUTES.payments}`, async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const debt = debtsService.addPayment(id, parse(accountEntryInputSchema, request.body));
    return reply.status(HTTP_CREATED).send(debt);
  });

  app.put(`${API_ROUTES.debtPayments}/:id`, async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return debtsService.updatePayment(id, parse(accountEntryInputSchema, request.body));
  });

  app.delete(`${API_ROUTES.debtPayments}/:id`, async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    debtsService.removePayment(id);
    return reply.status(HTTP_NO_CONTENT).send();
  });
}
