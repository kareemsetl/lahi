/**
 * Design 5: Swiss Minimalist
 * 
 * Design Philosophy:
 * - Grid-based, mathematical precision
 * - Type-driven design with clear hierarchy
 * - Extreme restraint in color (black, white, one accent)
 * - Generous whitespace as a design element
 * - Function over decoration
 * - Inspired by Swiss International Style / Müller-Brockmann
 */

export default function Design5Swiss() {
  return (
    <div className="min-h-screen bg-white text-black font-['Space_Grotesk']">
      {/* Grid overlay (visible for effect) */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.03]" style={{
        backgroundImage: `
          linear-gradient(#000 1px, transparent 1px),
          linear-gradient(90deg, #000 1px, transparent 1px)
        `,
        backgroundSize: '80px 80px'
      }} />

      {/* Nav */}
      <nav className="fixed top-14 left-0 right-0 z-40 bg-white border-b border-black/10">
        <div className="max-w-[1400px] mx-auto px-8 py-6 flex justify-between items-baseline">
          <span className="text-2xl font-medium tracking-tight">LAHI</span>
          <div className="flex items-baseline gap-12 text-sm">
            <a href="#" className="hover:text-red-600 transition-colors">Data</a>
            <a href="#" className="hover:text-red-600 transition-colors">Method</a>
            <a href="#" className="hover:text-red-600 transition-colors">About</a>
            <a href="#" className="px-6 py-3 bg-black text-white hover:bg-red-600 transition-colors">
              Access
            </a>
          </div>
        </div>
      </nav>

      {/* Hero - Grid based */}
      <section className="pt-48 pb-32 px-8">
        <div className="max-w-[1400px] mx-auto">
          <div className="grid grid-cols-12 gap-8">
            <div className="col-span-8">
              <p className="text-sm text-black/40 mb-4 tracking-widest uppercase">
                Louisiana Insurance Intelligence
              </p>
              <h1 className="text-[7vw] leading-[0.95] font-medium tracking-tight">
                Rate filing
                <br />
                analysis.
              </h1>
            </div>
            <div className="col-span-4 flex flex-col justify-end">
              <p className="text-lg text-black/60 leading-relaxed">
                Cumulative impact tracking for Louisiana homeowners insurance. 
                Methodology-transparent. Updated daily.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Stats - Grid layout */}
      <section className="py-24 px-8 border-y border-black/10">
        <div className="max-w-[1400px] mx-auto">
          <div className="grid grid-cols-12 gap-8">
            <div className="col-span-3">
              <p className="text-sm text-black/40 mb-4 uppercase tracking-widest">Since 2020</p>
              <p className="text-[5vw] font-medium leading-none text-red-600">
                +92.6%
              </p>
              <p className="text-sm text-black/40 mt-4">Avg cumulative</p>
            </div>
            <div className="col-span-3">
              <p className="text-sm text-black/40 mb-4 uppercase tracking-widest">Carriers</p>
              <p className="text-[5vw] font-medium leading-none">
                255
              </p>
              <p className="text-sm text-black/40 mt-4">Tracked</p>
            </div>
            <div className="col-span-3">
              <p className="text-sm text-black/40 mb-4 uppercase tracking-widest">Filings</p>
              <p className="text-[5vw] font-medium leading-none">
                5,465
              </p>
              <p className="text-sm text-black/40 mt-4">Analyzed</p>
            </div>
            <div className="col-span-3">
              <p className="text-sm text-black/40 mb-4 uppercase tracking-widest">Frequency</p>
              <p className="text-[5vw] font-medium leading-none">
                24h
              </p>
              <p className="text-sm text-black/40 mt-4">Updates</p>
            </div>
          </div>
        </div>
      </section>

      {/* Methodology - Clean typography */}
      <section className="py-32 px-8">
        <div className="max-w-[1400px] mx-auto">
          <div className="grid grid-cols-12 gap-8">
            <div className="col-span-4">
              <p className="text-sm text-black/40 uppercase tracking-widest">Methodology</p>
            </div>
            <div className="col-span-8">
              <h2 className="text-4xl font-medium mb-16 leading-tight">
                Proper compounding reveals
                <br />the true premium burden.
              </h2>

              <div className="grid grid-cols-3 gap-16">
                <div>
                  <div className="text-6xl font-light text-black/20 mb-4">01</div>
                  <h3 className="text-lg font-medium mb-3">Cumulative Stacking</h3>
                  <p className="text-sm text-black/50 leading-relaxed">
                    Formula: ∏(1 + rᵢ) − 1
                    <br /><br />
                    Each rate change compounds on the previous base, not adds linearly.
                  </p>
                </div>
                <div>
                  <div className="text-6xl font-light text-black/20 mb-4">02</div>
                  <h3 className="text-lg font-medium mb-3">Product Segmentation</h3>
                  <p className="text-sm text-black/50 leading-relaxed">
                    HO-3, HO-4, HO-6, Dwelling
                    <br /><br />
                    Different products tracked separately for accurate comparison.
                  </p>
                </div>
                <div>
                  <div className="text-6xl font-light text-black/20 mb-4">03</div>
                  <h3 className="text-lg font-medium mb-3">Historical Depth</h3>
                  <p className="text-sm text-black/50 leading-relaxed">
                    2001 → Present
                    <br /><br />
                    Full filing history enables trajectory analysis.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Top carriers - List format */}
      <section className="py-32 px-8 bg-black/[0.02]">
        <div className="max-w-[1400px] mx-auto">
          <div className="grid grid-cols-12 gap-8 mb-16">
            <div className="col-span-4">
              <p className="text-sm text-black/40 uppercase tracking-widest">Top Carriers</p>
            </div>
            <div className="col-span-8">
              <h2 className="text-4xl font-medium">Cumulative impact since 2020</h2>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-8">
            <div className="col-span-4" />
            <div className="col-span-8">
              <div className="border-t border-black">
                {[
                  { rank: '01', name: 'Progressive Property Insurance Company', pct: 93.85 },
                  { rank: '02', name: 'Allied Trust Insurance Company', pct: 93.70 },
                  { rank: '03', name: 'Louisiana Farm Bureau Insurance', pct: 92.60 },
                  { rank: '04', name: 'Southern Farm Bureau Casualty', pct: 92.60 },
                  { rank: '05', name: 'Citizens Louisiana Insurance Company', pct: 87.43 },
                  { rank: '06', name: 'State Farm Fire and Casualty', pct: 78.21 },
                  { rank: '07', name: 'Allstate Insurance Company', pct: 71.55 },
                  { rank: '08', name: 'USAA Casualty Insurance', pct: 65.89 },
                ].map((carrier) => (
                  <div key={carrier.rank} className="grid grid-cols-12 py-6 border-b border-black/10 items-baseline">
                    <div className="col-span-1 text-sm text-black/30">{carrier.rank}</div>
                    <div className="col-span-8">{carrier.name}</div>
                    <div className="col-span-3 text-right">
                      <span className="text-2xl font-medium text-red-600">+{carrier.pct.toFixed(1)}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Example calculation */}
      <section className="py-32 px-8">
        <div className="max-w-[1400px] mx-auto">
          <div className="grid grid-cols-12 gap-8">
            <div className="col-span-4">
              <p className="text-sm text-black/40 uppercase tracking-widest">Calculation</p>
            </div>
            <div className="col-span-8">
              <div className="grid grid-cols-2 gap-16">
                <div>
                  <p className="text-sm text-black/40 uppercase tracking-widest mb-8">Simple Addition</p>
                  <p className="text-6xl font-light text-black/20">+25%</p>
                  <p className="text-sm text-black/40 mt-4 font-mono">10% + 15%</p>
                </div>
                <div>
                  <p className="text-sm text-red-600 uppercase tracking-widest mb-8">Compounded</p>
                  <p className="text-6xl font-medium">+26.5%</p>
                  <p className="text-sm text-black/40 mt-4 font-mono">1.10 × 1.15 − 1</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA - Minimal */}
      <section className="py-32 px-8 border-t border-black/10">
        <div className="max-w-[1400px] mx-auto">
          <div className="grid grid-cols-12 gap-8 items-center">
            <div className="col-span-8">
              <h2 className="text-5xl font-medium">
                Access the data.
              </h2>
            </div>
            <div className="col-span-4 text-right">
              <a href="#" className="inline-block px-12 py-5 bg-black text-white text-lg hover:bg-red-600 transition-colors">
                Start
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer - Minimal */}
      <footer className="py-16 px-8 border-t border-black/10">
        <div className="max-w-[1400px] mx-auto">
          <div className="grid grid-cols-12 gap-8 items-baseline">
            <div className="col-span-4">
              <span className="text-xl font-medium">LAHI</span>
            </div>
            <div className="col-span-4">
              <div className="flex gap-8 text-sm text-black/40">
                <a href="#" className="hover:text-black">Data</a>
                <a href="#" className="hover:text-black">Method</a>
                <a href="#" className="hover:text-black">Sources</a>
                <a href="#" className="hover:text-black">Contact</a>
              </div>
            </div>
            <div className="col-span-4 text-right text-sm text-black/40">
              © 2024
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
