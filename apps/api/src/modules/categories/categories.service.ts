import {
  CATEGORY_SCOPES,
  DIRECTIONS,
  ERROR_CODES,
  SYSTEM_CATEGORY_CODES,
  type Category,
  type SystemCategoryCode,
  type categoryInputSchema,
} from '@sater/shared';
import type { z } from 'zod';
import type { CrudService } from '../../core/crud-routes';
import { notFound, ruleViolation } from '../../core/errors';
import type { Executor } from '../../db/client';
import { categoriesRepository as repo } from './categories.repository';

type Input = z.output<typeof categoryInputSchema>;

/**
 * Definizione delle categorie di sistema, usate dai movimenti generati automaticamente.
 * Il campo `name` coincide con il codice: l'etichetta visibile è tradotta dal frontend.
 */
const SYSTEM_CATEGORIES: ReadonlyArray<Omit<Input, 'name'> & { code: SystemCategoryCode }> = [
  { code: SYSTEM_CATEGORY_CODES.INVOICE_PAYMENT, direction: DIRECTIONS.IN, scope: CATEGORY_SCOPES.ANY, clientRequired: true, beneficiaryRequired: false, active: true, sortOrder: 0 },
  { code: SYSTEM_CATEGORY_CODES.CLIENT_REFUND, direction: DIRECTIONS.OUT, scope: CATEGORY_SCOPES.ANY, clientRequired: true, beneficiaryRequired: false, active: true, sortOrder: 0 },
  { code: SYSTEM_CATEGORY_CODES.DEBT_PAYMENT, direction: DIRECTIONS.OUT, scope: CATEGORY_SCOPES.ANY, clientRequired: false, beneficiaryRequired: true, active: true, sortOrder: 0 },
  { code: SYSTEM_CATEGORY_CODES.TRANSFER_IN, direction: DIRECTIONS.IN, scope: CATEGORY_SCOPES.ANY, clientRequired: false, beneficiaryRequired: false, active: true, sortOrder: 0 },
  { code: SYSTEM_CATEGORY_CODES.TRANSFER_OUT, direction: DIRECTIONS.OUT, scope: CATEGORY_SCOPES.ANY, clientRequired: false, beneficiaryRequired: false, active: true, sortOrder: 0 },
];

/** Crea le categorie di sistema mancanti (idempotente, eseguito all'avvio). */
export function ensureSystemCategories(ex?: Executor): void {
  for (const category of SYSTEM_CATEGORIES) {
    if (!repo.findByCode(category.code, ex)) repo.insert({ ...category, name: category.code }, ex);
  }
}

/** Restituisce l'id di una categoria di sistema. */
export function systemCategory(code: SystemCategoryCode, ex?: Executor): Category {
  const category = repo.findByCode(code, ex);
  if (!category) throw notFound();
  return category;
}

function assertEditable(id: number): Category {
  const category = repo.findById(id);
  if (!category) throw notFound();
  if (category.code) throw ruleViolation(ERROR_CODES.SYSTEM_CATEGORY);
  return category;
}

export const categoriesService: CrudService<Input, Category> = {
  list: () => repo.list(),
  get(id) {
    const category = repo.findById(id);
    if (!category) throw notFound();
    return category;
  },
  create(input) {
    return this.get(repo.insert(input));
  },
  update(id, input) {
    assertEditable(id);
    repo.update(id, input);
    return this.get(id);
  },
  remove(id) {
    assertEditable(id);
    repo.delete(id);
  },
};
