import type { TFunction } from 'i18next';
import type { Category, Movement } from '@sater/shared';

/** Le categorie di sistema hanno un'etichetta tradotta; le altre usano il nome scelto dall'utente. */
export function categoryLabel(t: TFunction, category: Pick<Category, 'code' | 'name'>): string {
  return category.code ? t(`categories.system.${category.code}`) : category.name;
}

export function movementCategoryLabel(t: TFunction, movement: Pick<Movement, 'categoryCode' | 'categoryName'>): string {
  return categoryLabel(t, { code: movement.categoryCode, name: movement.categoryName });
}
