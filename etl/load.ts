/**
 * Database Loader — Silver + Gold layers
 *
 * Loads parsed filing rows into Postgres:
 * 1. Silver: Upsert carriers, filings, classifications
 * 2. Gold: Compute cumulative metrics, statewide summary, refresh mat views
 *
 * Ported from dag_bronze_to_silver.py and dag_compute_gold_metrics.py
 */

import { Pool } from 'pg';
import { analyzeFilingImpact } from '../server/filingImpact';
import type { FilingRow } from './parse';

const APPROVED_OR_UNSPECIFIED = `
(
    filing_status LIKE 'Approved%'
    OR filing_status IS NULL
    OR filing_status = ''
    OR filing_status = 'NaN'
)
`;

export class EtlLoader {
  constructor(private pool: Pool) {}

  /**
   * Run the full silver + gold load pipeline.
   */
  async run(filings: FilingRow[], sourceFile: string): Promise<{
    carriersUpserted: number;
    filingsUpserted: number;
    classificationsUpserted: number;
    goldMetricsComputed: number;
  }> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      // === SILVER LAYER ===
      console.log('📊 Loading silver layer...');

      // 1. Upsert carriers
      const uniqueCompanies = [...new Set(filings.map((f) => f.company_name))];
      for (const company of uniqueCompanies) {
        await client.query(
          `INSERT INTO silver.stg_carriers (name, first_seen_at, last_seen_at)
           VALUES ($1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
           ON CONFLICT (name) DO UPDATE SET
             last_seen_at = CURRENT_TIMESTAMP,
             updated_at = NOW()`,
          [company],
        );
      }
      console.log(`  Upserted ${uniqueCompanies.length} carriers`);

      // Build carrier name → ID map
      const carrierResult = await client.query(
        'SELECT carrier_id, name FROM silver.stg_carriers',
      );
      const carrierMap = new Map<string, string>(
        carrierResult.rows.map((r: { name: string; carrier_id: string }) => [
          r.name,
          r.carrier_id,
        ]),
      );

      // 2. Upsert filings + classifications
      let filingsInserted = 0;
      let classificationsInserted = 0;

      for (const row of filings) {
        const carrierId = carrierMap.get(row.company_name);
        if (!carrierId) continue;

        // Upsert filing
        const filingResult = await client.query(
          `INSERT INTO silver.stg_filings (
              filing_number, carrier_id, company_name, date_received, description,
              requested_change_pct, final_change_pct,
              requested_impact_dollars, final_impact_dollars,
              policyholders_affected, effective_date_new, effective_date_renewal,
              filing_status, product_line, source_file
            ) VALUES ($1, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
            ON CONFLICT (filing_number, company_name) DO UPDATE SET
              requested_change_pct = EXCLUDED.requested_change_pct,
              final_change_pct = EXCLUDED.final_change_pct,
              requested_impact_dollars = EXCLUDED.requested_impact_dollars,
              final_impact_dollars = EXCLUDED.final_impact_dollars,
              policyholders_affected = EXCLUDED.policyholders_affected,
              filing_status = EXCLUDED.filing_status,
              product_line = EXCLUDED.product_line,
              source_file = EXCLUDED.source_file,
              updated_at = NOW()
            RETURNING id`,
          [
            row.filing_number,
            carrierId,
            row.company_name,
            row.date_received,
            row.description,
            row.requested_change_pct,
            row.final_change_pct,
            row.requested_impact_dollars,
            row.final_impact_dollars,
            row.policyholders_affected,
            row.effective_date_new,
            row.effective_date_renewal,
            row.filing_status,
            row.product_line,
            sourceFile,
          ],
        );

        const filingId = filingResult.rows[0]?.id;
        if (!filingId) continue;
        filingsInserted++;

        // 3. Upsert classification
        const classification = analyzeFilingImpact({
          filingType: null,
          filingProvision: null,
          description: row.description,
          requestedChangePct: row.requested_change_pct?.toString() ?? null,
          finalChangePct: row.final_change_pct?.toString() ?? null,
          effectiveDateNew: row.effective_date_new,
          effectiveDateRenewal: row.effective_date_renewal,
          filingStatus: row.filing_status,
        });

        await client.query(
          `INSERT INTO silver.filing_classifications (
              filing_id, classification_type, confidence_score, classifier_version
            ) VALUES ($1, $2, $3, $4)
            ON CONFLICT (filing_id) DO UPDATE SET
              classification_type = EXCLUDED.classification_type,
              confidence_score = EXCLUDED.confidence_score,
              classifier_version = EXCLUDED.classifier_version,
              updated_at = NOW()`,
          [
            filingId,
            classification.primaryImpactType,
            0.95, // confidence score — matches Python rule-based-v2
            'rule-based-v2',
          ],
        );
        classificationsInserted++;
      }

