import { sql } from 'drizzle-orm';
import type { AnySQLiteColumn } from 'drizzle-orm/sqlite-core';
import { DIRECTIONS } from '@sater/shared';
import { movements } from '../db/schema';

/** Importo con segno di un movimento: positivo per le entrate, negativo per le uscite. */
export const signedAmount = sql<number>`CASE WHEN ${movements.direction} = ${DIRECTIONS.IN} THEN ${movements.amountCents} ELSE -${movements.amountCents} END`;

/** Somma con segno dei movimenti (0 se non ce ne sono). */
export const signedSum = sql<number>`COALESCE(SUM(${signedAmount}), 0)`;

/** Somma di una colonna numerica (0 se non ci sono righe). */
export const sumOf = (column: AnySQLiteColumn) => sql<number>`COALESCE(SUM(${column}), 0)`;
