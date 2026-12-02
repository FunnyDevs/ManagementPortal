import { centsToInput, parseAmountToCents } from '@sater/shared';

export interface Option {
  value: number | string;
  label: string;
}

export type FormValues = Record<string, unknown>;

interface BaseField {
  name: string;
  /** Chiave di traduzione dell'etichetta. */
  label: string;
  required?: boolean;
  /** Chiave di traduzione di un testo d'aiuto sotto il campo. */
  hint?: string;
  full?: boolean;
  visible?: (values: FormValues) => boolean;
}

export type FieldDef =
  | (BaseField & { type: 'text' | 'email' | 'textarea' | 'date' | 'money' | 'percent' | 'integer' })
  | (BaseField & {
      type: 'select';
      options: Option[] | ((values: FormValues) => Option[]);
      /** Chiave di traduzione dell'opzione vuota (se assente il campo è obbligatorio). */
      emptyLabel?: string;
    })
  | (BaseField & { type: 'checkbox' })
  | (BaseField & { type: 'multiselect'; options: Option[] });

export type FieldErrors = Record<string, string>;

/** Valore iniziale del campo nel form a partire dal dato dell'entità. */
export function toFormValue(field: FieldDef, value: unknown): unknown {
  switch (field.type) {
    case 'money':
    case 'percent': // punti base: stessa scala a 2 decimali dei centesimi
      return centsToInput(value as number | null | undefined);
    case 'integer':
      return value === null || value === undefined ? '' : String(value);
    case 'select':
      return value === null || value === undefined ? '' : String(value);
    case 'checkbox':
      return Boolean(value);
    case 'multiselect':
      return Array.isArray(value) ? value : [];
    default:
      return value ?? '';
  }
}

/**
 * Converte i valori del form nel payload per l'API; gli errori di formato sono restituiti per campo.
 * I campi vuoti diventano `undefined`, così gli schemi condivisi applicano default e null.
 */
export function toPayload(fields: FieldDef[], values: FormValues): { payload: FormValues; errors: FieldErrors } {
  const payload: FormValues = {};
  const errors: FieldErrors = {};
  for (const field of fields) {
    if (field.visible && !field.visible(values)) {
      payload[field.name] = undefined;
      continue;
    }
    const raw = values[field.name];
    switch (field.type) {
      case 'money':
      case 'percent': {
        const text = String(raw ?? '');
        const cents = parseAmountToCents(text);
        if (text.trim() !== '' && cents === null) errors[field.name] = 'invalid_amount';
        payload[field.name] = cents ?? undefined;
        break;
      }
      case 'integer': {
        const text = String(raw ?? '').trim();
        payload[field.name] = text === '' ? undefined : Number(text);
        break;
      }
      case 'select': {
        const text = String(raw ?? '');
        const numeric = text !== '' && /^\d+$/.test(text);
        payload[field.name] = text === '' ? undefined : numeric ? Number(text) : text;
        break;
      }
      case 'checkbox':
        payload[field.name] = Boolean(raw);
        break;
      case 'multiselect':
        payload[field.name] = Array.isArray(raw) ? raw : [];
        break;
      default: {
        const text = String(raw ?? '').trim();
        payload[field.name] = text === '' ? undefined : text;
      }
    }
    if (field.required && payload[field.name] === undefined && !errors[field.name]) {
      errors[field.name] = 'required';
    }
  }
  return { payload, errors };
}
