import { asc, eq, sql } from 'drizzle-orm';
import type { Company, companyInputSchema } from '@sater/shared';
import type { z } from 'zod';
import { db, type Executor } from '../../db/client';
import { companies } from '../../db/schema';

type CompanyValues = z.output<typeof companyInputSchema>;

const columns = {
  id: companies.id,
  name: companies.name,
  vatNumber: companies.vatNumber,
  notes: companies.notes,
  active: companies.active,
};

export const companiesRepository = {
  list(ex: Executor = db): Company[] {
    return ex.select(columns).from(companies).orderBy(asc(companies.name)).all();
  },
  findById(id: number, ex: Executor = db): Company | undefined {
    return ex.select(columns).from(companies).where(eq(companies.id, id)).get();
  },
  insert(values: CompanyValues, ex: Executor = db): number {
    return ex.insert(companies).values(values).returning({ id: companies.id }).get().id;
  },
  update(id: number, values: CompanyValues, ex: Executor = db): number {
    return ex
      .update(companies)
      .set({ ...values, updatedAt: sql`CURRENT_TIMESTAMP` })
      .where(eq(companies.id, id))
      .run().changes;
  },
  delete(id: number, ex: Executor = db): number {
    return ex.delete(companies).where(eq(companies.id, id)).run().changes;
  },
};
