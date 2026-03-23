/**
 * Parishes Page - Parish heat map (scaffolded for future data)
 * The "where is the pain" view of Louisiana insurance market
 */

import { useState } from 'react';

// Placeholder parish data - will come from gold.parish_market_metrics
// For now, showing structure without real data
const sampleParishes = [
  { name: 'Orleans', stress: null, avgChange: null, filings: null, carriers: null },
  { name: 'Jefferson', stress: null, avgChange: null, filings: null, carriers: null },
  { name: 'East Baton Rouge', stress: null, avgChange: null, filings: null, carriers: null },
  { name: 'St. Tammany', stress: null, avgChange: null, filings: null, carriers: null },
  { name: 'Lafayette', stress: null, avgChange: null, filings: null, carriers: null },
  { name: 'Caddo', stress: null, avgChange: null, filings: null, carriers: null },
  { name: 'Calcasieu', stress: null, avgChange: null, filings: null, carriers: null },
  { name: 'Ouachita', stress: null, avgChange: null, filings: null, carriers: null },
];

export default function Parishes() {
  const [viewMode, setViewMode] = useState<'map' | 'table'>('map');
  const dataAvailable = false; // Toggle when data arrives

  return (
    <div className="px-6 py-12">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <h1 className="text-4xl font-semibold mb-4">Parish Heat Map</h1>
          <p className="text-[#2d2926]/60 text-lg max-w-2xl">
            Insurance market stress by Louisiana parish. See where rates are rising 
            fastest and which areas are under the most pressure.
          </p>
        </div>

        {/* Coming Soon Notice */}
        {!dataAvailable && (
          <div className="bg-gradient-to-r from-[#faf5ef] to-[#f5f1eb] rounded-3xl p-8 mb-10 border border-[#e8e3dc]">
            <div className="flex items-start gap-6">
              <div className="text-6xl">🗺️</div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h3 className="text-2xl font-semibold">Parish Data Coming Soon</h3>
                  <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#c4a77d]/20 text-[#9a6b3a]">
                    In Progress
                  </span>
                </div>
                <p className="text-[#2d2926]/70 leading-relaxed mb-4">
                  Territory-level rate impact data requires parsing carrier filing exhibits — 
                  the tables buried deep in actuarial documents that show how rates vary by location. 
                  We're building the extraction pipeline now.
                </p>
                <div className="bg-white rounded-2xl p-6 border border-[#e8e3dc]">
                  <h4 className="font-semibold mb-3">What you'll see here:</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#e67e5a]/20 flex items-center justify-center text-sm">📊</span>
                      <div>
                        <div className="font-medium text-sm">Stress Index</div>
                        <div className="text-xs text-[#2d2926]/50">Combined metric of rate changes, filing volume, and carrier activity</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#3d6b59]/20 flex items-center justify-center text-sm">🎯</span>
                      <div>
                        <div className="font-medium text-sm">Parish Rankings</div>
                        <div className="text-xs text-[#2d2926]/50">Compare market conditions across all 64 Louisiana parishes</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#c4a77d]/20 flex items-center justify-center text-sm">📈</span>
                      <div>
                        <div className="font-medium text-sm">Territory Factors</div>
                        <div className="text-xs text-[#2d2926]/50">See how carriers price risk differently by location</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#7a5a8a]/20 flex items-center justify-center text-sm">🔔</span>
                      <div>
                        <div className="font-medium text-sm">Parish Alerts</div>
                        <div className="text-xs text-[#2d2926]/50">Get notified when your parish sees unusual activity</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Stats Cards (placeholder) */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl p-6 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#2d2926]">
              {dataAvailable ? 'Orleans' : '—'}
            </div>
            <div className="text-sm text-[#2d2926]/50">Highest stress parish</div>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#e67e5a]">
              {dataAvailable ? '+12.3%' : '—'}
            </div>
            <div className="text-sm text-[#2d2926]/50">Highest avg increase</div>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#3d6b59]">
              {dataAvailable ? '64' : '0'}
            </div>
            <div className="text-sm text-[#2d2926]/50">Parishes tracked</div>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#c4a77d]">
              {dataAvailable ? '23' : '—'}
            </div>
            <div className="text-sm text-[#2d2926]/50">Carriers with territory data</div>
          </div>
        </div>

        {/* View Toggle */}
        <div className="flex items-center justify-between mb-6">
          <div className="inline-flex rounded-xl border border-[#e8e3dc] overflow-hidden">
            <button
              onClick={() => setViewMode('map')}
              className={`px-6 py-3 text-sm font-medium transition-colors flex items-center gap-2 ${
                viewMode === 'map'
                  ? 'bg-[#3d6b59] text-white'
                  : 'bg-white text-[#2d2926]/60 hover:bg-[#f5f1eb]'
              }`}
            >
              <span>🗺️</span> Map View
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-6 py-3 text-sm font-medium transition-colors flex items-center gap-2 ${
                viewMode === 'table'
                  ? 'bg-[#3d6b59] text-white'
                  : 'bg-white text-[#2d2926]/60 hover:bg-[#f5f1eb]'
              }`}
            >
              <span>📋</span> Table View
            </button>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-4 text-sm">
            <span className="text-[#2d2926]/50">Stress Index:</span>
            <div className="flex items-center gap-1">
              <div className="w-6 h-4 rounded bg-[#3d6b59]" />
              <div className="w-6 h-4 rounded bg-[#8db58a]" />
              <div className="w-6 h-4 rounded bg-[#c4a77d]" />
              <div className="w-6 h-4 rounded bg-[#e67e5a]" />
              <div className="w-6 h-4 rounded bg-[#c45a3b]" />
            </div>
            <span className="text-[#2d2926]/40">Low → High</span>
          </div>
        </div>

        {/* Main Content Area */}
        {viewMode === 'map' ? (
          /* Map View */
          <div className="bg-white rounded-3xl border border-[#e8e3dc] overflow-hidden">
            <div className="h-[500px] bg-[#f5f1eb] flex flex-col items-center justify-center">
              {dataAvailable ? (
                /* Real map will go here - Mapbox choropleth */
                <div className="text-center">
                  <p className="text-[#2d2926]/50">Map component loading...</p>
                </div>
              ) : (
                /* Placeholder */
                <div className="text-center px-8">
                  <div className="text-8xl mb-6 opacity-30">🗺️</div>
                  <h3 className="text-xl font-semibold text-[#2d2926]/40 mb-2">
                    Interactive Map Coming Soon
                  </h3>
                  <p className="text-[#2d2926]/30 max-w-md">
                    Once we've parsed territory factors from carrier filings, you'll see 
                    a choropleth map of Louisiana showing insurance market stress by parish.
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Table View */
          <div className="bg-white rounded-3xl border border-[#e8e3dc] overflow-hidden">
            <table className="w-full">
              <thead className="bg-[#f5f1eb]">
                <tr>
                  <th className="text-left px-8 py-4 text-sm font-medium text-[#2d2926]/60">Parish</th>
                  <th className="text-right px-8 py-4 text-sm font-medium text-[#2d2926]/60">Stress Index</th>
                  <th className="text-right px-8 py-4 text-sm font-medium text-[#2d2926]/60">Avg Change (12mo)</th>
                  <th className="text-right px-8 py-4 text-sm font-medium text-[#2d2926]/60">Filings</th>
                  <th className="text-right px-8 py-4 text-sm font-medium text-[#2d2926]/60">Carriers</th>
                </tr>
              </thead>
              <tbody>
                {sampleParishes.map((parish, i) => (
                  <tr key={parish.name} className="border-t border-[#e8e3dc]">
                    <td className="px-8 py-5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#f5f1eb] flex items-center justify-center text-xs font-medium text-[#2d2926]/40">
                          {i + 1}
                        </div>
                        <span className="font-medium">{parish.name}</span>
                      </div>
                    </td>
                    <td className="text-right px-8 py-5">
                      {dataAvailable ? (
                        <span className="px-3 py-1 rounded-full text-sm font-medium bg-[#e67e5a]/10 text-[#e67e5a]">
                          {parish.stress}
                        </span>
                      ) : (
                        <span className="text-[#2d2926]/30">—</span>
                      )}
                    </td>
                    <td className="text-right px-8 py-5">
                      {dataAvailable && parish.avgChange !== null ? (
                        <span className="font-medium text-[#e67e5a]">+{parish.avgChange}%</span>
                      ) : (
                        <span className="text-[#2d2926]/30">—</span>
                      )}
                    </td>
                    <td className="text-right px-8 py-5 text-[#2d2926]/60">
                      {dataAvailable ? parish.filings : '—'}
                    </td>
                    <td className="text-right px-8 py-5 text-[#2d2926]/60">
                      {dataAvailable ? parish.carriers : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Empty state for table */}
            {!dataAvailable && (
              <div className="px-8 py-12 text-center border-t border-[#e8e3dc]">
                <p className="text-[#2d2926]/40">
                  Parish-level metrics will appear here once territory data is available.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Methodology Note */}
        <div className="mt-10 bg-white rounded-3xl border border-[#e8e3dc] p-8">
          <h3 className="text-xl font-semibold mb-4">How We Calculate Parish Stress</h3>
          <div className="grid grid-cols-3 gap-8">
            <div>
              <div className="w-10 h-10 rounded-full bg-[#e67e5a]/10 flex items-center justify-center mb-3">
                <span className="text-xl">📈</span>
              </div>
              <h4 className="font-medium mb-2">Rate Change Impact</h4>
              <p className="text-sm text-[#2d2926]/60">
                Average approved rate changes weighted by the number of policyholders affected 
                in each parish.
              </p>
            </div>
            <div>
              <div className="w-10 h-10 rounded-full bg-[#c4a77d]/10 flex items-center justify-center mb-3">
                <span className="text-xl">📊</span>
              </div>
              <h4 className="font-medium mb-2">Filing Frequency</h4>
              <p className="text-sm text-[#2d2926]/60">
                How often carriers are filing changes that affect the parish — more filings 
                can signal market instability.
              </p>
            </div>
            <div>
              <div className="w-10 h-10 rounded-full bg-[#3d6b59]/10 flex items-center justify-center mb-3">
                <span className="text-xl">🏢</span>
              </div>
              <h4 className="font-medium mb-2">Carrier Activity</h4>
              <p className="text-sm text-[#2d2926]/60">
                Number of carriers actively changing rates in the parish — broad activity 
                suggests market-wide pressure.
              </p>
            </div>
          </div>
          <div className="mt-6 pt-6 border-t border-[#e8e3dc]">
            <p className="text-sm text-[#2d2926]/50">
              <strong>Stress Index Formula:</strong> Weighted combination of average rate change × 
              filing frequency × carrier count, normalized to a 0-100 scale for easy comparison.
            </p>
          </div>
        </div>

        {/* CTA */}
        <div className="mt-10 bg-[#3d6b59] rounded-3xl p-8 text-white text-center">
          <h3 className="text-2xl font-semibold mb-3">Want to know when your parish data is ready?</h3>
          <p className="text-white/70 mb-6 max-w-lg mx-auto">
            We're actively working on territory data extraction. Leave your email and we'll 
            notify you when parish-level insights are available.
          </p>
          <div className="flex justify-center gap-3">
            <input
              type="email"
              placeholder="your@email.com"
              className="px-6 py-3 rounded-full bg-white/10 border border-white/20 text-white placeholder-white/50 focus:outline-none focus:border-white/50 w-64"
            />
            <button className="px-8 py-3 bg-white text-[#3d6b59] rounded-full font-medium hover:bg-[#f5f1eb] transition-colors">
              Notify Me
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
