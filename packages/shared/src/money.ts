/** Gli importi sono sempre gestiti come interi in centesimi per evitare errori di arrotondamento. */

const CENTS_PER_UNIT = 100;

export function centsToUnits(cents: number): number {
  return cents / CENTS_PER_UNIT;
}

export function unitsToCents(units: number): number {
  return Math.round(units * CENTS_PER_UNIT);
}

/**
 * Converte un importo scritto dall'utente in centesimi.
 * Accetta sia "1.234,56" (formato italiano) sia "1234.56".
 * Restituisce null se il testo non è un numero valido.
 */
export function parseAmountToCents(input: string): number | null {
  const raw = input.replace(/[\s€]/g, '');
  if (raw === '') return null;
  const normalized = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw;
  if (!/^-?\d+(\.\d{0,2})?$/.test(normalized)) return null;
  return unitsToCents(Number(normalized));
}

/** Rappresentazione modificabile di un importo (es. "1234,56"), senza separatore delle migliaia. */
export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return '';
  return centsToUnits(cents).toFixed(2).replace('.', ',');
}

/** Aliquote IVA in punti base (1% = 100), così i calcoli restano su interi. */
export const VAT = {
  BASIS_POINTS_100: 10_000,
  DEFAULT_RATE_BP: 2_200,
} as const;

/** Imponibile di un importo IVA inclusa. */
export function netOfVat(grossCents: number, rateBp: number): number {
  return Math.round((grossCents * VAT.BASIS_POINTS_100) / (VAT.BASIS_POINTS_100 + rateBp));
}

/** Parte IVA di un importo IVA inclusa. */
export function vatOf(grossCents: number, rateBp: number): number {
  return grossCents - netOfVat(grossCents, rateBp);
}
