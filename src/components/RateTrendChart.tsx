/**
 * Rate Trend Time Series Chart
 * 
 * Interactive visualization showing carrier rate increases over time.
 * Uses Recharts with the Design4Warm color palette.
 */

import { useState } from 'react';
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

// Mock data - will be replaced with real DB queries
const generateMockData = () => {
  const carriers = [
    { id: 1, name: 'Progressive Property', color: '#e67e5a' },
    { id: 2, name: 'Allied Trust', color: '#c4a77d' },
    { id: 3, name: 'LA Farm Bureau', color: '#3d6b59' },
    { id: 4, name: 'Citizens LA', color: '#8b7355' },
    { id: 5, name: 'State Farm', color: '#5a7d9a' },
  ];

  const data = [];
  let cumulatives: Record<number, number> = {};
  carriers.forEach(c => cumulatives[c.id] = 100);

  for (let year = 2020; year <= 2024; year++) {
    for (let quarter = 1; quarter <= 4; quarter++) {
      if (year === 2024 && quarter > 1) break;
      
      const point: Record<string, string | number> = {
        period: `${year} Q${quarter}`,
        year,
        quarter,
      };

      carriers.forEach(carrier => {
        // Random rate increase 0-8% per quarter
        const increase = Math.random() * 8;
        cumulatives[carrier.id] = cumulatives[carrier.id] * (1 + increase / 100);
        point[carrier.name] = Math.round((cumulatives[carrier.id] - 100) * 100) / 100;
      });

      data.push(point);
    }
  }

  return { data, carriers };
};

const { data: mockData, carriers: mockCarriers } = generateMockData();

type ChartType = 'line' | 'area';

interface RateTrendChartProps {
  title?: string;
  showControls?: boolean;
}

export default function RateTrendChart({ 
  title = 'Cumulative Rate Increases Over Time',
  showControls = true 
}: RateTrendChartProps) {
  const [chartType, setChartType] = useState<ChartType>('line');
  const [selectedCarriers, setSelectedCarriers] = useState<number[]>(
    mockCarriers.map(c => c.id)
  );
  const [timeRange, setTimeRange] = useState<'all' | '2y' | '1y'>('all');

  const toggleCarrier = (id: number) => {
    setSelectedCarriers(prev => 
      prev.includes(id) 
        ? prev.filter(c => c !== id)
        : [...prev, id]
    );
  };

  // Filter data based on time range
  const filteredData = mockData.filter(d => {
    if (timeRange === 'all') return true;
    if (timeRange === '2y') return (d.year as number) >= 2023;
    if (timeRange === '1y') return (d.year as number) >= 2024;
    return true;
  });

  const activeCarriers = mockCarriers.filter(c => selectedCarriers.includes(c.id));

  const CustomTooltip = ({ active, payload, label }: {
    active?: boolean;
    payload?: Array<{ name: string; value: number; color: string }>;
    label?: string;
  }) => {
    if (!active || !payload) return null;
    
    return (
      <div className="bg-white rounded-xl shadow-lg border border-[#e8e3dc] p-4">
        <p className="font-medium text-[#2d2926] mb-2">{label}</p>
        {payload.map((entry, i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <div 
              className="w-3 h-3 rounded-full" 
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-[#2d2926]/60">{entry.name}:</span>
            <span className="font-medium">+{entry.value.toFixed(1)}%</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-3xl border border-[#e8e3dc] p-8">
      <div className="flex justify-between items-start mb-8">
        <div>
          <h3 className="text-2xl font-semibold text-[#2d2926]">{title}</h3>
          <p className="text-[#2d2926]/50 mt-1">
            Tracking cumulative homeowners insurance rate changes since 2020
          </p>
        </div>
        
        {showControls && (
          <div className="flex gap-2">
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value as typeof timeRange)}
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

      {/* Carrier toggles */}
      {showControls && (
        <div className="flex flex-wrap gap-2 mb-6">
          {mockCarriers.map(carrier => (
            <button
              key={carrier.id}
              onClick={() => toggleCarrier(carrier.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm transition-all ${
                selectedCarriers.includes(carrier.id)
                  ? 'bg-[#f5f1eb] text-[#2d2926]'
                  : 'bg-transparent text-[#2d2926]/40 border border-[#e8e3dc]'
              }`}
            >
              <div 
                className={`w-3 h-3 rounded-full transition-opacity ${
                  selectedCarriers.includes(carrier.id) ? 'opacity-100' : 'opacity-30'
                }`}
                style={{ backgroundColor: carrier.color }}
              />
              {carrier.name}
            </button>
          ))}
        </div>
      )}

      {/* Chart */}
      <div className="h-[400px]">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === 'line' ? (
            <LineChart data={filteredData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e8e3dc" />
              <XAxis 
                dataKey="period" 
                stroke="#2d2926" 
                strokeOpacity={0.3}
                fontSize={12}
              />
              <YAxis 
                stroke="#2d2926" 
                strokeOpacity={0.3}
                fontSize={12}
                tickFormatter={(v) => `+${v}%`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend />
              {activeCarriers.map(carrier => (
                <Line
                  key={carrier.id}
                  type="monotone"
                  dataKey={carrier.name}
                  stroke={carrier.color}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 6, strokeWidth: 2, stroke: '#fff' }}
                />
              ))}
            </LineChart>
          ) : (
            <AreaChart data={filteredData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e8e3dc" />
              <XAxis 
                dataKey="period" 
                stroke="#2d2926" 
                strokeOpacity={0.3}
                fontSize={12}
              />
              <YAxis 
                stroke="#2d2926" 
                strokeOpacity={0.3}
                fontSize={12}
                tickFormatter={(v) => `+${v}%`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend />
              {activeCarriers.map(carrier => (
                <Area
                  key={carrier.id}
                  type="monotone"
                  dataKey={carrier.name}
                  stroke={carrier.color}
                  fill={carrier.color}
                  fillOpacity={0.1}
                  strokeWidth={2}
                />
              ))}
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Summary stats */}
      <div className="mt-8 pt-6 border-t border-[#e8e3dc] grid grid-cols-4 gap-4">
        <div className="text-center">
          <div className="text-2xl font-bold text-[#e67e5a]">+92.6%</div>
          <div className="text-sm text-[#2d2926]/50">Highest increase</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-[#3d6b59]">+45.2%</div>
          <div className="text-sm text-[#2d2926]/50">Market average</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-[#c4a77d]">+18.3%</div>
          <div className="text-sm text-[#2d2926]/50">Lowest increase</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-[#2d2926]">255</div>
          <div className="text-sm text-[#2d2926]/50">Carriers tracked</div>
        </div>
      </div>
    </div>
  );
}
