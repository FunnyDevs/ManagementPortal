import { and, desc, asc, eq, gte, lt, notInArray, or, isNull, sql, type SQL } from 'drizzle-orm';
import {
  MOVEMENT_SOURCES,
  SYSTEM_CATEGORY_CODES,
  TRANSFER_CATEGORY_CODES,
  type Direction,
  type Movement,
} from '@sater/shared';
import { db, type Executor } from '../../db/client';
import { accounts, categories, clients, movements } from '../../db/schema';
import { signedSum, sumOf } from '../../core/sql';

export type MovementValues = Omit<typeof movements.$inferInsert, 'id' | 'createdAt' | 'updatedAt'>;

const columns = {
  id: movements.id,
  date: movements.date,
  accountId: movements.accountId,
  accountName: accounts.name,
  categoryId: movements.categoryId,
  categoryName: categories.name,
  categoryCode: categories.code,
  direction: movements.direction,
  amountCents: movements.amountCents,
  clientId: movements.clientId,
  clientName: clients.name,
  operation: movements.operation,
  details: movements.details,
  reason: movements.reason,
  beneficiary: movements.beneficiary,
  invoiceEntryId: movements.invoiceEntryId,
  debtPaymentId: movements.debtPaymentId,
  transferId: movements.transferId,
};

const baseQuery = (ex: Executor) =>
  ex
    .select(columns)
    .from(movements)
    .innerJoin(accounts, eq(movements.accountId, accounts.id))
    .innerJoin(categories, eq(movements.categoryId, categories.id))
    .leftJoin(clients, eq(movements.clientId, clients.id));

type Row = NonNullable<ReturnType<ReturnType<typeof baseQuery>['get']>>;

function toDto({ invoiceEntryId, debtPaymentId, transferId, ...rest }: Row): Movement {
  const source = invoiceEntryId
    ? rest.categoryCode === SYSTEM_CATEGORY_CODES.CLIENT_REFUND
      ? MOVEMENT_SOURCES.CLIENT_REFUND
      : MOVEMENT_SOURCES.INVOICE_PAYMENT
    : debtPaymentId
        ? MOVEMENT_SOURCES.DEBT_PAYMENT
        : transferId
          ? MOVEMENT_SOURCES.TRANSFER
          : MOVEMENT_SOURCES.MANUAL;
  const sourceId = invoiceEntryId ?? debtPaymentId ?? transferId ?? null;
  return { ...rest, accountName: rest.accountName ?? '', categoryName: rest.categoryName ?? '', source, sourceId };
}


/** Esclude i giroconti, che spostano denaro tra conti senza essere entrate o uscite reali. */
const notTransfer: SQL = or(isNull(categories.code), notInArray(categories.code, [...TRANSFER_CATEGORY_CODES]))!;

export const movementsRepository = {
  findById(id: number, ex: Executor = db): Movement | undefined {
    const row = baseQuery(ex).where(eq(movements.id, id)).get();
    return row ? toDto(row) : undefined;
  },

  listForAccountInRange(accountId: number, start: string, end: string, ex: Executor = db): Movement[] {
    return baseQuery(ex)
      .where(and(eq(movements.accountId, accountId), gte(movements.date, start), lt(movements.date, end)))
      .orderBy(asc(movements.date), asc(movements.id))
      .all()
      .map((r) => toDto(r));
  },

  recent(limit: number, ex: Executor = db): Movement[] {
    return baseQuery(ex)
      .orderBy(desc(movements.date), desc(movements.id))
      .limit(limit)
      .all()
      .map((r) => toDto(r));
  },

  /** Somma con segno dei movimenti di un conto con data precedente a `before`. */
  balanceBefore(accountId: number, before: string, ex: Executor = db): number {
    return (
      ex
        .select({ total: signedSum })
        .from(movements)
        .where(and(eq(movements.accountId, accountId), lt(movements.date, before)))
        .get()?.total ?? 0
    );
  },

  /** Totale entrate o uscite (giroconti esclusi) di tutti i conti in un intervallo di date. */
  totalInRange(direction: Direction, start: string, end: string, ex: Executor = db): number {
    return (
      ex
        .select({ total: sumOf(movements.amountCents) })
        .from(movements)
        .innerJoin(categories, eq(movements.categoryId, categories.id))
        .where(and(eq(movements.direction, direction), gte(movements.date, start), lt(movements.date, end), notTransfer))
        .get()?.total ?? 0
    );
  },

  insert(values: MovementValues, ex: Executor = db): number {
    return ex.insert(movements).values(values).returning({ id: movements.id }).get().id;
  },

  update(id: number, values: Partial<MovementValues>, ex: Executor = db): number {
    return ex
      .update(movements)
      .set({ ...values, updatedAt: sql`CURRENT_TIMESTAMP` })
      .where(eq(movements.id, id))
      .run().changes;
  },

  /** Aggiorna i movimenti generati da una specifica origine (es. un pagamento fattura). */
  updateWhere(where: SQL, values: Partial<MovementValues>, ex: Executor = db): number {
    return ex
      .update(movements)
      .set({ ...values, updatedAt: sql`CURRENT_TIMESTAMP` })
      .where(where)
      .run().changes;
  },

  delete(id: number, ex: Executor = db): number {
    return ex.delete(movements).where(eq(movements.id, id)).run().changes;
  },
};

