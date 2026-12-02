import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import {
  DEBT_STATUSES,
  type AccountEntry,
  type Debt,
  type DebtStatus,
  type accountEntryInputSchema,
  type debtInputSchema,
} from '@sater/shared';
import type { z } from 'zod';
import { db, type Executor } from '../../db/client';
import { accounts, debtPayments, debts } from '../../db/schema';

type DebtValues = z.output<typeof debtInputSchema>;
type EntryValues = z.output<typeof accountEntryInputSchema>;
export type DebtPaymentRow = typeof debtPayments.$inferSelect;

/** Il residuo si calcola sull'importo concordato, se presente, altrimenti sul debito. */
function amountOwed(debt: Pick<Debt, 'debtCents' | 'agreedCents'>): number {
  return debt.agreedCents ?? debt.debtCents;
}

function statusOf(owedCents: number, paidCents: number): DebtStatus {
  if (paidCents >= owedCents) return DEBT_STATUSES.PAID;
  return paidCents > 0 ? DEBT_STATUSES.PARTIAL : DEBT_STATUSES.OPEN;
}

const columns = {
  id: debts.id,
  date: debts.date,
  creditor: debts.creditor,
  invoiceRef: debts.invoiceRef,
  invoiceTotalCents: debts.invoiceTotalCents,
  debtCents: debts.debtCents,
  agreedCents: debts.agreedCents,
  notes: debts.notes,
};

export const debtsRepository = {
  list(ex: Executor = db, id?: number): Debt[] {
    const rows = ex
      .select(columns)
      .from(debts)
      .where(id === undefined ? undefined : eq(debts.id, id))
      .orderBy(desc(debts.date), desc(debts.id))
      .all();
    if (rows.length === 0) return [];
    const payments = ex
      .select({
        id: debtPayments.id,
        debtId: debtPayments.debtId,
        date: debtPayments.date,
        amountCents: debtPayments.amountCents,
        accountId: debtPayments.accountId,
        accountName: accounts.name,
        notes: debtPayments.notes,
      })
      .from(debtPayments)
      .innerJoin(accounts, eq(debtPayments.accountId, accounts.id))
      .where(
        inArray(
          debtPayments.debtId,
          rows.map((r) => r.id),
        ),
      )
      .orderBy(asc(debtPayments.date), asc(debtPayments.id))
      .all();
    return rows.map((row) => {
      const own: AccountEntry[] = payments.filter((p) => p.debtId === row.id).map(({ debtId: _d, ...p }) => p);
      const paidCents = own.reduce((t, p) => t + p.amountCents, 0);
      const owed = amountOwed(row);
      return {
        ...row,
        payments: own,
        paidCents,
        dueCents: Math.max(0, owed - paidCents),
        status: statusOf(owed, paidCents),
      };
    });
  },

  findById(id: number, ex: Executor = db): Debt | undefined {
    return this.list(ex, id)[0];
  },
  insert(values: DebtValues, ex: Executor = db): number {
    return ex.insert(debts).values(values).returning({ id: debts.id }).get().id;
  },
  update(id: number, values: DebtValues, ex: Executor = db): number {
    return ex
      .update(debts)
      .set({ ...values, updatedAt: sql`CURRENT_TIMESTAMP` })
      .where(eq(debts.id, id))
      .run().changes;
  },
  delete(id: number, ex: Executor = db): number {
    return ex.delete(debts).where(eq(debts.id, id)).run().changes;
  },

  /* ----- pagamenti e acconti ----- */
  findPayment(id: number, ex: Executor = db): DebtPaymentRow | undefined {
    return ex.select().from(debtPayments).where(eq(debtPayments.id, id)).get();
  },
  paymentsOf(debtId: number, ex: Executor = db): DebtPaymentRow[] {
    return ex.select().from(debtPayments).where(eq(debtPayments.debtId, debtId)).all();
  },
  insertPayment(debtId: number, values: EntryValues, ex: Executor = db): number {
    return ex
      .insert(debtPayments)
      .values({ ...values, debtId })
      .returning({ id: debtPayments.id })
      .get().id;
  },
  updatePayment(id: number, values: EntryValues, ex: Executor = db): number {
    return ex
      .update(debtPayments)
      .set({ ...values, updatedAt: sql`CURRENT_TIMESTAMP` })
      .where(eq(debtPayments.id, id))
      .run().changes;
  },
  deletePayment(id: number, ex: Executor = db): number {
    return ex.delete(debtPayments).where(eq(debtPayments.id, id)).run().changes;
  },
};
