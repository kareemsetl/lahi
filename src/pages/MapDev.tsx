/**
 * Map Development Page
 * Isolated view for iterating on the Louisiana parish map component
 */

import LouisianaMapMini from '../components/LouisianaMapMini';

export default function MapDev() {
  return (
    <div className="min-h-screen bg-[#faf8f5]">
      {/* Dev Controls Header */}
      <div className="bg-[#2d2926] text-white px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <span className="text-sm font-mono">🛠️ Map Development View</span>
          <span className="text-xs text-white/50">Component: LouisianaMapMini</span>
        </div>
      </div>

      {/* Full-width map display */}
      <div className="max-w-6xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-semibold mb-2">Louisiana Parish Map</h1>
        <p className="text-[#2d2926]/60 mb-8">Interactive parish boundaries for insurance rate visualization</p>
        
        {/* Map Container - Various sizes for testing */}
        <div className="space-y-12">
          {/* Large view */}
          <section>
            <h2 className="text-sm font-mono text-[#2d2926]/50 mb-4">Large (800px)</h2>
            <div className="bg-white rounded-2xl shadow-sm border border-[#e8e3dc] p-8 flex justify-center">
              <LouisianaMapMini width={800} height={500} />
            </div>
          </section>

          {/* Medium view */}
          <section>
            <h2 className="text-sm font-mono text-[#2d2926]/50 mb-4">Medium (500px)</h2>
            <div className="bg-white rounded-2xl shadow-sm border border-[#e8e3dc] p-8 flex justify-center">
              <LouisianaMapMini width={500} height={312} />
            </div>
          </section>

          {/* Small/Hero view */}
          <section>
            <h2 className="text-sm font-mono text-[#2d2926]/50 mb-4">Small/Hero (350px)</h2>
            <div className="bg-white rounded-2xl shadow-sm border border-[#e8e3dc] p-8 flex justify-center">
              <LouisianaMapMini width={350} height={220} />
            </div>
          </section>

          {/* Dark background test */}
          <section>
            <h2 className="text-sm font-mono text-[#2d2926]/50 mb-4">On Dark Background</h2>
            <div className="bg-[#2d2926] rounded-2xl p-8 flex justify-center">
              <LouisianaMapMini width={500} height={312} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
