import { ERROR_CODES, type ErrorCode } from '@sater/shared';

const HTTP_STATUS = {
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE: 422,
  INTERNAL: 500,
} as const;

export interface ErrorDetail {
  path: string;
  code: string;
  message?: string;
}

/** Errore applicativo: porta un codice (tradotto dal frontend) e lo status HTTP. */
export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly statusCode: number,
    public readonly details?: ErrorDetail[],
  ) {
    super(code);
    this.name = 'AppError';
  }
}

export const notFound = () => new AppError(ERROR_CODES.NOT_FOUND, HTTP_STATUS.NOT_FOUND);
export const inUse = () => new AppError(ERROR_CODES.IN_USE, HTTP_STATUS.CONFLICT);
export const duplicate = () => new AppError(ERROR_CODES.DUPLICATE, HTTP_STATUS.CONFLICT);
export const validationError = (details: ErrorDetail[]) =>
  new AppError(ERROR_CODES.VALIDATION, HTTP_STATUS.BAD_REQUEST, details);
/** Violazione di una regola di business su un campo specifico. */
export const ruleError = (code: ErrorCode, path: string) =>
  new AppError(code, HTTP_STATUS.UNPROCESSABLE, [{ path, code }]);
export const ruleViolation = (code: ErrorCode) => new AppError(code, HTTP_STATUS.UNPROCESSABLE);
export const internalError = () => new AppError(ERROR_CODES.INTERNAL, HTTP_STATUS.INTERNAL);

/** Traduce gli errori di vincolo di SQLite in errori applicativi. */
export function mapDatabaseError(err: unknown): AppError | null {
  // Drizzle può incapsulare l'errore del driver in `cause`.
  type DriverError = { code?: string; message?: string };
  const source = err as (DriverError & { cause?: DriverError }) | null;
  const driver = source?.code ? source : source?.cause;
  const code = driver?.code;
  // Le violazioni dovute a cascate possono avere il codice generico SQLITE_CONSTRAINT.
  const isForeignKey = code === 'SQLITE_CONSTRAINT_FOREIGNKEY' || /FOREIGN KEY/i.test(driver?.message ?? '');
  if (isForeignKey) return inUse();
  if (code === 'SQLITE_CONSTRAINT_UNIQUE' || code === 'SQLITE_CONSTRAINT_PRIMARYKEY') return duplicate();
  return null;
}