      console.log(`  Upserted ${filingsInserted} filings`);
      console.log(`  Upserted ${classificationsInserted} classifications`);

      // 4. Log ingestion
      await client.query(
        `INSERT INTO silver.ingestion_log (source_file, rows_processed, rows_inserted, rows_updated, started_at, completed_at)
         VALUES ($1, $2, $3, $4, NOW(), NOW())`,
        [sourceFile, filings.length, filingsInserted, 0],
      );

      await client.query('COMMIT');

      // === GOLD LAYER ===
      console.log('🏆 Computing gold layer...');
      const goldCount = await this.computeGold(client);

      return {
        carriersUpserted: uniqueCompanies.length,
        filingsUpserted: filingsInserted,
        classificationsUpserted: classificationsInserted,
        goldMetricsComputed: goldCount,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Compute all gold layer metrics.
   * Ported from dag_compute_gold_metrics.py
   */
  private async computeGold(client: { query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }> }): Promise<number> {
    // 1. Carrier + product cumulative metrics
    console.log('  Computing carrier+product cumulative metrics...');

    const combosResult = await client.query(`
      SELECT DISTINCT c.carrier_id::text, c.name, f.product_line
      FROM silver.stg_carriers c
      JOIN silver.stg_filings f ON c.carrier_id = f.carrier_id
      WHERE f.final_change_pct IS NOT NULL
        AND f.product_line IS NOT NULL
        AND ${APPROVED_OR_UNSPECIFIED}
    `);

    const combinations = combosResult.rows as { carrier_id: string; name: string; product_line: string }[];
    console.log(`  Processing ${combinations.length} carrier+product combinations...`);

    let computed = 0;
    for (const { carrier_id: cid, name: companyName, product_line: productLine } of combinations) {
      // Cumulative since 2020 — deduplicate by (carrier, product, pct, effective_date)
      // to prevent double-counting if the same rate change is loaded from multiple sources
      const cum2020Result = await client.query(
        `SELECT COALESCE((EXP(SUM(LN(1 + COALESCE(final_change_pct, 0) / 100.0))) - 1) * 100, 0) AS val
         FROM (
           SELECT DISTINCT ON (carrier_id, product_line, final_change_pct, effective_date_new)
             final_change_pct
           FROM silver.stg_filings
           WHERE carrier_id = $1::uuid
             AND product_line = $2
             AND final_change_pct IS NOT NULL
             AND date_received >= '2020-01-01'
             AND ${APPROVED_OR_UNSPECIFIED}
           ORDER BY carrier_id, product_line, final_change_pct, effective_date_new, date_received DESC
         ) unique_filings`,
        [cid, productLine],
      );
      const cum2020 = parseFloat(cum2020Result.rows[0]?.val as string) || 0;

      // Cumulative 12 months
      const cum12Result = await client.query(
        `SELECT COALESCE((EXP(SUM(LN(1 + COALESCE(final_change_pct, 0) / 100.0))) - 1) * 100, 0) AS val
         FROM (
           SELECT DISTINCT ON (carrier_id, product_line, final_change_pct, effective_date_new)
             final_change_pct
           FROM silver.stg_filings
           WHERE carrier_id = $1::uuid
             AND product_line = $2
             AND final_change_pct IS NOT NULL
             AND date_received >= NOW() - INTERVAL '12 months'
             AND ${APPROVED_OR_UNSPECIFIED}
           ORDER BY carrier_id, product_line, final_change_pct, effective_date_new, date_received DESC
         ) unique_filings`,
        [cid, productLine],
      );
      const cum12 = parseFloat(cum12Result.rows[0]?.val as string) || 0;

      // Cumulative 24 months
      const cum24Result = await client.query(
        `SELECT COALESCE((EXP(SUM(LN(1 + COALESCE(final_change_pct, 0) / 100.0))) - 1) * 100, 0) AS val
         FROM (
           SELECT DISTINCT ON (carrier_id, product_line, final_change_pct, effective_date_new)
             final_change_pct
           FROM silver.stg_filings
           WHERE carrier_id = $1::uuid
             AND product_line = $2
             AND final_change_pct IS NOT NULL
             AND date_received >= NOW() - INTERVAL '24 months'
             AND ${APPROVED_OR_UNSPECIFIED}
           ORDER BY carrier_id, product_line, final_change_pct, effective_date_new, date_received DESC
         ) unique_filings`,
        [cid, productLine],
      );
      const cum24 = parseFloat(cum24Result.rows[0]?.val as string) || 0;

      // Filing counts + last filing
      const statsResult = await client.query(
        `SELECT
            COUNT(*) as total,
            COUNT(*) FILTER (WHERE date_received >= NOW() - INTERVAL '12 months') as cnt_12mo,
            COUNT(*) FILTER (WHERE date_received >= NOW() - INTERVAL '24 months') as cnt_24mo,
            MAX(date_received)::date as last_filing,
            (SELECT final_change_pct FROM silver.stg_filings
             WHERE carrier_id = $1::uuid AND product_line = $2 AND final_change_pct IS NOT NULL
               AND ${APPROVED_OR_UNSPECIFIED}
             ORDER BY date_received DESC LIMIT 1) as last_pct
         FROM silver.stg_filings
         WHERE carrier_id = $1::uuid
           AND product_line = $2
           AND final_change_pct IS NOT NULL
           AND ${APPROVED_OR_UNSPECIFIED}`,
        [cid, productLine],
      );
      const stats = statsResult.rows[0] as {
        total: string;
        cnt_12mo: string;
        cnt_24mo: string;
        last_filing: string | null;
        last_pct: string | null;
      };

      // Upsert carrier+product metrics
      await client.query(
        `INSERT INTO gold.carrier_product_cumulative_metrics (
            carrier_id, company_name, product_line, as_of_date,
            cumulative_since_2020_pct, cumulative_12mo_pct, cumulative_24mo_pct,
            filing_count_total, filing_count_12mo, filing_count_24mo,
            last_filing_date, last_change_pct
          ) VALUES ($1::uuid, $2, $3, CURRENT_DATE, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT (carrier_id, product_line, as_of_date) DO UPDATE SET
            cumulative_since_2020_pct = EXCLUDED.cumulative_since_2020_pct,
            cumulative_12mo_pct = EXCLUDED.cumulative_12mo_pct,
            cumulative_24mo_pct = EXCLUDED.cumulative_24mo_pct,
            filing_count_total = EXCLUDED.filing_count_total,
            filing_count_12mo = EXCLUDED.filing_count_12mo,
            filing_count_24mo = EXCLUDED.filing_count_24mo,
            last_filing_date = EXCLUDED.last_filing_date,
            last_change_pct = EXCLUDED.last_change_pct,
            computed_at = NOW()`,
        [
          cid,
          companyName,
          productLine,
          Math.round(cum2020 * 1000) / 1000,
          Math.round(cum12 * 1000) / 1000,
          Math.round(cum24 * 1000) / 1000,
          parseInt(stats.total, 10) || 0,
          parseInt(stats.cnt_12mo, 10) || 0,
          parseInt(stats.cnt_24mo, 10) || 0,
          stats.last_filing,
          stats.last_pct,
        ],
      );
      computed++;
    }

    // 2. Legacy carrier_cumulative_metrics (Homeowners only)
    console.log('  Updating carrier_cumulative_metrics (Homeowners only)...');
    await client.query(`
      INSERT INTO gold.carrier_cumulative_metrics (
          carrier_id, company_name, as_of_date,
          cumulative_since_2020_pct, cumulative_12mo_pct, cumulative_24mo_pct,
          filing_count_total, filing_count_12mo, filing_count_24mo,
          last_filing_date, last_change_pct
      )
      SELECT
          carrier_id, company_name, as_of_date,
          cumulative_since_2020_pct, cumulative_12mo_pct, cumulative_24mo_pct,
          filing_count_total, filing_count_12mo, filing_count_24mo,
          last_filing_date, last_change_pct
      FROM gold.carrier_product_cumulative_metrics
      WHERE product_line = 'Homeowners'
        AND as_of_date = CURRENT_DATE
      ON CONFLICT (carrier_id, as_of_date) DO UPDATE SET
          cumulative_since_2020_pct = EXCLUDED.cumulative_since_2020_pct,
          cumulative_12mo_pct = EXCLUDED.cumulative_12mo_pct,
          cumulative_24mo_pct = EXCLUDED.cumulative_24mo_pct,
          filing_count_total = EXCLUDED.filing_count_total,
          filing_count_12mo = EXCLUDED.filing_count_12mo,
          filing_count_24mo = EXCLUDED.filing_count_24mo,
          last_filing_date = EXCLUDED.last_filing_date,
          last_change_pct = EXCLUDED.last_change_pct,
          computed_at = NOW()
    `);

    // 3. Statewide summary (Homeowners only)
    console.log('  Computing statewide summary...');
    await client.query(`
      INSERT INTO gold.statewide_summary (
          state, as_of_date,
          total_carriers, active_carriers_12mo,
          total_filings, filings_12mo,
          avg_change_12mo_pct, increases_12mo, decreases_12mo
      )
      SELECT
          'LA',
          CURRENT_DATE,
          (SELECT COUNT(DISTINCT carrier_id) FROM silver.stg_filings
           WHERE product_line = 'Homeowners'),
          (SELECT COUNT(DISTINCT carrier_id) FROM silver.stg_filings
           WHERE date_received >= NOW() - INTERVAL '12 months'
             AND product_line = 'Homeowners'),
          (SELECT COUNT(*) FROM silver.stg_filings
           WHERE product_line = 'Homeowners'),
          (SELECT COUNT(*) FROM silver.stg_filings
           WHERE date_received >= NOW() - INTERVAL '12 months'
             AND product_line = 'Homeowners'),
          (SELECT ROUND(AVG(final_change_pct)::numeric, 2) FROM silver.stg_filings
           WHERE date_received >= NOW() - INTERVAL '12 months'
             AND final_change_pct IS NOT NULL
             AND ${APPROVED_OR_UNSPECIFIED}
             AND product_line = 'Homeowners'),
          (SELECT COUNT(*) FROM silver.stg_filings
           WHERE date_received >= NOW() - INTERVAL '12 months'
             AND final_change_pct > 0
             AND ${APPROVED_OR_UNSPECIFIED}
             AND product_line = 'Homeowners'),
          (SELECT COUNT(*) FROM silver.stg_filings
           WHERE date_received >= NOW() - INTERVAL '12 months'
             AND final_change_pct < 0
             AND ${APPROVED_OR_UNSPECIFIED}
             AND product_line = 'Homeowners')
      ON CONFLICT (state, as_of_date) DO UPDATE SET
          total_carriers = EXCLUDED.total_carriers,
          active_carriers_12mo = EXCLUDED.active_carriers_12mo,
          total_filings = EXCLUDED.total_filings,
          filings_12mo = EXCLUDED.filings_12mo,
          avg_change_12mo_pct = EXCLUDED.avg_change_12mo_pct,
          increases_12mo = EXCLUDED.increases_12mo,
          decreases_12mo = EXCLUDED.decreases_12mo,
          computed_at = NOW()
    `);

    // 4. Refresh materialized views
    console.log('  Refreshing materialized views...');
    const views = [
      'gold.classification_summary',
      'gold.monthly_market_trend',
      'gold.carrier_monthly_history',
    ];
    for (const view of views) {
      try {
        await client.query(`REFRESH MATERIALIZED VIEW ${view}`);
        console.log(`    ✓ ${view}`);
      } catch (err) {
        console.log(`    ✗ ${view} (skipped: ${(err as Error).message})`);
      }
    }

    console.log(`  Computed metrics for ${computed} carrier+product combinations`);
    return computed;
  }
}
