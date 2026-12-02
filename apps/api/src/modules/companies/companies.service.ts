import type { Company, companyInputSchema } from '@sater/shared';
import type { z } from 'zod';
import type { CrudService } from '../../core/crud-routes';
import { notFound } from '../../core/errors';
import { companiesRepository as repo } from './companies.repository';

type Input = z.output<typeof companyInputSchema>;

export const companiesService: CrudService<Input, Company> = {
  list: () => repo.list(),
  get(id) {
    const company = repo.findById(id);
    if (!company) throw notFound();
    return company;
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
