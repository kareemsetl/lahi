import { useState } from 'react'
import Design1Brutalist from './designs/Design1Brutalist'
import Design2Luxury from './designs/Design2Luxury'
import Design3DataArt from './designs/Design3DataArt'
import Design4Warm from './designs/Design4Warm'
import Design5Swiss from './designs/Design5Swiss'

const designs = [
  { id: 1, name: 'Brutalist Editorial', component: Design1Brutalist },
  { id: 2, name: 'Dark Luxury', component: Design2Luxury },
  { id: 3, name: 'Data as Art', component: Design3DataArt },
  { id: 4, name: 'Warm & Approachable', component: Design4Warm },
  { id: 5, name: 'Swiss Minimalist', component: Design5Swiss },
]

function App() {
  const [activeDesign, setActiveDesign] = useState(1)
  const ActiveComponent = designs.find(d => d.id === activeDesign)?.component || Design1Brutalist

  return (
    <div className="min-h-screen">
      {/* Design Selector - Fixed at top */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-black/90 backdrop-blur-xl border-b border-white/10">
        <div className="flex items-center justify-center gap-1 p-2">
          {designs.map((design) => (
            <button
              key={design.id}
              onClick={() => setActiveDesign(design.id)}
              className={`px-4 py-2 text-sm font-medium transition-all rounded-lg ${
                activeDesign === design.id
                  ? 'bg-white text-black'
                  : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
            >
              {design.id}. {design.name}
            </button>
          ))}
        </div>
      </div>

      {/* Active Design */}
      <div className="pt-14">
        <ActiveComponent />
      </div>
    </div>
  )
}

export default App
