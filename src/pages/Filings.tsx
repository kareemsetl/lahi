/**
 * Filings Page - Live filings feed with search and filtering
 * Powered by real data from API
 */

import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCarriers, useFilings } from '../api/hooks';
import type { Filing } from '../api/client';
import { FilingDetailSheet } from '../components/FilingDetailSheet';
import { filingImpactFilterTypes, getFilingTaxonomyMeta, impactBadgeStyles } from '../lib/filingTaxonomy';

// Status badge colors
const statusColors: Record<string, string> = {
  'Approved': 'text-[#3d6b59] bg-[#3d6b59]/10',
  'Approved - Amended Rate': 'text-[#3d6b59] bg-[#3d6b59]/10',
  'Approved - Corrected Rate': 'text-[#3d6b59] bg-[#3d6b59]/10',
  'Approved - Amended Other': 'text-[#3d6b59] bg-[#3d6b59]/10',
  'Pending': 'text-[#c4a77d] bg-[#c4a77d]/10',
  'Acknowledged': 'text-[#c4a77d] bg-[#c4a77d]/10',
  'Meets Requirements': 'text-[#c4a77d] bg-[#c4a77d]/10',
  'Withdrawn': 'text-[#2d2926]/40 bg-[#2d2926]/5',
  'Disapproved': 'text-[#e67e5a] bg-[#e67e5a]/10',
};

