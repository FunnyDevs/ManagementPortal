import { Fragment, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ACCOUNT_TYPES,
  API_SUBROUTES,
  type InvoiceEntrySubroute,
  INVOICE_STATUSES,
  accountEntryInputSchema,
  clientInputSchema,
  invoiceInputSchema,
  VAT,
  todayIso,
  type AccountEntry,
  type AccountEntryInput,
  type ClientInput,
  type Invoice,
  type InvoiceInput,
  type InvoiceStatus,
} from '@sater/shared';
import {
  clientsApi,
  invoiceEntriesApi,
  invoicesApi,
  useAccounts,
  useAddInvoiceEntry,
  useClient,
  useCompanies,
} from '../api/queries';
import { Icon } from '../components/Icon';
import { FormModal } from '../components/form/FormModal';
import { accountEntryFields, clientFields, invoiceFields } from '../components/forms/clientFields';
import { Badge, DeleteButton, Empty, ErrorBanner, IconButton, Kpi, Loading, PageHeader, type BadgeTone } from '../components/ui';
import { formatAmount, formatDate, formatMoney, formatRate } from '../lib/format';
import { ROUTES } from '../routes';

type EntryKind = InvoiceEntrySubroute;
const ENTRY_KINDS: readonly EntryKind[] = [API_SUBROUTES.payments, API_SUBROUTES.refunds];

type ModalState =
  | { kind: 'client' }
  | { kind: 'invoice'; invoice?: Invoice }
  | { kind: 'entry'; entryKind: EntryKind; invoice: Invoice; entry?: AccountEntry }
  | null;

const STATUS_TONE: Record<InvoiceStatus, BadgeTone> = {
  [INVOICE_STATUSES.PAID]: 'ok',
  [INVOICE_STATUSES.PARTIAL]: 'warn',
  [INVOICE_STATUSES.OPEN]: 'warn',
};

const lastDate = (entries: AccountEntry[]) => entries.at(-1)?.date;

