import type { FastifyInstance } from 'fastify';
import { API_ROUTES, idParamSchema, transferInputSchema } from '@sater/shared';
import { HTTP_CREATED, HTTP_NO_CONTENT } from '../../core/crud-routes';
import { parse } from '../../core/validation';
import { transfersService } from './transfers.service';

export async function transfersRoutes(app: FastifyInstance): Promise<void> {
  app.get(API_ROUTES.transfers, async () => transfersService.list());

  app.post(API_ROUTES.transfers, async (request, reply) => {
    const transfer = transfersService.create(parse(transferInputSchema, request.body));
    return reply.status(HTTP_CREATED).send(transfer);
  });

  app.delete(`${API_ROUTES.transfers}/:id`, async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    transfersService.remove(id);
    return reply.status(HTTP_NO_CONTENT).send();
  });
}
