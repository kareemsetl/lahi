#!/usr/bin/env node
/**
 * LAHI ETL CLI
 *
 * Usage:
 *   npm run etl                  # Full run: scrape → parse → enrich → filter → load
 *   npm run etl:scrape           # Scrape only (download xlsx)
 *   npm run etl:load -- <file>   # Load only (from existing xlsx file)
 *   npm run etl:init             # Create tables and seed the product mapping cache
 *   npm run etl:enrich           # Enrich every filing in the DB that lacks a product mapping
 *
 * Environment:
 *   DATABASE_PATH         SQLite file (default: ./data/lahi.db)
 *   LANDING_DIR           Directory for xlsx files (default: ./data/landing)
 */

import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import type { Database } from 'better-sqlite3';
import { sqlite, initSchema, DATABASE_PATH } from '../server/db';
import { scrapeLdi } from './scrape';
import { parseLdiXlsx } from './parse';
import type { FilingRow } from './parse';
import { EtlLoader } from './load';
import { enrichNewFilings, isHomeownersProduct, saveMappings } from './enrich_products';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const LANDING_DIR = process.env.LANDING_DIR || path.join(process.cwd(), 'data', 'landing');
const SEED_PATH = path.join(__dirname, 'seed', 'product_mapping.json');

/**
 * Create tables if missing and seed product_mapping from the checked-in JSON on
 * first run, so a fresh database does not re-scrape thousands of detail pages.
 */
function initDb(db: Database): void {
  initSchema();
  const count = (db.prepare('SELECT COUNT(*) AS n FROM product_mapping').get() as { n: number }).n;
  if (count === 0 && fs.existsSync(SEED_PATH)) {
    const seed = JSON.parse(fs.readFileSync(SEED_PATH, 'utf-8')) as Record<string, {
      filingNumber: string;
      briefDescription: string;
      lineOfBusiness: string;
      itemType: string;
      finalAction: string;
      isHomeowners: boolean;
    }>;
    const rows = Object.values(seed);
    saveMappings(db, rows);
    console.log(`  🌱 Seeded product_mapping with ${rows.length} cached filings`);
  }
}

async function enrichIfNeeded(db: Database, filings: FilingRow[]): Promise<void> {
  const filingNumbers = filings.map((f) => f.filing_number).filter(Boolean);
  const result = await enrichNewFilings(db, filingNumbers);

  if (result.fetched > 0) {
    console.log(`  ✅ Enriched ${result.fetched} new filing(s): ${result.homeowners} homeowners, ${result.nonHomeowners} non-homeowners, ${result.failed} failed`);
  } else {
    console.log(`  ✓ All ${result.alreadyCached} filings already in product mapping — no enrichment needed`);
  }
}

/**
 * Keep only true Homeowners filings. The LDI "Homeowners" search also returns
 * Dwelling, Mobile Home, Renters, Condo, etc.; product_mapping (enriched from
 * detail pages) says which is which.
 */
function filterHomeowners(db: Database, filings: FilingRow[]): FilingRow[] {
  const rows = db.prepare('SELECT filing_number, brief_description FROM product_mapping').all() as {
    filing_number: string;
    brief_description: string | null;
  }[];
  // Apply the current rule to cached descriptions, so a rule change takes effect
  // without re-fetching every detail page.
  const mapping = new Map(rows.map((r) => [r.filing_number, isHomeownersProduct(r.brief_description)]));

  const filtered = filings.filter((f) => mapping.get(f.filing_number) === true);
  console.log(`  🏠 Homeowners filter: ${filtered.length} kept, ${filings.length - filtered.length} excluded (non-homeowners or unknown)`);
  return filtered;
}

function printSummary(result: ReturnType<EtlLoader['run']>, sourceFile: string): void {
  console.log(`  Carriers upserted:      ${result.carriersUpserted}`);
  console.log(`  Filings upserted:       ${result.filingsUpserted}`);
  console.log(`  Classifications:        ${result.classificationsUpserted}`);
  console.log(`  Gold metrics computed:  ${result.goldMetricsComputed}`);
  console.log(`  Source file:            ${sourceFile}`);
  console.log(`  Database:               ${DATABASE_PATH}`);
}

async function loadFile(db: Database, filepath: string): Promise<void> {
  console.log('━━━ Parse ━━━');
  const filings = parseLdiXlsx(filepath);
  console.log(`  Parsed ${filings.length} filing rows\n`);

  console.log('━━━ Enrich ━━━');
  await enrichIfNeeded(db, filings);
  console.log();

  console.log('━━━ Filter ━━━');
  const homeownersFilings = filterHomeowners(db, filings);
  console.log();

  console.log('━━━ Load ━━━');
  const sourceFile = path.basename(filepath);
  const result = new EtlLoader(db).run(homeownersFilings, sourceFile);
  console.log();

  console.log('━━━ ETL Complete ━━━');
  printSummary(result, sourceFile);
}

async function fullRun(db: Database): Promise<void> {
  console.log('🚀 Starting full ETL run...\n');
  initDb(db);

  console.log('━━━ Scrape ━━━');
  const scrapeResult = await scrapeLdi(LANDING_DIR);
  console.log();

  await loadFile(db, scrapeResult.filepath);
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'full';

  switch (command) {
    case 'full':
      await fullRun(sqlite);
      break;
    case 'scrape': {
      const result = await scrapeLdi(LANDING_DIR);
      console.log(`\n✅ Scraped to: ${result.filepath}`);
      console.log(`   Size: ${result.fileSize.toLocaleString()} bytes`);
      break;
    }
    case 'load': {
      const filepath = args[1];
      if (!filepath) {
        console.error('❌ Usage: npm run etl:load -- <filepath>');
        process.exit(1);
      }
      if (!fs.existsSync(filepath)) {
        console.error(`❌ File not found: ${filepath}`);
        process.exit(1);
      }
      initDb(sqlite);
      console.log(`📂 Loading from: ${filepath}\n`);
      await loadFile(sqlite, filepath);
      break;
    }
    case 'init':
      console.log('🔧 Initializing database...');
      initDb(sqlite);
      console.log(`✅ Database ready at ${DATABASE_PATH}`);
      break;
    case 'enrich': {
      initDb(sqlite);
      const rows = sqlite.prepare('SELECT filing_number FROM filings WHERE filing_number IS NOT NULL').all() as { filing_number: string }[];
      console.log(`📋 Found ${rows.length} filings in DB`);
      const r = await enrichNewFilings(sqlite, rows.map((x) => x.filing_number));
      console.log(`\n━━━ Enrichment Complete ━━━`);
      console.log(`  Already cached: ${r.alreadyCached}  Fetched: ${r.fetched}  Homeowners: ${r.homeowners}  Non-homeowners: ${r.nonHomeowners}  Failed: ${r.failed}`);
      if (r.failedIds.length > 0) console.log(`  Failed IDs: ${r.failedIds.join(', ')}`);
      break;
    }
    default:
      console.error(`Unknown command: ${command}`);
      console.error('Commands: full, scrape, load, init, enrich');
      process.exit(1);
  }

  sqlite.close();
  process.exit(0);
}

main().catch((err) => {
  console.error('\n❌ ETL failed:', err.message);
  console.error(err.stack);
  process.exit(1);
});
