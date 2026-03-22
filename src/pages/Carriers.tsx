/**
 * Carriers Page - All carriers list with search and filtering
 */

import { useState } from 'react';

// Mock data - will come from database
const mockCarriers = [
  { id: 1, name: 'Progressive Property Insurance', cumulative: 93.85, filings: 16, lastFiling: '2024-01' },
  { id: 2, name: 'Allied Trust Insurance', cumulative: 93.70, filings: 13, lastFiling: '2024-02' },
  { id: 3, name: 'Louisiana Farm Bureau Mutual', cumulative: 92.60, filings: 13, lastFiling: '2023-12' },
  { id: 4, name: 'Southern Farm Bureau Casualty', cumulative: 92.60, filings: 13, lastFiling: '2023-11' },
  { id: 5, name: 'Citizens Louisiana Insurance', cumulative: 87.43, filings: 11, lastFiling: '2024-01' },
  { id: 6, name: 'Lighthouse Property Insurance', cumulative: 85.21, filings: 14, lastFiling: '2023-10' },
  { id: 7, name: 'Louisiana Citizens Property', cumulative: 82.15, filings: 10, lastFiling: '2024-02' },
  { id: 8, name: 'Pelican State Insurance', cumulative: 78.90, filings: 12, lastFiling: '2023-09' },
  { id: 9, name: 'Bayou Insurance Company', cumulative: 72.45, filings: 9, lastFiling: '2023-11' },
  { id: 10, name: 'Crescent City Insurance', cumulative: 68.33, filings: 8, lastFiling: '2023-08' },
  { id: 11, name: 'State Farm Fire and Casualty', cumulative: 58.20, filings: 7, lastFiling: '2024-01' },
  { id: 12, name: 'Allstate Insurance Company', cumulative: 52.15, filings: 6, lastFiling: '2023-12' },
  { id: 13, name: 'USAA Casualty Insurance', cumulative: 45.80, filings: 5, lastFiling: '2023-10' },
  { id: 14, name: 'Liberty Mutual Insurance', cumulative: 42.33, filings: 5, lastFiling: '2023-09' },
  { id: 15, name: 'Travelers Home and Marine', cumulative: 38.90, filings: 4, lastFiling: '2023-07' },
];

type SortField = 'name' | 'cumulative' | 'filings' | 'lastFiling';
type SortOrder = 'asc' | 'desc';

// Sort icon component - defined at module level
function SortIcon({ field, currentField, currentOrder }: { 
  field: SortField; 
  currentField: SortField;
  currentOrder: SortOrder;
}) {
  let icon = '↕';
  if (currentField === field) {
    icon = currentOrder === 'desc' ? '↓' : '↑';
  }
  return <span className="ml-1 text-[#2d2926]/30">{icon}</span>;
}

