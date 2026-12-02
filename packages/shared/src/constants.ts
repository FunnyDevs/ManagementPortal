/**
 * Costanti di dominio condivise tra API e frontend.
 * Nessuna di queste stringhe è mostrata all'utente: le etichette vivono nei file di traduzione.
 */

export const ACCOUNT_TYPES = {
  CASH: 'cash',
  BANK: 'bank',
} as const;
export type AccountType = (typeof ACCOUNT_TYPES)[keyof typeof ACCOUNT_TYPES];
export const ACCOUNT_TYPE_VALUES = Object.values(ACCOUNT_TYPES) as [AccountType, ...AccountType[]];

export const DIRECTIONS = {
  IN: 'in',
  OUT: 'out',
} as const;
export type Direction = (typeof DIRECTIONS)[keyof typeof DIRECTIONS];
export const DIRECTION_VALUES = Object.values(DIRECTIONS) as [Direction, ...Direction[]];

/** Su quali tipi di conto una categoria di movimento è utilizzabile. */
export const CATEGORY_SCOPES = {
  ANY: 'any',
  CASH: 'cash',
  BANK: 'bank',
} as const;
export type CategoryScope = (typeof CATEGORY_SCOPES)[keyof typeof CATEGORY_SCOPES];
export const CATEGORY_SCOPE_VALUES = Object.values(CATEGORY_SCOPES) as [CategoryScope, ...CategoryScope[]];

/**
 * Categorie "di sistema": i movimenti con queste categorie sono generati automaticamente
 * da altre operazioni (pagamento fattura, rimborso, pagamento debito, giroconto)
 * e non possono essere creati o modificati a mano dal registro.
 */
export const SYSTEM_CATEGORY_CODES = {
  INVOICE_PAYMENT: 'invoice_payment',
  CLIENT_REFUND: 'client_refund',
  DEBT_PAYMENT: 'debt_payment',
  TRANSFER_IN: 'transfer_in',
  TRANSFER_OUT: 'transfer_out',
} as const;
export type SystemCategoryCode = (typeof SYSTEM_CATEGORY_CODES)[keyof typeof SYSTEM_CATEGORY_CODES];

export const TRANSFER_CATEGORY_CODES: readonly SystemCategoryCode[] = [
  SYSTEM_CATEGORY_CODES.TRANSFER_IN,
  SYSTEM_CATEGORY_CODES.TRANSFER_OUT,
];

/** Origine di un movimento contabile. */
export const MOVEMENT_SOURCES = {
  MANUAL: 'manual',
  INVOICE_PAYMENT: 'invoice_payment',
  CLIENT_REFUND: 'client_refund',
  DEBT_PAYMENT: 'debt_payment',
  TRANSFER: 'transfer',
} as const;
export type MovementSource = (typeof MOVEMENT_SOURCES)[keyof typeof MOVEMENT_SOURCES];

/** Voci di una fattura: incasso dal cliente o somma restituita al cliente ("restituiti"). */
export const INVOICE_ENTRY_KINDS = {
  PAYMENT: 'payment',
  REFUND: 'refund',
} as const;
export type InvoiceEntryKind = (typeof INVOICE_ENTRY_KINDS)[keyof typeof INVOICE_ENTRY_KINDS];
export const INVOICE_ENTRY_KIND_VALUES = Object.values(INVOICE_ENTRY_KINDS) as [InvoiceEntryKind, ...InvoiceEntryKind[]];

export const INVOICE_STATUSES = {
  OPEN: 'open',
  PARTIAL: 'partial',
  PAID: 'paid',
} as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[keyof typeof INVOICE_STATUSES];

export const DEBT_STATUSES = {
  OPEN: 'open',
  PARTIAL: 'partial',
  PAID: 'paid',
} as const;
export type DebtStatus = (typeof DEBT_STATUSES)[keyof typeof DEBT_STATUSES];

/** Codici d'errore restituiti dall'API; il frontend li traduce. */
export const ERROR_CODES = {
  VALIDATION: 'validation_error',
  NOT_FOUND: 'not_found',
  IN_USE: 'in_use',
  DUPLICATE: 'duplicate',
  BANK_REQUIRES_COMPANY: 'bank_requires_company',
  COMPANY_NOT_LINKED: 'company_not_linked',
  CLIENT_REQUIRED: 'client_required',
  BENEFICIARY_REQUIRED: 'beneficiary_required',
  CATEGORY_SCOPE_MISMATCH: 'category_scope_mismatch',
  SYSTEM_CATEGORY: 'system_category',
  GENERATED_MOVEMENT: 'generated_movement',
  SAME_ACCOUNT: 'same_account',
  INVALID_IBAN: 'invalid_iban',
  INVALID_SWIFT: 'invalid_swift',
  INTERNAL: 'internal_error',
} as const;
export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export const API_PREFIX = '/api';

export const API_ROUTES = {
  health: '/health',
  companies: '/companies',
  accounts: '/accounts',
  categories: '/categories',
  clients: '/clients',
  invoices: '/invoices',
  invoiceEntries: '/invoice-entries',
  movements: '/movements',
  transfers: '/transfers',
  ledger: '/ledger',
  debts: '/debts',
  debtPayments: '/debt-payments',
  dashboard: '/dashboard',
} as const;

/** Sotto-risorse REST (es. /invoices/:id/payments). */
export const API_SUBROUTES = {
  payments: 'payments',
  refunds: 'refunds',
} as const;
export type InvoiceEntrySubroute = typeof API_SUBROUTES.payments | typeof API_SUBROUTES.refunds;

export const LIMITS = {
  SHORT_TEXT: 200,
  LONG_TEXT: 2000,
  RECENT_MOVEMENTS: 8,
} as const;
