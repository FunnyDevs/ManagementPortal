import {
  SYSTEM_CATEGORY_CODES,
  type Debt,
  type accountEntryInputSchema,
  type debtInputSchema,
} from '@sater/shared';
import type { z } from 'zod';
import { db, type Executor } from '../../db/client';
import { notFound } from '../../core/errors';
import { insertGeneratedMovement, requireAccount, updateGeneratedMovements } from '../movements/movements.service';
import { debtsRepository as repo } from './debts.repository';

type DebtInput = z.output<typeof debtInputSchema>;
type PaymentInput = z.output<typeof accountEntryInputSchema>;

function getDebt(id: number, ex?: Executor): Debt {
  const debt = repo.findById(id, ex);
  if (!debt) throw notFound();
  return debt;
}

/** Dati del debito riportati sull'uscita in contabilità. */
const movementContext = (debt: Pick<Debt, 'creditor' | 'invoiceRef'>) => ({
  beneficiary: debt.creditor,
  operation: debt.creditor,
  details: debt.invoiceRef,
});

export const debtsService = {
  list: (): Debt[] => repo.list(),
  get: (id: number) => getDebt(id),

  create(input: DebtInput): Debt {
    return getDebt(repo.insert(input));
  },

  update(id: number, input: DebtInput): Debt {
    getDebt(id);
    db.transaction((tx) => {
      repo.update(id, input, tx);
      for (const payment of repo.paymentsOf(id, tx)) {
        updateGeneratedMovements(tx, 'debtPaymentId', payment.id, movementContext(input));
      }
    });
    return getDebt(id);
  },

  /** Elimina il debito con pagamenti e relative uscite (a cascata). */
  remove(id: number): void {
    if (repo.delete(id) === 0) throw notFound();
  },

  /** Un pagamento (o acconto) genera un'uscita nella contabilità del mese della data di pagamento. */
  addPayment(debtId: number, input: PaymentInput): Debt {
    const debt = getDebt(debtId);
    requireAccount(input.accountId);
    db.transaction((tx) => {
      const paymentId = repo.insertPayment(debtId, input, tx);
      insertGeneratedMovement(tx, {
        ...movementContext(debt),
        categoryCode: SYSTEM_CATEGORY_CODES.DEBT_PAYMENT,
        date: input.date,
        accountId: input.accountId,
        amountCents: input.amountCents,
        reason: input.notes,
        source: { debtPaymentId: paymentId },
      });
    });
    return getDebt(debtId);
  },

  updatePayment(paymentId: number, input: PaymentInput): Debt {
    const payment = repo.findPayment(paymentId);
    if (!payment) throw notFound();
    requireAccount(input.accountId);
    db.transaction((tx) => {
      repo.updatePayment(paymentId, input, tx);
      updateGeneratedMovements(tx, 'debtPaymentId', paymentId, {
        date: input.date,
        accountId: input.accountId,
        amountCents: input.amountCents,
        reason: input.notes,
      });
    });
    return getDebt(payment.debtId);
  },

  removePayment(paymentId: number): void {
    if (repo.deletePayment(paymentId) === 0) throw notFound();
  },
};
