/**
 * Carriers Page - All carriers list with search and filtering
 * Powered by real data from API
 */

import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCarriers } from '../api/hooks';
import { formatPercent, formatDate, parsePercent } from '../api/client';

type SortField = 'name' | 'cumulative' | 'filings' | 'lastFiling';
type SortOrder = 'asc' | 'desc';

function SortIcon({ field, currentField, currentOrder }: { 
  field: SortField; 
  currentField: SortField;
  currentOrder: SortOrder;
}) {
  let icon = '↕';
  if (currentField === field) {
    icon = currentOrder === 'desc' ? '↓' : '↑';
  }
  return <span className="ml-1 text-[#2d2926]/30">{icon}</span>;
}

export default function Carriers() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [sortField, setSortField] = useState<SortField>('cumulative');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const { data: carriers, isLoading, error } = useCarriers({ limit: 200 });

  // Filter and sort carriers
  const filteredCarriers = useMemo(() => {
    if (!carriers) return [];
    
    let result = [...carriers];
    
    // Filter by search
    if (search) {
      const searchLower = search.toLowerCase();
      result = result.filter(c => 
        c.companyName.toLowerCase().includes(searchLower)
      );
    }
    
    // Sort
    result.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'name':
          comparison = a.companyName.localeCompare(b.companyName);
          break;
        case 'cumulative':
          comparison = parsePercent(a.cumulativeSince2020Pct) - parsePercent(b.cumulativeSince2020Pct);
          break;
        case 'filings':
          comparison = (a.filingCountTotal || 0) - (b.filingCountTotal || 0);
          break;
        case 'lastFiling':
          comparison = (a.lastFilingDate || '').localeCompare(b.lastFilingDate || '');
          break;
      }
      return sortOrder === 'desc' ? -comparison : comparison;
    });
    
    return result;
  }, [carriers, search, sortField, sortOrder]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  // Calculate summary stats
  const stats = useMemo(() => {
    if (!filteredCarriers.length) return { highest: 0, average: 0, totalFilings: 0 };
    const cumulatives = filteredCarriers.map(c => parsePercent(c.cumulativeSince2020Pct));
    return {
      highest: Math.max(...cumulatives),
      average: cumulatives.reduce((a, b) => a + b, 0) / cumulatives.length,
      totalFilings: filteredCarriers.reduce((sum, c) => sum + (c.filingCountTotal || 0), 0),
    };
  }, [filteredCarriers]);

  const carrierSuggestions = useMemo(() => {
    if (!carriers) return [];

    const normalizedSearch = search.trim().toLowerCase();
    return carriers
      .filter((carrier) => !normalizedSearch || carrier.companyName.toLowerCase().includes(normalizedSearch))
      .slice(0, 6);
  }, [carriers, search]);

  const showSuggestions = isSearchFocused && carrierSuggestions.length > 0;

  const applySuggestion = (value: string) => {
    setSearch(value);
    setIsSearchFocused(false);
  };

  if (error) {
    return (
      <div className="px-6 py-12">
        <div className="max-w-6xl mx-auto text-center">
          <div className="text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-semibold mb-2">Unable to load carriers</h1>
          <p className="text-[#2d2926]/60">
            Please make sure the API server is running on port 3001.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 py-12">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-4xl font-semibold mb-4">All Carriers</h1>
          <p className="text-[#2d2926]/60 text-lg max-w-2xl">
            Every insurance company writing homeowners policies in Louisiana, 
            with their cumulative rate increases since 2020.
          </p>
        </div>

        {/* Search and filters */}
        <div className="flex gap-4 mb-8">
          <div className="flex-1 relative">
            <input
              type="text"
              placeholder="Search carriers..."
              value={search}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => {
                window.setTimeout(() => setIsSearchFocused(false), 120);
              }}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-6 py-4 rounded-xl border border-[#e8e3dc] bg-white text-[#2d2926] placeholder-[#2d2926]/40 focus:outline-none focus:border-[#3d6b59]"
            />
            <span className="absolute right-6 top-1/2 -translate-y-1/2 text-[#2d2926]/30">
              🔍
            </span>
            {showSuggestions && (
              <div className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-20 bg-white border border-[#e8e3dc] rounded-2xl shadow-lg overflow-hidden">
                <div className="p-3 border-b border-[#f5f1eb]">
                  <div className="text-xs font-medium text-[#2d2926]/40 uppercase tracking-wide mb-2">
                    Carriers
                  </div>
                  <div className="space-y-1">
                    {carrierSuggestions.map((carrier) => (
                      <button
                        key={carrier.carrierId}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          applySuggestion(carrier.companyName);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#f5f1eb] transition-colors"
                      >
                        <div className="font-medium text-sm text-[#2d2926]">{carrier.companyName}</div>
                        <div className="text-xs text-[#2d2926]/45">
                          {carrier.filingCountTotal || 0} filings tracked • {formatPercent(carrier.cumulativeSince2020Pct)}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl p-6 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#2d2926]">
              {isLoading ? '—' : filteredCarriers.length}
            </div>
            <div className="text-sm text-[#2d2926]/50">Carriers shown</div>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#e67e5a]">
              {isLoading ? '—' : `+${stats.highest.toFixed(1)}%`}
            </div>
            <div className="text-sm text-[#2d2926]/50">Highest increase</div>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#3d6b59]">
              {isLoading ? '—' : `+${stats.average.toFixed(1)}%`}
            </div>
            <div className="text-sm text-[#2d2926]/50">Average increase</div>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#c4a77d]">
              {isLoading ? '—' : stats.totalFilings.toLocaleString()}
            </div>
            <div className="text-sm text-[#2d2926]/50">Total filings</div>
          </div>
        </div>

        {/* Carriers table */}
        <div className="bg-white rounded-3xl border border-[#e8e3dc] overflow-hidden">
          <table className="w-full">
            <thead className="bg-[#f5f1eb]">
              <tr>
                <th className="text-left px-8 py-4">
                  <button 
                    onClick={() => toggleSort('name')}
                    className="text-sm font-medium text-[#2d2926]/60 hover:text-[#2d2926]"
                  >
                    Carrier Name
                    <SortIcon field="name" currentField={sortField} currentOrder={sortOrder} />
                  </button>
                </th>
                <th className="text-right px-8 py-4">
                  <button 
                    onClick={() => toggleSort('cumulative')}
                    className="text-sm font-medium text-[#2d2926]/60 hover:text-[#2d2926]"
                  >
                    Cumulative Change
                    <SortIcon field="cumulative" currentField={sortField} currentOrder={sortOrder} />
                  </button>
                </th>
                <th className="text-right px-8 py-4">
                  <button 
                    onClick={() => toggleSort('filings')}
                    className="text-sm font-medium text-[#2d2926]/60 hover:text-[#2d2926]"
                  >
                    Rate Filings
                    <SortIcon field="filings" currentField={sortField} currentOrder={sortOrder} />
                  </button>
                </th>
                <th className="text-right px-8 py-4">
                  <button 
                    onClick={() => toggleSort('lastFiling')}
                    className="text-sm font-medium text-[#2d2926]/60 hover:text-[#2d2926]"
                  >
                    Last Filing
                    <SortIcon field="lastFiling" currentField={sortField} currentOrder={sortOrder} />
                  </button>
                </th>
                <th className="w-20"></th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                // Loading skeleton
                Array.from({ length: 10 }).map((_, i) => (
                  <tr key={i} className="border-t border-[#e8e3dc]">
                    <td className="px-8 py-5">
                      <div className="flex items-center gap-4">
                        <div className="w-8 h-8 rounded-full bg-[#f5f1eb] animate-pulse" />
                        <div className="h-5 w-48 bg-[#f5f1eb] rounded animate-pulse" />
                      </div>
                    </td>
                    <td className="text-right px-8 py-5">
                      <div className="h-6 w-20 bg-[#f5f1eb] rounded animate-pulse ml-auto" />
                    </td>
                    <td className="text-right px-8 py-5">
                      <div className="h-5 w-16 bg-[#f5f1eb] rounded animate-pulse ml-auto" />
                    </td>
                    <td className="text-right px-8 py-5">
                      <div className="h-5 w-20 bg-[#f5f1eb] rounded animate-pulse ml-auto" />
                    </td>
                    <td></td>
                  </tr>
                ))
              ) : (
                filteredCarriers.map((carrier, i) => {
                  const cumulative = parsePercent(carrier.cumulativeSince2020Pct);
                  return (
                    <tr 
                      key={carrier.carrierId} 
                      role="link"
                      tabIndex={0}
                      onClick={() => navigate(`/carriers/${carrier.carrierId}`)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/carriers/${carrier.carrierId}`);
                        }
                      }}
                      className="border-t border-[#e8e3dc] hover:bg-[#faf8f5] cursor-pointer transition-colors focus:outline-none focus:bg-[#faf8f5]"
                    >
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-4">
                          <div className="w-8 h-8 rounded-full bg-[#f5f1eb] flex items-center justify-center text-xs font-medium text-[#2d2926]/40">
                            {i + 1}
                          </div>
                          <span className="font-medium">{carrier.companyName}</span>
                        </div>
                      </td>
                      <td className="text-right px-8 py-5">
                        <span className={`text-xl font-bold ${
                          cumulative > 80 ? 'text-[#e67e5a]' : 
                          cumulative > 50 ? 'text-[#c4a77d]' : 
                          'text-[#3d6b59]'
                        }`}>
                          {formatPercent(carrier.cumulativeSince2020Pct)}
                        </span>
                      </td>
                      <td className="text-right px-8 py-5 text-[#2d2926]/60">
                        {carrier.filingCountTotal || 0} filings
                      </td>
                      <td className="text-right px-8 py-5 text-[#2d2926]/60">
                        {formatDate(carrier.lastFilingDate)}
                      </td>
                      <td className="text-right px-8 py-5">
                        <span className="text-[#3d6b59] text-sm">
                          Details →
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Results count */}
        <div className="flex justify-between items-center mt-6 text-sm text-[#2d2926]/50">
          <span>
            {isLoading ? 'Loading...' : `Showing ${filteredCarriers.length} of ${carriers?.length || 0} carriers`}
          </span>
        </div>
      </div>
    </div>
  );
}
