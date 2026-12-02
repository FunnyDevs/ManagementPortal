import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { env } from '../config/env';
import * as schema from './schema';

const databaseFile = resolve(process.cwd(), env.DATABASE_PATH);
mkdirSync(dirname(databaseFile), { recursive: true });

export const sqlite = new Database(databaseFile);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

export const db = drizzle(sqlite, { schema });

export type Db = typeof db;
/** Tipo del parametro delle transazioni sincrone di better-sqlite3. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
/** Qualunque esecutore di query: il db o una transazione. */
export type Executor = Db | Tx;
