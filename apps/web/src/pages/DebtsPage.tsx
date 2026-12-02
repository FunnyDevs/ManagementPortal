import { Fragment, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ACCOUNT_TYPES,
  DEBT_STATUSES,
  accountEntryInputSchema,
  debtInputSchema,
  monthRange,
  currentMonth,
  todayIso,
  type AccountEntry,
  type AccountEntryInput,
  type Debt,
  type DebtInput,
  type DebtStatus,
} from '@sater/shared';
import { debtPaymentsApi, debtsApi, useAccounts, useAddDebtPayment, useDebts } from '../api/queries';
import { Icon } from '../components/Icon';
import { FormModal } from '../components/form/FormModal';
import type { FieldDef } from '../components/form/fields';
import { accountEntryFields } from '../components/forms/clientFields';
import { Badge, DeleteButton, Empty, ErrorBanner, IconButton, Kpi, Loading, PageHeader, type BadgeTone } from '../components/ui';
import { formatAmount, formatDate, formatMoney, formatMonth } from '../lib/format';

const FILTERS = { OPEN: 'open', PAID: 'paid', ALL: 'all' } as const;
type Filter = (typeof FILTERS)[keyof typeof FILTERS];

const STATUS_TONE: Record<DebtStatus, BadgeTone> = {
  [DEBT_STATUSES.OPEN]: 'warn',
  [DEBT_STATUSES.PARTIAL]: 'warn',
  [DEBT_STATUSES.PAID]: 'ok',
};

const DEBT_FIELDS: FieldDef[] = [
  { name: 'date', label: 'fields.date', type: 'date', required: true },
  { name: 'creditor', label: 'fields.creditor', type: 'text', required: true },
  { name: 'invoiceRef', label: 'fields.invoiceRef', type: 'text' },
  { name: 'invoiceTotalCents', label: 'fields.invoiceTotal', type: 'money' },
  { name: 'debtCents', label: 'fields.debt', type: 'money', required: true },
  { name: 'agreedCents', label: 'fields.agreed', type: 'money', hint: 'debts.agreedHint' },
  { name: 'notes', label: 'fields.notes', type: 'textarea' },
];

type ModalState = { kind: 'debt'; debt?: Debt } | { kind: 'payment'; debt: Debt; payment?: AccountEntry } | null;

