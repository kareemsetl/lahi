/**
 * Rate Trend Time Series Chart
 * Powered by real data from API
 */

import { useState, useMemo } from 'react';
import { useMonthlyTrends, useTopCarriers } from '../api/hooks';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts';

type ChartType = 'line' | 'area';
type TimeRange = 'all' | '2y' | '1y';

interface RateTrendChartProps {
  title?: string;
  showControls?: boolean;
}

export default function RateTrendChart({ 
  title = 'Cumulative Rate Increases Over Time',
  showControls = true 
}: RateTrendChartProps) {
  const [chartType, setChartType] = useState<ChartType>('area');
  const [timeRange, setTimeRange] = useState<TimeRange>('all');
  
  const { data: monthlyTrends, isLoading: loadingTrends } = useMonthlyTrends();
  const { data: topCarriers, isLoading: loadingCarriers } = useTopCarriers(5);

  // Transform data for chart
  const chartData = useMemo(() => {
    if (!monthlyTrends) return [];
    
    // Filter by time range
    let filtered = monthlyTrends;
    const now = new Date();
    if (timeRange === '2y') {
      const twoYearsAgo = new Date(now.getFullYear() - 2, now.getMonth(), 1);
      filtered = monthlyTrends.filter(m => new Date(m.month) >= twoYearsAgo);
    } else if (timeRange === '1y') {
      const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), 1);
      filtered = monthlyTrends.filter(m => new Date(m.month) >= oneYearAgo);
    }
    
    // Calculate cumulative filing activity and average change
    let cumulativeFilings = 0;
    let cumulativeChange = 0;
    
    return filtered.map(m => {
      cumulativeFilings += m.filingCount;
      const avgChange = m.avgApprovedChangePct ? parseFloat(m.avgApprovedChangePct) : 0;
      cumulativeChange += avgChange * (m.filingCount / 100); // Weighted by filing count
      
      const date = new Date(m.month);
      return {
        period: date.toLocaleDateString('en-US', { year: '2-digit', month: 'short' }),
        month: m.month,
        avgChange: avgChange,
        filingCount: m.filingCount,
        cumulativeFilings,
        increaseCount: m.increaseCount,
        decreaseCount: m.decreaseCount,
        pctIncreasing: m.pctIncreasing ? parseFloat(m.pctIncreasing) : 0,
      };
    });
  }, [monthlyTrends, timeRange]);

  // Calculate summary stats
  const stats = useMemo(() => {
    if (!monthlyTrends || !topCarriers) return null;
    
    const totalFilings = monthlyTrends.reduce((sum, m) => sum + m.filingCount, 0);
    const avgChanges = monthlyTrends
      .filter(m => m.avgApprovedChangePct)
      .map(m => parseFloat(m.avgApprovedChangePct!));
    const overallAvg = avgChanges.length > 0 
      ? avgChanges.reduce((a, b) => a + b, 0) / avgChanges.length 
      : 0;
    
    const highestCarrier = topCarriers[0];
    const lowestCarrier = topCarriers[topCarriers.length - 1];
    
    return {
      highest: highestCarrier?.cumulativeSince2020Pct 
        ? parseFloat(highestCarrier.cumulativeSince2020Pct) 
        : 0,
      average: overallAvg,
      lowest: lowestCarrier?.cumulativeSince2020Pct 
        ? parseFloat(lowestCarrier.cumulativeSince2020Pct) 
        : 0,
      totalCarriers: topCarriers.length,
      totalFilings,
    };
  }, [monthlyTrends, topCarriers]);

  const isLoading = loadingTrends || loadingCarriers;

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
            Monthly filing activity and average rate changes since 2020
          </p>
        </div>
        
        {showControls && (
          <div className="flex gap-2">
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value as TimeRange)}
              className="px-4 py-2 rounded-lg border border-[#e8e3dc] text-sm bg-white text-[#2d2926]"
            >
              <option value="all">All Time</option>
              <option value="2y">Last 2 Years</option>
              <option value="1y">Last Year</option>
            </select>
            
            <div className="flex rounded-lg border border-[#e8e3dc] overflow-hidden">
              <button
                onClick={() => setChartType('line')}
                className={`px-4 py-2 text-sm ${
                  chartType === 'line' 
                    ? 'bg-[#3d6b59] text-white' 
                    : 'bg-white text-[#2d2926]/60 hover:bg-[#f5f1eb]'
                }`}
              >
                Line
              </button>
              <button
                onClick={() => setChartType('area')}
                className={`px-4 py-2 text-sm ${
                  chartType === 'area' 
                    ? 'bg-[#3d6b59] text-white' 
                    : 'bg-white text-[#2d2926]/60 hover:bg-[#f5f1eb]'
                }`}
              >
                Area
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Chart */}
      <div className="h-[400px]">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === 'line' ? (
            <LineChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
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
                tickFormatter={(v) => `${v}`}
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
                  borderRadius: '12px', 
                  border: '1px solid #e8e3dc',
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                }}
              />
              <Legend />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="filingCount"
                name="Filings"
                stroke="#c4a77d"
                strokeWidth={2}
                dot={false}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="avgChange"
                name="Avg Change %"
                stroke="#e67e5a"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          ) : (
            <AreaChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorFilings" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#c4a77d" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#c4a77d" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorChange" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#e67e5a" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#e67e5a" stopOpacity={0}/>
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
                  borderRadius: '12px', 
                  border: '1px solid #e8e3dc',
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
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
          )}
        </ResponsiveContainer>
      </div>

      {/* Summary stats */}
      {stats && (
        <div className="mt-8 pt-6 border-t border-[#e8e3dc] grid grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-[#e67e5a]">+{stats.highest.toFixed(1)}%</div>
            <div className="text-sm text-[#2d2926]/50">Highest cumulative</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-[#3d6b59]">+{stats.average.toFixed(1)}%</div>
            <div className="text-sm text-[#2d2926]/50">Avg monthly change</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-[#c4a77d]">+{stats.lowest.toFixed(1)}%</div>
            <div className="text-sm text-[#2d2926]/50">Lowest top-5</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-[#2d2926]">{stats.totalFilings.toLocaleString()}</div>
            <div className="text-sm text-[#2d2926]/50">Total filings</div>
          </div>
        </div>
      )}
    </div>
  );
}
