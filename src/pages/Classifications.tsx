/**
 * Classifications Page - Filing type breakdown
 * Powered by real data from API
 */

import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useClassifications, useMonthlyTrends } from '../api/hooks';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from 'recharts';

// Classification metadata
const classificationMeta: Record<string, { 
  label: string; 
  description: string; 
  icon: string; 
  color: string;
  examples: string[];
}> = {
  rate_increase: { 
    label: 'Rate Increases', 
    description: 'Direct premium increases approved by LDI',
    icon: '📈',
    color: '#e67e5a',
    examples: ['Overall rate revision', 'Premium adjustment', 'Base rate change'],
  },
  rate_decrease: { 
    label: 'Rate Decreases', 
    description: 'Premium reductions (rare but they happen!)',
    icon: '📉',
    color: '#3d6b59',
    examples: ['Competitive adjustment', 'Loss ratio improvement'],
  },
  flat: { 
    label: 'No Change', 
    description: 'Filings with 0% rate impact',
    icon: '➡️',
    color: '#8db58a',
    examples: ['Rule update only', 'Form revision'],
  },
  deductible_change: { 
    label: 'Deductible Changes', 
    description: 'Changes to wind/hail, hurricane, or standard deductibles',
    icon: '🎯',
    color: '#c4a77d',
    examples: ['Wind/hail deductible increase', 'Hurricane deductible revision'],
  },
  underwriting_tightening: { 
    label: 'Underwriting Changes', 
    description: 'Stricter eligibility rules, inspections, or restrictions',
    icon: '📋',
    color: '#7a5a8a',
    examples: ['Roof age requirements', 'Coastal restrictions'],
  },
  coverage_restriction: { 
    label: 'Coverage Restrictions', 
    description: 'New exclusions or reduced coverage limits',
    icon: '🚫',
    color: '#5a7a9a',
    examples: ['Cosmetic damage exclusion', 'ACV roof settlement'],
  },
  mitigation_credit_change: { 
    label: 'Mitigation Credit Changes', 
    description: 'Changes to discounts for FORTIFIED, wind mitigation, etc.',
    icon: '🏠',
    color: '#9a6b3a',
    examples: ['FORTIFIED credit changes', 'Wind mitigation discount'],
  },
};

// Custom tooltip for pie chart
function CustomPieTooltip({ active, payload }: { 
  active?: boolean; 
  payload?: Array<{ name: string; value: number; payload: { color: string } }> 
}) {
  if (!active || !payload || !payload[0]) return null;
  const data = payload[0];
  return (
    <div className="bg-white rounded-xl shadow-lg border border-[#e8e3dc] p-3">
      <div className="flex items-center gap-2">
        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: data.payload.color }} />
        <span className="font-medium">{data.name}</span>
      </div>
      <div className="text-lg font-bold mt-1">{data.value} filings</div>
    </div>
  );
}

