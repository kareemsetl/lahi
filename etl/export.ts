#!/usr/bin/env node
/**
 * LAHI static export
 *
 * Writes everything the site and data consumers need into one directory, so the
 * site can be hosted as static files and the data downloaded without an API:
 *
 *   JSON (read by the site)  summary, carriers, products, classifications,
 *                            trends, history, filings, meta
 *   CSV (for people)         filings, carriers, carrier_products,
 *                            monthly_trend, classification_summary
 *   lahi.db                  the full SQLite database
 *   ldi_homeowners_latest.xlsx  the raw LDI export, when one is in LANDING_DIR
 *
 * Usage:
 *   npm run export               # writes to ./public/data
 *   npm run export -- <outDir>
 */

import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { sqlite, db, initSchema, DATABASE_PATH } from '../server/db';
import { analyzeFilingImpact } from '../server/filingImpact';
import {
  carrierCumulativeMetrics,
  carrierProductCumulativeMetrics,
  statewideSummary,
  filings as stgFilings,
  classificationSummary,
  monthlyMarketTrend,
} from '../server/db/schema';
import { asc, desc, eq, sql } from 'drizzle-orm';

const OUT_DIR = path.resolve(process.argv[2] || path.join(process.cwd(), 'public', 'data'));
const LANDING_DIR = process.env.LANDING_DIR ?? path.join(process.cwd(), 'data', 'landing');

type Row = Record<string, unknown>;

function writeJson(name: string, data: unknown): void {
  fs.writeFileSync(path.join(OUT_DIR, `${name}.json`), JSON.stringify(data));
}

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const s = Array.isArray(value) ? value.join('; ') : String(value as string | number | boolean);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function writeCsv(name: string, rows: Row[]): void {
  if (rows.length === 0) {
    fs.writeFileSync(path.join(OUT_DIR, `${name}.csv`), '');
    return;
  }
  const columns = Object.keys(rows[0]);
  const lines = [columns.join(','), ...rows.map((r) => columns.map((c) => csvCell(r[c])).join(','))];
  fs.writeFileSync(path.join(OUT_DIR, `${name}.csv`), lines.join('\n') + '\n');
}

/** Same order as SQLite's ORDER BY ... DESC: largest first, NULLs last. */
function byPctDesc(a: Row, b: Row): number {
  const x = a.cumulativeSince2020Pct;
  const y = b.cumulativeSince2020Pct;
  if (x === null || x === undefined) return y === null || y === undefined ? 0 : 1;
  if (y === null || y === undefined) return -1;
  return Number(y) - Number(x);
}

function carrierHistory(companyName: string) {
  return db.all<Row>(sql`
    WITH filings_with_cumulative AS (
      SELECT
        company_name,
        date(filing_date, 'start of month') AS month,
        final_change_pct,
        filing_date,
        filing_number,
        (EXP(SUM(LN(1 + COALESCE(final_change_pct, 0) / 100.0))
          OVER (ORDER BY filing_date, filing_number)) - 1) * 100 AS running_cumulative
      FROM filings
      WHERE company_name = ${companyName}
        AND product_line = 'Homeowners'
        AND filing_date >= '2020-01-01'
        AND filing_date IS NOT NULL
    )
    SELECT
      company_name AS "companyName",
      month,
      COUNT(*) AS "filingCount",
      ROUND(AVG(final_change_pct) FILTER (WHERE final_change_pct IS NOT NULL), 2) AS "avgChangePct",
      ROUND(MAX(running_cumulative), 2) AS "cumulativePct",
      'LA' AS "state"
    FROM filings_with_cumulative
    GROUP BY company_name, month
    ORDER BY month
  `);
}

function latestChange(carrierId: string) {
  return sqlite
    .prepare(
      `SELECT filing_date AS lastChangedDate,
              COALESCE(final_change_pct, requested_change_pct) AS lastChangedPct
         FROM filings
        WHERE carrier_id = ?
          AND ((final_change_pct IS NOT NULL AND final_change_pct <> 0)
            OR (requested_change_pct IS NOT NULL AND requested_change_pct <> 0))
        ORDER BY filing_date DESC
        LIMIT 1`,
    )
    .get(carrierId) as { lastChangedDate: string | null; lastChangedPct: number | null } | undefined;
}

function latestXlsx(): string | null {
  if (!fs.existsSync(LANDING_DIR)) return null;
  const files = fs
    .readdirSync(LANDING_DIR)
    .filter((f) => f.endsWith('.xlsx'))
    .sort();
  return files.length ? path.join(LANDING_DIR, files[files.length - 1]) : null;
}

