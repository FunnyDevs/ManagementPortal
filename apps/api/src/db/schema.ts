import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import {
  ACCOUNT_TYPE_VALUES,
  CATEGORY_SCOPE_VALUES,
  DIRECTION_VALUES,
  INVOICE_ENTRY_KIND_VALUES,
  VAT,
} from '@sater/shared';

/*
 * Modello dati.
 * - Importi in centesimi (integer), date ISO "YYYY-MM-DD" (text).
 * - Le chiavi esterne usano RESTRICT dove una cancellazione romperebbe la contabilità,
 *   CASCADE dove il figlio non ha senso senza il padre.
 */

const id = () => integer('id').primaryKey({ autoIncrement: true });
const timestamps = {
  createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
  updatedAt: text('updated_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
};

/** Aziende del consorzio. */
export const companies = sqliteTable('companies', {
  id: id(),
  name: text('name').notNull().unique(),
  vatNumber: text('vat_number'),
  notes: text('notes'),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  ...timestamps,
});

/**
 * Conti: cassa (anche più di una) o conti bancari legati a un'azienda del consorzio.
 * Il saldo è sempre calcolato dai movimenti registrati.
 */
export const accounts = sqliteTable(
  'accounts',
  {
    id: id(),
    name: text('name').notNull(),
    type: text('type', { enum: ACCOUNT_TYPE_VALUES }).notNull(),
    companyId: integer('company_id').references(() => companies.id, { onDelete: 'restrict' }),
    /** Dati bancari (solo per i conti di tipo banca). */
    iban: text('iban'),
    swift: text('swift'),
    uniqueCode: text('unique_code'),
    active: integer('active', { mode: 'boolean' }).notNull().default(true),
    ...timestamps,
  },
  (t) => [index('accounts_company_idx').on(t.companyId)],
);

/** Categorie dei movimenti (le colonne "E …" / "U …" del foglio contabilità). */
export const categories = sqliteTable('categories', {
  id: id(),
  /** Valorizzato solo per le categorie di sistema (movimenti generati automaticamente). */
  code: text('code').unique(),
  name: text('name').notNull(),
  direction: text('direction', { enum: DIRECTION_VALUES }).notNull(),
  scope: text('scope', { enum: CATEGORY_SCOPE_VALUES }).notNull(),
  clientRequired: integer('client_required', { mode: 'boolean' }).notNull().default(false),
  beneficiaryRequired: integer('beneficiary_required', { mode: 'boolean' }).notNull().default(false),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  ...timestamps,
});

/** Clienti (ognuno è un'unica anagrafica). */
export const clients = sqliteTable('clients', {
  id: id(),
  name: text('name').notNull(),
  vatNumber: text('vat_number'),
  email: text('email'),
  contactName: text('contact_name'),
  phone: text('phone'),
  notes: text('notes'),
  ...timestamps,
});

/** Associazione molti-a-molti: cliente ↔ aziende del consorzio che gli fatturano. */
export const clientCompanyLinks = sqliteTable(
  'client_company_links',
  {
    clientId: integer('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    companyId: integer('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'restrict' }),
  },
  (t) => [primaryKey({ columns: [t.clientId, t.companyId] })],
);

/** Fatture emesse da un'azienda del consorzio (`company_id`) verso un cliente. */
export const invoices = sqliteTable(
  'invoices',
  {
    id: id(),
    clientId: integer('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'restrict' }),
    companyId: integer('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'restrict' }),
    number: text('number').notNull(),
    date: text('date').notNull(),
    /** Totale IVA inclusa. */
    amountCents: integer('amount_cents').notNull(),
    /** Aliquota IVA in punti base (2200 = 22%). */
    vatRateBp: integer('vat_rate_bp').notNull().default(VAT.DEFAULT_RATE_BP),
    offer: text('offer'),
    signed: integer('signed', { mode: 'boolean' }).notNull().default(false),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [index('invoices_client_idx').on(t.clientId), index('invoices_date_idx').on(t.date)],
);

/**
 * Voci di una fattura su un conto: incassi (entrate) e somme restituite al cliente (uscite).
 * Ogni voce genera il relativo movimento in contabilità.
 */
export const invoiceEntries = sqliteTable(
  'invoice_entries',
  {
    id: id(),
    invoiceId: integer('invoice_id')
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: INVOICE_ENTRY_KIND_VALUES }).notNull(),
    date: text('date').notNull(),
    amountCents: integer('amount_cents').notNull(),
    accountId: integer('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'restrict' }),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [index('invoice_entries_invoice_idx').on(t.invoiceId, t.kind)],
);

/** Giroconti tra conti e prelievi banca → cassa: generano due movimenti collegati. */
export const transfers = sqliteTable('transfers', {
  id: id(),
  date: text('date').notNull(),
  fromAccountId: integer('from_account_id')
    .notNull()
    .references(() => accounts.id, { onDelete: 'restrict' }),
  toAccountId: integer('to_account_id')
    .notNull()
    .references(() => accounts.id, { onDelete: 'restrict' }),
  amountCents: integer('amount_cents').notNull(),
  notes: text('notes'),
  ...timestamps,
});

/** Debiti, gestiti separatamente dalla contabilità. */
export const debts = sqliteTable(
  'debts',
  {
    id: id(),
    date: text('date').notNull(),
    creditor: text('creditor').notNull(),
    invoiceRef: text('invoice_ref'),
    invoiceTotalCents: integer('invoice_total_cents'),
    debtCents: integer('debt_cents').notNull(),
    /** Importo concordato (ex "creditore 2"): se presente sostituisce il debito per il calcolo del residuo. */
    agreedCents: integer('agreed_cents'),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [index('debts_date_idx').on(t.date)],
);

/** Pagamenti e acconti di un debito: ognuno genera un'uscita nel mese del pagamento. */
export const debtPayments = sqliteTable(
  'debt_payments',
  {
    id: id(),
    debtId: integer('debt_id')
      .notNull()
      .references(() => debts.id, { onDelete: 'cascade' }),
    date: text('date').notNull(),
    amountCents: integer('amount_cents').notNull(),
    accountId: integer('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'restrict' }),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [index('debt_payments_debt_idx').on(t.debtId)],
);

/**
 * Registro contabile unico: ogni riga è un movimento su un conto.
 * La direzione è copiata dalla categoria al momento della registrazione,
 * così modifiche successive alla categoria non alterano i saldi storici.
 * Le colonne *_id di origine collegano i movimenti generati automaticamente.
 */
export const movements = sqliteTable(
  'movements',
  {
    id: id(),
    date: text('date').notNull(),
    accountId: integer('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'restrict' }),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    direction: text('direction', { enum: DIRECTION_VALUES }).notNull(),
    amountCents: integer('amount_cents').notNull(),
    clientId: integer('client_id').references(() => clients.id, { onDelete: 'restrict' }),
    operation: text('operation'),
    details: text('details'),
    reason: text('reason'),
    beneficiary: text('beneficiary'),
    invoiceEntryId: integer('invoice_entry_id').references(() => invoiceEntries.id, { onDelete: 'cascade' }),
    debtPaymentId: integer('debt_payment_id').references(() => debtPayments.id, { onDelete: 'cascade' }),
    transferId: integer('transfer_id').references(() => transfers.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (t) => [
    index('movements_account_date_idx').on(t.accountId, t.date),
    index('movements_client_idx').on(t.clientId),
    uniqueIndex('movements_invoice_entry_uq').on(t.invoiceEntryId),
    uniqueIndex('movements_debt_payment_uq').on(t.debtPaymentId),
  ],
);
