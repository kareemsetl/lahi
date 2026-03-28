/**
 * Filings Page - Live filings feed with search and filtering
 * Powered by real data from API
 */

import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useFilings } from '../api/hooks';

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

export default function Filings() {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const carrierId = searchParams.get('carrierId') || undefined;

  const { data, isLoading, error } = useFilings({ 
    search: search || undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
    carrierId,
    limit: 50 
  });

  const formatDate = (date: string | null) => {
    if (!date) return '—';
    return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatNumber = (num: number | null) => {
    if (num === null || num === undefined) return '—';
    return num.toLocaleString();
  };

  const formatPct = (pct: string | null) => {
    if (!pct) return null;
    const num = parseFloat(pct);
    return { value: num, display: `${num >= 0 ? '+' : ''}${num.toFixed(1)}%` };
  };

  // Derive filing type label from filing_type or line_of_business
  const getFilingTypeLabel = (filing: NonNullable<typeof data>['filings'][0]) => {
    if (filing.filingType) return filing.filingType;
    if (filing.productLine) return filing.productLine;
    if (filing.lineOfBusiness) return filing.lineOfBusiness;
    return 'Rate Filing';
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

  const formatSourceSnapshot = (filename: string | null) => {
    if (!filename) return 'Current dataset snapshot';
    const match = filename.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return filename;
    const [, year, month, day] = match;
    return new Date(`${year}-${month}-${day}`).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  // Calculate stats from visible filings
  const stats = {
    shown: filings.length,
    withChanges: filings.filter(f => f.finalChangePct).length,
    pending: filings.filter(f => f.filingStatus?.includes('Pending')).length,
    avgChange: (() => {
      const withPct = filings.filter(f => f.finalChangePct);
      if (!withPct.length) return null;
      const sum = withPct.reduce((acc, f) => acc + parseFloat(f.finalChangePct!), 0);
      return (sum / withPct.length).toFixed(1);
    })(),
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
          <h1 className="text-4xl font-semibold mb-4">Rate Filings</h1>
          <p className="text-[#2d2926]/60 text-lg max-w-2xl">
            Browse the latest parsed Louisiana Department of Insurance snapshot, including
            rate changes, rule updates, and form revisions.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-4 mb-8">
          <div className="flex-1 min-w-[280px] relative">
            <input
              type="text"
              placeholder="Search by carrier or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-6 py-4 rounded-xl border border-[#e8e3dc] bg-white text-[#2d2926] placeholder-[#2d2926]/40 focus:outline-none focus:border-[#3d6b59] focus:ring-2 focus:ring-[#3d6b59]/10"
            />
            <span className="absolute right-6 top-1/2 -translate-y-1/2 text-[#2d2926]/30">
              🔍
            </span>
          </div>
          
          <select 
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-6 py-4 rounded-xl border border-[#e8e3dc] bg-white text-[#2d2926]"
          >
            <option value="all">All Statuses</option>
            <option value="Approved">Approved</option>
            <option value="Pending">Pending</option>
            <option value="Withdrawn">Withdrawn</option>
          </select>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl p-5 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#2d2926]">
              {isLoading ? '—' : stats.shown}
            </div>
            <div className="text-sm text-[#2d2926]/50">Filings shown</div>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#e67e5a]">
              {isLoading ? '—' : stats.withChanges}
            </div>
            <div className="text-sm text-[#2d2926]/50">With rate changes</div>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#c4a77d]">
              {isLoading ? '—' : stats.pending}
            </div>
            <div className="text-sm text-[#2d2926]/50">Pending review</div>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#3d6b59]">
              {isLoading || !stats.avgChange ? '—' : `+${stats.avgChange}%`}
            </div>
            <div className="text-sm text-[#2d2926]/50">Average change</div>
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
              const statusClass = Object.entries(statusColors).find(([key]) => 
                filing.filingStatus?.includes(key)
              )?.[1] || 'text-[#2d2926]/60 bg-[#f5f1eb]';
              
              return (
                <div 
                  key={filing.id}
                  className="bg-white rounded-2xl border border-[#e8e3dc] p-6 hover:shadow-md transition-shadow"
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
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="text-lg font-semibold text-[#2d2926]">
                        {filing.companyName || 'Unknown Carrier'}
                      </div>
                      {filing.description && (
                        <p className="text-[#2d2926]/60 mt-1 text-sm leading-relaxed max-w-2xl">
                          {filing.description}
                        </p>
                      )}
                      
                      {/* Meta Row */}
                      <div className="flex items-center gap-4 mt-4 text-sm text-[#2d2926]/50">
                        {filing.productLine && <span>{filing.productLine}</span>}
                        {filing.dateReceived && (
                          <>
                            {filing.productLine && <span>•</span>}
                            <span>Received {formatDate(filing.dateReceived)}</span>
                          </>
                        )}
                        {filing.policyholdersAffected && (
                          <>
                            <span>•</span>
                            <span>{formatNumber(filing.policyholdersAffected)} policyholders</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Rate Change */}
                    {(pct || requestedPct) && (
                      <div className="text-right ml-6">
                        {pct ? (
                          <>
                            <div className={`text-2xl font-bold ${pct.value >= 0 ? 'text-[#e67e5a]' : 'text-[#3d6b59]'}`}>
                              {pct.display}
                            </div>
                            <div className="text-xs text-[#2d2926]/40">approved</div>
                          </>
                        ) : requestedPct ? (
                          <>
                            <div className={`text-2xl font-bold ${requestedPct.value >= 0 ? 'text-[#c4a77d]' : 'text-[#3d6b59]'}`}>
                              {requestedPct.display}
                            </div>
                            <div className="text-xs text-[#2d2926]/40">requested</div>
                          </>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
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
              Try adjusting your search or filters to see more results.
            </p>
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
    </div>
  );
}