const statusFilterOptions = [
  { value: 'Approved', label: 'Approved' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Withdrawn', label: 'Withdrawn' },
] as const;

const defaultExcludedTypes: Filing['primaryImpactType'][] = ['informational_or_unclear'];

export default function Filings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || 'all');
  const [typeFilter, setTypeFilter] = useState<Filing['primaryImpactType'] | 'all'>(
    (searchParams.get('type') as Filing['primaryImpactType'] | null) || 'all'
  );
  const [excludedStatuses, setExcludedStatuses] = useState<string[]>(
    (searchParams.get('excludeStatus') || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
  );
  const [excludedTypes, setExcludedTypes] = useState<Filing['primaryImpactType'][]>(
    ((searchParams.get('excludeType') || '') ? searchParams.get('excludeType')!.split(',') : defaultExcludedTypes)
      .map((value) => value.trim())
      .filter(Boolean) as Filing['primaryImpactType'][]
  );
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const carrierId = searchParams.get('carrierId') || undefined;
  const { data: searchSuggestions } = useCarriers({ limit: 500 });

  const { data, isLoading, error } = useFilings({ 
    search: search || undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
    type: typeFilter !== 'all' ? typeFilter : undefined,
    excludeStatuses: excludedStatuses,
    excludeTypes: excludedTypes,
    carrierId,
    limit: 50 
  });

  const formatDate = (date: string | null) => {
    if (!date) return '—';
    return new Date(date).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatNumber = (num: number | null) => {
    if (num === null || num === undefined) return '—';
    return num.toLocaleString();
  };

  const formatPct = (pct: string | null) => {
    if (!pct) return null;
    const num = parseFloat(pct);
    if (!Number.isFinite(num)) return null;
    return { value: num, display: num < 0 ? `${pct}%` : `${num >= 0 ? '+' : ''}${num.toFixed(1)}%` };
  };

  // Derive filing type label from filing_type or line_of_business
  const getFilingTypeLabel = (filing: Filing) => {
    if (filing.filingType) return filing.filingType;
    if (filing.productLine) return filing.productLine;
    if (filing.lineOfBusiness) return filing.lineOfBusiness;
    return 'Rate Filing';
  };

  const getImpactTone = (filing: Filing) => {
    const taxonomyMeta = getFilingTaxonomyMeta(filing.primaryImpactType);
    if (filing.isShadowIncrease && filing.primaryImpactType === 'informational_or_unclear') {
      return 'border-[#c4a77d]/20 bg-[#fffcf7]';
    }
    return taxonomyMeta.toneClass;
  };

  if (error) {
    return (
      <div className="px-6 py-12">
        <div className="max-w-6xl mx-auto text-center">
          <div className="text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-semibold mb-2">Unable to load filings</h1>
          <p className="text-[#2d2926]/60">
            Please make sure the API server is running on port 3001.
          </p>
        </div>
      </div>
    );
  }

  const filings = data?.filings || [];
  const totalCount = data?.total || 0;
  const sourceFile = filings[0]?.sourceFile || null;
  const selectedFilingId = searchParams.get('filing');
  const selectedFiling = useMemo(
    () => filings.find((filing) => String(filing.id) === selectedFilingId) ?? null,
    [filings, selectedFilingId]
  );

  const formatSourceSnapshot = (filename: string | null) => {
    if (!filename) return 'Current dataset snapshot';
    const match = filename.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return filename;
    const [, year, month, day] = match;
    return new Date(`${year}-${month}-${day}`).toLocaleDateString('en-US', {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };
  const typeOptions = filingImpactFilterTypes.map((type) => ({
    value: type as Filing['primaryImpactType'],
    label: getFilingTaxonomyMeta(type).label,
  }));
  const activeTypeLabel = typeFilter !== 'all' ? getFilingTaxonomyMeta(typeFilter).label : null;
  const hasDefaultTypeExclusionOnly =
    excludedStatuses.length === 0 &&
    excludedTypes.length === defaultExcludedTypes.length &&
    defaultExcludedTypes.every((type) => excludedTypes.includes(type));
  const hasActiveFilters = Boolean(
    search ||
    carrierId ||
    statusFilter !== 'all' ||
    typeFilter !== 'all' ||
    excludedStatuses.length > 0 ||
    !hasDefaultTypeExclusionOnly
  );
  const carrierSuggestions = useMemo(() => {
    if (!searchSuggestions) return [];

    const normalizedSearch = search.trim().toLowerCase();
    return searchSuggestions
      .filter((carrier) => !normalizedSearch || carrier.companyName.toLowerCase().includes(normalizedSearch))
      .sort((a, b) => a.companyName.localeCompare(b.companyName));
  }, [search, searchSuggestions]);
  const selectedCarrier = useMemo(
    () => searchSuggestions?.find((carrier) => carrier.carrierId === carrierId) ?? null,
    [carrierId, searchSuggestions]
  );
  const showSearchSuggestions = isSearchFocused && carrierSuggestions.length > 0;

  const updateSearchParams = (next: {
    search?: string;
    status?: string;
    type?: Filing['primaryImpactType'] | 'all';
    excludeStatuses?: string[];
    excludeTypes?: Filing['primaryImpactType'][];
    carrierId?: string | null;
  }) => {
    const params = new URLSearchParams(searchParams);

    const nextSearch = next.search ?? search;
    const nextStatus = next.status ?? statusFilter;
    const nextType = next.type ?? typeFilter;
    const nextExcludedStatuses = next.excludeStatuses ?? excludedStatuses;
    const nextExcludedTypes = next.excludeTypes ?? excludedTypes;
    const nextCarrierId = next.carrierId !== undefined ? next.carrierId : carrierId;

    if (nextSearch) params.set('search', nextSearch);
    else params.delete('search');

    if (nextStatus !== 'all') params.set('status', nextStatus);
    else params.delete('status');

    if (nextType !== 'all') params.set('type', nextType);
    else params.delete('type');

    if (nextExcludedStatuses.length > 0) params.set('excludeStatus', nextExcludedStatuses.join(','));
    else params.delete('excludeStatus');

    if (nextExcludedTypes.length > 0) params.set('excludeType', nextExcludedTypes.join(','));
    else params.delete('excludeType');

    if (nextCarrierId) params.set('carrierId', nextCarrierId);
    else params.delete('carrierId');

    params.delete('filing');
    setSearchParams(params);
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setTypeFilter('all');
    setExcludedStatuses([]);
    setExcludedTypes(defaultExcludedTypes);

    const params = new URLSearchParams(searchParams);
    params.delete('search');
    params.delete('status');
    params.delete('type');
    params.delete('excludeStatus');
    params.set('excludeType', defaultExcludedTypes.join(','));
    params.delete('carrierId');
    params.delete('filing');
    setSearchParams(params);
  };

  const applySearchSuggestion = (carrier: { carrierId: string; companyName: string }) => {
    setSearch(carrier.companyName);
    updateSearchParams({ search: carrier.companyName, carrierId: carrier.carrierId });
    setIsSearchFocused(false);
  };

  const clearSelectedCarrier = () => {
    updateSearchParams({ carrierId: null });
  };

  const openFilingDetail = (filingId: number) => {
    const params = new URLSearchParams(searchParams);
    params.set('filing', String(filingId));
    setSearchParams(params);
  };

  const closeFilingDetail = () => {
    const params = new URLSearchParams(searchParams);
    params.delete('filing');
    setSearchParams(params);
  };

  return (
    <div className="px-6 py-12">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#3d6b59]/10 rounded-full text-sm text-[#3d6b59] mb-4">
            <span className="w-2 h-2 rounded-full bg-[#3d6b59]" />
            Snapshot: {formatSourceSnapshot(sourceFile)} • {totalCount.toLocaleString()} filings
          </div>
          <h1 className="text-4xl font-semibold mb-4">Homeowners Filing Feed</h1>
          <p className="text-[#2d2926]/60 text-lg max-w-2xl">
            Browse filings in plain English so you can quickly see whether a carrier change looks
            like a price move, deductible change, coverage restriction, or something to monitor.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-start gap-4 mb-6">
          <div className="flex-1 min-w-[280px] relative">
            <input
              type="text"
              placeholder="Search by carrier or description..."
              value={search}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => {
                window.setTimeout(() => setIsSearchFocused(false), 120);
              }}
              onChange={(e) => {
                const nextSearch = e.target.value;
                setSearch(nextSearch);
                updateSearchParams({
                  search: nextSearch,
                  carrierId:
                    selectedCarrier && nextSearch.trim() !== selectedCarrier.companyName
                      ? null
                      : undefined,
                });
              }}
              className="w-full px-6 py-4 rounded-xl border border-[#e8e3dc] bg-white text-[#2d2926] placeholder-[#2d2926]/40 focus:outline-none focus:border-[#3d6b59] focus:ring-2 focus:ring-[#3d6b59]/10"
            />
            <span className="absolute right-6 top-1/2 -translate-y-1/2 text-[#2d2926]/30">
              🔍
            </span>
            {showSearchSuggestions && (
              <div className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-20 bg-white border border-[#e8e3dc] rounded-2xl shadow-lg overflow-hidden">
                <div className="p-3 border-b border-[#f5f1eb]">
                  <div className="text-xs font-medium text-[#2d2926]/40 uppercase tracking-wide mb-2">
                    Carriers
                  </div>
                  <div className="max-h-80 space-y-1 overflow-y-auto pr-1">
                    {carrierSuggestions.map((carrier) => (
                      <button
                        key={carrier.carrierId}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          applySearchSuggestion(carrier);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#f5f1eb] transition-colors"
                      >
                        <div className="font-medium text-sm text-[#2d2926]">{carrier.companyName}</div>
                        <div className="text-xs text-[#2d2926]/45">
                          {carrier.filingCountTotal || 0} filings tracked
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mb-8 space-y-4">
          {selectedCarrier && (
            <div>
              <div className="text-xs font-medium text-[#2d2926]/40 uppercase tracking-[0.16em] mb-3">
                Carrier
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={clearSelectedCarrier}
                  className="rounded-full bg-[#3d6b59] px-4 py-2 text-sm font-medium text-white shadow-sm shadow-[#3d6b59]/20 transition-all hover:bg-[#2d5445]"
                >
                  {selectedCarrier.companyName}
                  <span className="ml-2 text-white/70">×</span>
                </button>
              </div>
            </div>
          )}

          <div>
            <div className="text-xs font-medium text-[#2d2926]/40 uppercase tracking-[0.16em] mb-3">
              Status
            </div>
            <div className="flex flex-wrap gap-3">
              {statusFilterOptions.map((option) => {
                const isActive = statusFilter === option.value;
                const isExcluded = excludedStatuses.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      if (isActive) {
                        const nextExcludedStatuses = [...excludedStatuses.filter((value) => value !== option.value), option.value];
                        setStatusFilter('all');
                        setExcludedStatuses(nextExcludedStatuses);
                        updateSearchParams({
                          status: 'all',
                          excludeStatuses: nextExcludedStatuses,
                        });
                        return;
                      }

                      if (isExcluded) {
                        const nextExcludedStatuses = excludedStatuses.filter((value) => value !== option.value);
                        setExcludedStatuses(nextExcludedStatuses);
                        updateSearchParams({ status: 'all', excludeStatuses: nextExcludedStatuses });
                        return;
                      }

                      setStatusFilter(option.value);
                      if (excludedStatuses.includes(option.value)) {
                        const nextExcludedStatuses = excludedStatuses.filter((value) => value !== option.value);
                        setExcludedStatuses(nextExcludedStatuses);
                        updateSearchParams({ status: option.value, excludeStatuses: nextExcludedStatuses });
                        return;
                      }
                      updateSearchParams({ status: option.value });
                    }}
                    className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-[#3d6b59] text-white shadow-sm shadow-[#3d6b59]/20'
                        : isExcluded
                          ? 'bg-[#9a6b3a] text-white shadow-sm shadow-[#9a6b3a]/20'
                          : 'border border-[#e8e3dc] bg-white text-[#2d2926]/70 hover:border-[#3d6b59]/40 hover:text-[#2d2926]'
                    }`}
                  >
                    {isExcluded ? 'Exclude: ' : ''}
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-[#2d2926]/40 uppercase tracking-[0.16em] mb-3">
              Impact Type
            </div>
            <div className="flex flex-wrap gap-3">
              {typeOptions.map((option) => {
                const meta = getFilingTaxonomyMeta(option.value);
                const isActive = typeFilter === option.value;
                const isExcluded = excludedTypes.includes(option.value);
                return (
                  <div key={option.value} className="relative group">
                    <button
                      type="button"
                      onClick={() => {
                        if (isActive) {
                          const nextExcludedTypes = [...excludedTypes.filter((value) => value !== option.value), option.value];
                          setTypeFilter('all');
                          setExcludedTypes(nextExcludedTypes);
                          updateSearchParams({
                            type: 'all',
                            excludeTypes: nextExcludedTypes,
                          });
                          return;
                        }

                        if (isExcluded) {
                          const nextExcludedTypes = excludedTypes.filter((value) => value !== option.value);
                          setExcludedTypes(nextExcludedTypes);
                          updateSearchParams({ type: 'all', excludeTypes: nextExcludedTypes });
                          return;
                        }

                        setTypeFilter(option.value);
                        if (excludedTypes.includes(option.value)) {
                          const nextExcludedTypes = excludedTypes.filter((value) => value !== option.value);
                          setExcludedTypes(nextExcludedTypes);
                          updateSearchParams({ type: option.value, excludeTypes: nextExcludedTypes });
                          return;
                        }
                        updateSearchParams({ type: option.value });
                      }}
                      className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                        isActive
                          ? 'text-white shadow-sm'
                          : isExcluded
                            ? 'text-white shadow-sm shadow-[#9a6b3a]/20'
                            : 'border border-[#e8e3dc] bg-white text-[#2d2926]/70 hover:border-[#c4a77d] hover:text-[#2d2926]'
                      }`}
                      style={isActive ? { backgroundColor: meta.color } : isExcluded ? { backgroundColor: '#9a6b3a' } : undefined}
                    >
                      <span className="mr-2">{meta.icon}</span>
                      {isExcluded ? 'Exclude: ' : ''}
                      {option.label}
                    </button>
                    {option.value === 'informational_or_unclear' && isExcluded && (
                      <div className="pointer-events-none absolute left-1/2 top-[calc(100%+0.45rem)] z-20 hidden -translate-x-1/2 whitespace-nowrap rounded-full bg-[#2d2926] px-3 py-1 text-[11px] font-medium text-white shadow-lg group-hover:block">
                        Typically uninfortmative filings
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-3 mb-8">
            <span className="text-sm text-[#2d2926]/50">Active filters:</span>
            {search && !selectedCarrier && (
              <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#f5f1eb] text-[#2d2926]/70">
                Search: {search}
              </span>
            )}
            {statusFilter !== 'all' && (
              <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#f5f1eb] text-[#2d2926]/70">
                Status: {statusFilter}
              </span>
            )}
            {excludedStatuses.map((status) => (
              <span key={status} className="px-3 py-1 rounded-full text-xs font-medium bg-[#9a6b3a]/10 text-[#9a6b3a]">
                Excluding status: {status}
              </span>
            ))}
            {activeTypeLabel && (
              <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#3d6b59]/10 text-[#3d6b59]">
                Impact: {activeTypeLabel}
              </span>
            )}
            {(hasDefaultTypeExclusionOnly ? [] : excludedTypes).map((type) => (
              <span key={type} className="px-3 py-1 rounded-full text-xs font-medium bg-[#9a6b3a]/10 text-[#9a6b3a]">
                Excluding impact: {getFilingTaxonomyMeta(type).label}
              </span>
            ))}
            <button
              type="button"
              onClick={clearFilters}
              className="text-sm text-[#3d6b59] font-medium hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}

        <div className="mb-4 flex justify-end">
          <div className="text-sm text-[#2d2926]/45">
            {isLoading ? 'Loading results...' : `${totalCount.toLocaleString()} results`}
          </div>
        </div>

        {/* Filings List */}
        <div className="space-y-4">
          {isLoading ? (
            // Loading skeleton
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-[#e8e3dc] p-6 animate-pulse">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex gap-2">
                    <div className="h-6 w-24 bg-[#f5f1eb] rounded-full" />
                    <div className="h-6 w-20 bg-[#f5f1eb] rounded-full" />
                  </div>
                  <div className="h-5 w-32 bg-[#f5f1eb] rounded" />
                </div>
                <div className="h-6 w-64 bg-[#f5f1eb] rounded mb-2" />
                <div className="h-4 w-full bg-[#f5f1eb] rounded" />
              </div>
            ))
          ) : (
            filings.map((filing) => {
              const pct = formatPct(filing.finalChangePct);
              const requestedPct = formatPct(filing.requestedChangePct);
              const taxonomyMeta = getFilingTaxonomyMeta(filing.primaryImpactType);
              const statusClass = Object.entries(statusColors).find(([key]) => 
                filing.filingStatus?.includes(key)
              )?.[1] || 'text-[#2d2926]/60 bg-[#f5f1eb]';
              
              return (
                <button
                  key={filing.id}
                  type="button"
                  onClick={() => openFilingDetail(filing.id)}
                  className="w-full bg-white rounded-2xl border border-[#e8e3dc] p-6 text-left hover:shadow-md transition-all hover:-translate-y-0.5"
                >
                  {/* Header Row */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#f5f1eb] text-[#2d2926]/70">
                        {getFilingTypeLabel(filing)}
                      </span>
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusClass}`}>
                        {filing.filingStatus || 'Unknown'}
                      </span>
                    </div>
                    <span className="text-sm text-[#2d2926]/40 font-mono">
                      {filing.serffTrackingNumber || filing.filingNumber || `#${filing.id}`}
                    </span>
                  </div>

                  {/* Main Content */}
                  <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex-1">
                      <div className="text-lg font-semibold text-[#2d2926]">
                        {filing.companyName || 'Unknown Carrier'}
                      </div>
                      {filing.description && (
                        <p className="text-[#2d2926]/60 mt-1 text-sm leading-relaxed max-w-2xl">
                          {filing.description}
                        </p>
                      )}

                      <div className={`mt-4 rounded-2xl border p-4 ${getImpactTone(filing)}`}>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-lg">{taxonomyMeta.icon}</span>
                          <span className="text-sm font-medium text-[#2d2926]">
                            {taxonomyMeta.label}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          {filing.impactBadges.map((badge) => (
                            <span
                              key={badge}
                              className={`px-3 py-1 rounded-full text-xs font-medium ${impactBadgeStyles[badge] || impactBadgeStyles.Monitor}`}
                            >
                              {badge}
                            </span>
                          ))}
                          {filing.isShadowIncrease && (
                            <span className="px-3 py-1 rounded-full text-xs font-medium text-[#9a6b3a] bg-[#c4a77d]/15">
                              Shadow increase risk
                            </span>
                          )}
                        </div>

                        <p className="text-sm text-[#2d2926]/80 leading-relaxed">
                          {filing.impactSummary}
                        </p>

                        {filing.effectiveDateLabel && (
                          <p className="mt-2 text-xs text-[#2d2926]/50">
                            {filing.effectiveDateLabel}
                          </p>
                        )}
                      </div>
                      
                      {/* Meta Row */}
                      <div className="flex items-center gap-4 mt-4 text-sm text-[#2d2926]/50">
                        {filing.productLine && <span>{filing.productLine}</span>}
                        {filing.dateReceived ? (
                          <>
                            {filing.productLine && <span>•</span>}
                            <span>Received {formatDate(filing.dateReceived)}</span>
                          </>
                        ) : filing.actionDate ? (
                          <>
                            {filing.productLine && <span>•</span>}
                            <span>LDI action {formatDate(filing.actionDate)}</span>
                          </>
                        ) : null}
                        {filing.policyholdersAffected && (
                          <>
                            <span>•</span>
                            <span>{formatNumber(filing.policyholdersAffected)} policyholders</span>
                          </>
                        )}
                      </div>

                      <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#f5f1eb] px-4 py-2 text-xs font-medium uppercase tracking-[0.16em] text-[#5c4d3f]">
                        Open filing dossier
                        <span aria-hidden="true">→</span>
                      </div>
                    </div>

                    {/* Rate Change */}
                    {(pct || requestedPct) && (
                      <div className="lg:ml-6 lg:min-w-[140px]">
                        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                          {pct && (
                            <div className="text-left lg:text-right">
                              <div className={`text-2xl font-bold ${pct.value >= 0 ? 'text-[#e67e5a]' : 'text-[#3d6b59]'}`}>
                                {pct.display}
                              </div>
                              <div className="text-xs text-[#2d2926]/40">approved</div>
                            </div>
                          )}
                          {requestedPct && (
                            <div className="text-left lg:text-right">
                              <div className={`text-xl font-semibold ${requestedPct.value >= 0 ? 'text-[#c4a77d]' : 'text-[#3d6b59]'}`}>
                                {requestedPct.display}
                              </div>
                              <div className="text-xs text-[#2d2926]/40">requested</div>
                            </div>
                          )}
                        </div>
                        {!pct && requestedPct && (
                          <p className="mt-2 text-xs text-[#2d2926]/40 lg:text-right">
                            Final outcome not surfaced yet
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Empty State */}
        {!isLoading && filings.length === 0 && (
          <div className="bg-white rounded-3xl border border-[#e8e3dc] p-12 text-center">
            <div className="text-5xl mb-4">📋</div>
            <h3 className="text-xl font-semibold mb-2">No filings match your filters</h3>
            <p className="text-[#2d2926]/50">
              {hasActiveFilters
                ? 'Try clearing one of the active filters to broaden the results.'
                : 'Try adjusting your search or filters to see more results.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 text-[#3d6b59] font-medium hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>
        )}

        {/* Pagination info */}
        {!isLoading && filings.length > 0 && (
          <div className="flex justify-between items-center mt-8 text-sm text-[#2d2926]/50">
            <span>
              Showing {filings.length} of {totalCount.toLocaleString()} filings
            </span>
            {data?.hasMore && (
              <span className="text-[#3d6b59]">
                More filings available
              </span>
            )}
          </div>
        )}
      </div>

      <FilingDetailSheet filing={selectedFiling} open={Boolean(selectedFiling)} onClose={closeFilingDetail} />
    </div>
  );
}
