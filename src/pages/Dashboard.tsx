/**
 * Dashboard Page - Main landing page
 * Now powered by real data from the API
 */

import { Link } from "react-router-dom";
import { useMarketSummary, useTopCarriers } from "../api/hooks";
import { formatPercent } from "../api/client";
import LouisianaMapMini from "../components/LouisianaMapMini";

export default function Dashboard() {
  const { data: marketSummary, isLoading: loadingMarket } = useMarketSummary();
  const { data: topCarriers, isLoading: loadingCarriers } = useTopCarriers(5);

  // Derive stats from market summary
  const avgIncrease = marketSummary?.avgChange12moPct
    ? formatPercent(marketSummary.avgChange12moPct)
    : "—";
  const totalCarriers = marketSummary?.totalCarriers?.toString() || "—";
  const totalFilings = marketSummary?.totalFilings?.toLocaleString() || "—";

  return (
    <>
      {/* Hero */}
      <section className="pt-20 pb-24 px-6 relative overflow-hidden">
        {/* Content - Foreground */}
        <div className="max-w-6xl mx-auto relative z-10 pointer-events-none">
          {/* Background Map - Large, right side */}
          <div className="absolute right-0 top-1/2 -translate-y-[40%] translate-x-[20%] pointer-events-auto opacity-40 lg:opacity-50">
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
              We track every rate filing in Louisiana so you don't have to. See
              the real cumulative impact on your premiums — explained simply.
            </p>

            <div className="flex items-center gap-4">
              <Link
                to="/filings"
                className="px-8 py-4 bg-[#3d6b59] text-white rounded-full font-medium hover:bg-[#2d5445] transition-colors shadow-lg shadow-[#3d6b59]/20"
              >
                Explore the Filings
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
                  <span className="blur-sm select-none">{avgIncrease}</span>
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
                  <span className="blur-sm select-none">{totalCarriers}</span>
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
                  <span className="blur-sm select-none">{totalFilings}</span>
                )}
              </div>
              <div className="text-[#2d2926]/50">
                Homeowners filings in analysis
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why it matters */}
      <section className="py-24 px-6 bg-[#f5f1eb]">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-semibold mb-4">
              What homeowners actually need from a filing
            </h2>
            <p className="text-[#2d2926]/60 text-lg max-w-2xl mx-auto">
              A filing only matters if it changes what you pay, what is covered,
              or whether your home still qualifies. That is the signal this site
              is built to surface fast.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8">
            <div className="bg-white rounded-3xl p-10 border border-[#e8e3dc]">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-full bg-[#f5f1eb] flex items-center justify-center">
                  <span className="text-2xl">🔎</span>
                </div>
                <h3 className="text-xl font-semibold">
                  The useful homeowner question
                </h3>
              </div>
              <div className="space-y-4 text-[#2d2926]/70">
                <p>
                  “Will this affect my next renewal, my deductible, or whether I
                  can keep this policy?”
                </p>
                <p>
                  That is usually more important than whether the filing
                  headline sounds big or small.
                </p>
                <div className="pt-4 border-t border-[#e8e3dc]">
                  <span className="text-2xl font-bold text-[#3d6b59]">
                    Price, coverage, eligibility
                  </span>
                  <span className="text-sm text-[#3d6b59]/70 ml-2">
                    (the three things to watch)
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-10 border-2 border-[#3d6b59]">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-full bg-[#3d6b59]/10 flex items-center justify-center">
                  <span className="text-2xl">🏠</span>
                </div>
                <h3 className="text-xl font-semibold">A different insight</h3>
              </div>
              <div className="space-y-4 text-[#2d2926]/70">
                <p>
                  A filing can look harmless on the surface but still raise your
                  out-of-pocket cost by increasing a wind deductible, limiting
                  roof coverage, or tightening underwriting.
                </p>
                <p>
                  That means a “flat” rate can still feel like a worse policy
                  when renewal time arrives.
                </p>
                <div className="pt-4 border-t border-[#e8e3dc]">
                  <span className="text-2xl font-bold text-[#3d6b59]">
                    Shadow increases matter
                  </span>
                  <span className="text-sm text-[#3d6b59] ml-2">
                    (not just rate changes)
                  </span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-center text-[#2d2926]/50 mt-8 text-sm">
            The goal is not just to show filings. It is to help homeowners spot
            the filings most likely to change their next renewal experience.
          </p>
        </div>
      </section>

      {/* Top carriers preview */}
      <section className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="mb-12 text-center">
            <div>
              <h2 className="text-3xl font-semibold mb-2">
                Which companies raised rates the most?
              </h2>
              <p className="text-[#2d2926]/50">
                Cumulative increases since 2020 for homeowners insurance
              </p>
            </div>
            <Link
              to="/carriers"
              className="mt-4 inline-block text-[#3d6b59] font-medium hover:underline"
            >
              See all carriers →
            </Link>
          </div>

          <div className="space-y-4">
            {loadingCarriers
              ? // Loading skeleton
                Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="bg-white rounded-2xl p-6 border border-[#e8e3dc] flex items-center justify-between animate-pulse"
                  >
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
              : topCarriers?.map((carrier, i) => (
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
                        <div className="font-medium blur-sm select-none">
                          {carrier.companyName}
                        </div>
                        <div className="text-sm text-[#2d2926]/40">
                          {carrier.filingCountTotal || 0} rate filings
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-[#e67e5a] blur-sm select-none">
                        {formatPercent(carrier.cumulativeSince2020Pct)}
                      </div>
                      <div className="text-xs text-[#2d2926]/40">
                        cumulative
                      </div>
                    </div>
                  </Link>
                ))}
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
