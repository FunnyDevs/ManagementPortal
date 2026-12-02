import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ACCOUNT_TYPES,
  CATEGORY_SCOPES,
  DIRECTIONS,
  MOVEMENT_SOURCES,
  currentMonth,
  movementInputSchema,
  shiftMonth,
  todayIso,
  transferInputSchema,
  type Account,
  type Category,
  type LedgerRow,
  type MovementInput,
  type MovementSource,
  type TransferInput,
} from '@sater/shared';
import { movementsApi, transfersApi, useAccounts, useCategories, useClients, useLedger } from '../api/queries';
import { FormModal } from '../components/form/FormModal';
import type { FieldDef, FormValues } from '../components/form/fields';
import { Icon } from '../components/Icon';
import { Badge, DeleteButton, Empty, ErrorBanner, IconButton, Kpi, Loading, PageHeader } from '../components/ui';
import { formatAmount, formatDate, formatMonth } from '../lib/format';
import { movementCategoryLabel } from '../lib/labels';
import { accountLabel, accountOptions, categoryOptions } from '../lib/options';
import { LEDGER_PARAMS, ROUTES } from '../routes';

const SEARCH_KEYS = LEDGER_PARAMS;

/** Categorie manuali utilizzabili sul tipo di conto indicato. */
function manualCategoriesFor(categories: Category[] = [], account?: Account): Category[] {
  return categories.filter(
    (c) =>
      !c.code &&
      c.active &&
      (c.scope === CATEGORY_SCOPES.ANY ||
        !account ||
        (c.scope === CATEGORY_SCOPES.CASH) === (account.type === ACCOUNT_TYPES.CASH)),
  );
}

/** Pagina a cui rimanda un movimento generato automaticamente. */
function sourceLink(row: LedgerRow): string | null {
  const links: Partial<Record<MovementSource, string | null>> = {
    [MOVEMENT_SOURCES.INVOICE_PAYMENT]: row.clientId ? ROUTES.client(row.clientId) : null,
    [MOVEMENT_SOURCES.CLIENT_REFUND]: row.clientId ? ROUTES.client(row.clientId) : null,
    [MOVEMENT_SOURCES.DEBT_PAYMENT]: ROUTES.debts,
  };
  return links[row.source] ?? null;
}

type ModalState = { kind: 'movement'; row?: LedgerRow } | { kind: 'transfer' } | null;

