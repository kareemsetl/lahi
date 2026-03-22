/**
 * Drizzle Schema - Maps to existing lahi_db medallion architecture
 * 
 * These tables already exist in PostgreSQL. We're defining the schema
 * for type-safe queries, not creating new tables.
 */

import { pgTable, pgSchema, serial, text, integer, numeric, date, timestamp } from 'drizzle-orm/pg-core';

// Define schemas
export const silver = pgSchema('silver');
export const gold = pgSchema('gold');

// Silver layer: Staged carriers
export const stgCarriers = silver.table('stg_carriers', {
  carrierId: serial('carrier_id').primaryKey(),
  companyName: text('company_name').notNull(),
  normalizedName: text('normalized_name'),
  firstSeenDate: date('first_seen_date'),
  lastSeenDate: date('last_seen_date'),
  filingCount: integer('filing_count').default(0),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Silver layer: Staged filings
export const stgFilings = silver.table('stg_filings', {
  filingId: serial('filing_id').primaryKey(),
  carrierId: integer('carrier_id').references(() => stgCarriers.carrierId),
  serffTrackingNumber: text('serff_tracking_number'),
  productLine: text('product_line'),
  filingType: text('filing_type'),
  overallChangePercent: numeric('overall_change_percent', { precision: 8, scale: 3 }),
  effectiveDate: date('effective_date'),
  approvalDate: date('approval_date'),
  status: text('status'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Gold layer: Carrier cumulative metrics (main comparison data)
export const carrierCumulativeMetrics = gold.table('carrier_cumulative_metrics', {
  id: serial('id').primaryKey(),
  carrierId: integer('carrier_id').references(() => stgCarriers.carrierId),
  companyName: text('company_name').notNull(),
  state: text('state').default('LA'),
  asOfDate: date('as_of_date'),
  cumulativeSince2020Pct: numeric('cumulative_since_2020_pct', { precision: 8, scale: 3 }),
  cumulative12moPct: numeric('cumulative_12mo_pct', { precision: 8, scale: 3 }),
  cumulative24moPct: numeric('cumulative_24mo_pct', { precision: 8, scale: 3 }),
  filingCountTotal: integer('filing_count_total'),
  filingCount12mo: integer('filing_count_12mo'),
  filingCount24mo: integer('filing_count_24mo'),
  lastFilingDate: date('last_filing_date'),
  lastChangePct: numeric('last_change_pct', { precision: 8, scale: 3 }),
  computedAt: timestamp('computed_at').defaultNow(),
});

// Gold layer: Carrier product-level cumulative metrics
export const carrierProductCumulativeMetrics = gold.table('carrier_product_cumulative_metrics', {
  id: serial('id').primaryKey(),
  carrierId: integer('carrier_id').references(() => stgCarriers.carrierId),
  companyName: text('company_name').notNull(),
  productLine: text('product_line').notNull(),
  state: text('state').default('LA'),
  asOfDate: date('as_of_date'),
  cumulativeSince2020Pct: numeric('cumulative_since_2020_pct', { precision: 8, scale: 3 }),
  cumulative12moPct: numeric('cumulative_12mo_pct', { precision: 8, scale: 3 }),
  cumulative24moPct: numeric('cumulative_24mo_pct', { precision: 8, scale: 3 }),
  filingCountTotal: integer('filing_count_total'),
  filingCount12mo: integer('filing_count_12mo'),
  filingCount24mo: integer('filing_count_24mo'),
  lastFilingDate: date('last_filing_date'),
  lastChangePct: numeric('last_change_pct', { precision: 8, scale: 3 }),
  computedAt: timestamp('computed_at').defaultNow(),
});

// Gold layer: Statewide summary
export const statewideSummary = gold.table('statewide_summary', {
  id: serial('id').primaryKey(),
  state: text('state').default('LA'),
  asOfDate: date('as_of_date'),
  totalCarriers: integer('total_carriers'),
  activeCarriers12mo: integer('active_carriers_12mo'),
  totalFilings: integer('total_filings'),
  filings12mo: integer('filings_12mo'),
  avgChange12moPct: numeric('avg_change_12mo_pct', { precision: 8, scale: 3 }),
  medianChange12moPct: numeric('median_change_12mo_pct', { precision: 8, scale: 3 }),
  increases12mo: integer('increases_12mo'),
  decreases12mo: integer('decreases_12mo'),
  weightedCumulative12moPct: numeric('weighted_cumulative_12mo_pct', { precision: 8, scale: 3 }),
  computedAt: timestamp('computed_at').defaultNow(),
});

// Type exports
export type Carrier = typeof stgCarriers.$inferSelect;
export type CarrierMetrics = typeof carrierCumulativeMetrics.$inferSelect;
export type CarrierProductMetrics = typeof carrierProductCumulativeMetrics.$inferSelect;
export type StatewideSummary = typeof statewideSummary.$inferSelect;
