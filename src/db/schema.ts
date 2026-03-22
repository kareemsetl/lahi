/**
 * LAHI Database Schema
 * 
 * Designed for Drizzle ORM with PostgreSQL (local dev) / Aurora Postgres (QA/PROD)
 */

/* eslint-disable @typescript-eslint/no-deprecated */
// Note: pgTable third parameter deprecation is a future Drizzle change.
// Current syntax works and will be updated when Drizzle releases the new API.

import { pgTable, serial, text, varchar, decimal, date, timestamp, integer, boolean, index } from 'drizzle-orm/pg-core';

// Insurance carriers (companies)
export const carriers = pgTable('carriers', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  naicCode: varchar('naic_code', { length: 20 }),
  groupName: varchar('group_name', { length: 255 }),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  nameIdx: index('carriers_name_idx').on(table.name),
  naicIdx: index('carriers_naic_idx').on(table.naicCode),
}));

// Rate filings from SERFF
export const rateFilings = pgTable('rate_filings', {
  id: serial('id').primaryKey(),
  carrierId: integer('carrier_id').references(() => carriers.id),
  serffTrackingNumber: varchar('serff_tracking_number', { length: 50 }).notNull().unique(),
  
  // Filing details
  filingType: varchar('filing_type', { length: 50 }), // 'Rate', 'Rule', 'Form', etc.
  productType: varchar('product_type', { length: 100 }), // 'Homeowners', 'Dwelling', etc.
  productName: varchar('product_name', { length: 255 }),
  
  // Rate change data
  overallRateChange: decimal('overall_rate_change', { precision: 6, scale: 3 }), // e.g., 15.500 for 15.5%
  minRateChange: decimal('min_rate_change', { precision: 6, scale: 3 }),
  maxRateChange: decimal('max_rate_change', { precision: 6, scale: 3 }),
  
  // Dates
  dateSubmitted: date('date_submitted'),
  dateApproved: date('date_approved'),
  effectiveDate: date('effective_date'),
  
  // Status
  status: varchar('status', { length: 50 }), // 'Pending', 'Approved', 'Withdrawn', etc.
  disposition: varchar('disposition', { length: 100 }),
  
  // Metadata
  rawData: text('raw_data'), // Original JSON from SERFF
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  carrierIdx: index('filings_carrier_idx').on(table.carrierId),
  effectiveDateIdx: index('filings_effective_date_idx').on(table.effectiveDate),
  productTypeIdx: index('filings_product_type_idx').on(table.productType),
  statusIdx: index('filings_status_idx').on(table.status),
}));

// Cumulative rate tracking (pre-calculated for performance)
export const carrierCumulativeRates = pgTable('carrier_cumulative_rates', {
  id: serial('id').primaryKey(),
  carrierId: integer('carrier_id').references(() => carriers.id),
  productType: varchar('product_type', { length: 100 }),
  
  // Point-in-time cumulative calculation
  asOfDate: date('as_of_date').notNull(),
  cumulativeChange: decimal('cumulative_change', { precision: 8, scale: 4 }), // e.g., 92.6543 for 92.6543%
  filingCount: integer('filing_count'),
  
  // Time series reference
  baselineYear: integer('baseline_year').default(2020),
  
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  carrierDateIdx: index('cumulative_carrier_date_idx').on(table.carrierId, table.asOfDate),
  productDateIdx: index('cumulative_product_date_idx').on(table.productType, table.asOfDate),
}));

// Market-wide statistics
export const marketStats = pgTable('market_stats', {
  id: serial('id').primaryKey(),
  productType: varchar('product_type', { length: 100 }),
  asOfDate: date('as_of_date').notNull(),
  
  avgCumulativeChange: decimal('avg_cumulative_change', { precision: 8, scale: 4 }),
  medianCumulativeChange: decimal('median_cumulative_change', { precision: 8, scale: 4 }),
  minCumulativeChange: decimal('min_cumulative_change', { precision: 8, scale: 4 }),
  maxCumulativeChange: decimal('max_cumulative_change', { precision: 8, scale: 4 }),
  
  totalCarriers: integer('total_carriers'),
  totalFilings: integer('total_filings'),
  
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  productDateIdx: index('market_product_date_idx').on(table.productType, table.asOfDate),
}));

// Type exports for use in application
export type Carrier = typeof carriers.$inferSelect;
export type NewCarrier = typeof carriers.$inferInsert;
export type RateFiling = typeof rateFilings.$inferSelect;
export type NewRateFiling = typeof rateFilings.$inferInsert;
export type CarrierCumulativeRate = typeof carrierCumulativeRates.$inferSelect;
export type MarketStat = typeof marketStats.$inferSelect;