export function LedgerPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { data: accounts, isLoading: loadingAccounts } = useAccounts();
  const { data: categories } = useCategories();
  const { data: clients } = useClients();
  const month = params.get(SEARCH_KEYS.month) ?? currentMonth();
  const activeAccounts = useMemo(() => accounts?.filter((a) => a.active) ?? [], [accounts]);
  const accountId = Number(params.get(SEARCH_KEYS.account)) || activeAccounts[0]?.id || null;
  const account = accounts?.find((a) => a.id === accountId);
  const { data: ledger, isLoading, error } = useLedger(accountId, month);
  const saveMovement = movementsApi.useSave();
  const removeMovement = movementsApi.useRemove();
  const saveTransfer = transfersApi.useSave();
  const removeTransfer = transfersApi.useRemove();
  const [modal, setModal] = useState<ModalState>(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');

  const update = (next: Record<string, string>) => setParams((p) => ({ ...Object.fromEntries(p), ...next }));

  /** Conti raggruppati: prima le casse, poi per azienda del consorzio. */
  const groups = useMemo(() => {
    const map = new Map<string, Account[]>();
    for (const a of activeAccounts) {
      const key = a.companyName ?? t('ledger.cashGroup');
      map.set(key, [...(map.get(key) ?? []), a]);
    }
    return [...map.entries()];
  }, [activeAccounts, t]);

  const rows = (ledger?.rows ?? []).filter((r) => {
    const q = search.trim().toLowerCase();
    const matchesCategory = !categoryFilter || String(r.categoryId) === categoryFilter;
    const matchesSearch =
      !q || [r.clientName, r.operation, r.details, r.reason, r.beneficiary].some((v) => v?.toLowerCase().includes(q));
    return matchesCategory && matchesSearch;
  });

  const categoryById = (id: unknown) => categories?.find((c) => String(c.id) === String(id));
  const accountById = (id: unknown) => accounts?.find((a) => String(a.id) === String(id));

  const movementFields: FieldDef[] = [
    { name: 'date', label: 'fields.date', type: 'date', required: true },
    { name: 'accountId', label: 'fields.account', type: 'select', required: true, options: accountOptions(accounts) },
    {
      name: 'categoryId',
      label: 'fields.category',
      type: 'select',
      required: true,
      options: (v: FormValues) => categoryOptions(t, manualCategoriesFor(categories, accountById(v.accountId))),
    },
    { name: 'amountCents', label: 'fields.amount', type: 'money', required: true },
    {
      name: 'clientId',
      label: 'fields.client',
      type: 'select',
      emptyLabel: 'common.none',
      options: (clients ?? []).map((c) => ({ value: c.id, label: c.name })),
      visible: (v) => categoryById(v.categoryId)?.beneficiaryRequired !== true,
    },
    {
      name: 'beneficiary',
      label: 'fields.beneficiary',
      type: 'text',
      visible: (v) => categoryById(v.categoryId)?.beneficiaryRequired === true,
    },
    { name: 'operation', label: 'fields.operation', type: 'text' },
    { name: 'details', label: 'fields.details', type: 'text' },
    { name: 'reason', label: 'fields.reason', type: 'text', full: true },
  ];

  const transferFields: FieldDef[] = [
    { name: 'date', label: 'fields.date', type: 'date', required: true },
    { name: 'amountCents', label: 'fields.amount', type: 'money', required: true },
    { name: 'fromAccountId', label: 'fields.fromAccount', type: 'select', required: true, options: accountOptions(accounts) },
    { name: 'toAccountId', label: 'fields.toAccount', type: 'select', required: true, options: accountOptions(accounts) },
    { name: 'notes', label: 'fields.notes', type: 'textarea' },
  ];

  if (loadingAccounts) return <Loading />;

  return (
    <>
      <PageHeader
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
            <button type="button" className="btn small" aria-label={t('ledger.prevMonth')} onClick={() => update({ [SEARCH_KEYS.month]: shiftMonth(month, -1) })}>
              <Icon name="chevronLeft" />
            </button>
            {formatMonth(month)}
            <button type="button" className="btn small" aria-label={t('ledger.nextMonth')} onClick={() => update({ [SEARCH_KEYS.month]: shiftMonth(month, 1) })}>
              <Icon name="chevronRight" />
            </button>
          </span>
        }
        actions={
          <>
            <button type="button" className="btn" disabled={activeAccounts.length < 2} onClick={() => setModal({ kind: 'transfer' })}>
              {t('ledger.transfer')}
            </button>
            <button type="button" className="btn primary" disabled={!accountId} onClick={() => setModal({ kind: 'movement' })}>
              <Icon name="plus" size={16} />
              {t('ledger.newMovement')}
            </button>
          </>
        }
      />

      {activeAccounts.length === 0 ? (
        <section className="card">
          <Empty>
            {t('ledger.noAccounts')} <Link to={ROUTES.accounts}>{t('nav.accounts')}</Link>
          </Empty>
        </section>
      ) : (
        <div className="split">
          <section className="card side acc-list" aria-label={t('ledger.accounts')}>
            {groups.map(([group, list]) => (
              <div key={group}>
                <div className="acc-group">{group}</div>
                {list.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`acc${a.id === accountId ? ' active' : ''}`}
                    onClick={() => update({ [SEARCH_KEYS.account]: String(a.id) })}
                  >
                    <span>{a.name}</span>
                  </button>
                ))}
              </div>
            ))}
          </section>

          <div className="content">
            {error && <ErrorBanner error={error} />}
            {ledger && (
              <section className="grid-kpi">
                <Kpi label={t('ledger.opening')} value={formatAmount(ledger.openingCents)} />
                <Kpi label={t('ledger.in')} value={`+ ${formatAmount(ledger.inCents)}`} tone="in" />
                <Kpi label={t('ledger.out')} value={`− ${formatAmount(ledger.outCents)}`} tone="out" />
                <Kpi label={t('ledger.closing')} value={formatAmount(ledger.closingCents)} dark />
              </section>
            )}

            <section className="card">
              <div className="card-head">
                <h2>{account ? accountLabel(account) : ''}</h2>
                <div className="toolbar">
                  <label className="field inline">
                    {t('fields.category')}
                    <select className="select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                      <option value="">{t('common.all')}</option>
                      {categoryOptions(t, categories).map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field inline">
                    {t('common.search')}
                    <input className="input" style={{ width: 200 }} value={search} placeholder={t('ledger.searchPlaceholder')} onChange={(e) => setSearch(e.target.value)} />
                  </label>
                </div>
              </div>
              {isLoading && <Loading />}
              {ledger && (
                <div className="table-wrap">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>{t('fields.date')}</th>
                        <th>{t('fields.operation')}</th>
                        <th>{t('fields.details')}</th>
                        <th>{t('fields.category')}</th>
                        <th>{t('fields.reason')}</th>
                        <th className="num">{t('ledger.inCol')}</th>
                        <th className="num">{t('ledger.outCol')}</th>
                        <th className="num">{t('ledger.balance')}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="opening">
                        <td colSpan={7}>{t('ledger.carriedOver')}</td>
                        <td className="num strong">{formatAmount(ledger.openingCents)}</td>
                        <td />
                      </tr>
                      {rows.map((row) => {
                        const link = sourceLink(row);
                        const party = row.clientName ?? row.beneficiary ?? row.operation;
                        return (
                          <tr key={row.id}>
                            <td className="nowrap">{formatDate(row.date)}</td>
                            <td>
                              {row.clientId ? (
                                <Link className="strong" to={ROUTES.client(row.clientId)}>
                                  {row.clientName}
                                </Link>
                              ) : (
                                <span className="strong">{party ?? '—'}</span>
                              )}
                              {row.clientId && row.operation && <div className="small muted">{row.operation}</div>}
                            </td>
                            <td>{row.details ?? '—'}</td>
                            <td>
                              <Badge tone={row.direction === DIRECTIONS.IN ? 'ok' : 'out'}>{movementCategoryLabel(t, row)}</Badge>
                            </td>
                            <td className="muted">{row.reason ?? ''}</td>
                            <td className="num tone-in">{row.direction === DIRECTIONS.IN ? formatAmount(row.amountCents) : ''}</td>
                            <td className="num tone-out">{row.direction === DIRECTIONS.OUT ? formatAmount(row.amountCents) : ''}</td>
                            <td className="num">{formatAmount(row.balanceCents)}</td>
                            <td>
                              <div className="row-actions">
                                {row.source === MOVEMENT_SOURCES.MANUAL && (
                                  <>
                                    <IconButton icon="edit" label={t('actions.edit')} onClick={() => setModal({ kind: 'movement', row })} />
                                    <DeleteButton message={t('ledger.confirmDelete')} onConfirm={() => removeMovement.mutateAsync(row.id)} />
                                  </>
                                )}
                                {row.source === MOVEMENT_SOURCES.TRANSFER && row.sourceId !== null && (
                                  <DeleteButton message={t('ledger.confirmDeleteTransfer')} onConfirm={() => removeTransfer.mutateAsync(row.sourceId!)} />
                                )}
                                {link && (
                                  <Link className="small" to={link} title={t('ledger.generatedHint')}>
                                    {t('ledger.openSource')}
                                  </Link>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {rows.length === 0 && <Empty>{t('ledger.empty')}</Empty>}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {modal?.kind === 'movement' && (
        <FormModal<MovementInput>
          title={t(modal.row ? 'ledger.editMovement' : 'ledger.newMovement')}
          fields={movementFields}
          schema={movementInputSchema}
          initial={modal.row ?? { date: todayIso(), accountId: accountId ?? undefined }}
          onSubmit={(input) => saveMovement.mutateAsync({ id: modal.row?.id, input })}
          onClose={() => setModal(null)}
        >
          {(values) => {
            const category = categoryById(values.categoryId);
            if (!category) return null;
            const key = category.clientRequired ? 'ledger.clientRequiredHint' : category.beneficiaryRequired ? 'ledger.beneficiaryHint' : null;
            return key ? <div className="banner info">{t(key)}</div> : null;
          }}
        </FormModal>
      )}

      {modal?.kind === 'transfer' && (
        <FormModal<TransferInput>
          title={t('ledger.transfer')}
          fields={transferFields}
          schema={transferInputSchema}
          initial={{ date: todayIso(), fromAccountId: accountId ?? undefined }}
          onSubmit={(input) => saveTransfer.mutateAsync({ input })}
          onClose={() => setModal(null)}
        >
          {() => <div className="banner info">{t('ledger.transferHint')}</div>}
        </FormModal>
      )}
    </>
  );
}
