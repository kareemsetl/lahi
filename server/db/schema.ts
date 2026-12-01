/**
 * Drizzle schema for the LAHI SQLite database.
 * Must stay in sync with etl/schema.sql.
 *
 * Numeric columns are declared as `numeric` so Drizzle returns them as strings,
 * matching the JSON contract the frontend was built against.
 */

import { sqliteTable, text, integer, numeric, real } from 'drizzle-orm/sqlite-core';

// ============================================
// SILVER LAYER
// ============================================

export const carriers = sqliteTable('carriers', {
  carrierId: text('carrier_id').primaryKey(),
  name: text('name').notNull(),
  naicCode: text('naic_code'),
  firstSeenAt: text('first_seen_at'),
  lastSeenAt: text('last_seen_at'),
  filingCount: integer('filing_count'),
  createdAt: text('created_at'),
  updatedAt: text('updated_at'),
});

export const filings = sqliteTable('filings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  filingNumber: text('filing_number').notNull(),
  serffTrackingNumber: text('serff_tracking_number'),
  carrierId: text('carrier_id'),
  companyName: text('company_name'),
  companyReference: text('company_reference'),
  state: text('state'),
  lineOfBusiness: text('line_of_business'),
  filingType: text('filing_type'),
  filingProvision: text('filing_provision'),
  description: text('description'),
  dateReceived: text('date_received'),
  actionDate: text('action_date'),
  filingDate: text('filing_date'),
  effectiveDateNew: text('effective_date_new'),
  effectiveDateRenewal: text('effective_date_renewal'),
  requestedChangePct: numeric('requested_change_pct'),
  finalChangePct: numeric('final_change_pct'),
  requestedImpactDollars: numeric('requested_impact_dollars'),
  finalImpactDollars: numeric('final_impact_dollars'),
  policyholdersAffected: integer('policyholders_affected'),
  filingStatus: text('filing_status'),
  sourceFile: text('source_file'),
  sourceUrl: text('source_url'),
  sourceHash: text('source_hash'),
  createdAt: text('created_at'),
  updatedAt: text('updated_at'),
  productLine: text('product_line'),
});

export const filingClassifications = sqliteTable('filing_classifications', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  filingId: integer('filing_id').notNull(),
  classificationType: text('classification_type').notNull(),
  confidenceScore: numeric('confidence_score'),
  classifierVersion: text('classifier_version'),
  manuallyReviewed: integer('manually_reviewed', { mode: 'boolean' }).default(false),
  reviewedBy: text('reviewed_by'),
  reviewedAt: text('reviewed_at'),
  createdAt: text('created_at'),
  updatedAt: text('updated_at'),
});

export const productMapping = sqliteTable('product_mapping', {
  filingNumber: text('filing_number').primaryKey(),
  briefDescription: text('brief_description'),
  lineOfBusiness: text('line_of_business'),
  itemType: text('item_type'),
  finalAction: text('final_action'),
  isHomeowners: integer('is_homeowners', { mode: 'boolean' }).default(false),
  detailedDescription: text('detailed_description'),
  serffTrackingNumber: text('serff_tracking_number'),
  companyReference: text('company_reference'),
  filingProvision: text('filing_provision'),
  requestedImpactDollars: real('requested_impact_dollars'),
  finalImpactDollars: real('final_impact_dollars'),
  dateStatus: text('date_status'),
  detailVersion: integer('detail_version').default(0),
  enrichedAt: text('enriched_at'),
});

// ============================================
// GOLD LAYER
// ============================================

export const carrierCumulativeMetrics = sqliteTable('carrier_cumulative_metrics', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  carrierId: text('carrier_id').notNull(),
  companyName: text('company_name'),
  asOfDate: text('as_of_date').notNull(),
  cumulativeSince2020Pct: numeric('cumulative_since_2020_pct'),
  cumulative12moPct: numeric('cumulative_12mo_pct'),
  cumulative24moPct: numeric('cumulative_24mo_pct'),
  filingCountTotal: integer('filing_count_total'),
  filingCount12mo: integer('filing_count_12mo'),
  filingCount24mo: integer('filing_count_24mo'),
  lastFilingDate: text('last_filing_date'),
  lastChangePct: numeric('last_change_pct'),
  computedAt: text('computed_at'),
});

export const carrierProductCumulativeMetrics = sqliteTable('carrier_product_cumulative_metrics', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  carrierId: text('carrier_id').notNull(),
  companyName: text('company_name'),
  productLine: text('product_line').notNull(),
  asOfDate: text('as_of_date').notNull(),
  cumulativeSince2020Pct: numeric('cumulative_since_2020_pct'),
  cumulative12moPct: numeric('cumulative_12mo_pct'),
  cumulative24moPct: numeric('cumulative_24mo_pct'),
  filingCountTotal: integer('filing_count_total'),
  filingCount12mo: integer('filing_count_12mo'),
  filingCount24mo: integer('filing_count_24mo'),
  lastFilingDate: text('last_filing_date'),
  lastChangePct: numeric('last_change_pct'),
  computedAt: text('computed_at'),
});

export const statewideSummary = sqliteTable('statewide_summary', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  state: text('state').notNull(),
  asOfDate: text('as_of_date').notNull(),
  totalCarriers: integer('total_carriers'),
  activeCarriers12mo: integer('active_carriers_12mo'),
  totalFilings: integer('total_filings'),
  filings12mo: integer('filings_12mo'),
  avgChange12moPct: numeric('avg_change_12mo_pct'),
  increases12mo: integer('increases_12mo'),
  decreases12mo: integer('decreases_12mo'),
  computedAt: text('computed_at'),
});

export const classificationSummary = sqliteTable('classification_summary', {
  classificationType: text('classification_type').primaryKey(),
  state: text('state'),
  asOfDate: text('as_of_date'),
  filingCount: integer('filing_count'),
  filingCount12mo: integer('filing_count_12mo'),
  avgConfidence: numeric('avg_confidence'),
  reviewedCount: integer('reviewed_count'),
  avgApprovedChangePct: numeric('avg_approved_change_pct'),
  pctOfTotal: numeric('pct_of_total'),
});

export const monthlyMarketTrend = sqliteTable('monthly_market_trend', {
  month: text('month').primaryKey(),
  state: text('state'),
  avgApprovedChangePct: real('avg_approved_change_pct'),
  filingCount: integer('filing_count'),
  carrierCount: integer('carrier_count'),
  increaseCount: integer('increase_count'),
  decreaseCount: integer('decrease_count'),
  flatCount: integer('flat_count'),
  unknownCount: integer('unknown_count'),
  pctIncreasing: real('pct_increasing'),
});

// ============================================
// TYPE EXPORTS
// ============================================

export type Carrier = typeof carriers.$inferSelect;
export type Filing = typeof filings.$inferSelect;
export type FilingClassification = typeof filingClassifications.$inferSelect;
export type CarrierMetrics = typeof carrierCumulativeMetrics.$inferSelect;
export type CarrierProductMetrics = typeof carrierProductCumulativeMetrics.$inferSelect;
export type StatewideSummary = typeof statewideSummary.$inferSelect;
export type ClassificationSummaryType = typeof classificationSummary.$inferSelect;
export type MonthlyTrend = typeof monthlyMarketTrend.$inferSelect;
