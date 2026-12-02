import type { Account, accountInputSchema } from '@sater/shared';
import type { z } from 'zod';
import type { CrudService } from '../../core/crud-routes';
import { notFound } from '../../core/errors';
import { accountsRepository as repo } from './accounts.repository';

type Input = z.output<typeof accountInputSchema>;

export const accountsService: CrudService<Input, Account> = {
  list: () => repo.list(),
  get(id) {
    const account = repo.findById(id);
    if (!account) throw notFound();
    return account;
  },
  create(input) {
    return this.get(repo.insert(input));
  },
  update(id, input) {
    if (repo.update(id, input) === 0) throw notFound();
    return this.get(id);
  },
  remove(id) {
    if (repo.delete(id) === 0) throw notFound();
  },
};