export function ClientDetailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const clientId = Number(useParams().id);
  const { data: client, isLoading, error } = useClient(clientId);
  const { data: companies } = useCompanies();
  const { data: accounts } = useAccounts();
  const saveClient = clientsApi.useSave();
  const removeClient = clientsApi.useRemove();
  const saveInvoice = invoicesApi.useSave();
  const removeInvoice = invoicesApi.useRemove();
  const addEntry = useAddInvoiceEntry();
  const saveEntry = invoiceEntriesApi.useSave();
  const removeEntry = invoiceEntriesApi.useRemove();
  const [modal, setModal] = useState<ModalState>(null);
  const [companyFilter, setCompanyFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  if (isLoading) return <Loading />;
  if (error || !client) return <ErrorBanner error={error} />;

  const companyName = (id: number) => companies?.find((c) => c.id === id)?.name ?? '';
  const close = () => setModal(null);
  const invoices = client.invoices.filter(
    (i) =>
      (!companyFilter || String(i.companyId) === companyFilter) &&
      (!statusFilter || (statusFilter === INVOICE_STATUSES.PAID ? i.status === INVOICE_STATUSES.PAID : i.status !== INVOICE_STATUSES.PAID)),
  );
  const defaultCash = accounts?.find((a) => a.type === ACCOUNT_TYPES.CASH && a.active)?.id;

  return (
    <>
      <PageHeader
        crumbs={
          <>
            <Link to={ROUTES.clients}>{t('clients.title')}</Link> / {client.name}
          </>
        }
        title={client.name}
        sub={
          <>
            {client.vatNumber && <span>{t('fields.vatNumber')} {client.vatNumber}</span>}
            {client.email && <span>{client.email}</span>}
            {client.contactName && <span>{t('fields.contactName')}: {client.contactName}</span>}
            {client.phone && <span>{t('fields.phone')}: {client.phone}</span>}
            {client.notes && <span>{client.notes}</span>}
          </>
        }
        actions={
          <>
            <button type="button" className="btn" onClick={() => setModal({ kind: 'client' })}>
              {t('clients.edit')}
            </button>
            <DeleteButton
              label={t('actions.delete')}
              message={t('clients.confirmDelete', { name: client.name })}
              onConfirm={async () => {
                await removeClient.mutateAsync(client.id);
                navigate(ROUTES.clients);
              }}
            />
            <button
              type="button"
              className="btn primary"
              disabled={client.companyIds.length === 0}
              title={client.companyIds.length === 0 ? t('clients.needCompany') : undefined}
              onClick={() => setModal({ kind: 'invoice' })}
            >
              <Icon name="plus" size={16} />
              {t('invoices.new')}
            </button>
          </>
        }
      />

      <section className="grid-kpi">
        <Kpi label={t('clients.invoiced')} value={formatMoney(client.totals.invoicedCents)} />
        <Kpi label={t('clients.invoicedNet')} value={formatMoney(client.totals.invoicedNetCents)} />
        <Kpi label={t('clients.vat')} value={formatMoney(client.totals.vatCents)} />
        <Kpi label={t('clients.paid')} value={formatMoney(client.totals.paidCents)} tone="in" />
        <Kpi label={t('clients.due')} value={formatMoney(client.totals.dueCents)} tone="warn" />
        <Kpi label={t('clients.refunded')} value={formatMoney(client.totals.refundedCents)} />
      </section>

      <section className="card">
        <div className="card-head">
          <h2>{t('clients.companiesTitle')}</h2>
          <button type="button" className="link-btn" onClick={() => setModal({ kind: 'client' })}>
            {t('clients.editLinks')}
          </button>
        </div>
        {client.companyIds.length === 0 ? (
          <Empty>{t('clients.noCompanies')}</Empty>
        ) : (
          <div className="chips">
            {client.companyIds.map((id) => (
              <Badge key={id} tone="ok">
                {companyName(id)}
              </Badge>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>{t('invoices.title')}</h2>
          <div className="toolbar">
            <label className="field inline">
              {t('fields.issuingCompany')}
              <select className="select" value={companyFilter} onChange={(e) => setCompanyFilter(e.target.value)}>
                <option value="">{t('common.all')}</option>
                {client.companyIds.map((id) => (
                  <option key={id} value={id}>
                    {companyName(id)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field inline">
              {t('fields.status')}
              <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">{t('common.all')}</option>
                <option value={INVOICE_STATUSES.OPEN}>{t('invoices.filterDue')}</option>
                <option value={INVOICE_STATUSES.PAID}>{t('invoices.filterPaid')}</option>
              </select>
            </label>
          </div>
        </div>
        {invoices.length === 0 ? (
          <Empty>{t('invoices.empty')}</Empty>
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t('fields.invoiceNumber')}</th>
                  <th>{t('fields.invoiceDate')}</th>
                  <th>{t('fields.issuingCompany')}</th>
                  <th className="num">{t('fields.amountGross')}</th>
                  <th className="num">{t('fields.netAmount')}</th>
                  <th className="num">{t('invoices.paid')}</th>
                  <th>{t('fields.paymentDate')}</th>
                  <th className="num">{t('invoices.balance')}</th>
                  <th className="num">{t('invoices.refunded')}</th>
                  <th>{t('fields.refundDate')}</th>
                  <th>{t('fields.offer')}</th>
                  <th>{t('fields.signed')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => (
                  <Fragment key={invoice.id}>
                    <tr>
                      <td className="strong nowrap">{invoice.number}</td>
                      <td className="nowrap">{formatDate(invoice.date)}</td>
                      <td>{invoice.companyName}</td>
                      <td className="num">{formatAmount(invoice.amountCents)}</td>
                      <td className="num" title={t('fields.vatRate')}>
                        {formatAmount(invoice.netCents)} <span className="small muted">({formatRate(invoice.vatRateBp)})</span>
                      </td>
                      <td className="num">{formatAmount(invoice.paidCents)}</td>
                      <td className="nowrap">{lastDate(invoice.payments) ? formatDate(lastDate(invoice.payments)!) : '—'}</td>
                      <td className="num">
                        <Badge tone={STATUS_TONE[invoice.status]}>
                          {invoice.status === INVOICE_STATUSES.PAID ? t('invoiceStatus.paid') : formatAmount(invoice.dueCents)}
                        </Badge>
                      </td>
                      <td className="num">{invoice.refundedCents ? formatAmount(invoice.refundedCents) : '—'}</td>
                      <td className="nowrap">{lastDate(invoice.refunds) ? formatDate(lastDate(invoice.refunds)!) : '—'}</td>
                      <td>{invoice.offer ?? '—'}</td>
                      <td>{t(invoice.signed ? 'common.yes' : 'common.no')}</td>
                      <td>
                        <div className="row-actions">
                          <button type="button" className="btn small" onClick={() => setModal({ kind: 'entry', entryKind: API_SUBROUTES.payments, invoice })}>
                            {t('invoices.addPayment')}
                          </button>
                          <button type="button" className="btn small" onClick={() => setModal({ kind: 'entry', entryKind: API_SUBROUTES.refunds, invoice })}>
                            {t('invoices.addRefund')}
                          </button>
                          <IconButton icon="edit" label={t('actions.edit')} onClick={() => setModal({ kind: 'invoice', invoice })} />
                          <DeleteButton
                            message={t('invoices.confirmDelete', { number: invoice.number })}
                            onConfirm={() => removeInvoice.mutateAsync(invoice.id)}
                          />
                        </div>
                      </td>
                    </tr>
                    {ENTRY_KINDS.flatMap((entryKind) =>
                      invoice[entryKind].map((entry) => (
                        <tr key={`${entryKind}-${entry.id}`} className="sub">
                          <td />
                          <td className="nowrap">{formatDate(entry.date)}</td>
                          <td>
                            {t(`invoices.entry.${entryKind}`)} · {entry.accountName}
                            {entry.notes ? ` · ${entry.notes}` : ''}
                          </td>
                          <td colSpan={2} />
                          <td className="num">{entryKind === API_SUBROUTES.payments ? formatAmount(entry.amountCents) : ''}</td>
                          <td colSpan={2} />
                          <td className="num">{entryKind === API_SUBROUTES.refunds ? formatAmount(entry.amountCents) : ''}</td>
                          <td colSpan={3} />
                          <td>
                            <div className="row-actions">
                              <IconButton icon="edit" label={t('actions.edit')} onClick={() => setModal({ kind: 'entry', entryKind, invoice, entry })} />
                              <DeleteButton message={t('invoices.confirmDeleteEntry')} onConfirm={() => removeEntry.mutateAsync(entry.id)} />
                            </div>
                          </td>
                        </tr>
                      )),
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="note">{t('invoices.ledgerNote')}</p>
      </section>

      {modal?.kind === 'client' && (
        <FormModal<ClientInput>
          title={t('clients.edit')}
          fields={clientFields(companies)}
          schema={clientInputSchema}
          initial={client}
          onSubmit={(input) => saveClient.mutateAsync({ id: client.id, input })}
          onClose={close}
        />
      )}

      {modal?.kind === 'invoice' && (
        <FormModal<InvoiceInput>
          title={t(modal.invoice ? 'invoices.edit' : 'invoices.new')}
          fields={invoiceFields(client, companies)}
          extra={{ clientId: client.id }}
          schema={invoiceInputSchema}
          initial={
            modal.invoice ?? {
              date: todayIso(),
              vatRateBp: VAT.DEFAULT_RATE_BP,
              companyId: client.companyIds.length === 1 ? client.companyIds[0] : undefined,
            }
          }
          onSubmit={(input) => saveInvoice.mutateAsync({ id: modal.invoice?.id, input })}
          onClose={close}
        />
      )}

      {modal?.kind === 'entry' && (
        <FormModal<AccountEntryInput>
          title={t(`invoices.entryTitle.${modal.entryKind}`)}
          subtitle={t('invoices.entrySubtitle', { number: modal.invoice.number, client: modal.invoice.clientName })}
          fields={accountEntryFields(accounts, modal.entryKind === API_SUBROUTES.payments ? 'fields.paymentDate' : 'fields.refundDate')}
          schema={accountEntryInputSchema}
          initial={
            modal.entry ?? {
              date: todayIso(),
              amountCents: modal.entryKind === API_SUBROUTES.payments ? modal.invoice.dueCents || undefined : undefined,
              accountId: modal.entryKind === API_SUBROUTES.refunds ? defaultCash : undefined,
            }
          }
          onSubmit={(input) =>
            modal.entry
              ? saveEntry.mutateAsync({ id: modal.entry.id, input })
              : addEntry.mutateAsync({ invoiceId: modal.invoice.id, kind: modal.entryKind, input })
          }
          onClose={close}
        >
          {() => (
            <div className="banner info">
              {t(`invoices.entryLedgerHint.${modal.entryKind}`)}
              {modal.entryKind === API_SUBROUTES.payments && modal.invoice.dueCents > 0 && (
                <> {t('invoices.dueHint', { amount: formatMoney(modal.invoice.dueCents) })}</>
              )}
            </div>
          )}
        </FormModal>
      )}
    </>
  );
}
