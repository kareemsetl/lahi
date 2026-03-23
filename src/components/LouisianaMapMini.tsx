/**
 * Louisiana Parish Map - Interactive SVG Component
 * All 64 parishes from US Census Bureau TIGER/Line data
 */

import { useState, useRef } from 'react';
import { PARISHES, VIEWBOX } from '../data/louisianaParishes';

interface LouisianaMapMiniProps {
  width?: number;
  height?: number;
  onParishClick?: (parishId: string, parishName: string) => void;
  highlightedParish?: string;
  className?: string;
}

export default function LouisianaMapMini({ 
  width = 400, 
  height = 320,
  onParishClick,
  highlightedParish,
  className = ''
}: LouisianaMapMiniProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setMousePos({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      });
    }
  };

  const handleClick = (id: string, name: string) => {
    if (onParishClick) {
      onParishClick(id, name);
    }
  };

  return (
    <div 
      ref={containerRef}
      className={`relative select-none ${className}`}
      onMouseMove={handleMouseMove}
    >
      <svg
        viewBox={VIEWBOX}
        width={width}
        height={height}
        className="w-full h-auto"
        style={{ maxWidth: width }}
      >
        <defs>
          <filter id="parishShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1" stdDeviation="1" floodOpacity="0.1"/>
          </filter>
          <filter id="parishHover" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="3" floodOpacity="0.2"/>
          </filter>
        </defs>
        
        {PARISHES.map((parish) => {
          const isHovered = hovered === parish.id;
          const isHighlighted = highlightedParish === parish.id;
          const isActive = isHovered || isHighlighted;
          
          return (
            <path
              key={parish.id}
              d={parish.d}
              fill={isActive ? '#3d6b59' : '#c4a77d'}
              stroke="#faf8f5"
              strokeWidth="0.5"
              filter={isActive ? 'url(#parishHover)' : 'url(#parishShadow)'}
              className="cursor-pointer transition-all duration-200"
              style={{
                opacity: isActive ? 1 : 0.85,
                transform: isActive ? 'translateY(-2px)' : 'translateY(0)',
                transformOrigin: 'center',
                transformBox: 'fill-box',
              }}
              onMouseEnter={() => setHovered(parish.id)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => handleClick(parish.id, parish.name)}
            />
          );
        })}
      </svg>

      {/* Hover label - follows cursor */}
      {hovered && (
        <div 
          className="absolute text-xs font-medium text-[#3d6b59] bg-white/95 backdrop-blur-sm px-3 py-1.5 rounded-full shadow-md border border-[#e8e3dc] whitespace-nowrap"
          style={{ 
            pointerEvents: 'none',
            left: mousePos.x + 12,
            top: mousePos.y - 12,
            transform: 'translateY(-100%)'
          }}
        >
          {PARISHES.find(p => p.id === hovered)?.name} Parish
        </div>
      )}
    </div>
  );
}
