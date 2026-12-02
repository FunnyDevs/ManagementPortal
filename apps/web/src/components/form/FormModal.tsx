import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { Modal } from '../Modal';
import { apiErrorToForm, errorText, zodIssuesToErrors } from './errors';
import { toFormValue, toPayload, type FieldDef, type FieldErrors, type FormValues, type Option } from './fields';

interface FormModalProps<TPayload> {
  title: string;
  subtitle?: string;
  fields: FieldDef[];
  /** Valori iniziali (dati dell'entità o default); le chiavi sono i nomi dei campi. */
  initial?: object;
  /** Schema condiviso usato per validare il payload prima dell'invio. */
  schema?: z.ZodType;
  /** Valori fissi aggiunti al payload (es. l'id del cliente). */
  extra?: FormValues;
  submitLabel?: string;
  /** Contenuto aggiuntivo sotto i campi, calcolato dai valori correnti. */
  children?: (values: FormValues) => ReactNode;
  onSubmit: (payload: TPayload) => Promise<unknown>;
  onClose: () => void;
}

export function FormModal<TPayload>({
  title,
  subtitle,
  fields,
  initial = {},
  schema,
  extra = {},
  submitLabel,
  children,
  onSubmit,
  onClose,
}: FormModalProps<TPayload>) {
  const { t } = useTranslation();
  const formId = useId();
  const [values, setValues] = useState<FormValues>(() =>
    Object.fromEntries(fields.map((f) => [f.name, toFormValue(f, (initial as FormValues)[f.name])])),
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (name: string, value: unknown) => setValues((v) => ({ ...v, [name]: value }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setGeneral(null);
    const { payload, errors: formatErrors } = toPayload(fields, values);
    const fullPayload = { ...payload, ...extra };
    let fieldErrors = formatErrors;
    if (schema) {
      const result = schema.safeParse(fullPayload);
      if (!result.success) fieldErrors = { ...zodIssuesToErrors(result.error.issues), ...fieldErrors };
    }
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;
    setSaving(true);
    try {
      await onSubmit(fullPayload as TPayload);
      onClose();
    } catch (error) {
      const mapped = apiErrorToForm(error);
      setErrors(mapped.fields);
      setGeneral(mapped.general);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            {t('actions.cancel')}
          </button>
          <button type="submit" form={formId} className="btn primary" disabled={saving}>
            {submitLabel ?? t('actions.save')}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="stack">
        {general && <div className="banner error">{errorText(t, general)}</div>}
        <div className="form-grid">
          {fields
            .filter((f) => !f.visible || f.visible(values))
            .map((field) => (
              <Field key={field.name} field={field} values={values} error={errors[field.name]} onChange={set} />
            ))}
        </div>
        {children?.(values)}
      </form>
    </Modal>
  );
}

interface FieldProps {
  field: FieldDef;
  values: FormValues;
  error?: string;
  onChange: (name: string, value: unknown) => void;
}

function Field({ field, values, error, onChange }: FieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const value = values[field.name];
  const label = `${t(field.label)}${field.required ? ' *' : ''}`;
  const className = `field${field.full || field.type === 'textarea' || field.type === 'multiselect' ? ' full' : ''}${error ? ' has-error' : ''}`;
  const footer = (
    <>
      {field.hint && <span className="small">{t(field.hint)}</span>}
      {error && <span className="field-error">{errorText(t, error)}</span>}
    </>
  );

  if (field.type === 'checkbox') {
    return (
      <div className={className}>
        <label className="checkbox">
          <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(field.name, e.target.checked)} />
          {t(field.label)}
        </label>
        {footer}
      </div>
    );
  }

  if (field.type === 'multiselect') {
    const selected = (value as Array<number | string>) ?? [];
    const toggle = (option: Option) =>
      onChange(
        field.name,
        selected.includes(option.value) ? selected.filter((v) => v !== option.value) : [...selected, option.value],
      );
    return (
      <fieldset className={className} style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ marginBottom: 6 }}>{label}</legend>
        <div className="check-list">
          {field.options.length === 0 && <span className="small">{t('common.noOptions')}</span>}
          {field.options.map((option) => (
            <label key={option.value} className={`check-chip${selected.includes(option.value) ? ' on' : ''}`}>
              <input type="checkbox" checked={selected.includes(option.value)} onChange={() => toggle(option)} />
              {option.label}
            </label>
          ))}
        </div>
        {footer}
      </fieldset>
    );
  }

  let control: ReactNode;
  if (field.type === 'select') {
    const options = typeof field.options === 'function' ? field.options(values) : field.options;
    control = (
      <select id={id} className="select" value={String(value ?? '')} onChange={(e) => onChange(field.name, e.target.value)}>
        <option value="">{t(field.emptyLabel ?? 'common.select')}</option>
        {options.map((o) => (
          <option key={o.value} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    );
  } else if (field.type === 'textarea') {
    control = (
      <textarea id={id} className="textarea" value={String(value ?? '')} onChange={(e) => onChange(field.name, e.target.value)} />
    );
  } else {
    const numeric = field.type === 'money' || field.type === 'percent';
    const inputType = numeric || field.type === 'integer' ? 'text' : field.type;
    control = (
      <input
        id={id}
        className={`input${numeric ? ' money' : ''}`}
        type={inputType}
        inputMode={numeric ? 'decimal' : field.type === 'integer' ? 'numeric' : undefined}
        value={String(value ?? '')}
        onChange={(e) => onChange(field.name, e.target.value)}
      />
    );
  }

  return (
    <div className={className}>
      <label htmlFor={id}>{label}</label>
      {control}
      {footer}
    </div>
  );
}
