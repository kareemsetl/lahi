#!/usr/bin/env node
/**
 * LAHI ETL CLI
 *
 * Usage:
 *   npm run etl                  # Full run: scrape → parse → enrich → filter → load
 *   npm run etl:scrape           # Scrape only (download xlsx)
 *   npm run etl:load -- <file>   # Load only (from existing xlsx file)
 *   npm run etl:init             # Initialize database tables
 *
 * Environment:
 *   DATABASE_URL          Postgres connection string (required for load/init)
 *   LANDING_DIR           Directory for xlsx files (default: ./data/landing)
 */

import 'dotenv/config';
import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { scrapeLdi } from './scrape';
import { parseLdiXlsx } from './parse';
import type { FilingRow } from './parse';
import { EtlLoader } from './load';
import { enrichNewFilings } from './enrich_products';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LANDING_DIR = process.env.LANDING_DIR || path.join(process.cwd(), 'data', 'landing');

function getPool(): Pool {
  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL environment variable is required');
    console.error('   Example: DATABASE_URL=postgresql://user:***@localhost:5432/lahi_db');
    process.exit(1);
  }

  const useSsl = process.env.PG_SSL === 'true' || process.env.NODE_ENV === 'production';
  const rejectUnauthorized = process.env.PG_SSL_REJECT_UNAUTHORIZED !== 'false';

  return new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: useSsl ? { rejectUnauthorized } : undefined,
    max: 5,
    connectionTimeoutMillis: 10000,
  });
}

async function initDb(pool: Pool): Promise<void> {
  console.log('🔧 Initializing database...');
  const sqlPath = path.join(__dirname, 'init-db.sql');
  const sql = fs.readFileSync(sqlPath, 'utf-8');

  const client = await pool.connect();
  try {
    await client.query(sql);
    console.log('✅ Database initialized successfully');
    console.log('   Schemas: silver, gold');
    console.log('   Tables: stg_carriers, stg_filings, filing_classifications,');
    console.log('           product_mapping,');
    console.log('           carrier_cumulative_metrics, carrier_product_cumulative_metrics,');
    console.log('           statewide_summary');
    console.log('   Materialized views: classification_summary, monthly_market_trend,');
    console.log('                      carrier_monthly_history');
  } finally {
    client.release();
  }
}

/**
 * Enrich any filing numbers not yet in silver.product_mapping.
 * Only fetches detail pages for NEW filings — cached ones are skipped.
 */
async function enrichIfNeeded(pool: Pool, filings: FilingRow[]): Promise<void> {
  const filingNumbers = filings.map(f => f.filing_number).filter(Boolean);
  const result = await enrichNewFilings(pool, filingNumbers);

  if (result.fetched > 0) {
    console.log(`  ✅ Enriched ${result.fetched} new filing(s): ${result.homeowners} homeowners, ${result.nonHomeowners} non-homeowners, ${result.failed} failed`);
  } else {
    console.log(`  ✓ All ${result.alreadyCached} filings already in product mapping — no enrichment needed`);
  }
}

/**
 * Filter filings to only true Homeowners using the product_mapping table.
 * The LDI "Homeowners" search returns all residential property products
 * (Dwelling, Mobile Home, Renters, Condo, etc.). The product mapping
 * (enriched from LDI detail pages) tells us the actual product type.
 */
async function filterHomeowners(pool: Pool, filings: FilingRow[]): Promise<FilingRow[]> {
  const result = await pool.query('SELECT filing_number, is_homeowners FROM silver.product_mapping');
  const mapping: Map<string, boolean> = new Map(result.rows.map(r => [r.filing_number, r.is_homeowners]));

  const before = filings.length;
  const filtered = filings.filter((f) => {
    const isHomeowners = mapping.get(f.filing_number);
    if (isHomeowners === undefined) return false; // Unknown product — exclude (conservative)
    return isHomeowners;
  });

  const excluded = before - filtered.length;
  console.log(`  🏠 Homeowners filter: ${filtered.length} kept, ${excluded} excluded (non-homeowners or unknown)`);
  return filtered;
}

