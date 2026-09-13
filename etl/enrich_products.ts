/**
 * Enrichment scraper: fetches detail pages for filings to extract
 * the actual product type (Brief Description field).
 *
 * The LDI "Homeowners" search returns all residential property products
 * (Homeowners Program, Dwelling Package, Home Choice, MobileHomeowners, etc.)
 * The xlsx export doesn't include the product name — only the detail page has it.
 *
 * Stores results in silver.product_mapping table (DB-backed, survives cron restarts).
 *
 * Usage:
 *   tsx etl/enrich_products.ts                 # CLI: enrich all filings in DB
 *   import { enrichNewFilings } from './enrich_products'  # Programmatic: enrich specific filing numbers
 */
import { chromium } from 'playwright';
import { Pool } from 'pg';

const DETAIL_URL = 'https://pcconsumerratefilingsearch.ldi.la.gov/detail?agendaId=';
const CONCURRENCY = 4;

interface ProductMapping {
  filingNumber: string;
  briefDescription: string;
  lineOfBusiness: string;
  itemType: string;
  finalAction: string;
  isHomeowners: boolean;
}

async function scrapeDetailPage(page: any, filingNumber: string): Promise<ProductMapping | null> {
  const url = `${DETAIL_URL}${filingNumber}`;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(1500);

      const fields = await page.evaluate(() => {
        const result: Record<string, string> = {};
        const labels = document.querySelectorAll('label');
        labels.forEach(label => {
          const labelText = label.textContent?.trim();
          if (!labelText) return;

          let value = '';

          // Strategy 1: next sibling element
          let next = label.nextElementSibling;
          while (next) {
            const text = next.textContent?.trim();
            if (text && text !== labelText) {
              value = text.substring(0, 500);
              break;
            }
            next = next.nextElementSibling;
          }

          // Strategy 2: parent's next sibling
          if (!value && label.parentElement?.nextElementSibling) {
            value = label.parentElement.nextElementSibling.textContent?.trim()?.substring(0, 500) || '';
          }

          // Strategy 3: look for input/span/div inside same parent
          if (!value && label.parentElement) {
            const val = label.parentElement.querySelector('input, textarea, span:not(label), div:not(label)');
            if (val) {
              value = (val.textContent?.trim() || val.getAttribute('value') || '').substring(0, 500);
            }
          }

          if (labelText && value) result[labelText] = value;
        });
        return result;
      });

      const briefDesc = fields['Brief Description'] || '';
      const lob = fields['Line of Business'] || '';
      const itemType = fields['Item Type'] || '';
      const finalAction = fields['Final Action'] || '';

      if (!briefDesc && !lob) {
        if (attempt < 2) {
          await page.waitForTimeout(2000);
          continue;
        }
        console.warn(`  ⚠ No fields found for ${filingNumber}`);
        return null;
      }

      const desc = briefDesc.toLowerCase();
      const isHomeowners = desc.includes('homeowner') &&
                          !desc.includes('mobile') &&
                          !desc.includes('home choice') &&
                          !desc.includes('condo') &&
                          !desc.includes('dwelling') &&
                          !desc.includes('rental');

      return {
        filingNumber,
        briefDescription: briefDesc,
        lineOfBusiness: lob,
        itemType,
        finalAction,
        isHomeowners,
      };
    } catch (err) {
      if (attempt < 2) {
        await page.waitForTimeout(3000);
        continue;
      }
      console.warn(`  ⚠ Failed to fetch ${filingNumber}: ${(err as Error).message}`);
      return null;
    }
  }
  return null;
}

/**
 * Get filing numbers that are already in the product_mapping table.
 */
async function getExistingMappings(pool: Pool): Promise<Set<string>> {
  const result = await pool.query('SELECT filing_number FROM silver.product_mapping');
  return new Set(result.rows.map(r => r.filing_number));
}

/**
 * Save a batch of product mappings to the DB (upsert).
 */
async function saveMappings(pool: Pool, mappings: ProductMapping[]): Promise<void> {
  if (mappings.length === 0) return;

  const values: string[] = [];
  const params: any[] = [];
  mappings.forEach((m, i) => {
    const base = i * 6;
    values.push(`($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, NOW())`);
    params.push(m.filingNumber, m.briefDescription, m.lineOfBusiness, m.itemType, m.finalAction, m.isHomeowners);
  });

  await pool.query(
    `INSERT INTO silver.product_mapping (filing_number, brief_description, line_of_business, item_type, final_action, is_homeowners, enriched_at)
     VALUES ${values.join(', ')}
     ON CONFLICT (filing_number) DO UPDATE SET
       brief_description = EXCLUDED.brief_description,
       line_of_business = EXCLUDED.line_of_business,
       item_type = EXCLUDED.item_type,
       final_action = EXCLUDED.final_action,
       is_homeowners = EXCLUDED.is_homeowners,
       enriched_at = NOW()`,
    params
  );
}

