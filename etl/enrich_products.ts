/**
 * Enrichment scraper: fetches each filing's LDI detail page.
 *
 * The LDI "Homeowners" search returns all residential property products
 * (Homeowners Program, Dwelling Package, Home Choice, MobileHomeowners, etc.)
 * The xlsx export doesn't include the product name, and since the 2026 site
 * redesign it also leaves out the SERFF tracking number, company reference,
 * filing provision, dollar impact, final action and its date. The detail page
 * has all of them.
 *
 * Stores results in the SQLite product_mapping table; load.ts copies the
 * details onto the filings.
 *
 * Usage:
 *   npm run etl:enrich                         # CLI: enrich all filings in DB
 *   import { enrichNewFilings } from './enrich_products'  # Programmatic: enrich specific filing numbers
 */
import { chromium } from 'playwright';
import { BROWSER_CHANNEL, HEADLESS, USER_AGENT } from './scrape';
import type { Database } from 'better-sqlite3';

const DETAIL_URL = 'https://pcconsumerratefilingsearch.ldi.la.gov/detail?agendaId=';
const CONCURRENCY = 4;

/** Bump when scrapeDetailPage captures new fields; rows below it are re-fetched. */
export const DETAIL_VERSION = 2;

export interface ProductMapping {
  filingNumber: string;
  briefDescription: string;
  lineOfBusiness: string;
  itemType: string;
  finalAction: string;
  isHomeowners: boolean;
  detailedDescription?: string | null;
  serffTrackingNumber?: string | null;
  companyReference?: string | null;
  filingProvision?: string | null;
  requestedImpactDollars?: number | null;
  finalImpactDollars?: number | null;
  dateStatus?: string | null;
  detailVersion?: number;
}

/** "11/4/2026" → "2026-11-04" */
function parseUsDate(value: string | undefined): string | null {
  const m = value?.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
}

/** "Requested:\n$-10,555,882.00\nFinal: $-10,555,882.00" → [-10555882, -10555882] */
function parseDollarPair(value: string | undefined): [number | null, number | null] {
  const grab = (label: string) => {
    const m = value?.match(new RegExp(`${label}:\\s*\\$?\\s*(-?[\\d,]+(?:\\.\\d+)?)`));
    if (!m) return null;
    const n = Number(m[1].replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  };
  return [grab('Requested'), grab('Final')];
}

/**
 * True Homeowners products only. LDI's "Homeowners" line also covers mobile
 * homes, condos, dwelling fire, renters and similar products.
 *
 * Renters/tenant programs are excluded unless the program also names the HO3
 * homeowners form, as in "HO3 and HO4 Homeowners and Tenants Program".
 */
export function isHomeownersProduct(briefDescription: string | null | undefined): boolean {
  const desc = (briefDescription ?? '').toLowerCase();
  const rentersOnly = /renter|tenant/.test(desc) && !/\bho[\s-]?3\b/.test(desc);
  return (
    desc.includes('homeowner') &&
    !desc.includes('mobile') &&
    !desc.includes('home choice') &&
    !desc.includes('condo') &&
    !desc.includes('dwelling') &&
    !desc.includes('rental') &&
    !rentersOnly
  );
}

/** Some LDI fields come through HTML-escaped twice ("HOH &amp; HOS"). */
export function unescapeHtml(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function orNull(value: string | undefined): string | null {
  const v = value?.trim();
  return v ? unescapeHtml(v) : null;
}

async function scrapeDetailPage(page: any, filingNumber: string): Promise<ProductMapping | null> {
  const url = `${DETAIL_URL}${filingNumber}`;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(1500);

      // Each field is a Bootstrap row: <div class="col-lg-2"><label>Name</label></div>
      // followed by the value cell. A blank value cell means the field is empty.
      const fields: Record<string, string> = await page.evaluate(() => {
        const result: Record<string, string> = {};
        document.querySelectorAll('label').forEach((label) => {
          const name = label.textContent?.trim();
          const valueCell = label.parentElement?.nextElementSibling as HTMLElement | null | undefined;
          const value = valueCell?.innerText.trim();
          if (name && value) result[name] = value.substring(0, 10000);
        });
        return result;
      });

      const briefDesc = unescapeHtml(fields['Brief Description'] || '');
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

      const isHomeowners = isHomeownersProduct(briefDesc);

      const [requestedImpactDollars, finalImpactDollars] = parseDollarPair(fields['Overall $ Impact']);

      return {
        filingNumber,
        briefDescription: briefDesc,
        lineOfBusiness: lob,
        itemType,
        finalAction,
        isHomeowners,
        detailedDescription: orNull(fields['Detailed Description']),
        serffTrackingNumber: orNull(fields['SERFF Tracking Number']),
        companyReference: orNull(fields['Company Reference']),
        filingProvision: orNull(fields['Filing Provision']),
        requestedImpactDollars,
        finalImpactDollars,
        dateStatus: parseUsDate(fields['Date Status']),
        detailVersion: DETAIL_VERSION,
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
 * Filing numbers we do not need to fetch: anything enriched successfully with the
 * current detail version, plus failures marked within the last 7 days. LDI
 * publishes detail records some time after a filing appears in the export, so
 * older failures get retried weekly.
 *
 * A filing with no final action yet is still pending; it is re-fetched weekly
 * too, so its decision and date get picked up.
 */
function getExistingMappings(db: Database): Set<string> {
  const rows = db
    .prepare(
      `SELECT filing_number FROM product_mapping
       WHERE (brief_description <> '' AND detail_version >= ${DETAIL_VERSION} AND final_action <> '')
          OR enriched_at >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')
             AND (brief_description = '' OR detail_version >= ${DETAIL_VERSION})`,
    )
    .all() as { filing_number: string }[];
  return new Set(rows.map((r) => r.filing_number));
}

export function saveMappings(db: Database, mappings: ProductMapping[]): void {
  if (mappings.length === 0) return;

  const upsert = db.prepare(`
    INSERT INTO product_mapping (
      filing_number, brief_description, line_of_business, item_type, final_action, is_homeowners,
      detailed_description, serff_tracking_number, company_reference, filing_provision,
      requested_impact_dollars, final_impact_dollars, date_status, detail_version, enriched_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${NOW})
    ON CONFLICT (filing_number) DO UPDATE SET
      brief_description = excluded.brief_description,
      line_of_business = excluded.line_of_business,
      item_type = excluded.item_type,
      final_action = excluded.final_action,
      is_homeowners = excluded.is_homeowners,
      detailed_description = excluded.detailed_description,
      serff_tracking_number = excluded.serff_tracking_number,
      company_reference = excluded.company_reference,
      filing_provision = excluded.filing_provision,
      requested_impact_dollars = excluded.requested_impact_dollars,
      final_impact_dollars = excluded.final_impact_dollars,
      date_status = excluded.date_status,
      detail_version = excluded.detail_version,
      enriched_at = ${NOW}
  `);

  db.transaction(() => {
    for (const m of mappings) {
      upsert.run(
        m.filingNumber,
        m.briefDescription,
        m.lineOfBusiness,
        m.itemType,
        m.finalAction,
        m.isHomeowners ? 1 : 0,
        m.detailedDescription ?? null,
        m.serffTrackingNumber ?? null,
        m.companyReference ?? null,
        m.filingProvision ?? null,
        m.requestedImpactDollars ?? null,
        m.finalImpactDollars ?? null,
        m.dateStatus ?? null,
        m.detailVersion ?? 0,
      );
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
    channel: BROWSER_CHANNEL,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-blink-features=AutomationControlled'],
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    userAgent: USER_AGENT,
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
              detailVersion: DETAIL_VERSION,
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
