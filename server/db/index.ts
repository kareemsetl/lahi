/**
 * SQLite connection shared by the API server and the ETL.
 *
 * DATABASE_PATH points at the .db file (default ./data/lahi.db). WAL mode lets the
 * daily ETL write while the API keeps serving reads; busy_timeout makes both sides
 * wait briefly instead of failing when they overlap.
 */

import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import * as schema from './schema';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const DATABASE_PATH = path.resolve(
  process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'lahi.db'),
);

fs.mkdirSync(path.dirname(DATABASE_PATH), { recursive: true });

export const sqlite = new Database(DATABASE_PATH);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('busy_timeout = 5000');
sqlite.pragma('synchronous = NORMAL');
sqlite.pragma('foreign_keys = ON');

export const db = drizzle(sqlite, { schema });

/** Apply etl/schema.sql. Idempotent: every statement is CREATE ... IF NOT EXISTS. */
export function initSchema(): void {
  const sqlPath = path.join(__dirname, '..', '..', 'etl', 'schema.sql');
  sqlite.exec(fs.readFileSync(sqlPath, 'utf-8'));
}

export function checkConnection(): boolean {
  try {
    sqlite.prepare('SELECT 1').get();
    return true;
  } catch (error) {
    console.error('Database check failed:', error);
    return false;
  }
}