export function DebtsPage() {
  const { t } = useTranslation();
  const { data, isLoading, error } = useDebts();
  const { data: accounts } = useAccounts();
  const saveDebt = debtsApi.useSave();
  const removeDebt = debtsApi.useRemove();
  const addPayment = useAddDebtPayment();
  const savePayment = debtPaymentsApi.useSave();
  const removePayment = debtPaymentsApi.useRemove();
  const [modal, setModal] = useState<ModalState>(null);
  const [filter, setFilter] = useState<Filter>(FILTERS.OPEN);

  const debts = useMemo(
    () =>
      (data ?? []).filter((d) =>
        filter === FILTERS.ALL ? true : filter === FILTERS.PAID ? d.status === DEBT_STATUSES.PAID : d.status !== DEBT_STATUSES.PAID,
      ),
    [data, filter],
  );

  const totals = useMemo(() => {
    const { start, end } = monthRange(currentMonth());
    const all = data ?? [];
    const open = all.filter((d) => d.dueCents > 0);
    return {
      due: open.reduce((t, d) => t + d.dueCents, 0),
      paidThisMonth: all
        .flatMap((d) => d.payments)
        .filter((p) => p.date >= start && p.date < end)
        .reduce((t, p) => t + p.amountCents, 0),
      openCount: open.length,
      creditors: new Set(open.map((d) => d.creditor.trim().toLowerCase())).size,
    };
  }, [data]);

  const defaultCash = accounts?.find((a) => a.type === ACCOUNT_TYPES.CASH && a.active)?.id;

  return (
    <>
      <PageHeader
        title={t('debts.title')}
        sub={t('debts.subtitle')}
        actions={
          <>
            <label className="field inline">
              {t('fields.status')}
              <select className="select" value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
                {Object.values(FILTERS).map((f) => (
                  <option key={f} value={f}>
                    {t(`debts.filter.${f}`)}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="btn primary" onClick={() => setModal({ kind: 'debt' })}>
              <Icon name="plus" size={16} />
              {t('debts.new')}
            </button>
          </>
        }
      />

      <section className="grid-kpi">
        <Kpi label={t('debts.totalDue')} value={formatMoney(totals.due)} />
        <Kpi label={t('debts.paidThisMonth', { month: formatMonth(currentMonth()) })} value={formatMoney(totals.paidThisMonth)} tone="out" />
        <Kpi label={t('debts.openCount')} value={String(totals.openCount)} />
        <Kpi label={t('debts.creditors')} value={String(totals.creditors)} />
      </section>

      <section className="card">
        {isLoading && <Loading />}
        {error && <ErrorBanner error={error} />}
        {data && debts.length === 0 && <Empty>{t('debts.empty')}</Empty>}
        {debts.length > 0 && (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t('fields.date')}</th>
                  <th>{t('fields.creditor')}</th>
                  <th>{t('fields.invoiceRef')}</th>
                  <th className="num">{t('fields.invoiceTotal')}</th>
                  <th className="num">{t('fields.debt')}</th>
                  <th className="num">{t('fields.agreed')}</th>
                  <th className="num">{t('debts.paid')}</th>
                  <th className="num">{t('debts.due')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {debts.map((debt) => (
                  <Fragment key={debt.id}>
                    <tr>
                      <td className="nowrap">{formatDate(debt.date)}</td>
                      <td className="strong">
                        {debt.creditor}
                        {debt.notes && <div className="small muted">{debt.notes}</div>}
                      </td>
                      <td>{debt.invoiceRef ?? '—'}</td>
                      <td className="num">{debt.invoiceTotalCents !== null ? formatAmount(debt.invoiceTotalCents) : '—'}</td>
                      <td className="num">{formatAmount(debt.debtCents)}</td>
                      <td className="num">{debt.agreedCents !== null ? formatAmount(debt.agreedCents) : '—'}</td>
                      <td className="num">{debt.paidCents ? formatAmount(debt.paidCents) : '—'}</td>
                      <td className="num">
                        <Badge tone={STATUS_TONE[debt.status]}>
                          {debt.status === DEBT_STATUSES.PAID ? t('debtStatus.paid') : formatAmount(debt.dueCents)}
                        </Badge>
                      </td>
                      <td>
                        <div className="row-actions">
                          {debt.status !== DEBT_STATUSES.PAID && (
                            <button type="button" className="btn small" onClick={() => setModal({ kind: 'payment', debt })}>
                              {t('debts.pay')}
                            </button>
                          )}
                          <IconButton icon="edit" label={t('actions.edit')} onClick={() => setModal({ kind: 'debt', debt })} />
                          <DeleteButton message={t('debts.confirmDelete', { creditor: debt.creditor })} onConfirm={() => removeDebt.mutateAsync(debt.id)} />
                        </div>
                      </td>
                    </tr>
                    {debt.payments.map((payment) => (
                      <tr key={`p-${payment.id}`} className="sub">
                        <td className="nowrap">{formatDate(payment.date)}</td>
                        <td colSpan={5}>
                          {t('debts.paymentRow', { account: payment.accountName })}
                          {payment.notes ? ` · ${payment.notes}` : ''}
                        </td>
                        <td className="num">{formatAmount(payment.amountCents)}</td>
                        <td />
                        <td>
                          <div className="row-actions">
                            <IconButton icon="edit" label={t('actions.edit')} onClick={() => setModal({ kind: 'payment', debt, payment })} />
                            <DeleteButton message={t('debts.confirmDeletePayment')} onConfirm={() => removePayment.mutateAsync(payment.id)} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modal?.kind === 'debt' && (
        <FormModal<DebtInput>
          title={t(modal.debt ? 'debts.edit' : 'debts.new')}
          fields={DEBT_FIELDS}
          schema={debtInputSchema}
          initial={modal.debt ?? { date: todayIso() }}
          onSubmit={(input) => saveDebt.mutateAsync({ id: modal.debt?.id, input })}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.kind === 'payment' && (
        <FormModal<AccountEntryInput>
          title={t(modal.payment ? 'debts.editPayment' : 'debts.payTitle')}
          subtitle={`${modal.debt.creditor}${modal.debt.invoiceRef ? ` · ${modal.debt.invoiceRef}` : ''} · ${t('debts.dueLabel', { amount: formatMoney(modal.debt.dueCents) })}`}
          fields={accountEntryFields(accounts, 'fields.paymentDate')}
          schema={accountEntryInputSchema}
          initial={modal.payment ?? { date: todayIso(), amountCents: modal.debt.dueCents || undefined, accountId: defaultCash }}
          submitLabel={t('debts.confirmPayment')}
          onSubmit={(input) =>
            modal.payment
              ? savePayment.mutateAsync({ id: modal.payment.id, input })
              : addPayment.mutateAsync({ debtId: modal.debt.id, input })
          }
          onClose={() => setModal(null)}
        >
          {(values) => {
            const date = typeof values.date === 'string' && values.date ? values.date : todayIso();
            return <div className="banner info">{t('debts.ledgerHint', { month: formatMonth(date.slice(0, 7)) })}</div>;
          }}
        </FormModal>
      )}
    </>
  );
}
