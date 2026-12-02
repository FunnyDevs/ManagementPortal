import { asc, eq, sql } from 'drizzle-orm';
import type { Category, categoryInputSchema } from '@sater/shared';
import type { z } from 'zod';
import { db, type Executor } from '../../db/client';
import { categories } from '../../db/schema';

type CategoryValues = z.output<typeof categoryInputSchema>;

const columns = {
  id: categories.id,
  code: categories.code,
  name: categories.name,
  direction: categories.direction,
  scope: categories.scope,
  clientRequired: categories.clientRequired,
  beneficiaryRequired: categories.beneficiaryRequired,
  active: categories.active,
  sortOrder: categories.sortOrder,
};

export const categoriesRepository = {
  list(ex: Executor = db): Category[] {
    return ex
      .select(columns)
      .from(categories)
      .orderBy(asc(categories.direction), asc(categories.sortOrder), asc(categories.name))
      .all();
  },
  findById(id: number, ex: Executor = db): Category | undefined {
    return ex.select(columns).from(categories).where(eq(categories.id, id)).get();
  },
  findByCode(code: string, ex: Executor = db): Category | undefined {
    return ex.select(columns).from(categories).where(eq(categories.code, code)).get();
  },
  insert(values: CategoryValues & { code?: string | null }, ex: Executor = db): number {
    return ex.insert(categories).values(values).returning({ id: categories.id }).get().id;
  },
  update(id: number, values: Partial<CategoryValues>, ex: Executor = db): number {
    return ex
      .update(categories)
      .set({ ...values, updatedAt: sql`CURRENT_TIMESTAMP` })
      .where(eq(categories.id, id))
      .run().changes;
  },
  delete(id: number, ex: Executor = db): number {
    return ex.delete(categories).where(eq(categories.id, id)).run().changes;
  },
};
