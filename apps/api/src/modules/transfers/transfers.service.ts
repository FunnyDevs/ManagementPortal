import { desc, eq } from 'drizzle-orm';
import { SYSTEM_CATEGORY_CODES, type Transfer, type transferInputSchema } from '@sater/shared';
import type { z } from 'zod';
import { db } from '../../db/client';
import { transfers } from '../../db/schema';
import { notFound } from '../../core/errors';
import { insertGeneratedMovement, requireAccount } from '../movements/movements.service';

type Input = z.output<typeof transferInputSchema>;

const columns = {
  id: transfers.id,
  date: transfers.date,
  fromAccountId: transfers.fromAccountId,
  toAccountId: transfers.toAccountId,
  amountCents: transfers.amountCents,
  notes: transfers.notes,
};

/** Giroconti e prelievi: un'uscita sul conto di partenza e un'entrata su quello di arrivo, in un'unica transazione. */
export const transfersService = {
  list(): Transfer[] {
    return db.select(columns).from(transfers).orderBy(desc(transfers.date), desc(transfers.id)).all();
  },

  get(id: number): Transfer {
    const transfer = db.select(columns).from(transfers).where(eq(transfers.id, id)).get();
    if (!transfer) throw notFound();
    return transfer;
  },

  create(input: Input): Transfer {
    requireAccount(input.fromAccountId, undefined, 'fromAccountId');
    requireAccount(input.toAccountId, undefined, 'toAccountId');
    const id = db.transaction((tx) => {
      const transferId = tx.insert(transfers).values(input).returning({ id: transfers.id }).get().id;
      const common = { date: input.date, amountCents: input.amountCents, reason: input.notes, source: { transferId } };
      insertGeneratedMovement(tx, { ...common, categoryCode: SYSTEM_CATEGORY_CODES.TRANSFER_OUT, accountId: input.fromAccountId });
      insertGeneratedMovement(tx, { ...common, categoryCode: SYSTEM_CATEGORY_CODES.TRANSFER_IN, accountId: input.toAccountId });
      return transferId;
    });
    return this.get(id);
  },

  /** I movimenti collegati vengono eliminati a cascata. */
  remove(id: number): void {
    if (db.delete(transfers).where(eq(transfers.id, id)).run().changes === 0) throw notFound();
  },
};
