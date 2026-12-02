import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CATEGORY_SCOPE_VALUES,
  CATEGORY_SCOPES,
  DIRECTION_VALUES,
  DIRECTIONS,
  categoryInputSchema,
  type Category,
  type CategoryInput,
} from '@sater/shared';
import { categoriesApi, useCategories } from '../../api/queries';
import { Icon } from '../../components/Icon';
import { FormModal } from '../../components/form/FormModal';
import type { FieldDef } from '../../components/form/fields';
import { Badge, DeleteButton, Empty, ErrorBanner, IconButton, Loading, PageHeader } from '../../components/ui';
import { categoryLabel } from '../../lib/labels';
import { enumOptions } from '../../lib/options';

export function CategoriesPage() {
  const { t } = useTranslation();
  const { data, isLoading, error } = useCategories();
  const save = categoriesApi.useSave();
  const remove = categoriesApi.useRemove();
  const [editing, setEditing] = useState<Category | 'new' | null>(null);

  const fields: FieldDef[] = [
    { name: 'name', label: 'fields.categoryName', type: 'text', required: true },
    { name: 'direction', label: 'fields.direction', type: 'select', required: true, options: enumOptions(t, DIRECTION_VALUES, 'directions') },
    { name: 'scope', label: 'fields.scope', type: 'select', required: true, options: enumOptions(t, CATEGORY_SCOPE_VALUES, 'scopes') },
    { name: 'sortOrder', label: 'fields.sortOrder', type: 'integer' },
    { name: 'clientRequired', label: 'fields.clientRequired', type: 'checkbox' },
    { name: 'beneficiaryRequired', label: 'fields.beneficiaryRequired', type: 'checkbox', hint: 'categories.beneficiaryHint' },
    { name: 'active', label: 'fields.active', type: 'checkbox' },
  ];

  return (
    <>
      <PageHeader
        title={t('categories.title')}
        sub={t('categories.subtitle')}
        actions={
          <button type="button" className="btn primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} />
            {t('categories.new')}
          </button>
        }
      />
      <section className="card">
        {isLoading && <Loading />}
        {error && <ErrorBanner error={error} />}
        {data && data.length === 0 && <Empty>{t('categories.empty')}</Empty>}
        {data && data.length > 0 && (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t('fields.categoryName')}</th>
                  <th>{t('fields.direction')}</th>
                  <th>{t('fields.scope')}</th>
                  <th>{t('categories.rules')}</th>
                  <th>{t('fields.status')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.map((category) => (
                  <tr key={category.id}>
                    <td className="strong">{categoryLabel(t, category)}</td>
                    <td>
                      <Badge tone={category.direction === DIRECTIONS.IN ? 'ok' : 'out'}>{t(`directions.${category.direction}`)}</Badge>
                    </td>
                    <td>{t(`scopes.${category.scope}`)}</td>
                    <td className="muted small">
                      {[category.clientRequired && t('fields.clientRequired'), category.beneficiaryRequired && t('fields.beneficiaryRequired')]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </td>
                    <td>
                      {category.code ? (
                        <Badge tone="neutral">{t('categories.systemBadge')}</Badge>
                      ) : (
                        <Badge tone={category.active ? 'ok' : 'neutral'}>{t(category.active ? 'common.active' : 'common.inactive')}</Badge>
                      )}
                    </td>
                    <td>
                      {!category.code && (
                        <div className="row-actions">
                          <IconButton icon="edit" label={t('actions.edit')} onClick={() => setEditing(category)} />
                          <DeleteButton
                            message={t('categories.confirmDelete', { name: category.name })}
                            onConfirm={() => remove.mutateAsync(category.id)}
                          />
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="note">{t('categories.systemNote')}</p>
      </section>

      {editing && (
        <FormModal<CategoryInput>
          title={t(editing === 'new' ? 'categories.new' : 'categories.edit')}
          fields={fields}
          schema={categoryInputSchema}
          initial={
            editing === 'new'
              ? { direction: DIRECTIONS.OUT, scope: CATEGORY_SCOPES.ANY, active: true, sortOrder: 0 }
              : editing
          }
          onSubmit={(input) => save.mutateAsync({ id: editing === 'new' ? undefined : editing.id, input })}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
