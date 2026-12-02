import { DIRECTIONS, LIMITS, monthRange, todayIso, type Dashboard } from '@sater/shared';
import { accountsRepository } from '../accounts/accounts.repository';
import { debtsRepository } from '../debts/debts.repository';
import { invoicesRepository } from '../invoices/invoices.repository';
import { movementsRepository } from '../movements/movements.repository';

export const dashboardService = {
  /** Panoramica: saldi dei conti a oggi, totali del mese, crediti da incassare e debiti aperti. */
  get(month: string): Dashboard {
    const { start, end } = monthRange(month);
    const accounts = accountsRepository.listWithBalances(todayIso()).filter((a) => a.active);
    const openInvoices = invoicesRepository.load(undefined).filter((i) => i.dueCents > 0);
    const openDebts = debtsRepository.list().filter((d) => d.dueCents > 0);

    return {
      month,
      totalBalanceCents: accounts.reduce((t, a) => t + a.balanceCents, 0),
      accounts,
      monthInCents: movementsRepository.totalInRange(DIRECTIONS.IN, start, end),
      monthOutCents: movementsRepository.totalInRange(DIRECTIONS.OUT, start, end),
      receivables: {
        totalCents: openInvoices.reduce((t, i) => t + i.dueCents, 0),
        invoices: openInvoices.map(({ id, number, date, dueCents, clientId, clientName }) => ({
          id,
          number,
          date,
          dueCents,
          clientId,
          clientName,
        })),
      },
      debts: {
        totalCents: openDebts.reduce((t, d) => t + d.dueCents, 0),
        count: openDebts.length,
      },
      recentMovements: movementsRepository.recent(LIMITS.RECENT_MOVEMENTS),
    };
  },
};
