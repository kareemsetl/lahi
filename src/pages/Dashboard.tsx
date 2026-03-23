/**
 * Dashboard Page - Main landing page
 * Now powered by real data from the API
 */

import { Link } from 'react-router-dom';
import { useMarketSummary, useTopCarriers } from '../api/hooks';
import { formatPercent } from '../api/client';
import RateTrendChart from '../components/RateTrendChart';
import LouisianaMapMini from '../components/LouisianaMapMini';

export default function Dashboard() {
  const { data: marketSummary, isLoading: loadingMarket } = useMarketSummary();
  const { data: topCarriers, isLoading: loadingCarriers } = useTopCarriers(5);

  // Derive stats from market summary
  const avgIncrease = marketSummary?.avgChange12moPct 
    ? `${parseFloat(marketSummary.avgChange12moPct).toFixed(1)}%`
    : '—';
  const totalCarriers = marketSummary?.totalCarriers?.toString() || '—';
  const totalFilings = marketSummary?.totalFilings?.toLocaleString() || '—';

  return (
    <>
      {/* Hero */}
      <section className="pt-20 pb-24 px-6 relative overflow-hidden">
        {/* Content - Foreground */}
        <div className="max-w-6xl mx-auto relative z-10 pointer-events-none">
          {/* Background Map - Large, tucked under text */}
          <div className="absolute right-0 top-1/2 -translate-y-1/2 -translate-x-[15%] lg:-translate-x-[10%] pointer-events-auto opacity-40 lg:opacity-50">
            <LouisianaMapMini width={700} height={560} />
          </div>
          <div className="max-w-2xl pointer-events-auto">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#3d6b59]/10 rounded-full text-sm text-[#3d6b59] mb-8 backdrop-blur-sm">
              <span className="w-2 h-2 rounded-full bg-[#3d6b59]" />
              Helping Louisiana homeowners understand their rates
            </div>
            
            <h1 className="text-5xl lg:text-6xl font-semibold leading-tight mb-6">
              Finally, insurance data 
              <span className="text-[#c4a77d]"> that makes sense</span>
            </h1>
            
            <p className="text-xl text-[#2d2926]/60 leading-relaxed mb-10 max-w-xl">
              We track every rate filing in Louisiana so you don't have to. 
              See the real cumulative impact on your premiums — explained simply.
            </p>

            <div className="flex items-center gap-4">
              <Link 
                to="/trends"
                className="px-8 py-4 bg-[#3d6b59] text-white rounded-full font-medium hover:bg-[#2d5445] transition-colors shadow-lg shadow-[#3d6b59]/20"
              >
                Explore the data
              </Link>
              <Link 
                to="/about"
                className="px-8 py-4 border-2 border-[#e8e3dc] rounded-full font-medium hover:border-[#c4a77d] transition-colors bg-[#faf8f5]/80 backdrop-blur-sm"
              >
                How we calculate
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Stats cards */}
      <section className="py-16 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-3 gap-6">
            <div className="bg-white rounded-3xl p-8 shadow-sm border border-[#e8e3dc]">
              <div className="inline-block px-3 py-1 bg-[#e67e5a] text-white rounded-full text-xs font-medium mb-4">
                Average 12-month change
              </div>
              <div className="text-4xl font-bold mb-1">
                {loadingMarket ? (
                  <span className="animate-pulse bg-[#f5f1eb] rounded h-10 w-24 inline-block" />
                ) : (
                  `+${avgIncrease}`
                )}
              </div>
              <div className="text-[#2d2926]/50">Approved rate changes</div>
            </div>
            
            <div className="bg-white rounded-3xl p-8 shadow-sm border border-[#e8e3dc]">
              <div className="inline-block px-3 py-1 bg-[#c4a77d] text-white rounded-full text-xs font-medium mb-4">
                Tracked in Louisiana
              </div>
              <div className="text-4xl font-bold mb-1">
                {loadingMarket ? (
                  <span className="animate-pulse bg-[#f5f1eb] rounded h-10 w-20 inline-block" />
                ) : (
                  totalCarriers
                )}
              </div>
              <div className="text-[#2d2926]/50">Insurance companies</div>
            </div>
            
            <div className="bg-white rounded-3xl p-8 shadow-sm border border-[#e8e3dc]">
              <div className="inline-block px-3 py-1 bg-[#3d6b59] text-white rounded-full text-xs font-medium mb-4">
                Analyzed and explained
              </div>
              <div className="text-4xl font-bold mb-1">
                {loadingMarket ? (
                  <span className="animate-pulse bg-[#f5f1eb] rounded h-10 w-24 inline-block" />
                ) : (
                  totalFilings
                )}
              </div>
              <div className="text-[#2d2926]/50">Rate filings</div>
            </div>
          </div>
        </div>
      </section>

      {/* Chart Preview */}
      <section className="py-16 px-6">
        <div className="max-w-6xl mx-auto">
          <RateTrendChart showControls={false} title="Rate Changes at a Glance" />
          <div className="text-center mt-6">
            <Link 
              to="/trends"
              className="text-[#3d6b59] font-medium hover:underline"
            >
              View full analysis →
            </Link>
          </div>
        </div>
      </section>

      {/* Why it matters */}
      <section className="py-24 px-6 bg-[#f5f1eb]">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-semibold mb-4">
              Here's the thing about rate increases...
            </h2>
            <p className="text-[#2d2926]/60 text-lg max-w-2xl mx-auto">
              Most people just see individual percentages. But rates compound. 
              Let us show you what that actually means.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8">
            <div className="bg-white rounded-3xl p-10 border border-[#e8e3dc]">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
                  <span className="text-2xl">❌</span>
                </div>
                <h3 className="text-xl font-semibold">What most people think</h3>
              </div>
              <div className="space-y-4 text-[#2d2926]/70">
                <p>"My rate went up 10% last year, then 15% this year."</p>
                <p>"So that's 25% total, right?"</p>
                <div className="pt-4 border-t border-[#e8e3dc]">
                  <span className="text-3xl font-bold text-red-500">+25%</span>
                  <span className="text-sm text-red-400 ml-2">(incorrect)</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-10 border-2 border-[#3d6b59]">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                  <span className="text-2xl">✓</span>
                </div>
                <h3 className="text-xl font-semibold">What actually happens</h3>
              </div>
              <div className="space-y-4 text-[#2d2926]/70">
                <p>That 15% applies to your already-increased premium.</p>
                <p>So it's really: $100 → $110 → $126.50</p>
                <div className="pt-4 border-t border-[#e8e3dc]">
                  <span className="text-3xl font-bold text-[#3d6b59]">+26.5%</span>
                  <span className="text-sm text-[#3d6b59] ml-2">(the real impact)</span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-center text-[#2d2926]/50 mt-8 text-sm">
            That extra 1.5% might not seem like much, but across years of increases, it adds up significantly.
          </p>
        </div>
      </section>

      {/* Top carriers preview */}
      <section className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex justify-between items-end mb-12">
            <div>
              <h2 className="text-3xl font-semibold mb-2">Which companies raised rates the most?</h2>
              <p className="text-[#2d2926]/50">Cumulative increases since 2020 for homeowners insurance</p>
            </div>
            <Link to="/carriers" className="text-[#3d6b59] font-medium hover:underline">
              See all carriers →
            </Link>
          </div>

          <div className="space-y-4">
            {loadingCarriers ? (
              // Loading skeleton
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="bg-white rounded-2xl p-6 border border-[#e8e3dc] flex items-center justify-between animate-pulse">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-[#f5f1eb]" />
                    <div>
                      <div className="h-5 w-48 bg-[#f5f1eb] rounded mb-2" />
                      <div className="h-4 w-24 bg-[#f5f1eb] rounded" />
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="h-8 w-24 bg-[#f5f1eb] rounded" />
                  </div>
                </div>
              ))
            ) : (
              topCarriers?.map((carrier, i) => (
                <Link
                  key={carrier.carrierId}
                  to={`/carriers/${carrier.carrierId}`}
                  className="bg-white rounded-2xl p-6 border border-[#e8e3dc] flex items-center justify-between hover:shadow-md transition-shadow cursor-pointer block"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-[#f5f1eb] flex items-center justify-center text-sm font-medium text-[#2d2926]/40">
                      {i + 1}
                    </div>
                    <div>
                      <div className="font-medium">{carrier.companyName}</div>
                      <div className="text-sm text-[#2d2926]/40">
                        {carrier.filingCountTotal || 0} rate filings
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-[#e67e5a]">
                      {formatPercent(carrier.cumulativeSince2020Pct)}
                    </div>
                    <div className="text-xs text-[#2d2926]/40">cumulative</div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-6 bg-[#3d6b59] text-white">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl font-semibold mb-4">
            Ready to see your carrier's track record?
          </h2>
          <p className="text-white/70 text-lg mb-10 max-w-2xl mx-auto">
            Free access during our beta period. No credit card required.
          </p>
          <Link 
            to="/carriers"
            className="inline-block px-12 py-5 bg-white text-[#3d6b59] rounded-full font-medium text-lg hover:bg-[#f5f1eb] transition-colors"
          >
            Start exploring for free
          </Link>
        </div>
      </section>
    </>
  );
}