export default function Carriers() {
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('cumulative');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
  };

  const filteredCarriers = mockCarriers
    .filter(c => c.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'cumulative':
          comparison = a.cumulative - b.cumulative;
          break;
        case 'filings':
          comparison = a.filings - b.filings;
          break;
        case 'lastFiling':
          comparison = a.lastFiling.localeCompare(b.lastFiling);
          break;
      }
      return sortOrder === 'desc' ? -comparison : comparison;
    });

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const handleSortClick = (field: SortField) => () => {
    toggleSort(field);
  };

  return (
    <div className="px-6 py-12">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-4xl font-semibold mb-4">All Carriers</h1>
          <p className="text-[#2d2926]/60 text-lg max-w-2xl">
            Every insurance company writing homeowners policies in Louisiana, 
            with their cumulative rate increases since 2020.
          </p>
        </div>

        {/* Search and filters */}
        <div className="flex gap-4 mb-8">
          <div className="flex-1 relative">
            <input
              type="text"
              placeholder="Search carriers..."
              value={search}
              onChange={handleSearchChange}
              className="w-full px-6 py-4 rounded-xl border border-[#e8e3dc] bg-white text-[#2d2926] placeholder-[#2d2926]/40 focus:outline-none focus:border-[#3d6b59]"
            />
            <span className="absolute right-6 top-1/2 -translate-y-1/2 text-[#2d2926]/30">
              🔍
            </span>
          </div>
          
          <select className="px-6 py-4 rounded-xl border border-[#e8e3dc] bg-white text-[#2d2926]">
            <option>All Products</option>
            <option>Homeowners</option>
            <option>Dwelling Fire</option>
            <option>Mobile Home</option>
          </select>
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl p-6 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#2d2926]">{filteredCarriers.length}</div>
            <div className="text-sm text-[#2d2926]/50">Carriers shown</div>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#e67e5a]">
              +{Math.max(...filteredCarriers.map(c => c.cumulative)).toFixed(1)}%
            </div>
            <div className="text-sm text-[#2d2926]/50">Highest increase</div>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#3d6b59]">
              +{(filteredCarriers.reduce((sum, c) => sum + c.cumulative, 0) / filteredCarriers.length).toFixed(1)}%
            </div>
            <div className="text-sm text-[#2d2926]/50">Average increase</div>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-[#e8e3dc]">
            <div className="text-3xl font-bold text-[#c4a77d]">
              {filteredCarriers.reduce((sum, c) => sum + c.filings, 0)}
            </div>
            <div className="text-sm text-[#2d2926]/50">Total filings</div>
          </div>
        </div>

        {/* Carriers table */}
        <div className="bg-white rounded-3xl border border-[#e8e3dc] overflow-hidden">
          <table className="w-full">
            <thead className="bg-[#f5f1eb]">
              <tr>
                <th className="text-left px-8 py-4">
                  <button 
                    onClick={handleSortClick('name')}
                    className="text-sm font-medium text-[#2d2926]/60 hover:text-[#2d2926]"
                  >
                    Carrier Name
                    <SortIcon field="name" currentField={sortField} currentOrder={sortOrder} />
                  </button>
                </th>
                <th className="text-right px-8 py-4">
                  <button 
                    onClick={handleSortClick('cumulative')}
                    className="text-sm font-medium text-[#2d2926]/60 hover:text-[#2d2926]"
                  >
                    Cumulative Change
                    <SortIcon field="cumulative" currentField={sortField} currentOrder={sortOrder} />
                  </button>
                </th>
                <th className="text-right px-8 py-4">
                  <button 
                    onClick={handleSortClick('filings')}
                    className="text-sm font-medium text-[#2d2926]/60 hover:text-[#2d2926]"
                  >
                    Rate Filings
                    <SortIcon field="filings" currentField={sortField} currentOrder={sortOrder} />
                  </button>
                </th>
                <th className="text-right px-8 py-4">
                  <button 
                    onClick={handleSortClick('lastFiling')}
                    className="text-sm font-medium text-[#2d2926]/60 hover:text-[#2d2926]"
                  >
                    Last Filing
                    <SortIcon field="lastFiling" currentField={sortField} currentOrder={sortOrder} />
                  </button>
                </th>
                <th className="w-20"></th>
              </tr>
            </thead>
            <tbody>
              {filteredCarriers.map((carrier, i) => (
                <tr 
                  key={carrier.id} 
                  className="border-t border-[#e8e3dc] hover:bg-[#faf8f5] cursor-pointer transition-colors"
                >
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-4">
                      <div className="w-8 h-8 rounded-full bg-[#f5f1eb] flex items-center justify-center text-xs font-medium text-[#2d2926]/40">
                        {i + 1}
                      </div>
                      <span className="font-medium">{carrier.name}</span>
                    </div>
                  </td>
                  <td className="text-right px-8 py-5">
                    <span className={`text-xl font-bold ${
                      carrier.cumulative > 80 ? 'text-[#e67e5a]' : 
                      carrier.cumulative > 50 ? 'text-[#c4a77d]' : 
                      'text-[#3d6b59]'
                    }`}>
                      +{carrier.cumulative}%
                    </span>
                  </td>
                  <td className="text-right px-8 py-5 text-[#2d2926]/60">
                    {carrier.filings} filings
                  </td>
                  <td className="text-right px-8 py-5 text-[#2d2926]/60">
                    {carrier.lastFiling}
                  </td>
                  <td className="text-right px-8 py-5">
                    <button className="text-[#3d6b59] hover:underline text-sm">
                      Details →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex justify-between items-center mt-6 text-sm text-[#2d2926]/50">
          <span>Showing {filteredCarriers.length} of {mockCarriers.length} carriers</span>
          <div className="flex gap-2">
            <button className="px-4 py-2 rounded-lg border border-[#e8e3dc] hover:bg-[#f5f1eb]">
              Previous
            </button>
            <button className="px-4 py-2 rounded-lg border border-[#e8e3dc] hover:bg-[#f5f1eb]">
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
