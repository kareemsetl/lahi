/**
 * Drizzle Schema - Maps to existing lahi_db medallion architecture
 * 
 * IMPORTANT: This schema must match the actual PostgreSQL tables exactly.
 * Last synced: 2026-03-28
 */

import { pgSchema, serial, text, integer, numeric, date, timestamp, uuid, boolean, bigint } from 'drizzle-orm/pg-core';

// Define schemas
export const silver = pgSchema('silver');
export const gold = pgSchema('gold');

// ============================================
// SILVER LAYER
// ============================================

// Silver layer: Staged carriers
// DB columns: carrier_id (uuid PK), name, naic_code, first_seen_at, last_seen_at, created_at, updated_at
export const stgCarriers = silver.table('stg_carriers', {
  carrierId: uuid('carrier_id').primaryKey(),
  name: text('name').notNull(),
  naicCode: text('naic_code'),
  firstSeenAt: timestamp('first_seen_at'),
  lastSeenAt: timestamp('last_seen_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Silver layer: Staged filings
// DB columns: id, filing_number, serff_tracking_number, carrier_id (uuid), company_name, company_reference,
//             state, line_of_business, filing_type, filing_provision, description, date_received, action_date,
//             effective_date_new, effective_date_renewal, requested_change_pct, final_change_pct,
//             requested_impact_dollars, final_impact_dollars, policyholders_affected, filing_status,
//             source_file, source_url, source_hash, created_at, updated_at, product_line
export const stgFilings = silver.table('stg_filings', {
  id: serial('id').primaryKey(),
  filingNumber: text('filing_number').notNull(),
  serffTrackingNumber: text('serff_tracking_number'),
  carrierId: uuid('carrier_id'),
  companyName: text('company_name'),
  companyReference: text('company_reference'),
  state: text('state'),
  lineOfBusiness: text('line_of_business'),
  filingType: text('filing_type'),
  filingProvision: text('filing_provision'),
  description: text('description'),
  dateReceived: date('date_received'),
  actionDate: date('action_date'),
  effectiveDateNew: date('effective_date_new'),
  effectiveDateRenewal: date('effective_date_renewal'),
  requestedChangePct: numeric('requested_change_pct'),
  finalChangePct: numeric('final_change_pct'),
  requestedImpactDollars: numeric('requested_impact_dollars'),
  finalImpactDollars: numeric('final_impact_dollars'),
  policyholdersAffected: integer('policyholders_affected'),
  filingStatus: text('filing_status'),
  sourceFile: text('source_file'),
  sourceUrl: text('source_url'),
  sourceHash: text('source_hash'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  productLine: text('product_line'),
});

// Silver layer: Filing classifications (rule-based classifier output)
// DB columns: id, filing_id, classification_type, confidence_score, classifier_version,
//             manually_reviewed, reviewed_by, reviewed_at, created_at, updated_at
export const filingClassifications = silver.table('filing_classifications', {
  id: serial('id').primaryKey(),
  filingId: integer('filing_id').notNull(),
  classificationType: text('classification_type').notNull(),
  confidenceScore: numeric('confidence_score'),
  classifierVersion: text('classifier_version'),
  manuallyReviewed: boolean('manually_reviewed').default(false),
  reviewedBy: text('reviewed_by'),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Silver layer: Statewide rate impacts (not used in API yet)
// DB columns: id (uuid), filing_id, carrier_id (uuid), state, effective_date,
//             requested_change_pct, final_change_pct, source_confidence, created_at
export const stgRateImpactsStatewide = silver.table('stg_rate_impacts_statewide', {
  id: uuid('id').primaryKey(),
  filingId: integer('filing_id'),
  carrierId: uuid('carrier_id'),
  state: text('state'),
  effectiveDate: date('effective_date'),
  requestedChangePct: numeric('requested_change_pct'),
  finalChangePct: numeric('final_change_pct'),
  sourceConfidence: text('source_confidence'),
  createdAt: timestamp('created_at').defaultNow(),
});

// ============================================
// GOLD LAYER - Tables
// ============================================

// Gold layer: Carrier cumulative metrics (main comparison data)
// DB columns: id, carrier_id (uuid NOT NULL), company_name, as_of_date (NOT NULL),
//             cumulative_since_2020_pct, cumulative_12mo_pct, cumulative_24mo_pct,
//             filing_count_total, filing_count_12mo, filing_count_24mo,
//             last_filing_date, last_change_pct, computed_at
export const carrierCumulativeMetrics = gold.table('carrier_cumulative_metrics', {
  id: serial('id').primaryKey(),
  carrierId: uuid('carrier_id').notNull(),
  companyName: text('company_name'),
  asOfDate: date('as_of_date').notNull(),
  cumulativeSince2020Pct: numeric('cumulative_since_2020_pct'),
  cumulative12moPct: numeric('cumulative_12mo_pct'),
  cumulative24moPct: numeric('cumulative_24mo_pct'),
  filingCountTotal: integer('filing_count_total'),
  filingCount12mo: integer('filing_count_12mo'),
  filingCount24mo: integer('filing_count_24mo'),
  lastFilingDate: date('last_filing_date'),
  lastChangePct: numeric('last_change_pct'),
  computedAt: timestamp('computed_at'),
});

// Gold layer: Carrier product-level cumulative metrics
// DB columns: id, carrier_id (uuid NOT NULL), company_name, product_line (NOT NULL),
//             as_of_date (NOT NULL), cumulative_since_2020_pct, cumulative_12mo_pct, cumulative_24mo_pct,
//             filing_count_total, filing_count_12mo, filing_count_24mo,
//             last_filing_date, last_change_pct, computed_at
export const carrierProductCumulativeMetrics = gold.table('carrier_product_cumulative_metrics', {
  id: serial('id').primaryKey(),
  carrierId: uuid('carrier_id').notNull(),
  companyName: text('company_name'),
  productLine: text('product_line').notNull(),
  asOfDate: date('as_of_date').notNull(),
  cumulativeSince2020Pct: numeric('cumulative_since_2020_pct'),
  cumulative12moPct: numeric('cumulative_12mo_pct'),
  cumulative24moPct: numeric('cumulative_24mo_pct'),
  filingCountTotal: integer('filing_count_total'),
  filingCount12mo: integer('filing_count_12mo'),
  filingCount24mo: integer('filing_count_24mo'),
  lastFilingDate: date('last_filing_date'),
  lastChangePct: numeric('last_change_pct'),
  computedAt: timestamp('computed_at'),
});

// Gold layer: Statewide summary
// DB columns: id, state (NOT NULL), as_of_date (NOT NULL), total_carriers, active_carriers_12mo,
//             total_filings, filings_12mo, avg_change_12mo_pct, increases_12mo, decreases_12mo, computed_at
export const statewideSummary = gold.table('statewide_summary', {
  id: serial('id').primaryKey(),
  state: text('state').notNull(),
  asOfDate: date('as_of_date').notNull(),
  totalCarriers: integer('total_carriers'),
  activeCarriers12mo: integer('active_carriers_12mo'),
  totalFilings: integer('total_filings'),
  filings12mo: integer('filings_12mo'),
  avgChange12moPct: numeric('avg_change_12mo_pct'),
  increases12mo: integer('increases_12mo'),
  decreases12mo: integer('decreases_12mo'),
  computedAt: timestamp('computed_at'),
});

// ============================================
// GOLD LAYER - Materialized Views
// ============================================

// Gold layer: Classification summary (materialized view)
// DB columns: classification_type, state, as_of_date, filing_count (bigint), filing_count_12mo (bigint),
//             avg_confidence, reviewed_count (bigint), avg_approved_change_pct, pct_of_total
export const classificationSummary = gold.table('classification_summary', {
  classificationType: text('classification_type').primaryKey(),
  state: text('state'),
  asOfDate: date('as_of_date'),
  filingCount: bigint('filing_count', { mode: 'number' }),
  filingCount12mo: bigint('filing_count_12mo', { mode: 'number' }),
  avgConfidence: numeric('avg_confidence'),
  reviewedCount: bigint('reviewed_count', { mode: 'number' }),
  avgApprovedChangePct: numeric('avg_approved_change_pct'),
  pctOfTotal: numeric('pct_of_total'),
});

// Gold layer: Monthly market trend (materialized view)
// DB columns: month, state, avg_approved_change_pct, filing_count (bigint), carrier_count (bigint),
//             increase_count (bigint), decrease_count (bigint), flat_count (bigint),
//             unknown_count (bigint), pct_increasing
export const monthlyMarketTrend = gold.table('monthly_market_trend', {
  month: date('month').primaryKey(),
  state: text('state'),
  avgApprovedChangePct: numeric('avg_approved_change_pct'),
  filingCount: bigint('filing_count', { mode: 'number' }),
  carrierCount: bigint('carrier_count', { mode: 'number' }),
  increaseCount: bigint('increase_count', { mode: 'number' }),
  decreaseCount: bigint('decrease_count', { mode: 'number' }),
  flatCount: bigint('flat_count', { mode: 'number' }),
  unknownCount: bigint('unknown_count', { mode: 'number' }),
  pctIncreasing: numeric('pct_increasing'),
});

// Gold layer: Carrier monthly history (materialized view)
// DB columns: company_name, month, filing_count (bigint), avg_change_pct, cumulative_pct, state
export const carrierMonthlyHistory = gold.table('carrier_monthly_history', {
  companyName: text('company_name'),
  month: date('month'),
  filingCount: bigint('filing_count', { mode: 'number' }),
  avgChangePct: numeric('avg_change_pct'),
  cumulativePct: numeric('cumulative_pct'),
  state: text('state'),
});

// ============================================
// TYPE EXPORTS
// ============================================

export type Carrier = typeof stgCarriers.$inferSelect;
export type Filing = typeof stgFilings.$inferSelect;
export type FilingClassification = typeof filingClassifications.$inferSelect;
export type CarrierMetrics = typeof carrierCumulativeMetrics.$inferSelect;
export type CarrierProductMetrics = typeof carrierProductCumulativeMetrics.$inferSelect;
export type StatewideSummary = typeof statewideSummary.$inferSelect;
export type ClassificationSummaryType = typeof classificationSummary.$inferSelect;
export type MonthlyTrend = typeof monthlyMarketTrend.$inferSelect;
export type CarrierHistory = typeof carrierMonthlyHistory.$inferSelect;
