/**
 * Rate Trend Time Series Chart
 * Powered by real data from API
 */

import { useState, useMemo } from "react";
import { useMonthlyTrends } from "../api/hooks";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";

export type TimeRange = "all" | "10y" | "5y" | "since2020" | "2y" | "1y";

interface RateTrendChartProps {
  title?: string;
  showControls?: boolean;
  timeRange?: TimeRange;
  onTimeRangeChange?: (timeRange: TimeRange) => void;
}

export default function RateTrendChart({
  title = "Filing Volume & Average Rate Impact",
  showControls = true,
  timeRange,
  onTimeRangeChange,
}: RateTrendChartProps) {
  const [internalTimeRange, setInternalTimeRange] =
    useState<TimeRange>("since2020");
  const activeTimeRange = timeRange ?? internalTimeRange;

  const { data: monthlyTrends, isLoading: loadingTrends } = useMonthlyTrends();

  // Transform data for chart
  const chartData = useMemo(() => {
    if (!monthlyTrends) return [];

    // Filter by time range
    let filtered = monthlyTrends;
    const now = new Date();

    const cutoffDate = (() => {
      switch (activeTimeRange) {
        case "1y":
          return new Date(now.getFullYear() - 1, now.getMonth(), 1);
        case "2y":
          return new Date(now.getFullYear() - 2, now.getMonth(), 1);
        case "since2020":
          return new Date(2020, 0, 1);
        case "5y":
          return new Date(now.getFullYear() - 5, now.getMonth(), 1);
        case "10y":
          return new Date(now.getFullYear() - 10, now.getMonth(), 1);
        default:
          return null;
      }
    })();

    if (cutoffDate) {
      filtered = monthlyTrends.filter((m) => new Date(m.month) >= cutoffDate);
    }

    // Calculate cumulative filing activity and average change
    let cumulativeFilings = 0;
    let cumulativeChange = 0;

    return filtered.map((m) => {
      cumulativeFilings += m.filingCount;
      const avgChange = m.avgApprovedChangePct
        ? parseFloat(m.avgApprovedChangePct)
        : 0;
      cumulativeChange += avgChange * (m.filingCount / 100); // Weighted by filing count

      const date = new Date(m.month);
      return {
        period: date.toLocaleDateString("en-US", {
          timeZone: "UTC",
          year: "2-digit",
          month: "short",
        }),
        month: m.month,
        avgChange: avgChange,
        filingCount: m.filingCount,
        cumulativeFilings,
        cumulativeChange,
        increaseCount: m.increaseCount,
        decreaseCount: m.decreaseCount,
        pctIncreasing: m.pctIncreasing ? parseFloat(m.pctIncreasing) : 0,
      };
    });
  }, [monthlyTrends, activeTimeRange]);

  // Calculate summary stats
  const stats = useMemo(() => {
    if (chartData.length === 0) return null;

    const totalFilings = chartData.reduce(
      (sum, point) => sum + point.filingCount,
      0,
    );
    const avgMonthlyChange =
      chartData.reduce((sum, point) => sum + point.avgChange, 0) /
      chartData.length;
    const peakCumulative = Math.max(
      ...chartData.map((point) => point.cumulativeChange),
    );
    const latestCumulative =
      chartData[chartData.length - 1]?.cumulativeChange ?? 0;

    return {
      peakCumulative,
      average: avgMonthlyChange,
      latestCumulative,
      totalFilings,
    };
  }, [chartData]);

  const isLoading = loadingTrends;

  if (isLoading) {
    return (
      <div className="bg-white rounded-3xl border border-[#e8e3dc] p-8">
        <div className="h-8 w-64 bg-[#f5f1eb] rounded animate-pulse mb-4" />
        <div className="h-[400px] bg-[#f5f1eb] rounded animate-pulse" />
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border border-[#e8e3dc] p-8">
      <div className="flex justify-between items-start mb-8">
        <div>
          <h3 className="text-2xl font-semibold text-[#2d2926]">{title}</h3>
          <p className="text-[#2d2926]/50 mt-1">
            Monthly filings and their average rate impact across the selected
            date range
          </p>
        </div>

        {showControls && (
          <div className="flex gap-2">
            <select
              value={activeTimeRange}
              onChange={(e) => {
                const nextRange = e.target.value as TimeRange;
                setInternalTimeRange(nextRange);
                onTimeRangeChange?.(nextRange);
              }}
              className="px-4 py-2 rounded-lg border border-[#e8e3dc] text-sm bg-white text-[#2d2926]"
            >
              <option value="1y">Last Year</option>
              <option value="2y">Last 2 Years</option>
              <option value="since2020">Since 2020</option>
              <option value="5y">Last 5 Years</option>
              <option value="10y">Last 10 Years</option>
              <option value="all">All Time (2001+)</option>
            </select>
          </div>
        )}
      </div>

      {/* Chart */}
      <div className="h-[400px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 20, right: 30, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="colorFilings" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#c4a77d" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#c4a77d" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="colorChange" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#e67e5a" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#e67e5a" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e8e3dc" />
            <XAxis
              dataKey="period"
              stroke="#2d2926"
              strokeOpacity={0.3}
              fontSize={12}
              interval="preserveStartEnd"
            />
            <YAxis
              yAxisId="left"
              stroke="#2d2926"
              strokeOpacity={0.3}
              fontSize={12}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              stroke="#2d2926"
              strokeOpacity={0.3}
              fontSize={12}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip
              contentStyle={{
                borderRadius: "12px",
                border: "1px solid #e8e3dc",
                boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
              }}
            />
            <Legend />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="filingCount"
              name="Filings"
              stroke="#c4a77d"
              fill="url(#colorFilings)"
              strokeWidth={2}
            />
            <Area
              yAxisId="right"
              type="monotone"
              dataKey="avgChange"
              name="Avg Change %"
              stroke="#e67e5a"
              fill="url(#colorChange)"
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Summary stats */}
      {stats && (
        <div className="mt-8 pt-6 border-t border-[#e8e3dc] grid grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-[#e67e5a]">
              {stats.peakCumulative >= 0 ? "+" : ""}
              {stats.peakCumulative.toFixed(1)}%
            </div>
            <div className="text-sm text-[#2d2926]/50">Peak cumulative</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-[#3d6b59]">
              {stats.average >= 0 ? "+" : ""}
              {stats.average.toFixed(1)}%
            </div>
            <div className="text-sm text-[#2d2926]/50">Avg monthly change</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-[#c4a77d]">
              {stats.latestCumulative >= 0 ? "+" : ""}
              {stats.latestCumulative.toFixed(1)}%
            </div>
            <div className="text-sm text-[#2d2926]/50">End of range</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-[#2d2926]">
              {stats.totalFilings.toLocaleString()}
            </div>
            <div className="text-sm text-[#2d2926]/50">Total filings</div>
          </div>
        </div>
      )}
    </div>
  );
}
