/**
 * API Client for LAHI Backend
 */

const API_BASE = '/api';

// Types matching backend responses
export interface CarrierMetrics {
  carrierId: number;
  companyName: string;
  state: string;
  asOfDate: string;
  cumulativeSince2020Pct: string | null;
  cumulative12moPct: string | null;
  cumulative24moPct: string | null;
  filingCountTotal: number | null;
  filingCount12mo: number | null;
  filingCount24mo: number | null;
  lastFilingDate: string | null;
  lastChangePct: string | null;
  computedAt: string;
}

export interface CarrierProductMetrics {
  id: number;
  carrierId: number;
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
  state: string;
  asOfDate: string;
  totalCarriers: number;
  activeCarriers12mo: number;
  totalFilings: number;
  filings12mo: number;
  avgChange12moPct: string | null;
  medianChange12moPct: string | null;
  increases12mo: number;
  decreases12mo: number;
}

export interface ComparisonResult {
  carriers: CarrierWithProducts[];
  marketContext: MarketSummary | null;
  comparedAt: string;
}

// API functions
export async function getHealthStatus(): Promise<{ status: string; database: string }> {
  const res = await fetch(`${API_BASE}/health`);
  return res.json();
}

export async function getMarketSummary(): Promise<MarketSummary | null> {
  const res = await fetch(`${API_BASE}/market/summary`);
  return res.json();
}

export async function getCarriers(options?: { search?: string; limit?: number }): Promise<CarrierMetrics[]> {
  const params = new URLSearchParams();
  if (options?.search) params.set('search', options.search);
  if (options?.limit) params.set('limit', options.limit.toString());
  
  const res = await fetch(`${API_BASE}/carriers?${params}`);
  return res.json();
}

export async function getTopCarriers(limit = 10): Promise<CarrierMetrics[]> {
  const res = await fetch(`${API_BASE}/carriers/top?limit=${limit}`);
  return res.json();
}

export async function compareCarriers(carrierIds: number[]): Promise<ComparisonResult> {
  const res = await fetch(`${API_BASE}/carriers/compare?ids=${carrierIds.join(',')}`);
  if (!res.ok) {
    throw new Error('Failed to compare carriers');
  }
  return res.json();
}

export async function getCarrierDetail(carrierId: number): Promise<CarrierWithProducts> {
  const res = await fetch(`${API_BASE}/carriers/${carrierId}`);
  if (!res.ok) {
    throw new Error('Carrier not found');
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
  if (!value) return 'N/A';
  const num = parseFloat(value);
  const sign = showSign && num > 0 ? '+' : '';
  return `${sign}${num.toFixed(1)}%`;
}

// Format date for display
export function formatDate(dateStr: string | null): string {
  if (!dateStr) return 'N/A';
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric'
  });
}