async function main() {
  initSchema();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const latest = await db
    .select({ asOfDate: carrierCumulativeMetrics.asOfDate })
    .from(carrierCumulativeMetrics)
    .orderBy(desc(carrierCumulativeMetrics.asOfDate))
    .limit(1);
  const asOfDate = latest[0]?.asOfDate ?? null;

  const summary = (await db.select().from(statewideSummary).orderBy(desc(statewideSummary.asOfDate)).limit(1))[0] ?? null;

  const carrierRows = asOfDate
    ? await db.select().from(carrierCumulativeMetrics).where(eq(carrierCumulativeMetrics.asOfDate, asOfDate))
    : [];
  const productRows = asOfDate
    ? await db
        .select()
        .from(carrierProductCumulativeMetrics)
        .where(eq(carrierProductCumulativeMetrics.asOfDate, asOfDate))
    : [];

  const productsByCarrier = new Map<string, typeof productRows>();
  for (const p of productRows) {
    if (!p.carrierId) continue;
    const list = productsByCarrier.get(p.carrierId) ?? [];
    list.push(p);
    productsByCarrier.set(p.carrierId, list);
  }

  const carriers = carrierRows
    .map((c) => {
      const change = latestChange(c.carrierId);
      return {
        ...c,
        lastChangedDate: change?.lastChangedDate ?? null,
        lastChangedPct: change?.lastChangedPct ?? null,
        products: productsByCarrier.get(c.carrierId) ?? [],
      };
    })
    .sort(byPctDesc);

  const products = [...new Set(productRows.map((p) => p.productLine).filter(Boolean))].sort();

  const history: Record<string, Row> = {};
  for (const c of carriers) {
    history[c.carrierId] = {
      carrierId: c.carrierId,
      companyName: c.companyName,
      history: c.companyName ? carrierHistory(c.companyName) : [],
    };
  }

  const classifications = await db.select().from(classificationSummary).orderBy(desc(classificationSummary.filingCount));
  const trends = await db.select().from(monthlyMarketTrend).orderBy(asc(monthlyMarketTrend.month));

  const filingRows = await db.select().from(stgFilings).orderBy(sql`${stgFilings.filingDate} IS NOT NULL`, desc(stgFilings.filingDate));
  const filings = filingRows.map((f) => ({ ...f, ...analyzeFilingImpact(f) }));

  writeJson('summary', summary);
  writeJson('carriers', carriers);
  writeJson('products', products);
  writeJson('history', history);
  writeJson('classifications', classifications);
  writeJson('trends', trends);
  writeJson('filings', filings);

  writeCsv('filings', filings as Row[]);
  writeCsv('carriers', carrierRows);
  writeCsv('carrier_products', productRows);
  writeCsv('monthly_trend', trends);
  writeCsv('classification_summary', classifications);

  // Fold the WAL into the main file so the copy is a complete database.
  sqlite.pragma('wal_checkpoint(TRUNCATE)');
  fs.copyFileSync(DATABASE_PATH, path.join(OUT_DIR, 'lahi.db'));

  const xlsx = latestXlsx();
  if (xlsx) fs.copyFileSync(xlsx, path.join(OUT_DIR, 'ldi_homeowners_latest.xlsx'));

  const lastFiling = filings.find((f) => f.filingDate)?.filingDate ?? null;
  const lastIngest = sqlite
    .prepare('SELECT MAX(completed_at) AS at, source_file AS file FROM ingestion_log')
    .get() as { at: string | null; file: string | null } | undefined;

  writeJson('meta', {
    exportedAt: new Date().toISOString(),
    asOfDate,
    lastIngestedAt: lastIngest?.at ?? null,
    sourceFile: lastIngest?.file ?? null,
    latestFilingDate: lastFiling,
    counts: { carriers: carriers.length, filings: filings.length, products: products.length },
    source: 'Louisiana Department of Insurance, P&C consumer rate filing search',
    sourceUrl: 'https://pcconsumerratefilingsearch.ldi.la.gov/',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    attribution: 'LAHI (github.com/kareemsetl/lahi), from Louisiana Department of Insurance rate filings',
  });

  console.log(`📦 Exported ${String(filings.length)} filings and ${String(carriers.length)} carriers to ${OUT_DIR}`);
  sqlite.close();
}

main().catch((err: unknown) => {
  console.error('❌ Export failed:', err);
  process.exit(1);
});
