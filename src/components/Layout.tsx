/**
 * Shared Layout - Design4Warm aesthetic
 */

import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname]);

  const navLinks = [
    { to: '/filings', label: 'Filings' },
    { to: '/classifications', label: 'Classifications' },
    { to: '/carriers', label: 'Carriers' },
    { to: '/parishes', label: 'Parishes' },
    { to: '/compare', label: 'Compare' },
    { to: '/about', label: 'About' },
  ];
  
  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#2d2926] font-['DM_Sans']">
      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-40 bg-[#faf8f5]/90 backdrop-blur-sm border-b border-[#e8e3dc]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col gap-3 md:flex-row md:justify-between md:items-center">
          <Link to="/" className="flex items-center gap-2">
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="LAHI" className="w-10 h-10" />
            <span className="text-xl font-semibold">LAHI</span>
          </Link>
          
          <div className="w-full md:w-auto overflow-x-auto">
            <div className="flex items-center gap-6 min-w-max pb-1 md:pb-0">
              {navLinks.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`text-sm transition-colors ${
                    isActive(link.to) ? 'text-[#2d2926]' : 'text-[#2d2926]/60 hover:text-[#2d2926]'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </nav>

      {/* Page Content */}
      <main className="pt-32 md:pt-20">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#e8e3dc] py-12 px-6 mt-24">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <Link to="/" className="flex items-center gap-2">
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="LAHI" className="w-8 h-8" />
            <span className="font-semibold">LAHI</span>
          </Link>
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
