/**
 * API Client for LAHI Backend
 */

import type { FilingTaxonomyType, ImpactBadge } from "../lib/filingTaxonomy";

const configuredApiBase = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE = configuredApiBase
  ? configuredApiBase.replace(/\/$/, "")
  : "/api";

export type CarrierId = string;

// Types matching backend responses
export interface CarrierMetrics {
  carrierId: CarrierId;
  companyName: string;
  state?: string;
  asOfDate: string | null;
  cumulativeSince2020Pct: string | null;
  cumulative12moPct: string | null;
  cumulative24moPct: string | null;
  filingCountTotal: number | null;
  filingCount12mo: number | null;
  filingCount24mo: number | null;
  lastFilingDate: string | null;
  lastChangePct: string | null;
  lastChangedDate?: string | null;
  lastChangedPct?: string | null;
  computedAt: string | null;
}

export interface CarrierProductMetrics {
  id: number;
  carrierId: CarrierId;
  companyName: string;
  productLine: string;
  cumulativeSince2020Pct: string | null;
  cumulative12moPct: string | null;
  filingCountTotal: number | null;
  lastFilingDate: string | null;
}

export interface CarrierWithProducts extends CarrierMetrics {
  products: CarrierProductMetrics[];
}

export interface MarketSummary {
  id: number;
  state: string | null;
  asOfDate: string | null;
  totalCarriers: number | null;
  activeCarriers12mo: number | null;
  totalFilings: number | null;
  filings12mo: number | null;
  avgChange12moPct: string | null;
  increases12mo: number | null;
  decreases12mo: number | null;
}

export interface ComparisonResult {
  carriers: CarrierWithProducts[];
  marketContext: MarketSummary | null;
  comparedAt: string;
}

// API functions
export async function getHealthStatus(): Promise<{
  status: string;
  database: string;
}> {
  const res = await fetch(`${API_BASE}/health`);
  return res.json();
}

export async function getMarketSummary(): Promise<MarketSummary | null> {
  const res = await fetch(`${API_BASE}/market/summary`);
  return res.json();
}

export async function getCarriers(options?: {
  search?: string;
  limit?: number;
}): Promise<CarrierMetrics[]> {
  const params = new URLSearchParams();
  if (options?.search) params.set("search", options.search);
  if (options?.limit) params.set("limit", options.limit.toString());

  const res = await fetch(`${API_BASE}/carriers?${params}`);
  return res.json();
}

export async function getTopCarriers(limit = 10): Promise<CarrierMetrics[]> {
  const res = await fetch(`${API_BASE}/carriers/top?limit=${limit}`);
  return res.json();
}

export async function compareCarriers(
  carrierIds: CarrierId[],
): Promise<ComparisonResult> {
  const res = await fetch(
    `${API_BASE}/carriers/compare?ids=${carrierIds.join(",")}`,
  );
  if (!res.ok) {
    throw new Error("Failed to compare carriers");
  }
  return res.json();
}

export async function getCarrierDetail(
  carrierId: CarrierId,
): Promise<CarrierWithProducts> {
  const res = await fetch(`${API_BASE}/carriers/${carrierId}`);
  if (!res.ok) {
    throw new Error("Carrier not found");
  }
  return res.json();
}

export async function getProductLines(): Promise<string[]> {
  const res = await fetch(`${API_BASE}/products`);
  return res.json();
}

// Helper to parse numeric strings
export function parsePercent(value: string | null): number {
  if (!value) return 0;
  return parseFloat(value);
}

// Format percent for display
export function formatPercent(value: string | null, showSign = true): string {
  if (!value) return "N/A";
  const num = parseFloat(value);
  const sign = showSign && num > 0 ? "+" : "";
  return `${sign}${num.toFixed(1)}%`;
}

// Format date for display
export function formatDate(dateStr: string | null): string {
  if (!dateStr) return "N/A";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}

// Classification summary type
export interface ClassificationSummary {
  classificationType: string;
  state: string | null;
  asOfDate: string | null;
  filingCount: number;
  filingCount12mo: number;
  avgConfidence: string | null;
  reviewedCount: number;
  avgApprovedChangePct: string | null;
  pctOfTotal: string | null;
}

