/**
 * Design 1: Brutalist Editorial
 * 
 * Design Philosophy:
 * - Raw, unpolished aesthetic that conveys authenticity and truth-telling
 * - Stark black/white with aggressive red accents
 * - Newspaper/editorial inspiration - data journalism aesthetic
 * - Oversized, confrontational typography
 * - Asymmetric, grid-breaking layouts
 * - Feels like you're reading an investigation
 */

export default function Design1Brutalist() {
  return (
    <div className="min-h-screen bg-[#f5f5f0] text-black font-['Space_Grotesk']">
      {/* Hero - Newspaper masthead style */}
      <header className="border-b-8 border-black">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex justify-between items-end border-b border-black pb-2 mb-2">
            <span className="text-xs tracking-[0.3em] uppercase">Independent Analysis</span>
            <span className="text-xs">Est. 2024 • New Orleans, Louisiana</span>
          </div>
          <h1 className="font-['Bebas_Neue'] text-[12vw] leading-[0.85] tracking-tight">
            LAHI
          </h1>
          <p className="text-xl mt-2 max-w-xl border-l-4 border-black pl-4">
            Louisiana Homeowners Insurance Intelligence
          </p>
        </div>
      </header>

      {/* Main headline section */}
      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="grid grid-cols-12 gap-4">
          {/* Main story */}
          <div className="col-span-8">
            <span className="inline-block bg-red-600 text-white px-3 py-1 text-sm font-bold mb-4">
              BREAKING
            </span>
            <h2 className="font-['Bebas_Neue'] text-[8vw] leading-[0.9] mb-6">
              RATES UP
              <br />
              <span className="text-red-600">92.6%</span>
              <br />
              SINCE 2020
            </h2>
            <p className="text-2xl leading-relaxed max-w-2xl border-l-4 border-black pl-6">
              The numbers most insurers don't want you to see. 
              We track every filing, compute true cumulative impact, 
              and expose the real cost burden on Louisiana homeowners.
            </p>
          </div>

          {/* Sidebar stats */}
          <div className="col-span-4 border-l-2 border-black pl-6">
            <div className="mb-8">
              <span className="text-xs tracking-[0.2em] uppercase text-gray-600">Carriers Tracked</span>
              <p className="font-['Bebas_Neue'] text-7xl">255</p>
            </div>
            <div className="mb-8">
              <span className="text-xs tracking-[0.2em] uppercase text-gray-600">Filings Analyzed</span>
              <p className="font-['Bebas_Neue'] text-7xl">5,465</p>
            </div>
            <div>
              <span className="text-xs tracking-[0.2em] uppercase text-gray-600">Data Updated</span>
              <p className="font-['Bebas_Neue'] text-4xl">DAILY</p>
            </div>
          </div>
        </div>
      </section>

      {/* The problem - editorial columns */}
      <section className="bg-black text-white py-20">
        <div className="max-w-7xl mx-auto px-6">
          <h3 className="font-['Bebas_Neue'] text-6xl mb-12 text-center">
            WHY EXISTING DATA FAILS YOU
          </h3>
          
          <div className="grid grid-cols-3 gap-0 border border-white/20">
            <div className="p-8 border-r border-white/20">
              <span className="font-['Bebas_Neue'] text-8xl text-red-500 block mb-4">01</span>
              <h4 className="text-2xl font-bold mb-4">THEY ADD WRONG</h4>
              <p className="text-gray-400 leading-relaxed">
                +10% then +15% is NOT +25%. It's 26.5%. The compounding math matters. 
                Most sources get this fundamentally wrong.
              </p>
              <div className="mt-6 p-4 bg-white/5 font-mono text-sm">
                1.10 × 1.15 = 1.265
                <br />
                <span className="text-red-400">TRUE IMPACT: +26.5%</span>
              </div>
            </div>
            
            <div className="p-8 border-r border-white/20">
              <span className="font-['Bebas_Neue'] text-8xl text-red-500 block mb-4">02</span>
              <h4 className="text-2xl font-bold mb-4">PRODUCTS MIXED</h4>
              <p className="text-gray-400 leading-relaxed">
                Homeowners. Mobile. Dwelling. Condo. Different products, different rates. 
                Combining them creates fiction.
              </p>
              <div className="mt-6 p-4 bg-white/5 font-mono text-sm">
                <span className="text-green-400">✓ Homeowners</span><br />
                <span className="text-green-400">✓ Mobile Home</span><br />
                <span className="text-green-400">✓ Dwelling</span><br />
                <span className="text-white/40">Tracked separately</span>
              </div>
            </div>
            
            <div className="p-8">
              <span className="font-['Bebas_Neue'] text-8xl text-red-500 block mb-4">03</span>
              <h4 className="text-2xl font-bold mb-4">NO HISTORY</h4>
              <p className="text-gray-400 leading-relaxed">
                A single filing tells you nothing. You need trajectory. Pattern. 
                The full picture of carrier behavior over time.
              </p>
              <div className="mt-6 p-4 bg-white/5 font-mono text-sm">
                <span className="text-white/40">Coverage period:</span><br />
                <span className="text-white">2020 → Present</span><br />
                <span className="text-red-400">FULL CUMULATIVE VIEW</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Top movers table - newspaper style */}
      <section className="py-20 max-w-7xl mx-auto px-6">
        <div className="flex items-end justify-between mb-8 border-b-2 border-black pb-4">
          <div>
            <span className="text-xs tracking-[0.2em] uppercase">Market Report</span>
            <h3 className="font-['Bebas_Neue'] text-5xl">TOP MOVERS SINCE 2020</h3>
          </div>
          <span className="text-sm text-gray-600">Homeowners Product Line</span>
        </div>

        <div className="grid grid-cols-2 gap-8">
          <div>
            {[
              { name: 'Progressive Property', pct: 93.8, filings: 16 },
              { name: 'Allied Trust Insurance', pct: 93.7, filings: 13 },
              { name: 'LA Farm Bureau', pct: 92.6, filings: 13 },
              { name: 'Southern Farm Bureau', pct: 92.6, filings: 13 },
              { name: 'Citizens Louisiana', pct: 87.4, filings: 11 },
            ].map((carrier, i) => (
              <div key={i} className="flex items-center justify-between py-4 border-b border-gray-300">
                <div className="flex items-center gap-4">
                  <span className="font-['Bebas_Neue'] text-3xl text-gray-400 w-8">{i + 1}</span>
                  <span className="text-lg">{carrier.name}</span>
                </div>
                <div className="text-right">
                  <span className="font-['Bebas_Neue'] text-3xl text-red-600">+{carrier.pct}%</span>
                  <span className="block text-xs text-gray-500">{carrier.filings} filings</span>
                </div>
              </div>
            ))}
          </div>

          {/* Explanation box */}
          <div className="bg-black text-white p-8">
            <h4 className="font-['Bebas_Neue'] text-4xl mb-4">HOW WE CALCULATE</h4>
            <p className="text-gray-400 mb-6">
              Cumulative stacking formula accounts for compounding effects that 
              simple addition misses.
            </p>
            <div className="font-mono text-2xl text-center py-8 border-y border-white/20">
              ∏(1 + rᵢ) − 1
            </div>
            <p className="text-sm text-gray-500 mt-6">
              Each rate change multiplies the previous base, not adds to it. 
              This gives you the true premium burden.
            </p>
          </div>
        </div>
      </section>

      {/* CTA - stark and direct */}
      <section className="bg-red-600 text-white py-20">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h3 className="font-['Bebas_Neue'] text-7xl mb-6">
            SEE THE REAL NUMBERS
          </h3>
          <p className="text-xl text-red-100 mb-10 max-w-2xl mx-auto">
            Free access during beta. No spin. Just data.
          </p>
          <button className="bg-white text-red-600 px-12 py-4 text-xl font-bold hover:bg-black hover:text-white transition-colors">
            ACCESS DASHBOARD →
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-black text-white py-12">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex justify-between items-center border-t border-white/20 pt-8">
            <div>
              <span className="font-['Bebas_Neue'] text-3xl">LAHI</span>
              <p className="text-sm text-gray-500 mt-1">Independent analysis of public records</p>
            </div>
            <div className="flex gap-8 text-sm text-gray-400">
              <a href="#" className="hover:text-white">Methodology</a>
              <a href="#" className="hover:text-white">Data Sources</a>
              <a href="#" className="hover:text-white">Contact</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
