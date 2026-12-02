import { z } from 'zod';
import {
  ACCOUNT_TYPE_VALUES,
  ACCOUNT_TYPES,
  CATEGORY_SCOPE_VALUES,
  DIRECTION_VALUES,
  ERROR_CODES,
  LIMITS,
} from './constants';
import { isValidIban, isValidSwift, normalizeBankCode } from './bank';
import { ISO_DATE_REGEX, MONTH_REGEX } from './dates';
import { VAT } from './money';

/*
 * Schemi di validazione condivisi: l'API li usa per validare le richieste,
 * il frontend per validare i form prima dell'invio.
 * I messaggi custom sono codici (ERROR_CODES), tradotti lato client.
 */

const id = z.number().int().positive();
const requiredText = z.string().trim().min(1).max(LIMITS.SHORT_TEXT);
const optionalText = (max: number = LIMITS.SHORT_TEXT) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));
const isoDate = z.string().regex(ISO_DATE_REGEX);
const positiveCents = z.number().int().positive();
const nonNegativeCents = z.number().int().nonnegative();
const optionalEmail = optionalText().refine((v) => v === null || z.email().safeParse(v).success, {
  message: 'invalid_email',
});

/** Codici bancari: salvati senza spazi e in maiuscolo. */
const optionalBankCode = optionalText().transform((v) => (v ? normalizeBankCode(v) : null));

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

/* ---------- Aziende del consorzio ---------- */
export const companyInputSchema = z.object({
  name: requiredText,
  vatNumber: optionalText(),
  notes: optionalText(LIMITS.LONG_TEXT),
  active: z.boolean().default(true),
});
export type CompanyInput = z.input<typeof companyInputSchema>;

/* ---------- Conti (cassa / banca) ---------- */
export const accountInputSchema = z
  .object({
    name: requiredText,
    type: z.enum(ACCOUNT_TYPE_VALUES),
    companyId: id.nullish().transform((v) => v ?? null),
    iban: optionalBankCode.refine((v) => v === null || isValidIban(v), { message: ERROR_CODES.INVALID_IBAN }),
    swift: optionalBankCode.refine((v) => v === null || isValidSwift(v), { message: ERROR_CODES.INVALID_SWIFT }),
    uniqueCode: optionalBankCode,
    active: z.boolean().default(true),
  })
  .refine((a) => a.type !== ACCOUNT_TYPES.BANK || a.companyId !== null, {
    message: ERROR_CODES.BANK_REQUIRES_COMPANY,
    path: ['companyId'],
  });
export type AccountInput = z.input<typeof accountInputSchema>;

/* ---------- Categorie di movimento ---------- */
export const categoryInputSchema = z.object({
  name: requiredText,
  direction: z.enum(DIRECTION_VALUES),
  scope: z.enum(CATEGORY_SCOPE_VALUES),
  clientRequired: z.boolean().default(false),
  beneficiaryRequired: z.boolean().default(false),
  active: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});
export type CategoryInput = z.input<typeof categoryInputSchema>;

/* ---------- Clienti ---------- */
/** Cliente unico, con le aziende del consorzio che gli fatturano. */
export const clientInputSchema = z.object({
  name: requiredText,
  vatNumber: optionalText(),
  email: optionalEmail,
  contactName: optionalText(),
  phone: optionalText(),
  notes: optionalText(LIMITS.LONG_TEXT),
  companyIds: z.array(id).default([]),
});
export type ClientInput = z.input<typeof clientInputSchema>;

/* ---------- Fatture ---------- */
export const invoiceInputSchema = z.object({
  clientId: id,
  companyId: id,
  number: requiredText,
  date: isoDate,
  /** Totale IVA inclusa. */
  amountCents: positiveCents,
  vatRateBp: z.number().int().min(0).max(VAT.BASIS_POINTS_100).default(VAT.DEFAULT_RATE_BP),
  offer: optionalText(),
  signed: z.boolean().default(false),
  notes: optionalText(LIMITS.LONG_TEXT),
});
export type InvoiceInput = z.input<typeof invoiceInputSchema>;

/** Pagamenti fattura, rimborsi ("restituiti") e pagamenti debito condividono la stessa forma. */
export const accountEntryInputSchema = z.object({
  date: isoDate,
  amountCents: positiveCents,
  accountId: id,
  notes: optionalText(LIMITS.LONG_TEXT),
});
export type AccountEntryInput = z.input<typeof accountEntryInputSchema>;

/* ---------- Movimenti contabili manuali ---------- */
export const movementInputSchema = z.object({
  date: isoDate,
  accountId: id,
  categoryId: id,
  amountCents: positiveCents,
  clientId: id.nullish().transform((v) => v ?? null),
  operation: optionalText(),
  details: optionalText(),
  reason: optionalText(),
  beneficiary: optionalText(),
});
export type MovementInput = z.input<typeof movementInputSchema>;

/* ---------- Giroconti e prelievi ---------- */
export const transferInputSchema = z
  .object({
    date: isoDate,
    fromAccountId: id,
    toAccountId: id,
    amountCents: positiveCents,
    notes: optionalText(LIMITS.LONG_TEXT),
  })
  .refine((t) => t.fromAccountId !== t.toAccountId, {
    message: ERROR_CODES.SAME_ACCOUNT,
    path: ['toAccountId'],
  });
export type TransferInput = z.input<typeof transferInputSchema>;

/* ---------- Debiti ---------- */
export const debtInputSchema = z.object({
  date: isoDate,
  creditor: requiredText,
  invoiceRef: optionalText(),
  invoiceTotalCents: nonNegativeCents.nullish().transform((v) => v ?? null),
  debtCents: nonNegativeCents,
  /** Importo concordato: quanto si è pattuito di pagare al posto del debito pieno. */
  agreedCents: nonNegativeCents.nullish().transform((v) => v ?? null),
  notes: optionalText(LIMITS.LONG_TEXT),
});
export type DebtInput = z.input<typeof debtInputSchema>;

/* ---------- Query ---------- */
export const ledgerQuerySchema = z.object({
  accountId: z.coerce.number().int().positive(),
  month: z.string().regex(MONTH_REGEX),
});

export const monthQuerySchema = z.object({
  month: z.string().regex(MONTH_REGEX).optional(),
});
