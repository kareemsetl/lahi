/**
 * Design 4: Warm & Approachable
 * 
 * Design Philosophy:
 * - Consumer-friendly, not intimidating
 * - Light background with warm accent colors (terracotta, sage, cream)
 * - Friendly, rounded shapes and soft shadows
 * - Feels like help, not another corporate dashboard
 * - Story-driven, empathetic copy
 * - Could be trusted by your neighbor
 */

export default function Design4Warm() {
  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#2d2926] font-['DM_Sans']">
      {/* Nav */}
      <nav className="fixed top-14 left-0 right-0 z-40 bg-[#faf8f5]/90 backdrop-blur-sm border-b border-[#e8e3dc]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#c4a77d] to-[#8b7355] flex items-center justify-center text-white text-sm font-bold">
              LA
            </div>
            <span className="text-xl font-semibold">LAHI</span>
          </div>
          <div className="flex items-center gap-8">
            <a href="#" className="text-sm text-[#2d2926]/60 hover:text-[#2d2926] transition-colors">How it works</a>
            <a href="#" className="text-sm text-[#2d2926]/60 hover:text-[#2d2926] transition-colors">About us</a>
            <button className="px-5 py-2 bg-[#3d6b59] text-white rounded-full text-sm hover:bg-[#2d5445] transition-colors">
              Get started
            </button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-40 pb-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#3d6b59]/10 rounded-full text-sm text-[#3d6b59] mb-8">
              <span className="w-2 h-2 rounded-full bg-[#3d6b59]" />
              Helping Louisiana homeowners understand their rates
            </div>
            
            <h1 className="text-5xl lg:text-6xl font-semibold leading-tight mb-6">
              Finally, insurance data 
              <span className="text-[#c4a77d]"> that makes sense</span>
            </h1>
            
            <p className="text-xl text-[#2d2926]/60 leading-relaxed mb-10 max-w-2xl">
              We track every rate filing in Louisiana so you don't have to. 
              See the real cumulative impact on your premiums — explained simply.
            </p>

            <div className="flex items-center gap-4">
              <button className="px-8 py-4 bg-[#3d6b59] text-white rounded-full font-medium hover:bg-[#2d5445] transition-colors shadow-lg shadow-[#3d6b59]/20">
                Explore the data
              </button>
              <button className="px-8 py-4 border-2 border-[#e8e3dc] rounded-full font-medium hover:border-[#c4a77d] transition-colors">
                How we calculate
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Stats cards */}
      <section className="py-16 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-3 gap-6">
            {[
              { value: '92.6%', label: 'Average increase', sublabel: 'Since 2020 for homeowners', color: 'bg-[#e67e5a]' },
              { value: '255', label: 'Insurance companies', sublabel: 'Tracked in Louisiana', color: 'bg-[#c4a77d]' },
              { value: '5,465', label: 'Rate filings', sublabel: 'Analyzed and explained', color: 'bg-[#3d6b59]' },
            ].map((stat, i) => (
              <div key={i} className="bg-white rounded-3xl p-8 shadow-sm border border-[#e8e3dc]">
                <div className={`inline-block px-3 py-1 ${stat.color} text-white rounded-full text-xs font-medium mb-4`}>
                  {stat.sublabel}
                </div>
                <div className="text-4xl font-bold mb-1">{stat.value}</div>
                <div className="text-[#2d2926]/50">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why it matters - conversational */}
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

      {/* Top carriers - friendly format */}
      <section className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex justify-between items-end mb-12">
            <div>
              <h2 className="text-3xl font-semibold mb-2">Which companies raised rates the most?</h2>
              <p className="text-[#2d2926]/50">Cumulative increases since 2020 for homeowners insurance</p>
            </div>
            <a href="#" className="text-[#3d6b59] font-medium hover:underline">See all carriers →</a>
          </div>

          <div className="space-y-4">
            {[
              { name: 'Progressive Property Insurance', pct: 93.85, filings: 16 },
              { name: 'Allied Trust Insurance', pct: 93.70, filings: 13 },
              { name: 'Louisiana Farm Bureau', pct: 92.60, filings: 13 },
              { name: 'Southern Farm Bureau', pct: 92.60, filings: 13 },
              { name: 'Citizens Louisiana', pct: 87.43, filings: 11 },
            ].map((carrier, i) => (
              <div key={i} className="bg-white rounded-2xl p-6 border border-[#e8e3dc] flex items-center justify-between hover:shadow-md transition-shadow">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-[#f5f1eb] flex items-center justify-center text-sm font-medium text-[#2d2926]/40">
                    {i + 1}
                  </div>
                  <div>
                    <div className="font-medium">{carrier.name}</div>
                    <div className="text-sm text-[#2d2926]/40">{carrier.filings} rate filings</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-[#e67e5a]">+{carrier.pct}%</div>
                  <div className="text-xs text-[#2d2926]/40">cumulative</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonial / trust */}
      <section className="py-24 px-6 bg-[#3d6b59] text-white">
        <div className="max-w-4xl mx-auto text-center">
          <div className="text-6xl mb-6">"</div>
          <p className="text-2xl leading-relaxed mb-8">
            I had no idea my rates had gone up this much until I saw the cumulative view. 
            Now I can actually compare carriers and make an informed decision.
          </p>
          <div className="flex items-center justify-center gap-4">
            <div className="w-12 h-12 rounded-full bg-white/20" />
            <div className="text-left">
              <div className="font-medium">Louisiana Homeowner</div>
              <div className="text-white/60 text-sm">New Orleans, LA</div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl font-semibold mb-4">
            Ready to see your carrier's track record?
          </h2>
          <p className="text-[#2d2926]/60 text-lg mb-10 max-w-2xl mx-auto">
            Free access during our beta period. No credit card required.
          </p>
          <button className="px-12 py-5 bg-[#3d6b59] text-white rounded-full font-medium text-lg hover:bg-[#2d5445] transition-colors shadow-lg shadow-[#3d6b59]/20">
            Start exploring for free
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#e8e3dc] py-12 px-6">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#c4a77d] to-[#8b7355] flex items-center justify-center text-white text-xs font-bold">
              LA
            </div>
            <span className="font-semibold">LAHI</span>
          </div>
          <div className="flex gap-8 text-sm text-[#2d2926]/50">
            <a href="#" className="hover:text-[#2d2926]">How it works</a>
            <a href="#" className="hover:text-[#2d2926]">Methodology</a>
            <a href="#" className="hover:text-[#2d2926]">Data sources</a>
            <a href="#" className="hover:text-[#2d2926]">Contact</a>
          </div>
          <p className="text-sm text-[#2d2926]/40">© 2024 LAHI</p>
        </div>
      </footer>
    </div>
  )
}
