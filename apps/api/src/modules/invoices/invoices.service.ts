import {
  ERROR_CODES,
  INVOICE_ENTRY_KINDS,
  SYSTEM_CATEGORY_CODES,
  type Invoice,
  type InvoiceEntryKind,
  type accountEntryInputSchema,
  type invoiceInputSchema,
} from '@sater/shared';
import type { z } from 'zod';
import { db, type Executor } from '../../db/client';
import { notFound, ruleError } from '../../core/errors';
import { clientsRepository } from '../clients/clients.repository';
import { insertGeneratedMovement, requireAccount, updateGeneratedMovements } from '../movements/movements.service';
import { invoicesRepository as repo } from './invoices.repository';

type InvoiceInput = z.output<typeof invoiceInputSchema>;
type EntryInput = z.output<typeof accountEntryInputSchema>;

const CATEGORY_BY_KIND = {
  [INVOICE_ENTRY_KINDS.PAYMENT]: SYSTEM_CATEGORY_CODES.INVOICE_PAYMENT,
  [INVOICE_ENTRY_KINDS.REFUND]: SYSTEM_CATEGORY_CODES.CLIENT_REFUND,
} as const;

/** La fattura deve essere emessa da un'azienda del consorzio collegata al cliente. */
function assertValidParties(input: InvoiceInput): void {
  if (!clientsRepository.findById(input.clientId)) {
    throw ruleError(ERROR_CODES.NOT_FOUND, 'clientId');
  }
  if (!clientsRepository.isLinked(input.clientId, input.companyId)) {
    throw ruleError(ERROR_CODES.COMPANY_NOT_LINKED, 'companyId');
  }
}

/** Dati della fattura riportati sui movimenti generati dalle sue voci. */
function movementContext(invoice: Invoice) {
  return { clientId: invoice.clientId, operation: invoice.companyName, details: invoice.number };
}

function getInvoice(id: number, ex?: Executor): Invoice {
  const invoice = repo.findById(id, ex);
  if (!invoice) throw notFound();
  return invoice;
}

export const invoicesService = {
  get: (id: number) => getInvoice(id),

  create(input: InvoiceInput): Invoice {
    assertValidParties(input);
    return getInvoice(repo.insert(input));
  },

  update(id: number, input: InvoiceInput): Invoice {
    getInvoice(id);
    assertValidParties(input);
    db.transaction((tx) => {
      repo.update(id, input, tx);
      const context = movementContext(getInvoice(id, tx));
      for (const entry of repo.entriesOf(id, tx)) {
        updateGeneratedMovements(tx, 'invoiceEntryId', entry.id, context);
      }
    });
    return getInvoice(id);
  },

  /** Elimina la fattura con incassi, restituzioni e relativi movimenti (a cascata). */
  remove(id: number): void {
    if (repo.delete(id) === 0) throw notFound();
  },

  /** Registra un incasso o una restituzione e il movimento contabile collegato. */
  addEntry(invoiceId: number, kind: InvoiceEntryKind, input: EntryInput): Invoice {
    const invoice = getInvoice(invoiceId);
    requireAccount(input.accountId);
    db.transaction((tx) => {
      const entryId = repo.insertEntry(invoiceId, kind, input, tx);
      insertGeneratedMovement(tx, {
        ...movementContext(invoice),
        categoryCode: CATEGORY_BY_KIND[kind],
        date: input.date,
        accountId: input.accountId,
        amountCents: input.amountCents,
        reason: input.notes,
        source: { invoiceEntryId: entryId },
      });
    });
    return getInvoice(invoiceId);
  },

  updateEntry(entryId: number, input: EntryInput): Invoice {
    const entry = repo.findEntry(entryId);
    if (!entry) throw notFound();
    requireAccount(input.accountId);
    db.transaction((tx) => {
      repo.updateEntry(entryId, input, tx);
      updateGeneratedMovements(tx, 'invoiceEntryId', entryId, {
        date: input.date,
        accountId: input.accountId,
        amountCents: input.amountCents,
        reason: input.notes,
      });
    });
    return getInvoice(entry.invoiceId);
  },

  removeEntry(entryId: number): void {
    if (repo.deleteEntry(entryId) === 0) throw notFound();
  },
};
