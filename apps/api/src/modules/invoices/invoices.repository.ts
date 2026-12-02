import { and, asc, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import {
  INVOICE_ENTRY_KINDS,
  INVOICE_STATUSES,
  netOfVat,
  type AccountEntry,
  type Invoice,
  type InvoiceEntryKind,
  type InvoiceStatus,
  type accountEntryInputSchema,
  type invoiceInputSchema,
} from '@sater/shared';
import type { z } from 'zod';
import { db, type Executor } from '../../db/client';
import { accounts, clients, companies, invoiceEntries, invoices } from '../../db/schema';

type InvoiceValues = z.output<typeof invoiceInputSchema>;
type EntryValues = z.output<typeof accountEntryInputSchema>;
export type InvoiceEntryRow = typeof invoiceEntries.$inferSelect;

function statusOf(amountCents: number, paidCents: number): InvoiceStatus {
  if (paidCents >= amountCents) return INVOICE_STATUSES.PAID;
  return paidCents > 0 ? INVOICE_STATUSES.PARTIAL : INVOICE_STATUSES.OPEN;
}

const sum = (entries: AccountEntry[]) => entries.reduce((total, e) => total + e.amountCents, 0);

/** Voci delle fatture indicate, raggruppate per fattura e per tipo. */
function loadEntries(invoiceIds: number[], ex: Executor) {
  const grouped = new Map<number, Record<InvoiceEntryKind, AccountEntry[]>>();
  if (invoiceIds.length === 0) return grouped;
  const rows = ex
    .select({
      id: invoiceEntries.id,
      invoiceId: invoiceEntries.invoiceId,
      kind: invoiceEntries.kind,
      date: invoiceEntries.date,
      amountCents: invoiceEntries.amountCents,
      accountId: invoiceEntries.accountId,
      accountName: accounts.name,
      notes: invoiceEntries.notes,
    })
    .from(invoiceEntries)
    .innerJoin(accounts, eq(invoiceEntries.accountId, accounts.id))
    .where(inArray(invoiceEntries.invoiceId, invoiceIds))
    .orderBy(asc(invoiceEntries.date), asc(invoiceEntries.id))
    .all();
  for (const { invoiceId, kind, ...entry } of rows) {
    const group = grouped.get(invoiceId) ?? { [INVOICE_ENTRY_KINDS.PAYMENT]: [], [INVOICE_ENTRY_KINDS.REFUND]: [] };
    group[kind].push(entry);
    grouped.set(invoiceId, group);
  }
  return grouped;
}

export const invoicesRepository = {
  /** Fatture con incassi, restituzioni e totali calcolati, filtrate da una condizione opzionale. */
  load(where: SQL | undefined, ex: Executor = db): Invoice[] {
    const rows = ex
      .select({
        id: invoices.id,
        clientId: invoices.clientId,
        clientName: clients.name,
        companyId: invoices.companyId,
        companyName: companies.name,
        number: invoices.number,
        date: invoices.date,
        amountCents: invoices.amountCents,
        vatRateBp: invoices.vatRateBp,
        offer: invoices.offer,
        signed: invoices.signed,
        notes: invoices.notes,
      })
      .from(invoices)
      .innerJoin(clients, eq(invoices.clientId, clients.id))
      .innerJoin(companies, eq(invoices.companyId, companies.id))
      .where(where)
      .orderBy(desc(invoices.date), desc(invoices.id))
      .all();
    const entries = loadEntries(
      rows.map((r) => r.id),
      ex,
    );
    return rows.map((row) => {
      const group = entries.get(row.id);
      const payments = group?.[INVOICE_ENTRY_KINDS.PAYMENT] ?? [];
      const refunds = group?.[INVOICE_ENTRY_KINDS.REFUND] ?? [];
      const paidCents = sum(payments);
      return {
        ...row,
        payments,
        refunds,
        netCents: netOfVat(row.amountCents, row.vatRateBp),
        paidCents,
        refundedCents: sum(refunds),
        dueCents: Math.max(0, row.amountCents - paidCents),
        status: statusOf(row.amountCents, paidCents),
      };
    });
  },

  findById(id: number, ex: Executor = db): Invoice | undefined {
    return this.load(eq(invoices.id, id), ex)[0];
  },

  insert(values: InvoiceValues, ex: Executor = db): number {
    return ex.insert(invoices).values(values).returning({ id: invoices.id }).get().id;
  },
  update(id: number, values: InvoiceValues, ex: Executor = db): number {
    return ex
      .update(invoices)
      .set({ ...values, updatedAt: sql`CURRENT_TIMESTAMP` })
      .where(eq(invoices.id, id))
      .run().changes;
  },
  delete(id: number, ex: Executor = db): number {
    return ex.delete(invoices).where(eq(invoices.id, id)).run().changes;
  },

  /* ----- incassi e restituzioni ----- */
  findEntry(id: number, ex: Executor = db): InvoiceEntryRow | undefined {
    return ex.select().from(invoiceEntries).where(eq(invoiceEntries.id, id)).get();
  },
  insertEntry(invoiceId: number, kind: InvoiceEntryKind, values: EntryValues, ex: Executor = db): number {
    return ex
      .insert(invoiceEntries)
      .values({ ...values, invoiceId, kind })
      .returning({ id: invoiceEntries.id })
      .get().id;
  },
  updateEntry(id: number, values: EntryValues, ex: Executor = db): number {
    return ex
      .update(invoiceEntries)
      .set({ ...values, updatedAt: sql`CURRENT_TIMESTAMP` })
      .where(eq(invoiceEntries.id, id))
      .run().changes;
  },
  deleteEntry(id: number, ex: Executor = db): number {
    return ex.delete(invoiceEntries).where(eq(invoiceEntries.id, id)).run().changes;
  },
  entriesOf(invoiceId: number, ex: Executor = db): InvoiceEntryRow[] {
    return ex.select().from(invoiceEntries).where(and(eq(invoiceEntries.invoiceId, invoiceId))).all();
  },
};
