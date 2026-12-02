import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DIRECTIONS, currentMonth, shiftMonth } from '@sater/shared';
import { useDashboard } from '../api/queries';
import { Badge, Empty, ErrorBanner, Kpi, Loading, PageHeader } from '../components/ui';
import { formatDate, formatLongDate, formatMoney, formatMonth, formatShortDate } from '../lib/format';
import { movementCategoryLabel } from '../lib/labels';
import { ROUTES } from '../routes';

/** Numero di mesi selezionabili nel filtro della dashboard. */
const MONTHS_BACK = 12;

export function DashboardPage() {
  const { t } = useTranslation();
  const [month, setMonth] = useState(currentMonth());
  const { data, isLoading, error } = useDashboard(month);
  const months = Array.from({ length: MONTHS_BACK }, (_, i) => shiftMonth(currentMonth(), -i));

  return (
    <>
      <PageHeader
        title={t('dashboard.title')}
        sub={<span>{formatLongDate(new Date())}</span>}
        actions={
          <>
            <label className="field inline">
              {t('dashboard.month')}
              <select className="select" value={month} onChange={(e) => setMonth(e.target.value)}>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {formatMonth(m)}
                  </option>
                ))}
              </select>
            </label>
            <Link className="btn primary" to={ROUTES.ledger}>
              {t('dashboard.goToLedger')}
            </Link>
          </>
        }
      />

      {isLoading && <Loading />}
      {error && <ErrorBanner error={error} />}
      {data && (
        <>
          <section className="grid-kpi">
            <Kpi label={t('dashboard.liquidity')} value={formatMoney(data.totalBalanceCents)} hint={t('dashboard.accountsCount', { count: data.accounts.length })} />
            <Kpi label={t('dashboard.monthIn', { month: formatMonth(month) })} value={formatMoney(data.monthInCents)} tone="in" />
            <Kpi label={t('dashboard.monthOut', { month: formatMonth(month) })} value={formatMoney(data.monthOutCents)} tone="out" />
            <Kpi label={t('dashboard.receivables')} value={formatMoney(data.receivables.totalCents)} tone="warn" hint={t('dashboard.invoicesCount', { count: data.receivables.invoices.length })} />
            <Kpi label={t('dashboard.debts')} value={formatMoney(data.debts.totalCents)} hint={t('dashboard.debtsCount', { count: data.debts.count })} />
          </section>

          <section className="grid-2">
            <div className="card">
              <div className="card-head">
                <h2>{t('dashboard.balances')}</h2>
                <Link className="small" to={ROUTES.accounts}>
                  {t('dashboard.manageAccounts')}
                </Link>
              </div>
              {data.accounts.length === 0 ? (
                <Empty>
                  {t('dashboard.noAccounts')} <Link to={ROUTES.accounts}>{t('nav.accounts')}</Link>
                </Empty>
              ) : (
                <div className="table-wrap">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>{t('fields.company')}</th>
                        <th>{t('fields.account')}</th>
                        <th>{t('fields.accountType')}</th>
                        <th className="num">{t('dashboard.balance')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.accounts.map((a) => (
                        <tr key={a.id}>
                          <td className="strong">{a.companyName ?? '—'}</td>
                          <td>
                            <Link to={ROUTES.ledgerFor(a.id)}>{a.name}</Link>
                          </td>
                          <td>{t(`accountTypes.${a.type}`)}</td>
                          <td className={`num strong${a.balanceCents < 0 ? ' tone-out' : ''}`}>{formatMoney(a.balanceCents)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="stack">
              <div className="card">
                <div className="card-head">
                  <h2>{t('dashboard.recent')}</h2>
                  <Link className="small" to={ROUTES.ledger}>
                    {t('dashboard.all')}
                  </Link>
                </div>
                {data.recentMovements.length === 0 ? (
                  <Empty>{t('dashboard.noMovements')}</Empty>
                ) : (
                  <table className="tbl">
                    <tbody>
                      {data.recentMovements.map((m) => (
                        <tr key={m.id}>
                          <td className="muted nowrap">{formatShortDate(m.date)}</td>
                          <td>
                            <span className="strong">{m.clientName ?? m.beneficiary ?? m.operation ?? movementCategoryLabel(t, m)}</span>
                            {m.details && <> · {m.details}</>}
                            <div className="small muted">
                              {m.accountName} · {movementCategoryLabel(t, m)}
                            </div>
                          </td>
                          <td className={`num strong ${m.direction === DIRECTIONS.IN ? 'tone-in' : 'tone-out'}`}>
                            {m.direction === DIRECTIONS.IN ? '+' : '−'} {formatMoney(m.amountCents)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="card">
                <h2 style={{ marginBottom: 12 }}>{t('dashboard.toCollect')}</h2>
                {data.receivables.invoices.length === 0 ? (
                  <Empty>{t('dashboard.nothingToCollect')}</Empty>
                ) : (
                  <table className="tbl">
                    <tbody>
                      {data.receivables.invoices.map((i) => (
                        <tr key={i.id}>
                          <td>
                            <Link className="strong" to={ROUTES.client(i.clientId)}>
                              {i.clientName}
                            </Link>{' '}
                            · {t('dashboard.invoiceShort', { number: i.number })} · {formatDate(i.date)}
                          </td>
                          <td className="num">
                            <Badge tone="warn">{formatMoney(i.dueCents)}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}
