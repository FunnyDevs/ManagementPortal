import type { FastifyInstance } from 'fastify';
import {
  API_ROUTES,
  API_SUBROUTES,
  INVOICE_ENTRY_KINDS,
  accountEntryInputSchema,
  idParamSchema,
  invoiceInputSchema,
} from '@sater/shared';
import { HTTP_CREATED, HTTP_NO_CONTENT } from '../../core/crud-routes';
import { parse } from '../../core/validation';
import { invoicesService } from './invoices.service';

/** Sotto-risorse di una fattura e tipo di voce corrispondente. */
const ENTRY_SUBRESOURCES = {
  [API_SUBROUTES.payments]: INVOICE_ENTRY_KINDS.PAYMENT,
  [API_SUBROUTES.refunds]: INVOICE_ENTRY_KINDS.REFUND,
} as const;

export async function invoicesRoutes(app: FastifyInstance): Promise<void> {
  const base = API_ROUTES.invoices;
  const entries = API_ROUTES.invoiceEntries;

  app.get(`${base}/:id`, async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return invoicesService.get(id);
  });

  app.post(base, async (request, reply) => {
    const invoice = invoicesService.create(parse(invoiceInputSchema, request.body));
    return reply.status(HTTP_CREATED).send(invoice);
  });

  app.put(`${base}/:id`, async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return invoicesService.update(id, parse(invoiceInputSchema, request.body));
  });

  app.delete(`${base}/:id`, async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    invoicesService.remove(id);
    return reply.status(HTTP_NO_CONTENT).send();
  });

  for (const [segment, kind] of Object.entries(ENTRY_SUBRESOURCES)) {
    app.post(`${base}/:id/${segment}`, async (request, reply) => {
      const { id } = parse(idParamSchema, request.params);
      const invoice = invoicesService.addEntry(id, kind, parse(accountEntryInputSchema, request.body));
      return reply.status(HTTP_CREATED).send(invoice);
    });
  }

  app.put(`${entries}/:id`, async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return invoicesService.updateEntry(id, parse(accountEntryInputSchema, request.body));
  });

  app.delete(`${entries}/:id`, async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    invoicesService.removeEntry(id);
    return reply.status(HTTP_NO_CONTENT).send();
  });
}
