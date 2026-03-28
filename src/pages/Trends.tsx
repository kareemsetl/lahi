/**
 * Trends Page - Rate Trends Visualization
 * Interactive time series analysis of carrier rate increases
 * Powered by real API data
 */

import RateTrendChart from '../components/RateTrendChart';
import { useTopCarriers, useMarketSummary } from '../api/hooks';
import { formatPercent, formatDate } from '../api/client';

export default function Trends() {
  const { data: topCarriers, isLoading: loadingCarriers } = useTopCarriers(10);
  const { data: marketSummary, isLoading: loadingMarket } = useMarketSummary();

  const isLoading = loadingCarriers || loadingMarket;

  // Get top 5 for insights
  const top5 = topCarriers?.slice(0, 5) || [];
  const highest = top5[0];
  const avgChange = marketSummary?.avgChange12moPct 
    ? parseFloat(marketSummary.avgChange12moPct) 
    : 0;

  return (
    <div className="px-6 py-12">
      <div className="max-w-6xl mx-auto">
        {/* Page Header */}
        <div className="mb-12">
          <h1 className="text-4xl font-semibold mb-4">Rate Trends</h1>
          <p className="text-[#2d2926]/60 text-lg max-w-2xl">
            Track how insurance rates have changed over time. See the cumulative 
            impact on Louisiana homeowners based on actual LDI filings data.
          </p>
        </div>

        {/* Main Chart */}
        <RateTrendChart />

        {/* Analysis Cards */}
        <div className="grid grid-cols-2 gap-6 mt-12">
          <div className="bg-white rounded-3xl border border-[#e8e3dc] p-8">
            <h3 className="text-xl font-semibold mb-4">Key Insights</h3>
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-16 bg-[#f5f1eb] rounded animate-pulse" />
                ))}
              </div>
            ) : (
              <ul className="space-y-4 text-[#2d2926]/70">
                {highest && (
                  <li className="flex items-start gap-3">
                    <span className="w-2 h-2 rounded-full bg-[#e67e5a] mt-2 flex-shrink-0" />
                    <span>
                      <strong>{highest.companyName}</strong> has the highest cumulative 
                      increase at {formatPercent(highest.cumulativeSince2020Pct)} since 2020, 
                      driven by {highest.filingCountTotal || 0} rate filings.
                    </span>
                  </li>
                )}
                <li className="flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-[#3d6b59] mt-2 flex-shrink-0" />
                  <span>
                    The homeowners market average 12-month change is <strong>{avgChange >= 0 ? '+' : ''}{avgChange.toFixed(1)}%</strong>.
                    {avgChange > 5 && ' Rate increases continue to outpace inflation.'}
                    {avgChange <= 5 && avgChange > 0 && ' The market shows moderate upward pressure.'}
                    {avgChange <= 0 && ' Rates have stabilized or decreased on average.'}
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-[#c4a77d] mt-2 flex-shrink-0" />
                  <span>
                    <strong>{marketSummary?.activeCarriers12mo || 0}</strong> carriers filed homeowners-related
                    activity in the past 12 months, with <strong>{marketSummary?.increases12mo || 0}</strong> approved increases
                    and <strong>{marketSummary?.decreases12mo || 0}</strong> approved decreases.
                  </span>
                </li>
              </ul>
            )}
          </div>

          <div className="bg-white rounded-3xl border border-[#e8e3dc] p-8">
            <h3 className="text-xl font-semibold mb-4">Methodology</h3>
            <div className="space-y-4 text-[#2d2926]/70 text-sm">
              <p>
                <strong>Data Source:</strong> All rate filings are sourced from the 
                Louisiana Department of Insurance public records for Homeowners, 
                Dwelling, and Mobile Home insurance lines.
              </p>
              <p>
                <strong>Cumulative Calculation:</strong> We apply each approved rate 
                change sequentially using the formula: ∏(1 + rᵢ) - 1. This reflects 
                the true compounded impact on a policyholder who remained with the carrier.
              </p>
              <p>
                <strong>Product Lines:</strong> Metrics are calculated separately for 
                each product line (Homeowners, Dwelling, Mobile Home, etc.) to ensure 
                accurate comparisons within policy types.
              </p>
              <p className="pt-4 border-t border-[#e8e3dc] text-[#2d2926]/50">
                Data as of: {marketSummary?.asOfDate 
                  ? new Date(marketSummary.asOfDate).toLocaleDateString('en-US', { 
                      month: 'long', 
                      day: 'numeric', 
                      year: 'numeric' 
                    })
                  : 'Loading...'}
              </p>
            </div>
          </div>
        </div>

        {/* Top Carriers Table */}
        <div className="mt-12 bg-white rounded-3xl border border-[#e8e3dc] overflow-hidden">
          <div className="p-8 border-b border-[#e8e3dc]">
            <h3 className="text-xl font-semibold">Top Carriers by Cumulative Increase</h3>
            <p className="text-[#2d2926]/50 mt-1">
              Carriers with the highest cumulative rate increases since 2020
            </p>
          </div>
          
          <table className="w-full">
            <thead className="bg-[#f5f1eb]">
              <tr>
                <th className="text-left px-8 py-4 text-sm font-medium text-[#2d2926]/60">Rank</th>
                <th className="text-left px-8 py-4 text-sm font-medium text-[#2d2926]/60">Carrier</th>
                <th className="text-right px-8 py-4 text-sm font-medium text-[#2d2926]/60">Since 2020</th>
                <th className="text-right px-8 py-4 text-sm font-medium text-[#2d2926]/60">12 Months</th>
                <th className="text-right px-8 py-4 text-sm font-medium text-[#2d2926]/60">Filings</th>
                <th className="text-right px-8 py-4 text-sm font-medium text-[#2d2926]/60">Last Filing</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-t border-[#e8e3dc]">
                    <td colSpan={6} className="px-8 py-4">
                      <div className="h-6 bg-[#f5f1eb] rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : (
                topCarriers?.map((carrier, i) => (
                  <tr key={carrier.carrierId} className="border-t border-[#e8e3dc] hover:bg-[#faf8f5]">
                    <td className="px-8 py-4 text-[#2d2926]/40 font-mono text-sm">{i + 1}</td>
                    <td className="px-8 py-4 font-medium">{carrier.companyName}</td>
                    <td className="text-right px-8 py-4">
                      <span className="font-bold text-[#e67e5a]">
                        {formatPercent(carrier.cumulativeSince2020Pct)}
                      </span>
                    </td>
                    <td className="text-right px-8 py-4">
                      <span className={
                        parseFloat(carrier.cumulative12moPct || '0') > 0 
                          ? 'text-[#e67e5a]' 
                          : parseFloat(carrier.cumulative12moPct || '0') < 0 
                            ? 'text-[#3d6b59]' 
                            : ''
                      }>
                        {formatPercent(carrier.cumulative12moPct)}
                      </span>
                    </td>
                    <td className="text-right px-8 py-4 text-[#2d2926]/60">
                      {carrier.filingCountTotal || 0}
                    </td>
                    <td className="text-right px-8 py-4 text-[#2d2926]/40 text-sm">
                      {formatDate(carrier.lastFilingDate)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Market Summary Stats */}
        <div className="mt-8 grid grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6 text-center">
            <div className="text-3xl font-bold text-[#2d2926]">
              {isLoading ? '—' : marketSummary?.totalCarriers?.toLocaleString()}
            </div>
            <div className="text-sm text-[#2d2926]/50 mt-1">Total Carriers</div>
          </div>
          <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6 text-center">
            <div className="text-3xl font-bold text-[#2d2926]">
              {isLoading ? '—' : marketSummary?.totalFilings?.toLocaleString()}
            </div>
            <div className="text-sm text-[#2d2926]/50 mt-1">Homeowners Filings</div>
          </div>
          <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6 text-center">
            <div className="text-3xl font-bold text-[#e67e5a]">
              {isLoading ? '—' : marketSummary?.increases12mo}
            </div>
            <div className="text-sm text-[#2d2926]/50 mt-1">Increases (12mo)</div>
          </div>
          <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6 text-center">
            <div className="text-3xl font-bold text-[#3d6b59]">
              {isLoading ? '—' : marketSummary?.decreases12mo}
            </div>
            <div className="text-sm text-[#2d2926]/50 mt-1">Decreases (12mo)</div>
          </div>
        </div>
      </div>
    </div>
  );
}
