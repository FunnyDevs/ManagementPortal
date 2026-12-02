import type { FastifyInstance } from 'fastify';
import type { z } from 'zod';
import { idParamSchema } from '@sater/shared';
import { parse } from './validation';

const HTTP_CREATED = 201;
const HTTP_NO_CONTENT = 204;

export interface CrudService<TInput, TDto> {
  list(): TDto[];
  get(id: number): TDto;
  create(input: TInput): TDto;
  update(id: number, input: TInput): TDto;
  remove(id: number): void;
}

/** Registra le rotte REST standard (lista, dettaglio, crea, modifica, elimina) per una risorsa. */
export function registerCrudRoutes<S extends z.ZodType, TDto>(
  app: FastifyInstance,
  basePath: string,
  inputSchema: S,
  service: CrudService<z.output<S>, TDto>,
): void {
  app.get(basePath, async () => service.list());

  app.get(`${basePath}/:id`, async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return service.get(id);
  });

  app.post(basePath, async (request, reply) => {
    const input = parse(inputSchema, request.body);
    return reply.status(HTTP_CREATED).send(service.create(input));
  });

  app.put(`${basePath}/:id`, async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return service.update(id, parse(inputSchema, request.body));
  });

  app.delete(`${basePath}/:id`, async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    service.remove(id);
    return reply.status(HTTP_NO_CONTENT).send();
  });
}

export { HTTP_CREATED, HTTP_NO_CONTENT };
