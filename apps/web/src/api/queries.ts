import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  API_ROUTES,
  API_SUBROUTES,
  type InvoiceEntrySubroute,
  type Account,
  type AccountEntryInput,
  type AccountInput,
  type Category,
  type CategoryInput,
  type ClientDetail,
  type ClientInput,
  type ClientSummary,
  type Company,
  type CompanyInput,
  type Dashboard,
  type Debt,
  type DebtInput,
  type InvoiceInput,
  type Ledger,
  type MovementInput,
  type TransferInput,
} from '@sater/shared';
import { http, withQuery } from './http';

/** Chiavi di cache: ogni mutazione invalida le risorse che può aver modificato. */
export const queryKeys = {
  companies: ['companies'] as const,
  accounts: ['accounts'] as const,
  categories: ['categories'] as const,
  clients: ['clients'] as const,
  client: (id: number) => ['clients', id] as const,
  ledger: (accountId: number, month: string) => ['ledger', accountId, month] as const,
  debts: ['debts'] as const,
  dashboard: (month: string) => ['dashboard', month] as const,
};

/** Quasi ogni scrittura tocca saldi e registri: si invalidano anche queste viste derivate. */
const DERIVED_KEYS = [['ledger'], ['dashboard'], ['clients'], ['debts']];

/* ---------- Letture ---------- */
export const useCompanies = () =>
  useQuery({ queryKey: queryKeys.companies, queryFn: () => http.get<Company[]>(API_ROUTES.companies) });
export const useAccounts = () =>
  useQuery({ queryKey: queryKeys.accounts, queryFn: () => http.get<Account[]>(API_ROUTES.accounts) });
export const useCategories = () =>
  useQuery({ queryKey: queryKeys.categories, queryFn: () => http.get<Category[]>(API_ROUTES.categories) });
export const useClients = () =>
  useQuery({ queryKey: queryKeys.clients, queryFn: () => http.get<ClientSummary[]>(API_ROUTES.clients) });
export const useClient = (id: number) =>
  useQuery({ queryKey: queryKeys.client(id), queryFn: () => http.get<ClientDetail>(`${API_ROUTES.clients}/${id}`) });
export const useLedger = (accountId: number | null, month: string) =>
  useQuery({
    queryKey: queryKeys.ledger(accountId ?? 0, month),
    queryFn: () => http.get<Ledger>(withQuery(API_ROUTES.ledger, { accountId: accountId ?? undefined, month })),
    enabled: accountId !== null,
  });
export const useDebts = () => useQuery({ queryKey: queryKeys.debts, queryFn: () => http.get<Debt[]>(API_ROUTES.debts) });
export const useDashboard = (month: string) =>
  useQuery({
    queryKey: queryKeys.dashboard(month),
    queryFn: () => http.get<Dashboard>(withQuery(API_ROUTES.dashboard, { month })),
  });

/* ---------- Scritture ---------- */
function useWrite<TVars>(fn: (vars: TVars) => Promise<unknown>, keys: ReadonlyArray<readonly unknown[]>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await Promise.all([...keys, ...DERIVED_KEYS].map((queryKey) => client.invalidateQueries({ queryKey })));
    },
  });
}

/** Mutazioni CRUD standard per una risorsa REST. */
function crud<TInput>(path: string, keys: ReadonlyArray<readonly unknown[]>) {
  return {
    useSave: () =>
      useWrite(({ id, input }: { id?: number; input: TInput }) =>
        id ? http.put(`${path}/${id}`, input) : http.post(path, input),
      keys),
    useRemove: () => useWrite((id: number) => http.delete(`${path}/${id}`), keys),
  };
}

export const companiesApi = crud<CompanyInput>(API_ROUTES.companies, [queryKeys.companies, queryKeys.accounts]);
export const accountsApi = crud<AccountInput>(API_ROUTES.accounts, [queryKeys.accounts]);
export const categoriesApi = crud<CategoryInput>(API_ROUTES.categories, [queryKeys.categories]);
export const clientsApi = crud<ClientInput>(API_ROUTES.clients, []);
export const invoicesApi = crud<InvoiceInput>(API_ROUTES.invoices, []);
export const invoiceEntriesApi = crud<AccountEntryInput>(API_ROUTES.invoiceEntries, []);
export const movementsApi = crud<MovementInput>(API_ROUTES.movements, []);
export const transfersApi = crud<TransferInput>(API_ROUTES.transfers, []);
export const debtsApi = crud<DebtInput>(API_ROUTES.debts, []);
export const debtPaymentsApi = crud<AccountEntryInput>(API_ROUTES.debtPayments, []);

/** Incasso o restituzione su una fattura. */
export const useAddInvoiceEntry = () =>
  useWrite(
    ({ invoiceId, kind, input }: { invoiceId: number; kind: InvoiceEntrySubroute; input: AccountEntryInput }) =>
      http.post(`${API_ROUTES.invoices}/${invoiceId}/${kind}`, input),
    [],
  );

/** Pagamento o acconto di un debito. */
export const useAddDebtPayment = () =>
  useWrite(
    ({ debtId, input }: { debtId: number; input: AccountEntryInput }) =>
      http.post(`${API_ROUTES.debts}/${debtId}/${API_SUBROUTES.payments}`, input),
    [],
  );