export default function Classifications() {
  const [selectedType, setSelectedType] = useState<string | null>(null);
  
  const { data: classifications, isLoading: loadingClassifications, error } = useClassifications();
  const { data: monthlyTrends, isLoading: loadingTrends } = useMonthlyTrends();

  // Transform classification data for display
  const classificationData = useMemo(() => {
    if (!classifications) return [];
    return classifications.map(c => ({
      type: c.classificationType,
      ...classificationMeta[c.classificationType] || {
        label: c.classificationType,
        description: 'Other filing type',
        icon: '📄',
        color: '#888',
        examples: [],
      },
      count: c.filingCount,
      count12mo: c.filingCount12mo,
      avgChange: c.avgApprovedChangePct ? parseFloat(c.avgApprovedChangePct) : null,
      avgConfidence: parseFloat(c.avgConfidence || '0'),
      pctOfTotal: parseFloat(c.pctOfTotal || '0'),
    }));
  }, [classifications]);

  const totalFilings = classificationData.reduce((sum, c) => sum + c.count, 0);

  const pieData = classificationData.map(c => ({
    name: c.label,
    value: c.count,
    color: c.color,
  }));

  // Transform monthly trends for bar chart (last 6 months)
  const monthlyChartData = useMemo(() => {
    if (!monthlyTrends) return [];
    const recent = monthlyTrends.slice(-6);
    return recent.map(m => ({
      month: new Date(m.month).toLocaleDateString('en-US', { month: 'short' }),
      increases: m.increaseCount,
      decreases: m.decreaseCount,
      flat: m.flatCount,
      unknown: m.unknownCount,
    }));
  }, [monthlyTrends]);

  const selectedClassification = selectedType 
    ? classificationData.find(c => c.type === selectedType) 
    : null;

  // Calculate non-rate impacts total
  const nonRateImpacts = classificationData
    .filter(c => ['deductible_change', 'underwriting_tightening', 'coverage_restriction', 'mitigation_credit_change'].includes(c.type))
    .reduce((sum, c) => sum + c.count12mo, 0);

  if (error) {
    return (
      <div className="px-6 py-12">
        <div className="max-w-6xl mx-auto text-center">
          <div className="text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-semibold mb-2">Unable to load classifications</h1>
          <p className="text-[#2d2926]/60">
            Please make sure the API server is running.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 py-12">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <h1 className="text-4xl font-semibold mb-4">Filing Classifications</h1>
          <p className="text-[#2d2926]/60 text-lg max-w-2xl">
            Not all rate changes are created equal. We categorize every filing so you 
            can understand <em>how</em> carriers are impacting your premiums — not just 
            the headline percentage.
          </p>
        </div>

        {/* Key Insight Box */}
        <div className="bg-gradient-to-r from-[#faf5ef] to-[#f5f1eb] rounded-3xl p-8 mb-10 border border-[#e8e3dc]">
          <div className="flex items-start gap-4">
            <div className="text-4xl">💡</div>
            <div>
              <h3 className="text-xl font-semibold mb-2">Why classifications matter</h3>
              <p className="text-[#2d2926]/70 leading-relaxed">
                A carrier can keep their "rate" flat while increasing your effective cost 
                through higher deductibles, stricter underwriting, or coverage exclusions. 
                We call these <strong>"shadow increases"</strong> — they don't show up in 
                rate filings but hit your wallet just the same.
              </p>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-3 gap-8 mb-12">
          {/* Pie Chart */}
          <div className="col-span-1 bg-white rounded-3xl border border-[#e8e3dc] p-6">
            <h3 className="text-lg font-semibold mb-4">Filing Distribution</h3>
            {loadingClassifications ? (
              <div className="h-[280px] flex items-center justify-center">
                <div className="animate-pulse text-[#2d2926]/30">Loading...</div>
              </div>
            ) : (
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="value"
                      onMouseEnter={(_, index) => setSelectedType(classificationData[index]?.type || null)}
                      onMouseLeave={() => setSelectedType(null)}
                    >
                      {pieData.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry.color}
                          stroke="#fff"
                          strokeWidth={2}
                          style={{ cursor: 'pointer' }}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomPieTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="text-center mt-4">
              <div className="text-3xl font-bold text-[#2d2926]">{totalFilings.toLocaleString()}</div>
              <div className="text-sm text-[#2d2926]/50">classified filings</div>
            </div>
          </div>

          {/* Classification Cards */}
          <div className="col-span-2 grid grid-cols-2 gap-4">
            {loadingClassifications ? (
              Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="bg-white rounded-2xl border border-[#e8e3dc] p-5 animate-pulse">
                  <div className="h-6 w-24 bg-[#f5f1eb] rounded mb-3" />
                  <div className="h-8 w-16 bg-[#f5f1eb] rounded mb-2" />
                  <div className="h-4 w-full bg-[#f5f1eb] rounded" />
                </div>
              ))
            ) : (
              classificationData.map((classification) => (
                <div
                  key={classification.type}
                  className={`bg-white rounded-2xl border p-5 transition-all cursor-pointer ${
                    selectedType === classification.type 
                      ? 'border-[#3d6b59] shadow-md' 
                      : 'border-[#e8e3dc] hover:border-[#c4a77d]'
                  }`}
                  onMouseEnter={() => setSelectedType(classification.type)}
                  onMouseLeave={() => setSelectedType(null)}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{classification.icon}</span>
                      <span 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: classification.color }}
                      />
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold" style={{ color: classification.color }}>
                        {classification.count.toLocaleString()}
                      </div>
                      <div className="text-xs text-[#2d2926]/40">total</div>
                    </div>
                  </div>
                  <h4 className="font-semibold text-[#2d2926] mb-1">{classification.label}</h4>
                  <p className="text-sm text-[#2d2926]/50 leading-relaxed">
                    {classification.description}
                  </p>
                  <div className="mt-3 pt-3 border-t border-[#e8e3dc] flex justify-between text-sm">
                    <span className="text-[#2d2926]/40">{classification.count12mo} in 12mo</span>
                    {classification.avgChange !== null && (
                      <span className={classification.avgChange >= 0 ? 'text-[#e67e5a]' : 'text-[#3d6b59]'}>
                        Avg {classification.avgChange >= 0 ? '+' : ''}{classification.avgChange.toFixed(1)}%
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Detail Panel (shows when hovering) */}
        {selectedClassification && (
          <div className="bg-white rounded-3xl border border-[#e8e3dc] p-8 mb-10">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-3xl">{selectedClassification.icon}</span>
                  <h3 className="text-2xl font-semibold">{selectedClassification.label}</h3>
                </div>
                <p className="text-[#2d2926]/60 mb-4">{selectedClassification.description}</p>
                <div className="flex gap-2 flex-wrap">
                  <span className="text-sm text-[#2d2926]/40">Examples:</span>
                  {selectedClassification.examples.map((ex, i) => (
                    <span 
                      key={i}
                      className="px-3 py-1 rounded-full text-xs bg-[#f5f1eb] text-[#2d2926]/70"
                    >
                      {ex}
                    </span>
                  ))}
                </div>
              </div>
              <Link 
                to={`/filings?type=${selectedClassification.type}`}
                className="px-6 py-3 bg-[#3d6b59] text-white rounded-full text-sm font-medium hover:bg-[#2d5445] transition-colors"
              >
                View filings →
              </Link>
            </div>
          </div>
        )}

        {/* Monthly Trend Chart */}
        <div className="bg-white rounded-3xl border border-[#e8e3dc] p-8">
          <h3 className="text-xl font-semibold mb-2">Filing Activity by Month</h3>
          <p className="text-[#2d2926]/50 mb-6">Rate changes, by direction (last 6 months)</p>
          
          {loadingTrends ? (
            <div className="h-[300px] flex items-center justify-center">
              <div className="animate-pulse text-[#2d2926]/30">Loading trends...</div>
            </div>
          ) : (
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyChartData}>
                  <XAxis 
                    dataKey="month" 
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#2d2926', opacity: 0.5, fontSize: 12 }}
                  />
                  <YAxis 
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#2d2926', opacity: 0.5, fontSize: 12 }}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      borderRadius: '12px', 
                      border: '1px solid #e8e3dc',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                    }} 
                  />
                  <Legend />
                  <Bar dataKey="increases" name="Rate Increases" fill="#e67e5a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="decreases" name="Rate Decreases" fill="#3d6b59" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="flat" name="No Change" fill="#c4a77d" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Non-Rate Impact Callout */}
        <div className="mt-10 bg-[#3d6b59] rounded-3xl p-8 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-semibold mb-2">Tracking "Shadow Increases"</h3>
              <p className="text-white/70 max-w-xl">
                We separately track non-rate changes that effectively increase your costs. 
                In the last 12 months, these filings changed deductibles, underwriting 
                rules, or coverage — even when rates stayed "flat."
              </p>
            </div>
            <div className="text-right">
              <div className="text-5xl font-bold">{nonRateImpacts}</div>
              <div className="text-white/60 text-sm">non-rate filings (12mo)</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
