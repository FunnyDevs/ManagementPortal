import type { TFunction } from 'i18next';
import type { z } from 'zod';
import { ERROR_CODES } from '@sater/shared';
import { ApiError } from '../../api/http';
import type { FieldErrors } from './fields';

/** Codici di zod tradotti con messaggi generici. */
const ZOD_CODE_KEYS: Record<string, string> = {
  too_small: 'required',
  invalid_type: 'required',
  too_big: 'too_long',
  invalid_format: 'invalid_format',
  invalid_value: 'invalid_value',
};

/** Un errore "custom" porta come messaggio un codice di errore applicativo. */
function issueKey(code: string, message?: string): string {
  if (code === 'custom' && message) return message;
  return ZOD_CODE_KEYS[code] ?? code;
}

export function zodIssuesToErrors(issues: z.core.$ZodIssue[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const path = String(issue.path[0] ?? '');
    if (!errors[path]) errors[path] = issueKey(issue.code, issue.message);
  }
  return errors;
}

/** Errori per campo e messaggio generale da un errore dell'API. */
export function apiErrorToForm(error: unknown): { fields: FieldErrors; general: string | null } {
  if (!(error instanceof ApiError)) return { fields: {}, general: ERROR_CODES.INTERNAL };
  const fields: FieldErrors = {};
  for (const detail of error.details) {
    if (detail.path && !fields[detail.path]) fields[detail.path] = issueKey(detail.code, detail.message);
  }
  const hasFieldErrors = Object.keys(fields).length > 0;
  return { fields, general: hasFieldErrors ? null : error.code };
}

/** Traduce un codice di errore (validazione o applicativo). */
export const errorText = (t: TFunction, code: string) => t(`errors.${code}`, { defaultValue: t('errors.generic') });
