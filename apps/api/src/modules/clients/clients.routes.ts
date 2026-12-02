import type { FastifyInstance } from 'fastify';
import { API_ROUTES, clientInputSchema, idParamSchema } from '@sater/shared';
import { HTTP_CREATED, HTTP_NO_CONTENT } from '../../core/crud-routes';
import { parse } from '../../core/validation';
import { clientsService } from './clients.service';

export async function clientsRoutes(app: FastifyInstance): Promise<void> {
  const base = API_ROUTES.clients;

  app.get(base, async () => clientsService.list());

  app.get(`${base}/:id`, async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return clientsService.detail(id);
  });

  app.post(base, async (request, reply) => {
    const client = clientsService.create(parse(clientInputSchema, request.body));
    return reply.status(HTTP_CREATED).send(client);
  });

  app.put(`${base}/:id`, async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return clientsService.update(id, parse(clientInputSchema, request.body));
  });

  app.delete(`${base}/:id`, async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    clientsService.remove(id);
    return reply.status(HTTP_NO_CONTENT).send();
  });
}
