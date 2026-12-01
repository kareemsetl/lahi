/**
 * Data client for LAHI
 *
 * The site is static: `npm run export` writes the dataset as JSON into
 * public/data, and these functions answer the same questions the old API did
 * by filtering that JSON in the browser. The whole dataset is well under 1 MB.
 */

import type { FilingTaxonomyType, ImpactBadge } from "../lib/filingTaxonomy";

const DATA_BASE = `${import.meta.env.BASE_URL}data`;

const cache = new Map<string, Promise<unknown>>();

function loadData<T>(name: string): Promise<T> {
  let pending = cache.get(name);
  if (!pending) {
    pending = fetch(`${DATA_BASE}/${name}.json`).then((res) => {
      if (!res.ok) throw new Error(`Failed to load ${name} data`);
      return res.json();
    });
    pending.catch(() => cache.delete(name));
    cache.set(name, pending);
  }
  return pending as Promise<T>;
}

function matches(value: string | null | undefined, needle: string): boolean {
  return !!value?.toLowerCase().includes(needle.toLowerCase());
}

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
  await loadData("meta");
  return { status: "healthy", database: "static" };
}

export interface DatasetMeta {
  exportedAt: string;
  asOfDate: string | null;
  lastIngestedAt: string | null;
  sourceFile: string | null;
  latestFilingDate: string | null;
  counts: { carriers: number; filings: number; products: number };
  source: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  attribution: string;
}

export function getDatasetMeta(): Promise<DatasetMeta> {
  return loadData<DatasetMeta>("meta");
}

/** Public URL of a downloadable file in the dataset, e.g. "filings.csv". */
export function dataFileUrl(file: string): string {
  return `${DATA_BASE}/${file}`;
}

export async function getMarketSummary(): Promise<MarketSummary | null> {
  return loadData<MarketSummary | null>("summary");
}

export async function getCarriers(options?: {
  search?: string;
  limit?: number;
}): Promise<CarrierMetrics[]> {
  const carriers = await loadData<CarrierWithProducts[]>("carriers");
  const search = options?.search;
  const filtered = search
    ? carriers.filter((c) => matches(c.companyName, search))
    : carriers;
  return filtered.slice(0, options?.limit ?? 50);
}

export async function getTopCarriers(limit = 10): Promise<CarrierMetrics[]> {
  const carriers = await loadData<CarrierWithProducts[]>("carriers");
  return carriers.slice(0, limit);
}

export async function compareCarriers(
  carrierIds: CarrierId[],
): Promise<ComparisonResult> {
  const ids = new Set(carrierIds.map((id) => id.trim()).filter(Boolean));
  if (ids.size === 0 || ids.size > 5) {
    throw new Error("Failed to compare carriers");
  }
  const [carriers, marketContext] = await Promise.all([
    loadData<CarrierWithProducts[]>("carriers"),
    loadData<MarketSummary | null>("summary"),
  ]);
  return {
    carriers: carriers.filter((c) => ids.has(c.carrierId)),
    marketContext,
    comparedAt: new Date().toISOString(),
  };
}

export async function getCarrierDetail(
  carrierId: CarrierId,
): Promise<CarrierWithProducts> {
  const carriers = await loadData<CarrierWithProducts[]>("carriers");
  const carrier = carriers.find((c) => c.carrierId === carrierId.trim());
  if (!carrier) {
    throw new Error("Carrier not found");
  }
  return carrier;
}

export async function getProductLines(): Promise<string[]> {
  return loadData<string[]>("products");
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
    timeZone: "UTC",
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
  return loadData<ClassificationSummary[]>("classifications");
}

// Get monthly trends
export async function getMonthlyTrends(): Promise<MonthlyTrend[]> {
  return loadData<MonthlyTrend[]>("trends");
}

// Get carrier history
export async function getCarrierHistory(
  carrierId: CarrierId,
): Promise<CarrierHistoryResponse> {
  const history =
    await loadData<Partial<Record<string, CarrierHistoryResponse>>>("history");
  const entry = history[carrierId.trim()];
  if (!entry) {
    throw new Error("Failed to fetch carrier history");
  }
  return entry;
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
  /** Date used on timelines: received, else LDI action date, else a past effective date. */
  filingDate: string | null;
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
  const all = await loadData<Filing[]>("filings");
  const search = options?.search;
  const status = options?.status;
  const excludedStatuses = options?.excludeStatuses ?? [];
  const excludedTypes = options?.excludeTypes ?? [];

  // Mirrors the old SQL: LIKE matching, and a NULL status never passes a
  // status filter or an exclusion.
  const filtered = all.filter((f) => {
    if (options?.carrierId && f.carrierId !== options.carrierId) return false;
    if (
      search &&
      !matches(f.companyName, search) &&
      !matches(f.description, search) &&
      !matches(f.serffTrackingNumber, search) &&
      !matches(f.filingNumber, search) &&
      !matches(f.productLine, search)
    )
      return false;
    if (status && status !== "all" && !matches(f.filingStatus, status))
      return false;
    if (
      excludedStatuses.length > 0 &&
      (f.filingStatus == null ||
        excludedStatuses.some((s) => matches(f.filingStatus, s)))
    )
      return false;
    if (options?.type && f.primaryImpactType !== options.type) return false;
    if (excludedTypes.includes(f.primaryImpactType)) return false;
    return true;
  });

  const limit = options?.limit ?? 50;
  const offset = options?.offset ?? 0;
  return {
    filings: filtered.slice(offset, offset + limit),
    total: filtered.length,
    hasMore: offset + limit < filtered.length,
  };
}
