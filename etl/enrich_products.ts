/**
 * Enrichment scraper: fetches detail pages for filings to extract
 * the actual product type (Brief Description field).
 *
 * The LDI "Homeowners" search returns all residential property products
 * (Homeowners Program, Dwelling Package, Home Choice, MobileHomeowners, etc.)
 * The xlsx export doesn't include the product name — only the detail page has it.
 *
 * Stores results in the SQLite product_mapping table.
 *
 * Usage:
 *   npm run etl:enrich                         # CLI: enrich all filings in DB
 *   import { enrichNewFilings } from './enrich_products'  # Programmatic: enrich specific filing numbers
 */
import { chromium } from 'playwright';
import { HEADLESS } from './scrape';
import type { Database } from 'better-sqlite3';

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


const NOW = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;

/**
 * Filing numbers we do not need to fetch: anything enriched successfully, plus
 * failures marked within the last 7 days. LDI publishes detail records some time
 * after a filing appears in the export, so older failures get retried weekly.
 */
function getExistingMappings(db: Database): Set<string> {
  const rows = db
    .prepare(
      `SELECT filing_number FROM product_mapping
       WHERE brief_description <> ''
          OR enriched_at >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')`,
    )
    .all() as { filing_number: string }[];
  return new Set(rows.map((r) => r.filing_number));
}

export function saveMappings(db: Database, mappings: ProductMapping[]): void {
  if (mappings.length === 0) return;

  const upsert = db.prepare(`
    INSERT INTO product_mapping (filing_number, brief_description, line_of_business, item_type, final_action, is_homeowners, enriched_at)
    VALUES (?, ?, ?, ?, ?, ?, ${NOW})
    ON CONFLICT (filing_number) DO UPDATE SET
      brief_description = excluded.brief_description,
      line_of_business = excluded.line_of_business,
      item_type = excluded.item_type,
      final_action = excluded.final_action,
      is_homeowners = excluded.is_homeowners,
      enriched_at = ${NOW}
  `);

  db.transaction(() => {
    for (const m of mappings) {
      upsert.run(m.filingNumber, m.briefDescription, m.lineOfBusiness, m.itemType, m.finalAction, m.isHomeowners ? 1 : 0);
    }
  })();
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
export async function enrichNewFilings(db: Database, filingNumbers: string[]): Promise<EnrichResult> {
  const existing = getExistingMappings(db);
  const toFetch = filingNumbers.filter((fn) => fn && !existing.has(fn));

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
    headless: HEADLESS,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-blink-features=AutomationControlled'],
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });

  const pages = await Promise.all(Array.from({ length: CONCURRENCY }, () => context.newPage()));

  let completed = 0;
  let homeownersCount = 0;
  let nonHomeownersCount = 0;
  const failed: string[] = [];

  try {
    for (let i = 0; i < toFetch.length; i += CONCURRENCY) {
      const batch = toFetch.slice(i, i + CONCURRENCY);
      const batchSave: ProductMapping[] = [];

      await Promise.all(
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
            // Save a failure marker so we retry weekly instead of every run
            batchSave.push({
              filingNumber,
              briefDescription: '',
              lineOfBusiness: '',
              itemType: '',
              finalAction: '',
              isHomeowners: false,
            });
            console.log(`    [${completed}/${toFetch.length}] ${filingNumber}: no detail record yet (will retry in 7 days)`);
          }
        }),
      );

      saveMappings(db, batchSave);
    }
  } finally {
    await browser.close();
  }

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
