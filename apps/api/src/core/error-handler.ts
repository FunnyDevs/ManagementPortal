import type { FastifyError, FastifyInstance } from 'fastify';
import type { ApiErrorBody } from '@sater/shared';
import { AppError, internalError, mapDatabaseError, notFound, validationError } from './errors';

const HTTP_SERVER_ERROR = 500;

function toBody(err: AppError): ApiErrorBody {
  return { error: { code: err.code, ...(err.details ? { details: err.details } : {}) } };
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((err: FastifyError, request, reply) => {
    const appError = err instanceof AppError ? err : mapDatabaseError(err);
    if (appError) {
      return reply.status(appError.statusCode).send(toBody(appError));
    }
    // Errori di richiesta generati da Fastify (body non valido, ecc.): 4xx senza dettagli interni.
    if (err.statusCode && err.statusCode < HTTP_SERVER_ERROR) {
      const requestError = validationError([]);
      return reply.status(err.statusCode).send(toBody(requestError));
    }
    request.log.error({ err }, 'Errore non gestito');
    const fallback = internalError();
    return reply.status(fallback.statusCode).send(toBody(fallback));
  });

  app.setNotFoundHandler((_request, reply) => {
    const error = notFound();
    return reply.status(error.statusCode).send(toBody(error));
  });
}
