import type {
  AccountType,
  CategoryScope,
  DebtStatus,
  Direction,
  ErrorCode,
  InvoiceStatus,
  MovementSource,
} from './constants';

/** DTO restituiti dall'API. Importi in centesimi, date ISO. */

export interface Company {
  id: number;
  name: string;
  vatNumber: string | null;
  notes: string | null;
  active: boolean;
}

export interface Account {
  id: number;
  name: string;
  type: AccountType;
  companyId: number | null;
  companyName: string | null;
  iban: string | null;
  swift: string | null;
  uniqueCode: string | null;
  active: boolean;
}

export interface AccountWithBalance extends Account {
  balanceCents: number;
}

export interface Category {
  id: number;
  code: string | null;
  name: string;
  direction: Direction;
  scope: CategoryScope;
  clientRequired: boolean;
  beneficiaryRequired: boolean;
  active: boolean;
  sortOrder: number;
}

export interface Client {
  id: number;
  name: string;
  vatNumber: string | null;
  email: string | null;
  contactName: string | null;
  phone: string | null;
  notes: string | null;
  /** Aziende del consorzio che fatturano al cliente. */
  companyIds: number[];
}

export interface ClientSummary extends Client {
  companyNames: string[];
  invoicedCents: number;
  dueCents: number;
}

export interface AccountEntry {
  id: number;
  date: string;
  amountCents: number;
  accountId: number;
  accountName: string;
  notes: string | null;
}

export interface Invoice {
  id: number;
  clientId: number;
  clientName: string;
  companyId: number;
  companyName: string;
  number: string;
  date: string;
  /** Totale IVA inclusa. */
  amountCents: number;
  /** Aliquota IVA in punti base (2200 = 22%). */
  vatRateBp: number;
  /** Imponibile (totale senza IVA). */
  netCents: number;
  offer: string | null;
  signed: boolean;
  notes: string | null;
  payments: AccountEntry[];
  refunds: AccountEntry[];
  paidCents: number;
  refundedCents: number;
  dueCents: number;
  status: InvoiceStatus;
}

export interface ClientDetail extends Client {
  invoices: Invoice[];
  totals: {
    invoicedCents: number;
    invoicedNetCents: number;
    vatCents: number;
    paidCents: number;
    dueCents: number;
    refundedCents: number;
  };
}

export interface Movement {
  id: number;
  date: string;
  accountId: number;
  accountName: string;
  categoryId: number;
  categoryName: string;
  categoryCode: string | null;
  direction: Direction;
  amountCents: number;
  clientId: number | null;
  clientName: string | null;
  operation: string | null;
  details: string | null;
  reason: string | null;
  beneficiary: string | null;
  source: MovementSource;
  /** Id dell'elemento che ha generato il movimento (voce fattura, pagamento debito, giroconto). */
  sourceId: number | null;
}

export interface LedgerRow extends Movement {
  balanceCents: number;
}

export interface Ledger {
  account: Account;
  month: string;
  openingCents: number;
  inCents: number;
  outCents: number;
  closingCents: number;
  rows: LedgerRow[];
}

export interface Transfer {
  id: number;
  date: string;
  fromAccountId: number;
  toAccountId: number;
  amountCents: number;
  notes: string | null;
}

export interface Debt {
  id: number;
  date: string;
  creditor: string;
  invoiceRef: string | null;
  invoiceTotalCents: number | null;
  debtCents: number;
  agreedCents: number | null;
  notes: string | null;
  payments: AccountEntry[];
  paidCents: number;
  dueCents: number;
  status: DebtStatus;
}

export interface Dashboard {
  month: string;
  totalBalanceCents: number;
  accounts: AccountWithBalance[];
  monthInCents: number;
  monthOutCents: number;
  receivables: { totalCents: number; invoices: Array<Pick<Invoice, 'id' | 'number' | 'date' | 'dueCents' | 'clientId' | 'clientName'>> };
  debts: { totalCents: number; count: number };
  recentMovements: Movement[];
}

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    details?: Array<{ path: string; code: string; message?: string }>;
  };
}