async function fullRun(pool: Pool): Promise<void> {
  console.log('🚀 Starting full ETL run...\n');

  // Ensure product_mapping table exists (self-bootstrapping for fresh DBs)
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS silver.product_mapping (
        filing_number TEXT PRIMARY KEY,
        brief_description TEXT,
        line_of_business TEXT,
        item_type TEXT,
        final_action TEXT,
        is_homeowners BOOLEAN DEFAULT false,
        enriched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
  } finally {
    client.release();
  }

  // Step 1: Scrape
  console.log('━━━ Step 1: Scrape ━━━');
  const scrapeResult = await scrapeLdi(LANDING_DIR);
  console.log();

  // Step 2: Parse
  console.log('━━━ Step 2: Parse ━━━');
  const filings = parseLdiXlsx(scrapeResult.filepath);
  console.log(`  Parsed ${filings.length} filing rows`);
  console.log();

  // Step 3: Enrich (only new filings not yet in product_mapping)
  console.log('━━━ Step 3: Enrich ━━━');
  await enrichIfNeeded(pool, filings);
  console.log();

  // Step 4: Filter to homeowners-only
  console.log('━━━ Step 4: Filter ━━━');
  const homeownersFilings = await filterHomeowners(pool, filings);
  console.log();

  // Step 5: Load
  console.log('━━━ Step 5: Load ━━━');
  const loader = new EtlLoader(pool);
  const sourceFile = path.basename(scrapeResult.filepath);
  const result = await loader.run(homeownersFilings, sourceFile);
  console.log();

  // Summary
  console.log('━━━ ETL Complete ━━━');
  console.log(`  Carriers upserted:      ${result.carriersUpserted}`);
  console.log(`  Filings upserted:       ${result.filingsUpserted}`);
  console.log(`  Classifications:        ${result.classificationsUpserted}`);
  console.log(`  Gold metrics computed:  ${result.goldMetricsComputed}`);
  console.log(`  Source file:            ${sourceFile}`);
}

async function loadOnly(pool: Pool, filepath: string): Promise<void> {
  console.log(`📂 Loading from: ${filepath}\n`);

  if (!fs.existsSync(filepath)) {
    console.error(`❌ File not found: ${filepath}`);
    process.exit(1);
  }

  const filings = parseLdiXlsx(filepath);
  console.log(`  Parsed ${filings.length} filing rows\n`);

  // Enrich any new filings
  console.log('━━━ Enrich ━━━');
  await enrichIfNeeded(pool, filings);
  console.log();

  // Filter to homeowners-only
  console.log('━━━ Filter ━━━');
  const homeownersFilings = await filterHomeowners(pool, filings);
  console.log();

  const loader = new EtlLoader(pool);
  const sourceFile = path.basename(filepath);
  const result = await loader.run(homeownersFilings, sourceFile);

  console.log('\n━━━ Load Complete ━━━');
  console.log(`  Carriers upserted:      ${result.carriersUpserted}`);
  console.log(`  Filings upserted:       ${result.filingsUpserted}`);
  console.log(`  Classifications:        ${result.classificationsUpserted}`);
  console.log(`  Gold metrics computed:  ${result.goldMetricsComputed}`);
}

async function scrapeOnly(): Promise<void> {
  const result = await scrapeLdi(LANDING_DIR);
  console.log(`\n✅ Scraped to: ${result.filepath}`);
  console.log(`   Size: ${result.fileSize.toLocaleString()} bytes`);
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'full';

  switch (command) {
    case 'full':
      await fullRun(getPool());
      break;
    case 'scrape':
      await scrapeOnly();
      break;
    case 'load': {
      const filepath = args[1];
      if (!filepath) {
        console.error('❌ Usage: npm run etl:load -- <filepath>');
        process.exit(1);
      }
      await loadOnly(getPool(), filepath);
      break;
    }
    case 'init':
      await initDb(getPool());
      break;
    default:
      console.error(`Unknown command: ${command}`);
      console.error('Commands: full, scrape, load, init');
      process.exit(1);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error('\n❌ ETL failed:', err.message);
  console.error(err.stack);
  process.exit(1);
});
