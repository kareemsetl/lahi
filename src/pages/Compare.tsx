/**
 * Carrier Comparison Dashboard
 * 
 * Tier 1 Feature: Agent/Adjuster Tool ($99-199/mo)
 * 
 * Value proposition:
 * - Side-by-side comparison of up to 5 carriers
 * - "If your client is with X, here's how they compare to alternatives"
 * - Sales tool for renewal shock conversations
 */

import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  getCarriers, 
  getCarrierDetail,
  compareCarriers, 
  getMarketSummary,
  formatPercent, 
  formatDate, 
  parsePercent,
  type CarrierId,
  type CarrierMetrics,
  type ComparisonResult,
  type MarketSummary
} from '../api/client';

// Carrier search/select component
function CarrierSelector({ 
  selectedIds, 
  onSelect,
}: { 
  selectedIds: CarrierId[];
  onSelect: (carrier: CarrierMetrics) => void;
}) {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<CarrierMetrics[]>([]);
  const [defaultSuggestions, setDefaultSuggestions] = useState<CarrierMetrics[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (!isFocused || defaultSuggestions.length > 0 || selectedIds.length >= 5) {
      return undefined;
    }

    setIsSearching(true);
    getCarriers({ limit: 2000 })
      .then((carriers) => {
        if (cancelled) return;
        setDefaultSuggestions(
          [...carriers].sort((a, b) => a.companyName.localeCompare(b.companyName)),
        );
      })
      .catch((err) => {
        console.error('Failed to load suggestions:', err);
      })
      .finally(() => {
        if (!cancelled) {
          setIsSearching(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [defaultSuggestions.length, isFocused, selectedIds.length]);

  useEffect(() => {
    if (search.length < 2) {
      setResults(defaultSuggestions.filter(c => !selectedIds.includes(c.carrierId)));
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const carriers = await getCarriers({ search, limit: 2000 });
        // Filter out already selected
        setResults(
          carriers
            .filter(c => !selectedIds.includes(c.carrierId))
            .sort((a, b) => a.companyName.localeCompare(b.companyName)),
        );
      } catch (err) {
        console.error('Search failed:', err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [defaultSuggestions, search, selectedIds]);

  const handleSelect = (carrier: CarrierMetrics) => {
    onSelect(carrier);
    setSearch('');
    setResults(defaultSuggestions.filter(c => c.carrierId !== carrier.carrierId && !selectedIds.includes(c.carrierId)));
    setIsFocused(false);
  };

  const showResults = isFocused && results.length > 0 && selectedIds.length < 5;

  return (
    <div className="relative">
      <div className="flex flex-wrap gap-2 mb-4">
        {selectedIds.length === 0 && (
          <span className="text-[#2d2926]/40 text-sm">No carriers selected</span>
        )}
      </div>
      
      <div className="relative">
        <input
          type="text"
          value={search}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            window.setTimeout(() => setIsFocused(false), 120);
          }}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={selectedIds.length >= 5 ? "Maximum 5 carriers" : "Search carriers to compare..."}
          disabled={selectedIds.length >= 5}
          className="w-full px-4 py-3 rounded-xl border border-[#e8e3dc] bg-white text-[#2d2926] placeholder-[#2d2926]/40 focus:outline-none focus:border-[#3d6b59] disabled:bg-[#f5f1eb] disabled:cursor-not-allowed"
        />
        {isSearching && (
          <div className="absolute right-4 top-1/2 -translate-y-1/2">
            <div className="w-5 h-5 border-2 border-[#3d6b59] border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {/* Search results dropdown */}
      {showResults && (
        <div className="absolute z-10 w-full mt-2 bg-white rounded-2xl border border-[#e8e3dc] shadow-lg overflow-hidden">
          <div className="px-4 pt-3 pb-2 text-xs font-medium text-[#2d2926]/40 uppercase tracking-wide border-b border-[#f5f1eb]">
            {search.length >= 2 ? `Matching carriers (${results.length})` : `All carriers (${results.length})`}
          </div>
          <div className="max-h-[36rem] overflow-y-auto p-3 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-4">
            {results.map(carrier => (
              <button
                key={carrier.carrierId}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(carrier);
                }}
                className="w-full min-h-[110px] rounded-2xl border border-[#e8e3dc] bg-[#faf8f5] px-4 py-3 text-left transition-all hover:-translate-y-0.5 hover:border-[#c4a77d] hover:bg-white hover:shadow-md"
              >
                <div className="flex h-full flex-col justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-[#2d2926] leading-snug line-clamp-3">
                      {carrier.companyName}
                    </div>
                  </div>
                  <div className="flex items-end justify-between gap-3">
                    <div className="text-xs text-[#2d2926]/45">
                      {carrier.filingCountTotal || 0} filings
                    </div>
                    <div className={`shrink-0 text-sm font-semibold ${
                    parsePercent(carrier.cumulativeSince2020Pct) > 80 ? 'text-[#e67e5a]' :
                    parsePercent(carrier.cumulativeSince2020Pct) > 50 ? 'text-[#c4a77d]' :
                    'text-[#3d6b59]'
                    }`}>
                      {formatPercent(carrier.cumulativeSince2020Pct)}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Selected carrier chip
function CarrierChip({ 
  carrier, 
  onRemove,
  color
}: { 
  carrier: CarrierMetrics; 
  onRemove: () => void;
  color: string;
}) {
  return (
    <div 
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm"
      style={{ backgroundColor: `${color}20`, borderColor: color, borderWidth: 1 }}
    >
      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
      <span className="font-medium text-[#2d2926]">{carrier.companyName}</span>
      <button 
        onClick={onRemove}
        className="ml-1 text-[#2d2926]/40 hover:text-[#2d2926]"
      >
        ×
      </button>
    </div>
  );
}

// Comparison card for a single carrier
function ComparisonCard({ 
  carrier, 
  color,
  benchmarks,
  rank
}: { 
  carrier: CarrierMetrics;
  color: string;
  benchmarks: Array<{
    value: number | null;
    label: string;
  }>;
  rank?: number;
}) {
  const cumulative = parsePercent(carrier.cumulativeSince2020Pct);
  const benchmarkChips = benchmarks
    .map((benchmark) => ({
      ...benchmark,
      delta: benchmark.value !== null ? cumulative - benchmark.value : null,
    }))
    .filter(
      (benchmark): benchmark is { value: number; label: string; delta: number } =>
        benchmark.value !== null && benchmark.delta !== null,
    );

  return (
    <div className="bg-white rounded-2xl border border-[#e8e3dc] overflow-hidden">
      {/* Header */}
      <div 
        className="p-6 text-white"
        style={{ backgroundColor: color }}
      >
        {rank && (
          <div className="text-xs opacity-70 mb-1">#{rank} in your comparison</div>
        )}
        <h3 className="text-lg font-semibold leading-tight">{carrier.companyName}</h3>
      </div>

      {/* Main stat */}
      <div className="p-6 border-b border-[#e8e3dc]">
        <div className="text-4xl font-bold text-[#2d2926]">
          {formatPercent(carrier.cumulativeSince2020Pct)}
        </div>
        <div className="text-sm text-[#2d2926]/50 mt-1">Cumulative since 2020</div>
        
        {benchmarkChips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {benchmarkChips.map((benchmark) => (
              <div
                key={benchmark.label}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${
                  benchmark.delta > 10 ? 'bg-red-100 text-red-700' :
                  benchmark.delta > 0 ? 'bg-amber-100 text-amber-700' :
                  'bg-green-100 text-green-700'
                }`}
              >
                {benchmark.delta > 0 ? '↑' : '↓'} {Math.abs(benchmark.delta).toFixed(1)}% {benchmark.label}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 divide-x divide-[#e8e3dc]">
        <div className="p-4">
          <div className="text-xl font-semibold text-[#2d2926]">
            {formatPercent(carrier.cumulative12moPct)}
          </div>
          <div className="text-xs text-[#2d2926]/50">Last 12 months</div>
        </div>
        <div className="p-4">
          <div className="text-xl font-semibold text-[#2d2926]">
            {formatPercent(carrier.cumulative24moPct)}
          </div>
          <div className="text-xs text-[#2d2926]/50">Last 24 months</div>
        </div>
      </div>

      {/* Filing activity */}
      <div className="p-4 bg-[#f5f1eb] border-t border-[#e8e3dc]">
        <div className="flex justify-between text-sm">
          <span className="text-[#2d2926]/60">Total filings</span>
          <span className="font-medium">{carrier.filingCountTotal || 0}</span>
        </div>
        <div className="flex justify-between text-sm mt-1">
          <span className="text-[#2d2926]/60">Last filing</span>
          <span className="font-medium">{formatDate(carrier.lastFilingDate)}</span>
        </div>
        <div className="flex justify-between text-sm mt-1">
          <span className="text-[#2d2926]/60">Last change</span>
          <span className={`font-medium ${
            parsePercent(carrier.lastChangePct) > 0 ? 'text-[#e67e5a]' : 'text-[#3d6b59]'
          }`}>
            {formatPercent(carrier.lastChangePct)}
          </span>
        </div>
      </div>
    </div>
  );
}

// Main comparison page
export default function Compare() {
  const [searchParams] = useSearchParams();
  const [selectedCarriers, setSelectedCarriers] = useState<CarrierMetrics[]>([]);
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [marketSummary, setMarketSummary] = useState<MarketSummary | null>(null);
  const [stateAverageCumulative, setStateAverageCumulative] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Color palette for carriers
  const colors = ['#3d6b59', '#e67e5a', '#c4a77d', '#5a7d9a', '#8b7355'];

  // Load market summary on mount
  useEffect(() => {
    getMarketSummary().then(setMarketSummary).catch(console.error);
    getCarriers({ limit: 2000 })
      .then((carriers) => {
        const cumulativeValues = carriers
          .map((carrier) => parsePercent(carrier.cumulativeSince2020Pct))
          .filter((value) => Number.isFinite(value));

        if (cumulativeValues.length === 0) {
          setStateAverageCumulative(null);
          return;
        }

        setStateAverageCumulative(
          cumulativeValues.reduce((sum, value) => sum + value, 0) / cumulativeValues.length
        );
      })
      .catch((err) => {
        console.error('Failed to load statewide carrier average:', err);
      });
  }, []);

  useEffect(() => {
    const carrierParam = searchParams.get('carriers');
    if (!carrierParam || selectedCarriers.length > 0) {
      return;
    }

    const carrierIds = carrierParam
      .split(',')
      .map(id => id.trim())
      .filter(Boolean)
      .slice(0, 5);

    if (carrierIds.length === 0) {
      return;
    }

    let cancelled = false;

    Promise.all(carrierIds.map(id => getCarrierDetail(id).catch(() => null)))
      .then(results => {
        if (cancelled) return;
        const carriers = results
          .filter((result): result is Awaited<ReturnType<typeof getCarrierDetail>> => Boolean(result))
          .map(({ products: _products, ...carrier }) => carrier);
        setSelectedCarriers(carriers);
      })
      .catch((err) => {
        console.error('Failed to restore compared carriers from URL:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams, selectedCarriers.length]);

  // Load comparison when carriers change
  const loadComparison = useCallback(async () => {
    if (selectedCarriers.length === 0) {
      setComparison(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    
    try {
      const result = await compareCarriers(selectedCarriers.map(c => c.carrierId));
      setComparison(result);
    } catch (err) {
      setError('Failed to load comparison data');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedCarriers]);

  useEffect(() => {
    loadComparison();
  }, [loadComparison]);

  const handleSelectCarrier = (carrier: CarrierMetrics) => {
    if (selectedCarriers.length >= 5) return;
    setSelectedCarriers(prev => [...prev, carrier]);
  };

  const handleRemoveCarrier = (carrierId: CarrierId) => {
    setSelectedCarriers(prev => prev.filter(c => c.carrierId !== carrierId));
  };

  // Sort carriers by cumulative rate for ranking
  const sortedCarriers = comparison?.carriers
    ? [...comparison.carriers].sort((a, b) => 
        parsePercent(b.cumulativeSince2020Pct) - parsePercent(a.cumulativeSince2020Pct)
      )
    : [];

  const selectedAverage = sortedCarriers.length > 1
    ? sortedCarriers.reduce((sum, carrier) => sum + parsePercent(carrier.cumulativeSince2020Pct), 0) / sortedCarriers.length
    : null;

  return (
    <div className="px-6 py-12">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#3d6b59]/10 rounded-full text-sm text-[#3d6b59] mb-4">
            <span className="w-2 h-2 rounded-full bg-[#3d6b59]" />
            Agent Tool
          </div>
          <h1 className="text-4xl font-semibold mb-3">Carrier Comparison</h1>
          <p className="text-[#2d2926]/60 text-lg max-w-2xl">
            Compare up to 5 carriers side-by-side. See cumulative rate impacts, 
            filing history, and how they stack up against the market.
          </p>
        </div>

        {/* Market context banner */}
        {marketSummary && (
          <div className="bg-[#f5f1eb] rounded-2xl p-6 mb-8">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <div className="text-sm text-[#2d2926]/60 mb-1">Louisiana Market Snapshot</div>
                <div className="text-lg font-semibold">
                  {marketSummary.activeCarriers12mo} active carriers · {marketSummary.filings12mo} filings in last 12mo
                </div>
              </div>
              <div className="flex gap-8">
                <div>
                  <div className="text-2xl font-bold text-[#e67e5a]">
                    {formatPercent(marketSummary.avgChange12moPct)}
                  </div>
                  <div className="text-xs text-[#2d2926]/50">Avg change (12mo)</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-[#3d6b59]">{marketSummary.increases12mo}</div>
                  <div className="text-xs text-[#2d2926]/50">Rate increases</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-[#c4a77d]">{marketSummary.decreases12mo}</div>
                  <div className="text-xs text-[#2d2926]/50">Rate decreases</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Carrier selector */}
        <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6 mb-8">
          <h2 className="text-lg font-semibold mb-4">Select Carriers to Compare</h2>
          
          {/* Selected carriers */}
          {selectedCarriers.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {selectedCarriers.map((carrier, i) => (
                <CarrierChip
                  key={carrier.carrierId}
                  carrier={carrier}
                  color={colors[i]}
                  onRemove={() => handleRemoveCarrier(carrier.carrierId)}
                />
              ))}
            </div>
          )}
          
          <CarrierSelector
            selectedIds={selectedCarriers.map(c => c.carrierId)}
            onSelect={handleSelectCarrier}
          />
          
          <p className="text-sm text-[#2d2926]/40 mt-3">
            💡 Tip: Compare your client's current carrier against alternatives to show options
          </p>
        </div>

        {/* Loading state */}
        {isLoading && (
          <div className="text-center py-12">
            <div className="w-8 h-8 border-2 border-[#3d6b59] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-[#2d2926]/60 mt-4">Loading comparison...</p>
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="bg-red-50 text-red-700 rounded-xl p-4 mb-8">
            {error}
          </div>
        )}

        {/* Comparison results */}
        {!isLoading && comparison && sortedCarriers.length > 0 && (
          <>
            {/* Summary insight */}
            <div className="bg-white rounded-2xl border-2 border-[#3d6b59] p-6 mb-8">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-[#3d6b59] flex items-center justify-center text-white text-xl">
                  📊
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">Comparison Insight</h3>
                  <p className="text-[#2d2926]/70">
                    Among your selected carriers, <strong>{sortedCarriers[0].companyName}</strong> has 
                    the highest cumulative rate increase at <strong>{formatPercent(sortedCarriers[0].cumulativeSince2020Pct)}</strong> since 2020.
                    {sortedCarriers.length > 1 && (
                      <> The lowest is <strong>{sortedCarriers[sortedCarriers.length - 1].companyName}</strong> at{' '}
                      <strong>{formatPercent(sortedCarriers[sortedCarriers.length - 1].cumulativeSince2020Pct)}</strong>.</>
                    )}
                    {sortedCarriers.length > 1 && (
                      <> That's a <strong>{(
                        parsePercent(sortedCarriers[0].cumulativeSince2020Pct) - 
                        parsePercent(sortedCarriers[sortedCarriers.length - 1].cumulativeSince2020Pct)
                      ).toFixed(1)} percentage point</strong> difference in cumulative impact.</>
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Comparison cards */}
            <div className={`grid gap-6 ${
              sortedCarriers.length === 1 ? 'grid-cols-1 max-w-md' :
              sortedCarriers.length === 2 ? 'grid-cols-2' :
              sortedCarriers.length === 3 ? 'grid-cols-3' :
              sortedCarriers.length === 4 ? 'grid-cols-2 lg:grid-cols-4' :
              'grid-cols-2 lg:grid-cols-5'
            }`}>
              {sortedCarriers.map((carrier, i) => (
                <ComparisonCard
                  key={carrier.carrierId}
                  carrier={carrier}
                  color={colors[selectedCarriers.findIndex(c => c.carrierId === carrier.carrierId)]}
                  benchmarks={[
                    { value: selectedAverage, label: 'vs selected avg' },
                    { value: stateAverageCumulative, label: 'vs state avg' },
                  ]}
                  rank={i + 1}
                />
              ))}
            </div>

            {/* Export/share section (premium feature hint) */}
            <div className="mt-8 p-6 bg-[#f5f1eb] rounded-2xl">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">Share this comparison</h3>
                  <p className="text-sm text-[#2d2926]/60 mt-1">
                    Generate a PDF report or shareable link for your client
                  </p>
                </div>
                <div className="flex gap-3">
                  <button className="px-4 py-2 bg-white border border-[#e8e3dc] rounded-lg text-sm font-medium hover:bg-[#faf8f5] transition-colors">
                    📄 Export PDF
                  </button>
                  <button className="px-4 py-2 bg-[#3d6b59] text-white rounded-lg text-sm font-medium hover:bg-[#2d5445] transition-colors">
                    🔗 Share Link
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Empty state */}
        {!isLoading && selectedCarriers.length === 0 && (
          <div className="text-center py-16 bg-white rounded-2xl border border-[#e8e3dc]">
            <div className="text-6xl mb-4">📊</div>
            <h3 className="text-xl font-semibold mb-2">Start Comparing</h3>
            <p className="text-[#2d2926]/60 max-w-md mx-auto">
              Search for carriers above to see a side-by-side comparison of their 
              cumulative rate impacts, filing history, and market position.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
