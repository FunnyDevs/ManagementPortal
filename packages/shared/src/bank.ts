/** Utility per i dati bancari. */

const IBAN_REGEX = /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/;
/** BIC/SWIFT: 4 lettere banca, 2 lettere paese, 2 caratteri località, 3 opzionali di filiale. */
const SWIFT_REGEX = /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/;
const IBAN_MOD = 97n;
const IBAN_VALID_REMAINDER = 1n;
const LETTER_OFFSET = 55; // 'A' (65) → 10

/** Rimuove spazi e porta in maiuscolo (forma in cui IBAN e SWIFT vengono salvati). */
export function normalizeBankCode(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase();
}

/** Verifica formato e cifre di controllo (ISO 13616, mod 97). */
export function isValidIban(value: string): boolean {
  const iban = normalizeBankCode(value);
  if (!IBAN_REGEX.test(iban)) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  const digits = rearranged.replace(/[A-Z]/g, (ch) => String(ch.charCodeAt(0) - LETTER_OFFSET));
  return BigInt(digits) % IBAN_MOD === IBAN_VALID_REMAINDER;
}

export function isValidSwift(value: string): boolean {
  return SWIFT_REGEX.test(normalizeBankCode(value));
}

/** IBAN in gruppi di 4 caratteri per la lettura. */
export function formatIban(iban: string): string {
  return normalizeBankCode(iban).replace(/(.{4})/g, '$1 ').trim();
}
