import type { z } from 'zod';
import { validationError } from './errors';

/** Valida un input con uno schema zod; in caso di errore lancia un AppError con i dettagli per campo. */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw validationError(
    result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      code: issue.code,
      message: issue.message,
    })),
  );
}
