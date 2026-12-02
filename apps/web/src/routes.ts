/** Parametri di query della pagina contabilità. */
export const LEDGER_PARAMS = { account: 'conto', month: 'mese' } as const;

/** Percorsi dell'applicazione (frontend). */
export const ROUTES = {
  dashboard: '/',
  clients: '/clienti',
  client: (id: number | string) => `/clienti/${id}`,
  clientPattern: '/clienti/:id',
  ledger: '/contabilita',
  ledgerFor: (accountId: number) => `/contabilita?${LEDGER_PARAMS.account}=${accountId}`,
  debts: '/debiti',
  companies: '/impostazioni/aziende',
  accounts: '/impostazioni/conti',
  categories: '/impostazioni/categorie',
} as const;
