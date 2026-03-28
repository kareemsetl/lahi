/**
 * TanStack Query Hooks for LAHI API
 */

import { useQuery } from '@tanstack/react-query';
import * as api from './client';

// Market summary hook
export function useMarketSummary() {
  return useQuery({
    queryKey: ['market', 'summary'],
    queryFn: api.getMarketSummary,
  });
}

// All carriers hook
export function useCarriers(options?: { search?: string; limit?: number }) {
  return useQuery({
    queryKey: ['carriers', options],
    queryFn: () => api.getCarriers(options),
  });
}

// Top carriers hook
export function useTopCarriers(limit = 10) {
  return useQuery({
    queryKey: ['carriers', 'top', limit],
    queryFn: () => api.getTopCarriers(limit),
  });
}

// Carrier detail hook
export function useCarrierDetail(carrierId: api.CarrierId | null) {
  return useQuery({
    queryKey: ['carriers', carrierId],
    queryFn: () => api.getCarrierDetail(carrierId!),
    enabled: carrierId !== null,
  });
}

// Compare carriers hook
export function useCompareCarriers(carrierIds: api.CarrierId[]) {
  return useQuery({
    queryKey: ['carriers', 'compare', carrierIds],
    queryFn: () => api.compareCarriers(carrierIds),
    enabled: carrierIds.length > 0,
  });
}

// Product lines hook
export function useProductLines() {
  return useQuery({
    queryKey: ['products'],
    queryFn: api.getProductLines,
  });
}

// Filings hook
export function useFilings(options?: { 
  search?: string; 
  status?: string; 
  type?: Exclude<api.Filing['primaryImpactType'], 'flat'>;
  excludeStatuses?: string[];
  excludeTypes?: Exclude<api.Filing['primaryImpactType'], 'flat'>[];
  carrierId?: api.CarrierId;
  limit?: number;
}) {
  return useQuery({
    queryKey: ['filings', options],
    queryFn: () => api.getFilings(options),
  });
}

// Classifications hook
export function useClassifications() {
  return useQuery({
    queryKey: ['classifications'],
    queryFn: api.getClassifications,
  });
}

// Monthly trends hook
export function useMonthlyTrends() {
  return useQuery({
    queryKey: ['trends', 'monthly'],
    queryFn: api.getMonthlyTrends,
  });
}

// Carrier history hook
export function useCarrierHistory(carrierId: api.CarrierId | null) {
  return useQuery({
    queryKey: ['carriers', carrierId, 'history'],
    queryFn: () => api.getCarrierHistory(carrierId!),
    enabled: carrierId !== null,
  });
}
