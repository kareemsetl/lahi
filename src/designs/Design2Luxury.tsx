/**
 * Design 2: Dark Luxury
 * 
 * Design Philosophy:
 * - Premium, sophisticated aesthetic for professional buyers
 * - Deep black background with gold/amber accents
 * - Elegant serif typography (Cormorant Garamond)
 * - Generous whitespace and refined details
 * - Subtle gradients and glass effects
 * - Feels like Bloomberg Terminal meets luxury brand
 */

export default function Design2Luxury() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-['DM_Sans']">
      {/* Nav */}
      <nav className="fixed top-14 left-0 right-0 z-40 border-b border-white/5">
        <div className="max-w-7xl mx-auto px-8 py-6 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-br from-amber-400 to-amber-600 rounded-sm" />
            <span className="text-xl tracking-wide">LAHI</span>
          </div>
          <div className="flex items-center gap-12 text-sm text-white/50">
            <a href="#" className="hover:text-amber-400 transition-colors">Intelligence</a>
            <a href="#" className="hover:text-amber-400 transition-colors">Methodology</a>
            <a href="#" className="hover:text-amber-400 transition-colors">Pricing</a>
            <button className="px-6 py-2 border border-amber-400/30 text-amber-400 hover:bg-amber-400/10 transition-colors">
              Sign In
            </button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-48 pb-32 relative overflow-hidden">
        {/* Gradient orbs */}
        <div className="absolute top-32 left-1/4 w-[600px] h-[600px] bg-amber-500/5 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] bg-amber-600/5 rounded-full blur-[100px]" />
        
        <div className="max-w-7xl mx-auto px-8 relative">
          <div className="max-w-4xl">
            <p className="text-amber-400 tracking-[0.3em] text-sm mb-6 uppercase">
              Louisiana Insurance Intelligence
            </p>
            <h1 className="font-['Cormorant_Garamond'] text-7xl lg:text-8xl font-light leading-[1.1] mb-8">
              The clarity your
              <br />
              <em className="text-amber-400">decisions</em> deserve
            </h1>
            <p className="text-xl text-white/60 max-w-2xl leading-relaxed mb-12">
              Institutional-grade rate filing analysis. Cumulative impact tracking. 
              Market intelligence that reveals what others miss.
            </p>
            <div className="flex items-center gap-6">
              <button className="px-10 py-4 bg-gradient-to-r from-amber-400 to-amber-500 text-black font-medium hover:from-amber-500 hover:to-amber-600 transition-all">
                Request Access
              </button>
              <button className="px-10 py-4 border border-white/20 text-white/80 hover:border-amber-400/50 hover:text-amber-400 transition-all">
                View Sample Report
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Stats bar */}
      <section className="border-y border-white/5 bg-white/[0.02]">
        <div className="max-w-7xl mx-auto px-8">
          <div className="grid grid-cols-4 divide-x divide-white/5">
            {[
              { label: 'Cumulative Since 2020', value: '+92.6%', sublabel: 'Avg Homeowners' },
              { label: 'Carriers Tracked', value: '255', sublabel: 'Active in Louisiana' },
              { label: 'Filings Analyzed', value: '5,465', sublabel: 'Since 2001' },
              { label: 'Data Freshness', value: '24hrs', sublabel: 'Update frequency' },
            ].map((stat, i) => (
              <div key={i} className="py-12 px-8">
                <p className="text-xs text-white/40 uppercase tracking-wider mb-2">{stat.label}</p>
                <p className="font-['Cormorant_Garamond'] text-5xl font-light text-amber-400 mb-1">
                  {stat.value}
                </p>
                <p className="text-sm text-white/30">{stat.sublabel}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Value props */}
      <section className="py-32">
        <div className="max-w-7xl mx-auto px-8">
          <div className="text-center mb-20">
            <p className="text-amber-400 tracking-[0.2em] text-sm mb-4 uppercase">Methodology</p>
            <h2 className="font-['Cormorant_Garamond'] text-5xl font-light">
              Precision that matters
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-px bg-white/5">
            {[
              {
                title: 'Cumulative Stacking',
                description: 'Our proprietary compounding formula reveals true premium burden that simple addition misses.',
                formula: '∏(1 + rᵢ) − 1',
              },
              {
                title: 'Product Segmentation',
                description: 'Homeowners, dwelling, mobile — analyzed separately for accurate carrier comparison.',
                formula: 'HO-3 / HO-4 / HO-6',
              },
              {
                title: 'Historical Continuity',
                description: 'Complete filing history from 2001 enables trajectory analysis and pattern recognition.',
                formula: '20+ years data',
              },
            ].map((item, i) => (
              <div key={i} className="bg-[#0a0a0a] p-12">
                <div className="text-amber-400/30 font-mono text-xs mb-6">0{i + 1}</div>
                <h3 className="font-['Cormorant_Garamond'] text-3xl font-light mb-4">
                  {item.title}
                </h3>
                <p className="text-white/50 leading-relaxed mb-8">
                  {item.description}
                </p>
                <div className="px-4 py-3 bg-white/5 border border-white/10 text-center font-mono text-amber-400/80">
                  {item.formula}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured insight */}
      <section className="py-32 bg-gradient-to-b from-transparent via-amber-950/5 to-transparent">
        <div className="max-w-7xl mx-auto px-8">
          <div className="grid grid-cols-2 gap-20 items-center">
            <div>
              <p className="text-amber-400 tracking-[0.2em] text-sm mb-4 uppercase">Featured Insight</p>
              <h2 className="font-['Cormorant_Garamond'] text-5xl font-light mb-6">
                Top carrier cumulative impact
              </h2>
              <p className="text-white/50 leading-relaxed mb-8">
                Our analysis reveals which carriers have driven the largest premium increases 
                since 2020, with full methodology transparency.
              </p>
              <a href="#" className="text-amber-400 inline-flex items-center gap-2 hover:gap-4 transition-all">
                View full carrier rankings
                <span>→</span>
              </a>
            </div>

            <div className="bg-white/[0.02] border border-white/5 p-8">
              <div className="space-y-4">
                {[
                  { rank: 1, name: 'Progressive Property Insurance', pct: 93.85 },
                  { rank: 2, name: 'Allied Trust Insurance Company', pct: 93.70 },
                  { rank: 3, name: 'Louisiana Farm Bureau Insurance', pct: 92.60 },
                  { rank: 4, name: 'Southern Farm Bureau Casualty', pct: 92.60 },
                  { rank: 5, name: 'Citizens Louisiana Insurance', pct: 87.43 },
                ].map((carrier) => (
                  <div key={carrier.rank} className="flex items-center justify-between py-4 border-b border-white/5 last:border-0">
                    <div className="flex items-center gap-4">
                      <span className="w-8 h-8 flex items-center justify-center text-amber-400/50 text-sm border border-white/10">
                        {carrier.rank}
                      </span>
                      <span className="text-white/80">{carrier.name}</span>
                    </div>
                    <span className="font-['Cormorant_Garamond'] text-2xl text-amber-400">
                      +{carrier.pct.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Client types */}
      <section className="py-32">
        <div className="max-w-7xl mx-auto px-8">
          <div className="text-center mb-20">
            <h2 className="font-['Cormorant_Garamond'] text-5xl font-light">
              Intelligence for those who need it most
            </h2>
          </div>

          <div className="grid grid-cols-4 gap-8">
            {[
              { icon: '◈', title: 'Insurance Professionals', desc: 'Competitive intelligence for underwriting and strategy' },
              { icon: '◇', title: 'Legal Teams', desc: 'Historical filing data for litigation support' },
              { icon: '○', title: 'Policy Analysts', desc: 'Evidence-based research for regulatory insight' },
              { icon: '□', title: 'Media & Research', desc: 'Verified data and clear methodology' },
            ].map((client, i) => (
              <div key={i} className="text-center p-8 border border-white/5 hover:border-amber-400/20 transition-colors">
                <div className="text-4xl text-amber-400/50 mb-6">{client.icon}</div>
                <h3 className="text-lg mb-3">{client.title}</h3>
                <p className="text-sm text-white/40">{client.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-32 border-t border-white/5">
        <div className="max-w-3xl mx-auto px-8 text-center">
          <h2 className="font-['Cormorant_Garamond'] text-6xl font-light mb-6">
            Elevate your insight
          </h2>
          <p className="text-white/50 text-lg mb-12 max-w-xl mx-auto">
            Join the professionals who rely on LAHI for Louisiana homeowners insurance intelligence.
          </p>
          <button className="px-16 py-5 bg-gradient-to-r from-amber-400 to-amber-500 text-black font-medium text-lg hover:from-amber-500 hover:to-amber-600 transition-all">
            Request Beta Access
          </button>
          <p className="mt-6 text-sm text-white/30">
            Currently accepting qualified applicants
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-16">
        <div className="max-w-7xl mx-auto px-8">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 bg-gradient-to-br from-amber-400 to-amber-600 rounded-sm" />
              <span className="text-lg tracking-wide">LAHI</span>
            </div>
            <div className="flex gap-12 text-sm text-white/30">
              <a href="#" className="hover:text-amber-400 transition-colors">Methodology</a>
              <a href="#" className="hover:text-amber-400 transition-colors">Data Sources</a>
              <a href="#" className="hover:text-amber-400 transition-colors">Privacy</a>
              <a href="#" className="hover:text-amber-400 transition-colors">Terms</a>
            </div>
            <p className="text-sm text-white/30">© 2024 LAHI</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
