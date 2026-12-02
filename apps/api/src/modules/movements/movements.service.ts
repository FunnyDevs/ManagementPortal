import {
  ACCOUNT_TYPES,
  CATEGORY_SCOPES,
  DIRECTIONS,
  ERROR_CODES,
  MOVEMENT_SOURCES,
  monthRange,
  type Account,
  type Category,
  type Ledger,
  type Movement,
  type SystemCategoryCode,
  type movementInputSchema,
} from '@sater/shared';
import { eq } from 'drizzle-orm';
import type { z } from 'zod';
import { movements } from '../../db/schema';
import type { Executor } from '../../db/client';
import { notFound, ruleError, ruleViolation } from '../../core/errors';
import { accountsRepository } from '../accounts/accounts.repository';
import { categoriesRepository } from '../categories/categories.repository';
import { systemCategory } from '../categories/categories.service';
import { movementsRepository as repo, type MovementValues } from './movements.repository';

type ManualInput = z.output<typeof movementInputSchema>;

/** Verifica che il conto esista; errore sul campo `field` altrimenti. */
export function requireAccount(id: number, ex?: Executor, field = 'accountId'): Account {
  const account = accountsRepository.findById(id, ex);
  if (!account) throw ruleError(ERROR_CODES.NOT_FOUND, field);
  return account;
}

function scopeMatches(category: Category, account: Account): boolean {
  if (category.scope === CATEGORY_SCOPES.ANY) return true;
  return (category.scope === CATEGORY_SCOPES.CASH) === (account.type === ACCOUNT_TYPES.CASH);
}

/** Applica le regole di una categoria manuale e restituisce i valori da salvare. */
function toManualValues(input: ManualInput): MovementValues {
  const account = requireAccount(input.accountId);
  const category = categoriesRepository.findById(input.categoryId);
  if (!category) throw ruleError(ERROR_CODES.NOT_FOUND, 'categoryId');
  if (category.code) throw ruleError(ERROR_CODES.SYSTEM_CATEGORY, 'categoryId');
  if (!scopeMatches(category, account)) throw ruleError(ERROR_CODES.CATEGORY_SCOPE_MISMATCH, 'categoryId');
  if (category.clientRequired && !input.clientId) throw ruleError(ERROR_CODES.CLIENT_REQUIRED, 'clientId');
  if (category.beneficiaryRequired && !input.beneficiary) {
    throw ruleError(ERROR_CODES.BENEFICIARY_REQUIRED, 'beneficiary');
  }
  return { ...input, direction: category.direction };
}

function getManual(id: number): Movement {
  const movement = repo.findById(id);
  if (!movement) throw notFound();
  if (movement.source !== MOVEMENT_SOURCES.MANUAL) throw ruleViolation(ERROR_CODES.GENERATED_MOVEMENT);
  return movement;
}

export const movementsService = {
  get(id: number): Movement {
    const movement = repo.findById(id);
    if (!movement) throw notFound();
    return movement;
  },

  create(input: ManualInput): Movement {
    return this.get(repo.insert(toManualValues(input)));
  },

  update(id: number, input: ManualInput): Movement {
    getManual(id);
    repo.update(id, toManualValues(input));
    return this.get(id);
  },

  remove(id: number): void {
    getManual(id);
    repo.delete(id);
  },

  /** Registro mensile di un conto con riporto, totali e saldo progressivo. */
  ledger(accountId: number, month: string): Ledger {
    const account = accountsRepository.findById(accountId);
    if (!account) throw notFound();
    const { start, end } = monthRange(month);
    const openingCents = repo.balanceBefore(accountId, start);
    let running = openingCents;
    let inCents = 0;
    let outCents = 0;
    const rows = repo.listForAccountInRange(accountId, start, end).map((movement) => {
      if (movement.direction === DIRECTIONS.IN) {
        inCents += movement.amountCents;
        running += movement.amountCents;
      } else {
        outCents += movement.amountCents;
        running -= movement.amountCents;
      }
      return { ...movement, balanceCents: running };
    });
    return { account, month, openingCents, inCents, outCents, closingCents: running, rows };
  },
};

/** Dati di un movimento generato automaticamente da un'altra operazione. */
export interface GeneratedMovement {
  categoryCode: SystemCategoryCode;
  date: string;
  accountId: number;
  amountCents: number;
  clientId?: number | null;
  operation?: string | null;
  details?: string | null;
  reason?: string | null;
  beneficiary?: string | null;
  source: Pick<MovementValues, 'invoiceEntryId' | 'debtPaymentId' | 'transferId'>;
}

/** Crea i movimenti generati da pagamenti, rimborsi, debiti e giroconti (dentro una transazione). */
export function insertGeneratedMovement(tx: Executor, movement: GeneratedMovement): number {
  requireAccount(movement.accountId, tx);
  const category = systemCategory(movement.categoryCode, tx);
  const { categoryCode: _code, source, ...values } = movement;
  return repo.insert({ ...values, ...source, categoryId: category.id, direction: category.direction }, tx);
}


type GeneratedSourceKey = 'invoiceEntryId' | 'debtPaymentId';

/** Riallinea i movimenti generati da un'origine quando l'origine viene modificata. */
export function updateGeneratedMovements(
  tx: Executor,
  sourceKey: GeneratedSourceKey,
  sourceId: number,
  values: Partial<Pick<MovementValues, 'date' | 'accountId' | 'amountCents' | 'clientId' | 'operation' | 'details' | 'reason' | 'beneficiary'>>,
): void {
  if (values.accountId !== undefined) requireAccount(values.accountId, tx);
  repo.updateWhere(eq(movements[sourceKey], sourceId), values, tx);
}
