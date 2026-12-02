import type { FastifyInstance } from 'fastify';
import { API_ROUTES, idParamSchema, ledgerQuerySchema, movementInputSchema } from '@sater/shared';
import { HTTP_CREATED, HTTP_NO_CONTENT } from '../../core/crud-routes';
import { parse } from '../../core/validation';
import { movementsService } from './movements.service';

export async function movementsRoutes(app: FastifyInstance): Promise<void> {
  app.get(API_ROUTES.ledger, async (request) => {
    const { accountId, month } = parse(ledgerQuerySchema, request.query);
    return movementsService.ledger(accountId, month);
  });

  app.get(`${API_ROUTES.movements}/:id`, async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return movementsService.get(id);
  });

  app.post(API_ROUTES.movements, async (request, reply) => {
    const movement = movementsService.create(parse(movementInputSchema, request.body));
    return reply.status(HTTP_CREATED).send(movement);
  });

  app.put(`${API_ROUTES.movements}/:id`, async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return movementsService.update(id, parse(movementInputSchema, request.body));
  });

  app.delete(`${API_ROUTES.movements}/:id`, async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    movementsService.remove(id);
    return reply.status(HTTP_NO_CONTENT).send();
  });
}
