/**
 * Database Loader — Silver + Gold layers (SQLite)
 *
 * 1. Silver: upsert carriers, filings, classifications
 * 2. Gold: compute cumulative metrics, statewide summary, rebuild summary tables
 *
 * Everything runs in one transaction, so API readers see either the previous
 * run's data or this run's data, never a mix.
 */

import type { Database } from 'better-sqlite3';
import { randomUUID } from 'crypto';
import { analyzeFilingImpact } from '../server/filingImpact';
import type { FilingRow } from './parse';
import { isHomeownersProduct, unescapeHtml } from './enrich_products';

// "Meets Requirements" is LDI's final action for File and Use filings that
// passed review; like "Approved" it means the rate is in force.
const APPROVED_OR_UNSPECIFIED = `
(
    filing_status LIKE 'Approved%'
    OR filing_status LIKE 'Meets Requirements%'
    OR filing_status IS NULL
    OR filing_status = ''
    OR filing_status = 'NaN'
)
`;

const NOW = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;

const DETAIL_URL = 'https://pcconsumerratefilingsearch.ldi.la.gov/detail?agendaId=';

function toIsoDate(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

/** Per-filing details captured from LDI detail pages (see enrich_products.ts). */
interface FilingDetail {
  brief_description: string | null;
  detailed_description: string | null;
  line_of_business: string | null;
  item_type: string | null;
  final_action: string | null;
  serff_tracking_number: string | null;
  company_reference: string | null;
  filing_provision: string | null;
  requested_impact_dollars: number | null;
  final_impact_dollars: number | null;
  date_status: string | null;
}

function blankToNull(value: string | null | undefined): string | null {
  return value?.trim() ? unescapeHtml(value.trim()) : null;
}

/**
 * The date a filing is placed on timelines and in 12/24-month windows. LDI's
 * current export has no received date, so this falls back to the date LDI
 * recorded the filing's status, then to the new-business effective date as long
 * as it is not in the future (an effective date months ahead says nothing about
 * when the filing happened).
 */
function filingDate(received: string | null, actionDate: string | null, effectiveNew: string | null): string | null {
  if (received) return received;
  if (actionDate) return actionDate;
  const today = new Date().toISOString().slice(0, 10);
  return effectiveNew && effectiveNew <= today ? effectiveNew : null;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export interface LoadResult {
  carriersUpserted: number;
  filingsUpserted: number;
  classificationsUpserted: number;
  goldMetricsComputed: number;
}

export class EtlLoader {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  run(filings: FilingRow[], sourceFile: string): LoadResult {
    const tx = this.db.transaction((): LoadResult => {
      console.log('📊 Loading silver layer...');

      // 1. Upsert carriers
      const upsertCarrier = this.db.prepare(`
        INSERT INTO carriers (carrier_id, name, first_seen_at, last_seen_at)
        VALUES (?, ?, ${NOW}, ${NOW})
        ON CONFLICT (name) DO UPDATE SET
          last_seen_at = ${NOW},
          updated_at = ${NOW}
      `);
      const uniqueCompanies = [...new Set(filings.map((f) => f.company_name))];
      for (const company of uniqueCompanies) {
        upsertCarrier.run(randomUUID(), company);
      }
      console.log(`  Upserted ${uniqueCompanies.length} carriers`);

      const carrierMap = new Map<string, string>(
        (this.db.prepare('SELECT carrier_id, name FROM carriers').all() as { carrier_id: string; name: string }[])
          .map((r) => [r.name, r.carrier_id]),
      );

      // 2. Upsert filings + classifications
      const upsertFiling = this.db.prepare(`
        INSERT INTO filings (
          filing_number, carrier_id, company_name, date_received, action_date, filing_date,
          description, requested_change_pct, final_change_pct,
          requested_impact_dollars, final_impact_dollars,
          policyholders_affected, effective_date_new, effective_date_renewal,
          filing_status, product_line, source_file,
          serff_tracking_number, company_reference, filing_provision,
          filing_type, line_of_business, state, source_url
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'LA', ?)
        ON CONFLICT (filing_number, company_name) DO UPDATE SET
          date_received = excluded.date_received,
          action_date = excluded.action_date,
          filing_date = excluded.filing_date,
          description = excluded.description,
          requested_change_pct = excluded.requested_change_pct,
          final_change_pct = excluded.final_change_pct,
          requested_impact_dollars = excluded.requested_impact_dollars,
          final_impact_dollars = excluded.final_impact_dollars,
          policyholders_affected = excluded.policyholders_affected,
          effective_date_new = excluded.effective_date_new,
          effective_date_renewal = excluded.effective_date_renewal,
          filing_status = excluded.filing_status,
          product_line = excluded.product_line,
          source_file = excluded.source_file,
          serff_tracking_number = excluded.serff_tracking_number,
          company_reference = excluded.company_reference,
          filing_provision = excluded.filing_provision,
          filing_type = excluded.filing_type,
          line_of_business = excluded.line_of_business,
          state = excluded.state,
          source_url = excluded.source_url,
          updated_at = ${NOW}
        RETURNING id
      `);

      const getDetail = this.db.prepare(`
        SELECT brief_description, detailed_description, line_of_business, item_type, final_action,
               serff_tracking_number, company_reference, filing_provision,
               requested_impact_dollars, final_impact_dollars, date_status
        FROM product_mapping WHERE filing_number = ?
      `);

      const upsertClassification = this.db.prepare(`
        INSERT INTO filing_classifications (
          filing_id, classification_type, confidence_score, classifier_version
        ) VALUES (?, ?, ?, ?)
        ON CONFLICT (filing_id) DO UPDATE SET
          classification_type = excluded.classification_type,
          confidence_score = excluded.confidence_score,
          classifier_version = excluded.classifier_version,
          updated_at = ${NOW}
      `);

      let filingsInserted = 0;
      let classificationsInserted = 0;

      for (const row of filings) {
        const carrierId = carrierMap.get(row.company_name);
        if (!carrierId) continue;

        // The xlsx row wins where it has a value; the detail page fills the rest.
        const detail = getDetail.get(row.filing_number) as FilingDetail | undefined;
        const dateReceived = toIsoDate(row.date_received);
        const actionDate = detail?.date_status ?? null;
        const description =
          row.description ?? blankToNull(detail?.detailed_description) ?? blankToNull(detail?.brief_description);
        const filingStatus = row.filing_status ?? blankToNull(detail?.final_action);
        const filingProvision = blankToNull(detail?.filing_provision);
        const filingType = blankToNull(detail?.item_type);

        const result = upsertFiling.get(
          row.filing_number,
          carrierId,
          row.company_name,
          dateReceived,
          actionDate,
          filingDate(dateReceived, actionDate, row.effective_date_new),
          description,
          row.requested_change_pct,
          row.final_change_pct,
          row.requested_impact_dollars ?? detail?.requested_impact_dollars ?? null,
          row.final_impact_dollars ?? detail?.final_impact_dollars ?? null,
          row.policyholders_affected,
          row.effective_date_new,
          row.effective_date_renewal,
          filingStatus,
          row.product_line,
          sourceFile,
          blankToNull(detail?.serff_tracking_number),
          blankToNull(detail?.company_reference),
          filingProvision,
          filingType,
          blankToNull(detail?.line_of_business),
          /^\d+$/.test(row.filing_number) ? `${DETAIL_URL}${row.filing_number}` : null,
        ) as { id: number } | undefined;

        const filingId = result?.id;
        if (!filingId) continue;
        filingsInserted++;

        const classification = analyzeFilingImpact({
          filingType,
          filingProvision,
          description,
          requestedChangePct: row.requested_change_pct?.toString() ?? null,
          finalChangePct: row.final_change_pct?.toString() ?? null,
          effectiveDateNew: row.effective_date_new,
          effectiveDateRenewal: row.effective_date_renewal,
          filingStatus,
        });

        upsertClassification.run(filingId, classification.primaryImpactType, 0.95, 'rule-based-v2');
        classificationsInserted++;
      }

      // Drop filings loaded by earlier runs whose product no longer passes the
      // homeowners rule (e.g. after the rule changed). Filings that merely age out
      // of LDI's export are kept: they are judged by their own description.
      const stale = (
        this.db
          .prepare(
            `SELECT f.id, m.brief_description FROM filings f
             JOIN product_mapping m ON m.filing_number = f.filing_number
             WHERE m.brief_description <> ''`,
          )
          .all() as { id: number; brief_description: string }[]
      ).filter((r) => !isHomeownersProduct(r.brief_description));
      const dropClassification = this.db.prepare('DELETE FROM filing_classifications WHERE filing_id = ?');
      const dropFiling = this.db.prepare('DELETE FROM filings WHERE id = ?');
      for (const r of stale) {
        dropClassification.run(r.id);
        dropFiling.run(r.id);
      }
      if (stale.length) console.log(`  Removed ${stale.length} filings that no longer pass the homeowners filter`);

      console.log(`  Upserted ${filingsInserted} filings`);
      console.log(`  Upserted ${classificationsInserted} classifications`);

      this.db
        .prepare(
          `INSERT INTO ingestion_log (source_file, rows_processed, rows_inserted, rows_updated, started_at, completed_at)
           VALUES (?, ?, ?, 0, ${NOW}, ${NOW})`,
        )
        .run(sourceFile, filings.length, filingsInserted);

      console.log('🏆 Computing gold layer...');
      const goldCount = this.computeGold();

      return {
        carriersUpserted: uniqueCompanies.length,
        filingsUpserted: filingsInserted,
        classificationsUpserted: classificationsInserted,
        goldMetricsComputed: goldCount,
      };
    });

    return tx();
  }

  /**
   * Compute all gold layer metrics for today's as_of_date.
   */
  private computeGold(): number {
    // Rerunning on the same day replaces that day's metrics outright, so a
    // carrier whose filings were removed does not keep a row from the earlier run.
    this.db.exec(`
      DELETE FROM carrier_product_cumulative_metrics WHERE as_of_date = date('now');
      DELETE FROM carrier_cumulative_metrics WHERE as_of_date = date('now');
    `);

    console.log('  Computing carrier+product cumulative metrics...');

    const combinations = this.db
      .prepare(
        `SELECT DISTINCT c.carrier_id, c.name, f.product_line
         FROM carriers c
         JOIN filings f ON c.carrier_id = f.carrier_id
         WHERE f.final_change_pct IS NOT NULL
           AND f.product_line IS NOT NULL
           AND ${APPROVED_OR_UNSPECIFIED}`,
      )
      .all() as { carrier_id: string; name: string; product_line: string }[];
    console.log(`  Processing ${combinations.length} carrier+product combinations...`);

    // Compound approved changes since a cutoff. Deduplicated on
    // (pct, effective_date_new) so the same rate change is not counted twice.
    const cumulativeSince = this.db.prepare(`
      SELECT COALESCE((EXP(SUM(LN(1 + final_change_pct / 100.0))) - 1) * 100, 0) AS val
      FROM (
        SELECT final_change_pct
        FROM filings
        WHERE carrier_id = ?
          AND product_line = ?
          AND final_change_pct IS NOT NULL
          AND filing_date >= ?
          AND ${APPROVED_OR_UNSPECIFIED}
        GROUP BY final_change_pct, effective_date_new
      )
    `);

    const stats = this.db.prepare(`
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE filing_date >= date('now', '-12 months')) AS cnt_12mo,
        COUNT(*) FILTER (WHERE filing_date >= date('now', '-24 months')) AS cnt_24mo,
        MAX(filing_date) AS last_filing,
        (SELECT final_change_pct FROM filings
         WHERE carrier_id = ? AND product_line = ? AND final_change_pct IS NOT NULL
           AND ${APPROVED_OR_UNSPECIFIED}
         ORDER BY filing_date DESC LIMIT 1) AS last_pct
      FROM filings
      WHERE carrier_id = ?
        AND product_line = ?
        AND final_change_pct IS NOT NULL
        AND ${APPROVED_OR_UNSPECIFIED}
    `);

    const upsertProductMetrics = this.db.prepare(`
      INSERT INTO carrier_product_cumulative_metrics (
        carrier_id, company_name, product_line, as_of_date,
        cumulative_since_2020_pct, cumulative_12mo_pct, cumulative_24mo_pct,
        filing_count_total, filing_count_12mo, filing_count_24mo,
        last_filing_date, last_change_pct
      ) VALUES (?, ?, ?, date('now'), ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (carrier_id, product_line, as_of_date) DO UPDATE SET
        cumulative_since_2020_pct = excluded.cumulative_since_2020_pct,
        cumulative_12mo_pct = excluded.cumulative_12mo_pct,
        cumulative_24mo_pct = excluded.cumulative_24mo_pct,
        filing_count_total = excluded.filing_count_total,
        filing_count_12mo = excluded.filing_count_12mo,
        filing_count_24mo = excluded.filing_count_24mo,
        last_filing_date = excluded.last_filing_date,
        last_change_pct = excluded.last_change_pct,
        computed_at = ${NOW}
    `);

    const twelveMonthsAgo = (this.db.prepare(`SELECT date('now', '-12 months') AS d`).get() as { d: string }).d;
    const twentyFourMonthsAgo = (this.db.prepare(`SELECT date('now', '-24 months') AS d`).get() as { d: string }).d;

    let computed = 0;
    for (const { carrier_id: cid, name: companyName, product_line: productLine } of combinations) {
      const cum2020 = (cumulativeSince.get(cid, productLine, '2020-01-01') as { val: number }).val || 0;
      const cum12 = (cumulativeSince.get(cid, productLine, twelveMonthsAgo) as { val: number }).val || 0;
      const cum24 = (cumulativeSince.get(cid, productLine, twentyFourMonthsAgo) as { val: number }).val || 0;

      const s = stats.get(cid, productLine, cid, productLine) as {
        total: number;
        cnt_12mo: number;
        cnt_24mo: number;
        last_filing: string | null;
        last_pct: number | null;
      };

      upsertProductMetrics.run(
        cid,
        companyName,
        productLine,
        round3(cum2020),
        round3(cum12),
        round3(cum24),
        s.total || 0,
        s.cnt_12mo || 0,
        s.cnt_24mo || 0,
        s.last_filing,
        s.last_pct,
      );
      computed++;
    }

    // 2. Homeowners-only carrier metrics (what the comparison UI reads)
    console.log('  Updating carrier_cumulative_metrics (Homeowners only)...');
    this.db.exec(`
      INSERT INTO carrier_cumulative_metrics (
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
      FROM carrier_product_cumulative_metrics
      WHERE product_line = 'Homeowners'
        AND as_of_date = date('now')
      ON CONFLICT (carrier_id, as_of_date) DO UPDATE SET
        cumulative_since_2020_pct = excluded.cumulative_since_2020_pct,
        cumulative_12mo_pct = excluded.cumulative_12mo_pct,
        cumulative_24mo_pct = excluded.cumulative_24mo_pct,
        filing_count_total = excluded.filing_count_total,
        filing_count_12mo = excluded.filing_count_12mo,
        filing_count_24mo = excluded.filing_count_24mo,
        last_filing_date = excluded.last_filing_date,
        last_change_pct = excluded.last_change_pct,
        computed_at = ${NOW}
    `);

    // 3. Statewide summary (Homeowners only)
    console.log('  Computing statewide summary...');
    this.db.exec(`
      INSERT INTO statewide_summary (
        state, as_of_date,
        total_carriers, active_carriers_12mo,
        total_filings, filings_12mo,
        avg_change_12mo_pct, increases_12mo, decreases_12mo
      )
      SELECT
        'LA',
        date('now'),
        (SELECT COUNT(DISTINCT carrier_id) FROM filings WHERE product_line = 'Homeowners'),
        (SELECT COUNT(DISTINCT carrier_id) FROM filings
         WHERE filing_date >= date('now', '-12 months') AND product_line = 'Homeowners'),
        (SELECT COUNT(*) FROM filings WHERE product_line = 'Homeowners'),
        (SELECT COUNT(*) FROM filings
         WHERE filing_date >= date('now', '-12 months') AND product_line = 'Homeowners'),
        (SELECT ROUND(AVG(final_change_pct), 2) FROM filings
         WHERE filing_date >= date('now', '-12 months')
           AND final_change_pct IS NOT NULL
           AND ${APPROVED_OR_UNSPECIFIED}
           AND product_line = 'Homeowners'),
        (SELECT COUNT(*) FROM filings
         WHERE filing_date >= date('now', '-12 months')
           AND final_change_pct > 0
           AND ${APPROVED_OR_UNSPECIFIED}
           AND product_line = 'Homeowners'),
        (SELECT COUNT(*) FROM filings
         WHERE filing_date >= date('now', '-12 months')
           AND final_change_pct < 0
           AND ${APPROVED_OR_UNSPECIFIED}
           AND product_line = 'Homeowners')
      ON CONFLICT (state, as_of_date) DO UPDATE SET
        total_carriers = excluded.total_carriers,
        active_carriers_12mo = excluded.active_carriers_12mo,
        total_filings = excluded.total_filings,
        filings_12mo = excluded.filings_12mo,
        avg_change_12mo_pct = excluded.avg_change_12mo_pct,
        increases_12mo = excluded.increases_12mo,
        decreases_12mo = excluded.decreases_12mo,
        computed_at = ${NOW}
    `);

    // 4. Rebuild summary tables (formerly Postgres materialized views)
    console.log('  Rebuilding summary tables...');
    this.db.exec(`
      DELETE FROM classification_summary;
      INSERT INTO classification_summary
      WITH filing_stats AS (
        SELECT
          fc.classification_type,
          COUNT(*) AS filing_count,
          COUNT(*) FILTER (WHERE f.filing_date >= date('now', '-1 year')) AS filing_count_12mo,
          AVG(fc.confidence_score) AS avg_confidence,
          COUNT(*) FILTER (WHERE fc.manually_reviewed = 1) AS reviewed_count,
          AVG(f.final_change_pct) FILTER (WHERE f.final_change_pct IS NOT NULL) AS avg_change_pct
        FROM filing_classifications fc
        JOIN filings f ON fc.filing_id = f.id
        GROUP BY fc.classification_type
      ), total AS (
        SELECT COUNT(*) AS total_count FROM filing_classifications
      )
      SELECT
        fs.classification_type,
        'LA',
        date('now'),
        fs.filing_count,
        fs.filing_count_12mo,
        ROUND(fs.avg_confidence, 2),
        fs.reviewed_count,
        ROUND(fs.avg_change_pct, 2),
        ROUND(100.0 * fs.filing_count / NULLIF(t.total_count, 0), 1)
      FROM filing_stats fs
      CROSS JOIN total t;

      DELETE FROM monthly_market_trend;
      INSERT INTO monthly_market_trend
      SELECT
        date(filing_date, 'start of month') AS month,
        'LA',
        ROUND(AVG(final_change_pct), 2),
        COUNT(*),
        COUNT(DISTINCT company_name),
        COUNT(*) FILTER (WHERE final_change_pct > 0),
        COUNT(*) FILTER (WHERE final_change_pct < 0),
        COUNT(*) FILTER (WHERE final_change_pct = 0),
        COUNT(*) FILTER (WHERE final_change_pct IS NULL),
        ROUND(100.0 * (COUNT(*) FILTER (WHERE final_change_pct > 0)) /
              NULLIF(COUNT(*) FILTER (WHERE final_change_pct IS NOT NULL), 0), 1)
      FROM filings
      WHERE filing_date IS NOT NULL
      GROUP BY date(filing_date, 'start of month');
    `);

    console.log(`  Computed metrics for ${computed} carrier+product combinations`);
    return computed;
  }
}