// Monthly trend type
export interface MonthlyTrend {
  month: string;
  state: string | null;
  avgApprovedChangePct: string | null;
  filingCount: number;
  carrierCount: number;
  increaseCount: number;
  decreaseCount: number;
  flatCount: number;
  unknownCount: number;
  pctIncreasing: string | null;
}

// Carrier history type
export interface CarrierHistoryPoint {
  companyName: string | null;
  month: string;
  filingCount: number | null;
  avgChangePct: string | null;
  cumulativePct: string | null;
  state: string | null;
}

export interface CarrierHistoryResponse {
  carrierId: CarrierId;
  companyName: string;
  history: CarrierHistoryPoint[];
}

// Get classifications
export async function getClassifications(): Promise<ClassificationSummary[]> {
  const res = await fetch(`${API_BASE}/classifications`);
  if (!res.ok) {
    throw new Error("Failed to fetch classifications");
  }
  return res.json();
}

// Get monthly trends
export async function getMonthlyTrends(): Promise<MonthlyTrend[]> {
  const res = await fetch(`${API_BASE}/trends/monthly`);
  if (!res.ok) {
    throw new Error("Failed to fetch monthly trends");
  }
  return res.json();
}

// Get carrier history
export async function getCarrierHistory(
  carrierId: CarrierId,
): Promise<CarrierHistoryResponse> {
  const res = await fetch(`${API_BASE}/carriers/${carrierId}/history`);
  if (!res.ok) {
    throw new Error("Failed to fetch carrier history");
  }
  return res.json();
}

// Filing type
export interface Filing {
  id: number;
  filingNumber: string | null;
  serffTrackingNumber: string | null;
  carrierId: CarrierId | null;
  companyName: string | null;
  companyReference: string | null;
  state: string | null;
  lineOfBusiness: string | null;
  filingType: string | null;
  filingProvision: string | null;
  description: string | null;
  dateReceived: string | null;
  actionDate: string | null;
  effectiveDateNew: string | null;
  effectiveDateRenewal: string | null;
  requestedChangePct: string | null;
  finalChangePct: string | null;
  requestedImpactDollars: string | null;
  finalImpactDollars: string | null;
  policyholdersAffected: number | null;
  filingStatus: string | null;
  sourceFile: string | null;
  sourceUrl: string | null;
  sourceHash: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  productLine: string | null;
  primaryImpactType: Exclude<FilingTaxonomyType, "flat">;
  impactBadges: ImpactBadge[];
  impactSummary: string;
  effectiveDateLabel: string | null;
  changeDirection: "increase" | "decrease" | "flat" | "unclear";
  isRateChange: boolean;
  isShadowIncrease: boolean;
}

export interface FilingsResponse {
  filings: Filing[];
  total: number;
  hasMore: boolean;
}

// Get filings
export async function getFilings(options?: {
  search?: string;
  status?: string;
  type?: Exclude<FilingTaxonomyType, "flat">;
  excludeStatuses?: string[];
  excludeTypes?: Exclude<FilingTaxonomyType, "flat">[];
  carrierId?: CarrierId;
  limit?: number;
  offset?: number;
}): Promise<FilingsResponse> {
  const params = new URLSearchParams();
  if (options?.search) params.set("search", options.search);
  if (options?.status) params.set("status", options.status);
  if (options?.type) params.set("type", options.type);
  if (options?.excludeStatuses?.length)
    params.set("excludeStatus", options.excludeStatuses.join(","));
  if (options?.excludeTypes?.length)
    params.set("excludeType", options.excludeTypes.join(","));
  if (options?.carrierId) params.set("carrierId", options.carrierId.toString());
  if (options?.limit) params.set("limit", options.limit.toString());
  if (options?.offset) params.set("offset", options.offset.toString());

  const res = await fetch(`${API_BASE}/filings?${params}`);
  if (!res.ok) {
    throw new Error("Failed to fetch filings");
  }
  return res.json();
}