export interface EnrichResult {
  total: number;
  alreadyCached: number;
  fetched: number;
  homeowners: number;
  nonHomeowners: number;
  failed: number;
  failedIds: string[];
}

/**
 * Enrich only filing numbers not yet in the product_mapping table.
 * Called from cli.ts during full ETL runs.
 */
export async function enrichNewFilings(pool: Pool, filingNumbers: string[]): Promise<EnrichResult> {
  const existing = await getExistingMappings(pool);
  const toFetch = filingNumbers.filter(fn => fn && !existing.has(fn));

  if (toFetch.length === 0) {
    return {
      total: filingNumbers.length,
      alreadyCached: filingNumbers.length,
      fetched: 0,
      homeowners: 0,
      nonHomeowners: 0,
      failed: 0,
      failedIds: [],
    };
  }

  console.log(`  🔄 Enriching ${toFetch.length} new filing(s) from LDI detail pages...`);

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-blink-features=AutomationControlled'],
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });

  const pages = await Promise.all(
    Array.from({ length: CONCURRENCY }, () => context.newPage())
  );

  let completed = 0;
  let homeownersCount = 0;
  let nonHomeownersCount = 0;
  const failed: string[] = [];
  const batchSave: ProductMapping[] = [];

  for (let i = 0; i < toFetch.length; i += CONCURRENCY) {
    const batch = toFetch.slice(i, i + CONCURRENCY);

    const results = await Promise.all(
      batch.map(async (filingNumber, idx) => {
        const result = await scrapeDetailPage(pages[idx], filingNumber);
        completed++;

        if (result) {
          if (result.isHomeowners) homeownersCount++;
          else nonHomeownersCount++;
          batchSave.push(result);
          const status = result.isHomeowners ? '✓ HOMEOWNERS' : '✗ SKIP';
          console.log(`    [${completed}/${toFetch.length}] ${filingNumber}: ${result.briefDescription.substring(0, 50)} — ${status}`);
        } else {
          failed.push(filingNumber);
          // Save failure marker so we don't retry every run
          batchSave.push({
            filingNumber,
            briefDescription: '',
            lineOfBusiness: '',
            itemType: '',
            finalAction: '',
            isHomeowners: false,
          });
          console.log(`    [${completed}/${toFetch.length}] ${filingNumber}: FAILED (marked, won't retry)`);
        }

        return result;
      })
    );

    // Save after each batch
    if (batchSave.length > 0) {
      await saveMappings(pool, batchSave.splice(0));
    }
  }

  await browser.close();

  return {
    total: filingNumbers.length,
    alreadyCached: filingNumbers.length - toFetch.length,
    fetched: toFetch.length,
    homeowners: homeownersCount,
    nonHomeowners: nonHomeownersCount,
    failed: failed.length,
    failedIds: failed,
  };
}

// CLI entry point — enrich all filings currently in the DB
async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL required');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined,
    max: 5,
  });

  try {
    const result = await pool.query('SELECT filing_number FROM silver.stg_filings WHERE filing_number IS NOT NULL');
    const filingNumbers = result.rows.map(r => r.filing_number);

    console.log(`📋 Found ${filingNumbers.length} filings in DB`);

    const enrichResult = await enrichNewFilings(pool, filingNumbers);

    console.log(`\n━━━ Enrichment Complete ━━━`);
    console.log(`  Total filings:     ${enrichResult.total}`);
    console.log(`  Already cached:    ${enrichResult.alreadyCached}`);
    console.log(`  Fetched:           ${enrichResult.fetched}`);
    console.log(`  Homeowners:        ${enrichResult.homeowners} (will keep)`);
    console.log(`  Non-Homeowners:    ${enrichResult.nonHomeowners} (will filter out)`);
    console.log(`  Failed:            ${enrichResult.failed}`);
    if (enrichResult.failedIds.length > 0) {
      console.log(`  Failed IDs: ${enrichResult.failedIds.join(', ')}`);
    }
  } finally {
    await pool.end();
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}
