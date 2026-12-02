import { asc, eq, sql } from 'drizzle-orm';
import { ACCOUNT_TYPES, type Account, type AccountWithBalance, type accountInputSchema } from '@sater/shared';
import type { z } from 'zod';
import { db, type Executor } from '../../db/client';
import { accounts, companies, movements } from '../../db/schema';
import { signedSum } from '../../core/sql';

type AccountValues = z.output<typeof accountInputSchema>;

const columns = {
  id: accounts.id,
  name: accounts.name,
  type: accounts.type,
  companyId: accounts.companyId,
  companyName: companies.name,
  iban: accounts.iban,
  swift: accounts.swift,
  uniqueCode: accounts.uniqueCode,
  active: accounts.active,
};

const baseQuery = (ex: Executor) =>
  ex.select(columns).from(accounts).leftJoin(companies, eq(accounts.companyId, companies.id));

/** Ordine: prima le casse, poi i conti raggruppati per azienda. */
const cashFirst = sql`CASE WHEN ${accounts.type} = ${ACCOUNT_TYPES.CASH} THEN 0 ELSE 1 END`;
const ordering = [asc(cashFirst), asc(companies.name), asc(accounts.name)];

export const accountsRepository = {
  list(ex: Executor = db): Account[] {
    return baseQuery(ex).orderBy(...ordering).all();
  },

  findById(id: number, ex: Executor = db): Account | undefined {
    return baseQuery(ex).where(eq(accounts.id, id)).get();
  },

  /** Conti con saldo calcolato sui movimenti registrati fino alla data indicata (inclusa). */
  listWithBalances(untilDate: string, ex: Executor = db): AccountWithBalance[] {
    const totals = ex
      .select({ accountId: movements.accountId, total: signedSum.as('total') })
      .from(movements)
      .where(sql`${movements.date} <= ${untilDate}`)
      .groupBy(movements.accountId)
      .as('totals');
    return ex
      .select({ ...columns, movementsCents: sql<number>`COALESCE(${totals.total}, 0)` })
      .from(accounts)
      .leftJoin(companies, eq(accounts.companyId, companies.id))
      .leftJoin(totals, eq(totals.accountId, accounts.id))
      .orderBy(...ordering)
      .all()
      .map(({ movementsCents, ...account }) => ({
        ...account,
        balanceCents: movementsCents,
      }));
  },

  insert(values: AccountValues, ex: Executor = db): number {
    return ex.insert(accounts).values(values).returning({ id: accounts.id }).get().id;
  },
  update(id: number, values: AccountValues, ex: Executor = db): number {
    return ex
      .update(accounts)
      .set({ ...values, updatedAt: sql`CURRENT_TIMESTAMP` })
      .where(eq(accounts.id, id))
      .run().changes;
  },
  delete(id: number, ex: Executor = db): number {
    return ex.delete(accounts).where(eq(accounts.id, id)).run().changes;
  },
};
