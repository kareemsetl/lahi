/**
 * CarrierDetail Page - Individual carrier deep dive
 * Powered by real data from API
 */

import { useParams, Link } from "react-router-dom";
import {
  useCarrierDetail,
  useCarrierHistory,
  useFilings,
  useMarketSummary,
} from "../api/hooks";
import {
  formatPercent,
  formatDate,
  parsePercent,
  type Filing,
} from "../api/client";
import {
  getFilingTaxonomyMeta,
  impactBadgeStyles,
} from "../lib/filingTaxonomy";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";

export default function CarrierDetail() {
  const { carrierId } = useParams<{ carrierId: string }>();
  const carrierIdValue = carrierId ?? null;
  const { data: carrier, isLoading, error } = useCarrierDetail(carrierIdValue);
  const { data: historyData } = useCarrierHistory(carrierIdValue);
  const { data: recentFilingsData, isLoading: loadingRecentFilings } =
    useFilings(
      carrierIdValue ? { carrierId: carrierIdValue, limit: 12 } : undefined,
    );
  const { data: marketSummary } = useMarketSummary();

  if (isLoading) {
    return (
      <div className="px-6 py-12">
        <div className="max-w-6xl mx-auto">
          <div className="mb-6">
            <div className="h-4 w-24 bg-[#f5f1eb] rounded animate-pulse" />
          </div>
          <div className="h-10 w-96 bg-[#f5f1eb] rounded animate-pulse mb-4" />
          <div className="h-6 w-64 bg-[#f5f1eb] rounded animate-pulse mb-10" />
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-[#e8e3dc] p-6 animate-pulse"
              >
                <div className="h-4 w-20 bg-[#f5f1eb] rounded mb-2" />
                <div className="h-10 w-24 bg-[#f5f1eb] rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !carrier) {
    return (
      <div className="px-6 py-12">
        <div className="max-w-6xl mx-auto text-center">
          <div className="text-6xl mb-4">🔍</div>
          <h1 className="text-2xl font-semibold mb-2">Carrier Not Found</h1>
          <p className="text-[#2d2926]/60 mb-6">
            We couldn't find a carrier with that ID.
          </p>
          <Link
            to="/carriers"
            className="px-6 py-3 bg-[#3d6b59] text-white rounded-full font-medium hover:bg-[#2d5445] transition-colors"
          >
            ← Back to All Carriers
          </Link>
        </div>
      </div>
    );
  }

  const cumulative = parsePercent(carrier.cumulativeSince2020Pct);
  const latestChangedPct = carrier.lastChangedPct ?? carrier.lastChangePct;
  const latestChangedValue = parsePercent(latestChangedPct);
  const premiumDelta = Math.round((2000 * cumulative) / 100);
  const marketAvg12mo = marketSummary?.avgChange12moPct
    ? parsePercent(marketSummary.avgChange12moPct)
    : null;
  const recentFilings = recentFilingsData?.filings ?? [];
  const featuredFilings = recentFilings.slice(0, 3);
  const impactSummary = recentFilings.reduce<Record<string, number>>(
    (acc, filing) => {
      acc[filing.primaryImpactType] = (acc[filing.primaryImpactType] || 0) + 1;
      return acc;
    },
    {},
  );
  const topImpacts = Object.entries(impactSummary)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([type, count]) => ({
      type,
      count,
      meta: getFilingTaxonomyMeta(type),
    }));

  // Use real history data if available, otherwise generate approximate
  const cumulativeHistory = historyData?.history?.length
    ? historyData.history.map((h) => ({
        period: new Date(h.month).toLocaleDateString("en-US", {
          timeZone: "UTC",
          year: "numeric",
          month: "short",
        }),
        cumulative: h.cumulativePct ? parseFloat(h.cumulativePct) : 0,
      }))
    : generateApproximateHistory(cumulative);

  return (
    <div className="px-6 py-12">
      <div className="max-w-6xl mx-auto">
        {/* Breadcrumb */}
        <div className="mb-6">
          <Link
            to="/carriers"
            className="text-[#3d6b59] hover:underline text-sm"
          >
            ← All Carriers
          </Link>
        </div>

        {/* Header */}
        <div className="flex items-start justify-between mb-10">
          <div>
            <h1 className="text-4xl font-semibold mb-2">
              {carrier.companyName}
            </h1>
            <div className="flex items-center gap-4 text-[#2d2926]/50">
              <span>State: {carrier.state || "LA"}</span>
              <span>•</span>
              <span>{carrier.filingCountTotal || 0} total filings</span>
              {carrier.lastFilingDate && (
                <>
                  <span>•</span>
                  <span>Last filed {formatDate(carrier.lastFilingDate)}</span>
                </>
              )}
            </div>
          </div>
          <Link
            to={`/compare?carriers=${carrier.carrierId}`}
            className="px-6 py-3 border-2 border-[#e8e3dc] rounded-full font-medium hover:border-[#3d6b59] transition-colors"
          >
            Compare with others
          </Link>
        </div>

        {/* Key Metrics Row */}
        <div className="grid grid-cols-4 gap-4 mb-10">
          <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6">
            <div className="text-sm text-[#2d2926]/50 mb-1">
              Cumulative Since 2020
            </div>
            <div className="text-4xl font-bold text-[#e67e5a]">
              {formatPercent(carrier.cumulativeSince2020Pct)}
            </div>
            <div className="text-xs text-[#2d2926]/40 mt-1">
              Stacking all approved changes
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6">
            <div className="text-sm text-[#2d2926]/50 mb-1">
              Rolling 12 Months
            </div>
            <div className="text-4xl font-bold text-[#c4a77d]">
              {formatPercent(carrier.cumulative12moPct)}
            </div>
            <div className="text-xs text-[#2d2926]/40 mt-1">
              {carrier.filingCount12mo || 0} filings this year
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6">
            <div className="text-sm text-[#2d2926]/50 mb-1">
              Rolling 24 Months
            </div>
            <div className="text-4xl font-bold text-[#2d2926]">
              {formatPercent(carrier.cumulative24moPct)}
            </div>
            <div className="text-xs text-[#2d2926]/40 mt-1">
              {carrier.filingCount24mo || 0} filings
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6">
            <div className="text-sm text-[#2d2926]/50 mb-1">Last Change</div>
            <div
              className={`text-4xl font-bold ${
                latestChangedValue > 0
                  ? "text-[#e67e5a]"
                  : latestChangedValue < 0
                    ? "text-[#3d6b59]"
                    : "text-[#2d2926]"
              }`}
            >
              {formatPercent(latestChangedPct ?? null)}
            </div>
            <div className="text-xs text-[#2d2926]/40 mt-1">
              {carrier.lastChangedDate
                ? `Filed ${formatDate(carrier.lastChangedDate)}`
                : "No filing with surfaced change"}
            </div>
          </div>
        </div>

        {/* Recent Filing Explainers */}
        <div className="bg-white rounded-3xl border border-[#e8e3dc] p-6 mb-10">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-6">
            <div>
              <h3 className="text-xl font-semibold mb-2">
                Recent Filing Explainers
              </h3>
              <p className="text-[#2d2926]/50 text-sm max-w-2xl">
                See the most recent homeowner-facing interpretation of this
                carrier's filings, not just its cumulative rate trend.
              </p>
            </div>
            <Link
              to={`/filings?carrierId=${carrier.carrierId}`}
              className="text-[#3d6b59] font-medium hover:underline"
            >
              View full filing feed →
            </Link>
          </div>

          {topImpacts.length > 0 && (
            <div className="flex flex-wrap gap-3 mb-6">
              {topImpacts.map(({ type, count, meta }) => (
                <div
                  key={type}
                  className="px-4 py-3 rounded-2xl border border-[#e8e3dc] bg-[#faf8f5]"
                >
                  <div className="flex items-center gap-2 text-sm font-medium text-[#2d2926]">
                    <span>{meta.icon}</span>
                    <span>{meta.label}</span>
                  </div>
                  <div className="text-xs text-[#2d2926]/50 mt-1">
                    {count} recent filing{count === 1 ? "" : "s"}
                  </div>
                </div>
              ))}
            </div>
          )}

          {loadingRecentFilings ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="rounded-2xl border border-[#e8e3dc] p-5 animate-pulse"
                >
                  <div className="h-5 w-48 bg-[#f5f1eb] rounded mb-3" />
                  <div className="h-4 w-full bg-[#f5f1eb] rounded mb-2" />
                  <div className="h-4 w-5/6 bg-[#f5f1eb] rounded" />
                </div>
              ))}
            </div>
          ) : featuredFilings.length > 0 ? (
            <div className="space-y-4">
              {featuredFilings.map((filing) => (
                <CarrierFilingExplainerCard key={filing.id} filing={filing} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#e8e3dc] bg-[#faf8f5] p-6 text-center">
              <h4 className="font-medium mb-2">
                No recent filing explainers yet
              </h4>
              <p className="text-sm text-[#2d2926]/50">
                This carrier does not have recent filings surfaced in the
                current parsed snapshot.
              </p>
            </div>
          )}
        </div>

        {/* Cumulative Chart */}
        <div className="bg-white rounded-3xl border border-[#e8e3dc] p-6 mb-10">
          <h3 className="text-xl font-semibold mb-2">Cumulative Rate Impact</h3>
          <p className="text-[#2d2926]/50 text-sm mb-6">
            {historyData?.history?.length
              ? "Homeowners rate changes over time from actual filing data"
              : "Approximate homeowners trajectory (based on current cumulative)"}
          </p>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cumulativeHistory}>
                <defs>
                  <linearGradient
                    id="colorCumulative"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#e67e5a" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#e67e5a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8e3dc" />
                <XAxis
                  dataKey="period"
                  stroke="#2d2926"
                  strokeOpacity={0.3}
                  fontSize={12}
                  tickLine={false}
                />
                <YAxis
                  stroke="#2d2926"
                  strokeOpacity={0.3}
                  fontSize={12}
                  tickLine={false}
                  tickFormatter={(v) => `+${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e8e3dc",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                  }}
                  formatter={(value) => [
                    `+${Number(value).toFixed(1)}%`,
                    "Cumulative",
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="cumulative"
                  stroke="#e67e5a"
                  strokeWidth={3}
                  fill="url(#colorCumulative)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Product Breakdown (if available) */}
        {carrier.products && carrier.products.length > 0 && (
          <div className="bg-white rounded-3xl border border-[#e8e3dc] overflow-hidden mb-10">
            <div className="p-6 border-b border-[#e8e3dc]">
              <h3 className="text-xl font-semibold">By Product Line</h3>
              <p className="text-[#2d2926]/50 text-sm">
                Rate changes by insurance product
              </p>
            </div>

            <table className="w-full">
              <thead className="bg-[#f5f1eb]">
                <tr>
                  <th className="text-left px-6 py-3 text-sm font-medium text-[#2d2926]/60">
                    Product
                  </th>
                  <th className="text-right px-6 py-3 text-sm font-medium text-[#2d2926]/60">
                    Cumulative
                  </th>
                  <th className="text-right px-6 py-3 text-sm font-medium text-[#2d2926]/60">
                    12mo
                  </th>
                  <th className="text-right px-6 py-3 text-sm font-medium text-[#2d2926]/60">
                    Filings
                  </th>
                </tr>
              </thead>
              <tbody>
                {carrier.products.map((product, i) => (
                  <tr key={i} className="border-t border-[#e8e3dc]">
                    <td className="px-6 py-4 font-medium">
                      {product.productLine}
                    </td>
                    <td className="text-right px-6 py-4">
                      <span className="font-bold text-[#e67e5a]">
                        {formatPercent(product.cumulativeSince2020Pct)}
                      </span>
                    </td>
                    <td className="text-right px-6 py-4 text-[#2d2926]/60">
                      {formatPercent(product.cumulative12moPct)}
                    </td>
                    <td className="text-right px-6 py-4 text-[#2d2926]/60">
                      {product.filingCountTotal || 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* What This Means */}
        <div className="bg-gradient-to-r from-[#faf5ef] to-[#f5f1eb] rounded-3xl p-8 border border-[#e8e3dc]">
          <h3 className="text-xl font-semibold mb-4">
            What This Means For You
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h4 className="font-medium mb-2 flex items-center gap-2">
                <span className="text-xl">💰</span> Premium Impact
              </h4>
              <p className="text-[#2d2926]/70 text-sm leading-relaxed">
                If you've been with {carrier.companyName} since 2020, your base
                premium has likely {cumulative >= 0 ? "increased" : "decreased"}{" "}
                by approximately{" "}
                <strong>{Math.abs(cumulative).toFixed(1)}%</strong>. On a $2,000
                annual policy, that's roughly{" "}
                <strong>${Math.abs(premiumDelta)}</strong>{" "}
                {premiumDelta >= 0 ? "more" : "less"} per year than in 2020.
              </p>
            </div>
            <div>
              <h4 className="font-medium mb-2 flex items-center gap-2">
                <span className="text-xl">📊</span> Compared to Market
              </h4>
              <p className="text-[#2d2926]/70 text-sm leading-relaxed">
                {marketAvg12mo !== null ? (
                  <>
                    Across the latest 12-month Louisiana homeowners snapshot,
                    approved filings averaged{" "}
                    <strong>
                      {formatPercent(marketSummary?.avgChange12moPct ?? null)}
                    </strong>
                    . The market recorded{" "}
                    <strong>{marketSummary?.increases12mo ?? 0}</strong>{" "}
                    increases and{" "}
                    <strong>{marketSummary?.decreases12mo ?? 0}</strong>{" "}
                    decreases.
                  </>
                ) : (
                  <>
                    This view compares the carrier's homeowners snapshot to the
                    broader Louisiana market activity captured in the current
                    dataset.
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Link to filings */}
        <div className="mt-8 text-center">
          <Link
            to={`/filings?carrierId=${carrier.carrierId}`}
            className="text-[#3d6b59] font-medium hover:underline"
          >
            View all filings from {carrier.companyName} →
          </Link>
        </div>
      </div>
    </div>
  );
}

function CarrierFilingExplainerCard({ filing }: { filing: Filing }) {
  const taxonomyMeta = getFilingTaxonomyMeta(filing.primaryImpactType);
  const approvedChange = formatChange(filing.finalChangePct);
  const requestedChange = formatChange(filing.requestedChangePct);

  return (
    <div className={`rounded-2xl border p-5 ${taxonomyMeta.toneClass}`}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-lg">{taxonomyMeta.icon}</span>
            <span className="text-sm font-medium text-[#2d2926]">
              {taxonomyMeta.label}
            </span>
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

          <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-[#2d2926]/50">
            <span>
              {filing.serffTrackingNumber ||
                filing.filingNumber ||
                `#${filing.id}`}
            </span>
            {filing.dateReceived ? (
              <span>Received {formatFilingDate(filing.dateReceived)}</span>
            ) : filing.actionDate ? (
              <span>LDI action {formatFilingDate(filing.actionDate)}</span>
            ) : null}
            {filing.effectiveDateLabel && (
              <span>{filing.effectiveDateLabel}</span>
            )}
          </div>
        </div>

        {(approvedChange || requestedChange) && (
          <div className="lg:min-w-[150px]">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
              {approvedChange && (
                <div className="text-left lg:text-right">
                  <div
                    className={`text-2xl font-bold ${approvedChange.value >= 0 ? "text-[#e67e5a]" : "text-[#3d6b59]"}`}
                  >
                    {approvedChange.display}
                  </div>
                  <div className="text-xs text-[#2d2926]/40">approved</div>
                </div>
              )}
              {requestedChange && (
                <div className="text-left lg:text-right">
                  <div
                    className={`text-xl font-semibold ${requestedChange.value >= 0 ? "text-[#c4a77d]" : "text-[#3d6b59]"}`}
                  >
                    {requestedChange.display}
                  </div>
                  <div className="text-xs text-[#2d2926]/40">requested</div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function formatChange(value: string | null) {
  if (!value) return null;

  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) return null;

  return {
    value: parsed,
    display: `${parsed >= 0 ? "+" : ""}${parsed.toFixed(1)}%`,
  };
}

function formatFilingDate(date: string) {
  return new Date(date).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// Generate approximate cumulative history based on final cumulative value
// This is a placeholder until we have actual time series data
function generateApproximateHistory(finalCumulative: number) {
  const quarters = [];
  const totalQuarters = 25; // Q1 2020 to Q1 2026

  for (let i = 0; i < totalQuarters; i++) {
    const year = 2020 + Math.floor(i / 4);
    const quarter = (i % 4) + 1;

    if (year > 2026 || (year === 2026 && quarter > 1)) break;

    // Simple exponential interpolation to final value
    const progress = i / (totalQuarters - 1);
    const cumulative = finalCumulative * Math.pow(progress, 0.8); // Slight curve

    quarters.push({
      period: `${year} Q${quarter}`,
      cumulative: Math.round(cumulative * 10) / 10,
    });
  }

  return quarters;
}
