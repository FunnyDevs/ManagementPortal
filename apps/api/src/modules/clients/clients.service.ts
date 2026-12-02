import { and, eq, notInArray } from 'drizzle-orm';
import type { Client, ClientDetail, ClientSummary, clientInputSchema } from '@sater/shared';
import type { z } from 'zod';
import { db, type Tx } from '../../db/client';
import { invoices } from '../../db/schema';
import { inUse, notFound } from '../../core/errors';
import { companiesRepository } from '../companies/companies.repository';
import { invoicesRepository } from '../invoices/invoices.repository';
import { clientsRepository as repo } from './clients.repository';

type ClientInput = z.output<typeof clientInputSchema>;

/** Non si può scollegare un'azienda del consorzio che ha già fatturato al cliente. */
function assertNoOrphanInvoices(tx: Tx, clientId: number, companyIds: number[]): void {
  const blocking = tx
    .select({ id: invoices.id })
    .from(invoices)
    .where(and(eq(invoices.clientId, clientId), companyIds.length > 0 ? notInArray(invoices.companyId, companyIds) : undefined))
    .get();
  if (blocking) throw inUse();
}

export const clientsService = {
  /** Elenco clienti con aziende del consorzio collegate, fatturato e residuo da incassare. */
  list(): ClientSummary[] {
    const clients = repo.list();
    const companyName = new Map(companiesRepository.list().map((c) => [c.id, c.name]));
    const allInvoices = invoicesRepository.load(undefined);
    return clients.map((client) => {
      const own = allInvoices.filter((i) => i.clientId === client.id);
      return {
        ...client,
        companyNames: client.companyIds.map((id) => companyName.get(id) ?? '').filter(Boolean),
        invoicedCents: own.reduce((t, i) => t + i.amountCents, 0),
        dueCents: own.reduce((t, i) => t + i.dueCents, 0),
      };
    });
  },

  get(id: number): Client {
    const client = repo.findById(id);
    if (!client) throw notFound();
    return client;
  },

  /** Scheda cliente completa: aziende collegate, fatture con incassi e restituzioni. */
  detail(id: number): ClientDetail {
    const client = this.get(id);
    const clientInvoices = invoicesRepository.load(eq(invoices.clientId, id));
    const totals = clientInvoices.reduce(
      (t, i) => ({
        invoicedCents: t.invoicedCents + i.amountCents,
        invoicedNetCents: t.invoicedNetCents + i.netCents,
        vatCents: t.vatCents + (i.amountCents - i.netCents),
        paidCents: t.paidCents + i.paidCents,
        dueCents: t.dueCents + i.dueCents,
        refundedCents: t.refundedCents + i.refundedCents,
      }),
      { invoicedCents: 0, invoicedNetCents: 0, vatCents: 0, paidCents: 0, dueCents: 0, refundedCents: 0 },
    );
    return { ...client, invoices: clientInvoices, totals };
  },

  create({ companyIds, ...values }: ClientInput): Client {
    const id = db.transaction((tx) => {
      const newId = repo.insert(values, tx);
      repo.replaceLinks(newId, companyIds, tx);
      return newId;
    });
    return this.get(id);
  },

  update(id: number, { companyIds, ...values }: ClientInput): Client {
    this.get(id);
    db.transaction((tx) => {
      assertNoOrphanInvoices(tx, id, companyIds);
      repo.update(id, values, tx);
      repo.replaceLinks(id, companyIds, tx);
    });
    return this.get(id);
  },

  /** Fallisce (409) se il cliente ha fatture o movimenti: la contabilità non deve perdere dati. */
  remove(id: number): void {
    if (repo.delete(id) === 0) throw notFound();
  },
};
