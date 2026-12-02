import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ACCOUNT_TYPE_VALUES,
  ACCOUNT_TYPES,
  accountInputSchema,
  formatIban,
  type Account,
  type AccountInput,
} from '@sater/shared';
import { accountsApi, useAccounts, useCompanies } from '../../api/queries';
import { Icon } from '../../components/Icon';
import { FormModal } from '../../components/form/FormModal';
import type { FieldDef, FormValues } from '../../components/form/fields';
import { Badge, DeleteButton, Empty, ErrorBanner, IconButton, Loading, PageHeader } from '../../components/ui';
import { companyOptions, enumOptions } from '../../lib/options';

const isBank = (values: FormValues) => values.type === ACCOUNT_TYPES.BANK;

export function AccountsPage() {
  const { t } = useTranslation();
  const { data, isLoading, error } = useAccounts();
  const { data: companies } = useCompanies();
  const save = accountsApi.useSave();
  const remove = accountsApi.useRemove();
  const [editing, setEditing] = useState<Account | 'new' | null>(null);

  const fields: FieldDef[] = [
    { name: 'name', label: 'fields.accountName', type: 'text', required: true },
    { name: 'type', label: 'fields.accountType', type: 'select', required: true, options: enumOptions(t, ACCOUNT_TYPE_VALUES, 'accountTypes') },
    {
      name: 'companyId',
      label: 'fields.company',
      type: 'select',
      required: true,
      options: companyOptions(companies),
      visible: isBank,
    },
    { name: 'iban', label: 'fields.iban', type: 'text', full: true, visible: isBank },
    { name: 'swift', label: 'fields.swift', type: 'text', visible: isBank },
    { name: 'uniqueCode', label: 'fields.uniqueCode', type: 'text', visible: isBank },
    { name: 'active', label: 'fields.active', type: 'checkbox' },
  ];

  return (
    <>
      <PageHeader
        title={t('accounts.title')}
        sub={t('accounts.subtitle')}
        actions={
          <button type="button" className="btn primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} />
            {t('accounts.new')}
          </button>
        }
      />
      <section className="card">
        {isLoading && <Loading />}
        {error && <ErrorBanner error={error} />}
        {data && data.length === 0 && <Empty>{t('accounts.empty')}</Empty>}
        {data && data.length > 0 && (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t('fields.accountName')}</th>
                  <th>{t('fields.accountType')}</th>
                  <th>{t('fields.company')}</th>
                  <th>{t('fields.iban')}</th>
                  <th>{t('fields.swift')}</th>
                  <th>{t('fields.uniqueCode')}</th>
                  <th>{t('fields.status')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.map((account) => (
                  <tr key={account.id}>
                    <td className="strong">{account.name}</td>
                    <td>{t(`accountTypes.${account.type}`)}</td>
                    <td>{account.companyName ?? '—'}</td>
                    <td className="nowrap">{account.iban ? formatIban(account.iban) : '—'}</td>
                    <td>{account.swift ?? '—'}</td>
                    <td>{account.uniqueCode ?? '—'}</td>
                    <td>
                      <Badge tone={account.active ? 'ok' : 'neutral'}>
                        {t(account.active ? 'common.active' : 'common.inactive')}
                      </Badge>
                    </td>
                    <td>
                      <div className="row-actions">
                        <IconButton icon="edit" label={t('actions.edit')} onClick={() => setEditing(account)} />
                        <DeleteButton
                          message={t('accounts.confirmDelete', { name: account.name })}
                          onConfirm={() => remove.mutateAsync(account.id)}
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
        <FormModal<AccountInput>
          title={t(editing === 'new' ? 'accounts.new' : 'accounts.edit')}
          fields={fields}
          schema={accountInputSchema}
          initial={
            editing === 'new'
              ? { type: ACCOUNT_TYPES.BANK, active: true }
              : editing
          }
          onSubmit={(input) =>
            save.mutateAsync({ id: editing === 'new' ? undefined : editing.id, input })
          }
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
