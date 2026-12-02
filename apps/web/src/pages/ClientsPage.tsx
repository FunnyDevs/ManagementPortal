import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { clientInputSchema, type Client, type ClientInput } from '@sater/shared';
import { clientsApi, useClients, useCompanies } from '../api/queries';
import { Icon } from '../components/Icon';
import { FormModal } from '../components/form/FormModal';
import { clientFields } from '../components/forms/clientFields';
import { Empty, ErrorBanner, Loading, PageHeader } from '../components/ui';
import { formatMoney } from '../lib/format';
import { ROUTES } from '../routes';

export function ClientsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, isLoading, error } = useClients();
  const { data: companies } = useCompanies();
  const save = clientsApi.useSave();
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!data || !q) return data ?? [];
    return data.filter((c) =>
      [c.name, c.vatNumber, c.email, c.contactName, ...c.companyNames].some((v) => v?.toLowerCase().includes(q)),
    );
  }, [data, search]);

  return (
    <>
      <PageHeader
        title={t('clients.title')}
        actions={
          <button type="button" className="btn primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={16} />
            {t('clients.new')}
          </button>
        }
      />
      <section className="card">
        <div className="card-head">
          <label className="field inline">
            {t('common.search')}
            <input className="input" style={{ width: 260 }} value={search} placeholder={t('clients.searchPlaceholder')} onChange={(e) => setSearch(e.target.value)} />
          </label>
        </div>
        {isLoading && <Loading />}
        {error && <ErrorBanner error={error} />}
        {data && filtered.length === 0 && <Empty>{t(data.length === 0 ? 'clients.empty' : 'common.noResults')}</Empty>}
        {filtered.length > 0 && (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t('fields.clientName')}</th>
                  <th>{t('clients.companies')}</th>
                  <th>{t('fields.email')}</th>
                  <th>{t('fields.phone')}</th>
                  <th className="num">{t('clients.invoiced')}</th>
                  <th className="num">{t('clients.due')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((client) => (
                  <tr key={client.id}>
                    <td className="strong">
                      <Link to={ROUTES.client(client.id)}>{client.name}</Link>
                    </td>
                    <td>{client.companyNames.join(', ') || '—'}</td>
                    <td>{client.email ?? '—'}</td>
                    <td>{client.phone ?? '—'}</td>
                    <td className="num">{formatMoney(client.invoicedCents)}</td>
                    <td className={`num${client.dueCents > 0 ? ' tone-warn strong' : ''}`}>{formatMoney(client.dueCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {creating && (
        <FormModal<ClientInput>
          title={t('clients.new')}
          fields={clientFields(companies)}
          schema={clientInputSchema}
          initial={{ companyIds: [] }}
          onSubmit={async (input) => {
            const client = (await save.mutateAsync({ input })) as Client;
            navigate(ROUTES.client(client.id));
          }}
          onClose={() => setCreating(false)}
        />
      )}
    </>
  );
}
