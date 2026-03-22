/**
 * Shared Layout - Design4Warm aesthetic
 */

import { Link, useLocation } from 'react-router-dom';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const location = useLocation();
  
  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#2d2926] font-['DM_Sans']">
      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-40 bg-[#faf8f5]/90 backdrop-blur-sm border-b border-[#e8e3dc]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#c4a77d] to-[#8b7355] flex items-center justify-center text-white text-sm font-bold">
              LA
            </div>
            <span className="text-xl font-semibold">LAHI</span>
          </Link>
          
          <div className="flex items-center gap-8">
            <Link 
              to="/" 
              className={`text-sm transition-colors ${
                isActive('/') ? 'text-[#2d2926]' : 'text-[#2d2926]/60 hover:text-[#2d2926]'
              }`}
            >
              Dashboard
            </Link>
            <Link 
              to="/carriers" 
              className={`text-sm transition-colors ${
                isActive('/carriers') ? 'text-[#2d2926]' : 'text-[#2d2926]/60 hover:text-[#2d2926]'
              }`}
            >
              All Carriers
            </Link>
            <Link 
              to="/compare" 
              className={`text-sm transition-colors ${
                isActive('/compare') ? 'text-[#2d2926]' : 'text-[#2d2926]/60 hover:text-[#2d2926]'
              }`}
            >
              Compare
            </Link>
            <Link 
              to="/trends" 
              className={`text-sm transition-colors ${
                isActive('/trends') ? 'text-[#2d2926]' : 'text-[#2d2926]/60 hover:text-[#2d2926]'
              }`}
            >
              Rate Trends
            </Link>
            <Link 
              to="/about" 
              className={`text-sm transition-colors ${
                isActive('/about') ? 'text-[#2d2926]' : 'text-[#2d2926]/60 hover:text-[#2d2926]'
              }`}
            >
              About
            </Link>
          </div>
        </div>
      </nav>

      {/* Page Content */}
      <main className="pt-20">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#e8e3dc] py-12 px-6 mt-24">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#c4a77d] to-[#8b7355] flex items-center justify-center text-white text-xs font-bold">
              LA
            </div>
            <span className="font-semibold">LAHI</span>
          </div>
          <div className="flex gap-8 text-sm text-[#2d2926]/50">
            <Link to="/about" className="hover:text-[#2d2926]">About</Link>
            <a href="#" className="hover:text-[#2d2926]">Methodology</a>
            <a href="#" className="hover:text-[#2d2926]">Data sources</a>
            <a href="#" className="hover:text-[#2d2926]">Contact</a>
          </div>
          <p className="text-sm text-[#2d2926]/40">© 2024 LAHI</p>
        </div>
      </footer>
    </div>
  );
}
