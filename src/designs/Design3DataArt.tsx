/**
 * Design 3: Data as Art
 * 
 * Design Philosophy:
 * - Data visualization IS the design
 * - Large, beautiful numbers as visual elements
 * - Animated/dynamic feeling even in static design
 * - Dark background with vibrant data colors
 * - Inspired by "Information is Beautiful" / data journalism visuals
 * - Numbers tell the story visually
 */

export default function Design3DataArt() {
  return (
    <div className="min-h-screen bg-[#0f0f14] text-white font-['JetBrains_Mono']">
      {/* Nav - minimal */}
      <nav className="fixed top-14 left-0 right-0 z-40 px-8 py-6">
        <div className="flex justify-between items-center">
          <span className="text-sm tracking-widest">LAHI_</span>
          <div className="flex gap-8 text-xs text-white/40">
            <a href="#" className="hover:text-white transition-colors">[DATA]</a>
            <a href="#" className="hover:text-white transition-colors">[METHOD]</a>
            <a href="#" className="hover:text-white transition-colors">[ACCESS]</a>
          </div>
        </div>
      </nav>

      {/* Hero - Giant data visualization */}
      <section className="min-h-screen flex items-center justify-center relative overflow-hidden">
        {/* Animated grid background */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute inset-0" style={{
            backgroundImage: `
              linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)
            `,
            backgroundSize: '60px 60px'
          }} />
        </div>

        {/* Main data visual */}
        <div className="relative text-center">
          {/* Floating data points around the main number */}
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 text-xs text-white/20">
            <div className="animate-pulse">255 carriers tracked</div>
          </div>
          <div className="absolute -bottom-24 left-1/2 -translate-x-1/2 text-xs text-white/20">
            <div className="animate-pulse">5,465 filings analyzed</div>
          </div>
          
          {/* Giant percentage */}
          <div className="relative">
            <span className="text-[25vw] font-bold leading-none bg-gradient-to-b from-rose-400 via-orange-400 to-amber-300 bg-clip-text text-transparent">
              92.6
            </span>
            <span className="absolute -right-16 top-8 text-6xl text-white/30">%</span>
          </div>
          
          <p className="text-white/50 text-sm tracking-widest mt-8 uppercase">
            Average cumulative rate increase since 2020
          </p>
          
          {/* Formula */}
          <div className="mt-16 inline-block px-6 py-3 border border-white/10 text-white/40 text-xs">
            calculated using ∏(1 + rᵢ) − 1 compounding formula
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-12 left-1/2 -translate-x-1/2 text-xs text-white/30 animate-bounce">
          scroll to explore
        </div>
      </section>

      {/* Data breakdown - visual bars */}
      <section className="py-32 px-8">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-xs tracking-widest text-white/40 mb-16 uppercase">
            Top carriers by cumulative impact_
          </h2>

          <div className="space-y-6">
            {[
              { name: 'Progressive Property', pct: 93.85, color: 'from-rose-500 to-rose-400' },
              { name: 'Allied Trust', pct: 93.70, color: 'from-orange-500 to-orange-400' },
              { name: 'LA Farm Bureau', pct: 92.60, color: 'from-amber-500 to-amber-400' },
              { name: 'Southern Farm Bureau', pct: 92.60, color: 'from-yellow-500 to-yellow-400' },
              { name: 'Citizens Louisiana', pct: 87.43, color: 'from-lime-500 to-lime-400' },
              { name: 'State Farm', pct: 78.21, color: 'from-green-500 to-green-400' },
              { name: 'Allstate', pct: 71.55, color: 'from-teal-500 to-teal-400' },
              { name: 'USAA', pct: 65.89, color: 'from-cyan-500 to-cyan-400' },
            ].map((carrier, i) => (
              <div key={i} className="group">
                <div className="flex items-center gap-8">
                  <span className="w-32 text-xs text-white/30 text-right truncate">
                    {carrier.name}
                  </span>
                  <div className="flex-1 h-12 bg-white/5 relative overflow-hidden">
                    <div 
                      className={`absolute inset-y-0 left-0 bg-gradient-to-r ${carrier.color} transition-all duration-1000`}
                      style={{ width: `${carrier.pct}%` }}
                    />
                    <div className="absolute inset-0 flex items-center px-4">
                      <span className="text-2xl font-bold text-white/90 drop-shadow-lg">
                        +{carrier.pct}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-16 pt-8 border-t border-white/5 flex justify-between text-xs text-white/30">
            <span>0%</span>
            <span>25%</span>
            <span>50%</span>
            <span>75%</span>
            <span>100%</span>
          </div>
        </div>
      </section>

      {/* Product line breakdown - visual */}
      <section className="py-32 px-8 bg-white/[0.02]">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-xs tracking-widest text-white/40 mb-16 uppercase">
            Filings by product line_
          </h2>

          <div className="grid grid-cols-7 gap-2 h-64">
            {[
              { name: 'Homeowners', count: 3196, color: 'bg-rose-500' },
              { name: 'Other', count: 1260, color: 'bg-orange-500' },
              { name: 'Mobile', count: 355, color: 'bg-amber-500' },
              { name: 'Renters', count: 350, color: 'bg-yellow-500' },
              { name: 'Condo', count: 166, color: 'bg-lime-500' },
              { name: 'Dwelling', count: 122, color: 'bg-green-500' },
              { name: 'Home Choice', count: 16, color: 'bg-teal-500' },
            ].map((product, i) => {
              const maxCount = 3196
              const height = (product.count / maxCount) * 100
              return (
                <div key={i} className="flex flex-col justify-end items-center group">
                  <div 
                    className={`w-full ${product.color} opacity-80 hover:opacity-100 transition-opacity relative`}
                    style={{ height: `${height}%` }}
                  >
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-lg font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                      {product.count.toLocaleString()}
                    </div>
                  </div>
                  <span className="mt-4 text-[10px] text-white/30 -rotate-45 origin-left whitespace-nowrap">
                    {product.name}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* The math - visual explanation */}
      <section className="py-32 px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-xs tracking-widest text-white/40 mb-8 uppercase">
            Why our math matters_
          </h2>

          <div className="grid grid-cols-2 gap-16 my-16">
            <div className="text-left">
              <div className="text-xs text-white/30 mb-2">WRONG (Simple Addition)</div>
              <div className="text-6xl font-bold text-white/20">+25%</div>
              <div className="text-xs text-white/20 mt-4 font-mono">
                10% + 15% = 25%
              </div>
            </div>
            <div className="text-left">
              <div className="text-xs text-rose-400/60 mb-2">CORRECT (Compounding)</div>
              <div className="text-6xl font-bold bg-gradient-to-r from-rose-400 to-amber-400 bg-clip-text text-transparent">
                +26.5%
              </div>
              <div className="text-xs text-white/40 mt-4 font-mono">
                1.10 × 1.15 = 1.265
              </div>
            </div>
          </div>

          <p className="text-white/40 text-sm max-w-xl mx-auto">
            That 1.5% difference might seem small, but across multiple filings 
            and thousands of policyholders, it represents millions in hidden premium burden.
          </p>
        </div>
      </section>

      {/* Timeline visualization */}
      <section className="py-32 px-8 relative overflow-hidden">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-xs tracking-widest text-white/40 mb-16 uppercase">
            Data coverage timeline_
          </h2>

          <div className="relative h-32">
            {/* Timeline bar */}
            <div className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
            
            {/* Years */}
            {['2001', '2005', '2010', '2015', '2020', '2024'].map((year, i) => (
              <div 
                key={year}
                className="absolute top-1/2 -translate-y-1/2"
                style={{ left: `${i * 20}%` }}
              >
                <div className={`w-3 h-3 rounded-full ${year === '2020' ? 'bg-rose-500 animate-pulse' : 'bg-white/20'}`} />
                <span className="absolute top-6 left-1/2 -translate-x-1/2 text-xs text-white/40">
                  {year}
                </span>
                {year === '2020' && (
                  <span className="absolute -top-8 left-1/2 -translate-x-1/2 text-xs text-rose-400 whitespace-nowrap">
                    baseline year
                  </span>
                )}
              </div>
            ))}

            {/* Highlight region */}
            <div 
              className="absolute top-1/2 -translate-y-1/2 h-8 bg-gradient-to-r from-rose-500/10 to-amber-500/10 border-l-2 border-rose-500"
              style={{ left: '80%', right: 0 }}
            />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-32 px-8 text-center">
        <div className="inline-block">
          <div className="text-[8vw] font-bold bg-gradient-to-r from-rose-400 via-orange-400 to-amber-400 bg-clip-text text-transparent leading-none">
            5,465
          </div>
          <p className="text-white/40 text-sm mt-4 mb-12">
            filings ready to explore
          </p>
          <button className="px-16 py-5 bg-gradient-to-r from-rose-500 to-amber-500 text-white font-bold hover:from-rose-400 hover:to-amber-400 transition-all">
            [ACCESS_DATA]
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-12 px-8">
        <div className="max-w-6xl mx-auto flex justify-between items-center text-xs text-white/30">
          <span>LAHI_ Louisiana Homeowners Insurance Intelligence</span>
          <div className="flex gap-8">
            <a href="#" className="hover:text-white">[SRC]</a>
            <a href="#" className="hover:text-white">[API]</a>
            <a href="#" className="hover:text-white">[DOCS]</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
