import type { TFunction } from 'i18next';
import type { Account, Category, Company } from '@sater/shared';
import type { Option } from '../components/form/fields';
import { categoryLabel } from './labels';

export const accountLabel = (account: Pick<Account, 'name' | 'companyName'>) =>
  account.companyName ? `${account.companyName} · ${account.name}` : account.name;

export const companyOptions = (companies: Company[] = []): Option[] =>
  companies.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name }));

export const accountOptions = (accounts: Account[] = []): Option[] =>
  accounts.filter((a) => a.active).map((a) => ({ value: a.id, label: accountLabel(a) }));

export const categoryOptions = (t: TFunction, categories: Category[] = []): Option[] =>
  categories.map((c) => ({ value: c.id, label: categoryLabel(t, c) }));

/** Opzioni per un campo enum tradotto: `prefix.valore`. */
export const enumOptions = (t: TFunction, values: readonly string[], prefix: string): Option[] =>
  values.map((value) => ({ value, label: t(`${prefix}.${value}`) }));
