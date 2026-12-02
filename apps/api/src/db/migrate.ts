import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { env } from '../config/env';
import { db, sqlite } from './client';

/**
 * Applica le migrazioni con le chiavi esterne disattivate, come raccomandato da SQLite per
 * le ricostruzioni di tabella (il PRAGMA non ha effetto dentro la transazione della migrazione).
 * Al termine verifica l'integrità referenziale e riattiva i vincoli.
 */
export function runMigrations(): void {
  sqlite.pragma('foreign_keys = OFF');
  try {
    migrate(db, { migrationsFolder: resolve(process.cwd(), env.MIGRATIONS_PATH) });
    const violations = sqlite.pragma('foreign_key_check') as unknown[];
    if (violations.length > 0) {
      throw new Error(`Foreign key violations after migration: ${JSON.stringify(violations)}`);
    }
  } finally {
    sqlite.pragma('foreign_keys = ON');
  }
}

// Esecuzione diretta: `npm run db:migrate`
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  runMigrations();
  console.info('Migrazioni applicate.');
}
