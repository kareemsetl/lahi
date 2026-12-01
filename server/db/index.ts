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

/** Columns added after the first release; CREATE TABLE IF NOT EXISTS won't add them to an existing file. */
const ADDED_COLUMNS: [table: string, column: string, type: string][] = [
  ['filings', 'filing_date', 'TEXT'],
  ['product_mapping', 'detailed_description', 'TEXT'],
  ['product_mapping', 'serff_tracking_number', 'TEXT'],
  ['product_mapping', 'company_reference', 'TEXT'],
  ['product_mapping', 'filing_provision', 'TEXT'],
  ['product_mapping', 'requested_impact_dollars', 'REAL'],
  ['product_mapping', 'final_impact_dollars', 'REAL'],
  ['product_mapping', 'date_status', 'TEXT'],
  ['product_mapping', 'detail_version', 'INTEGER DEFAULT 0'],
];

function addMissingColumns(): void {
  for (const [table, column, type] of ADDED_COLUMNS) {
    const columns = sqlite.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!columns.some((c) => c.name === column)) {
      sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
    }
  }
}

/** Apply etl/schema.sql, then add any columns an older database is missing. Idempotent. */
export function initSchema(): void {
  const sqlPath = path.join(__dirname, '..', '..', 'etl', 'schema.sql');
  const statements = fs.readFileSync(sqlPath, 'utf-8');
  // Indexes on added columns would fail before the column exists, so run the
  // table statements, migrate, then run the file again for the indexes.
  sqlite.exec(statements.replace(/^CREATE INDEX .*filing_date.*$/m, ''));
  addMissingColumns();
  sqlite.exec(statements);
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
