import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { companyInputSchema, type Company, type CompanyInput } from '@sater/shared';
import { companiesApi, useCompanies } from '../../api/queries';
import { Icon } from '../../components/Icon';
import { FormModal } from '../../components/form/FormModal';
import type { FieldDef } from '../../components/form/fields';
import { Badge, DeleteButton, Empty, ErrorBanner, IconButton, Loading, PageHeader } from '../../components/ui';

const FIELDS: FieldDef[] = [
  { name: 'name', label: 'fields.companyName', type: 'text', required: true },
  { name: 'vatNumber', label: 'fields.vatNumber', type: 'text' },
  { name: 'active', label: 'fields.active', type: 'checkbox' },
  { name: 'notes', label: 'fields.notes', type: 'textarea' },
];

export function CompaniesPage() {
  const { t } = useTranslation();
  const { data, isLoading, error } = useCompanies();
  const save = companiesApi.useSave();
  const remove = companiesApi.useRemove();
  const [editing, setEditing] = useState<Company | 'new' | null>(null);

  return (
    <>
      <PageHeader
        title={t('companies.title')}
        sub={t('companies.subtitle')}
        actions={
          <button type="button" className="btn primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} />
            {t('companies.new')}
          </button>
        }
      />
      <section className="card">
        {isLoading && <Loading />}
        {error && <ErrorBanner error={error} />}
        {data && data.length === 0 && <Empty>{t('companies.empty')}</Empty>}
        {data && data.length > 0 && (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t('fields.companyName')}</th>
                  <th>{t('fields.vatNumber')}</th>
                  <th>{t('fields.notes')}</th>
                  <th>{t('fields.status')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.map((company) => (
                  <tr key={company.id}>
                    <td className="strong">{company.name}</td>
                    <td>{company.vatNumber ?? '—'}</td>
                    <td className="muted">{company.notes ?? ''}</td>
                    <td>
                      <Badge tone={company.active ? 'ok' : 'neutral'}>
                        {t(company.active ? 'common.active' : 'common.inactive')}
                      </Badge>
                    </td>
                    <td>
                      <div className="row-actions">
                        <IconButton icon="edit" label={t('actions.edit')} onClick={() => setEditing(company)} />
                        <DeleteButton
                          message={t('companies.confirmDelete', { name: company.name })}
                          onConfirm={() => remove.mutateAsync(company.id)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <FormModal<CompanyInput>
          title={t(editing === 'new' ? 'companies.new' : 'companies.edit')}
          fields={FIELDS}
          schema={companyInputSchema}
          initial={editing === 'new' ? { active: true } : editing}
          onSubmit={(input) => save.mutateAsync({ id: editing === 'new' ? undefined : editing.id, input })}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
