import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { Client, clientInputSchema } from '@sater/shared';
import type { z } from 'zod';
import { db, type Executor } from '../../db/client';
import { clientCompanyLinks, clients } from '../../db/schema';

type ClientValues = Omit<z.output<typeof clientInputSchema>, 'companyIds'>;

const clientColumns = {
  id: clients.id,
  name: clients.name,
  vatNumber: clients.vatNumber,
  email: clients.email,
  contactName: clients.contactName,
  phone: clients.phone,
  notes: clients.notes,
};

/** Aziende del consorzio collegate ai clienti indicati, raggruppate per cliente. */
function linksByClient(clientIds: number[], ex: Executor): Map<number, number[]> {
  const grouped = new Map<number, number[]>();
  if (clientIds.length === 0) return grouped;
  const rows = ex.select().from(clientCompanyLinks).where(inArray(clientCompanyLinks.clientId, clientIds)).all();
  for (const { clientId, companyId } of rows) {
    grouped.set(clientId, [...(grouped.get(clientId) ?? []), companyId]);
  }
  return grouped;
}

export const clientsRepository = {
  list(ex: Executor = db): Client[] {
    const rows = ex.select(clientColumns).from(clients).orderBy(asc(clients.name)).all();
    const links = linksByClient(
      rows.map((r) => r.id),
      ex,
    );
    return rows.map((row) => ({ ...row, companyIds: links.get(row.id) ?? [] }));
  },
  findById(id: number, ex: Executor = db): Client | undefined {
    const row = ex.select(clientColumns).from(clients).where(eq(clients.id, id)).get();
    if (!row) return undefined;
    return { ...row, companyIds: linksByClient([id], ex).get(id) ?? [] };
  },
  insert(values: ClientValues, ex: Executor = db): number {
    return ex.insert(clients).values(values).returning({ id: clients.id }).get().id;
  },
  update(id: number, values: ClientValues, ex: Executor = db): number {
    return ex
      .update(clients)
      .set({ ...values, updatedAt: sql`CURRENT_TIMESTAMP` })
      .where(eq(clients.id, id))
      .run().changes;
  },
  delete(id: number, ex: Executor = db): number {
    return ex.delete(clients).where(eq(clients.id, id)).run().changes;
  },

  /** Sostituisce l'elenco delle aziende del consorzio collegate al cliente. */
  replaceLinks(clientId: number, companyIds: number[], ex: Executor = db): void {
    ex.delete(clientCompanyLinks).where(eq(clientCompanyLinks.clientId, clientId)).run();
    const unique = [...new Set(companyIds)];
    if (unique.length > 0) {
      ex.insert(clientCompanyLinks)
        .values(unique.map((companyId) => ({ clientId, companyId })))
        .run();
    }
  },
  isLinked(clientId: number, companyId: number, ex: Executor = db): boolean {
    return !!ex
      .select({ id: clientCompanyLinks.clientId })
      .from(clientCompanyLinks)
      .where(and(eq(clientCompanyLinks.clientId, clientId), eq(clientCompanyLinks.companyId, companyId)))
      .get();
  },
};
