/**
 * Trends Page - Rate Trends Visualization
 * Interactive time series analysis of carrier rate increases
 */

import { useState } from 'react';
import RateTrendChart from '../components/RateTrendChart';

export default function Trends() {
  const [selectedProduct, setSelectedProduct] = useState('homeowners');

  return (
    <div className="px-6 py-12">
      <div className="max-w-6xl mx-auto">
        {/* Page Header */}
        <div className="mb-12">
          <h1 className="text-4xl font-semibold mb-4">Rate Trends</h1>
          <p className="text-[#2d2926]/60 text-lg max-w-2xl">
            Track how insurance rates have changed over time. Toggle carriers, 
            adjust time ranges, and see the cumulative impact on Louisiana homeowners.
          </p>
        </div>

        {/* Product Type Selector */}
        <div className="mb-8">
          <div className="inline-flex rounded-xl border border-[#e8e3dc] overflow-hidden">
            {[
              { id: 'homeowners', label: 'Homeowners' },
              { id: 'dwelling', label: 'Dwelling Fire' },
              { id: 'mobile', label: 'Mobile Home' },
            ].map(product => (
              <button
                key={product.id}
                onClick={() => { setSelectedProduct(product.id); }}
                className={`px-6 py-3 text-sm font-medium transition-colors ${
                  selectedProduct === product.id
                    ? 'bg-[#3d6b59] text-white'
                    : 'bg-white text-[#2d2926]/60 hover:bg-[#f5f1eb]'
                }`}
              >
                {product.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main Chart */}
        <RateTrendChart />

        {/* Analysis Cards */}
        <div className="grid grid-cols-2 gap-6 mt-12">
          <div className="bg-white rounded-3xl border border-[#e8e3dc] p-8">
            <h3 className="text-xl font-semibold mb-4">Key Insights</h3>
            <ul className="space-y-4 text-[#2d2926]/70">
              <li className="flex items-start gap-3">
                <span className="w-2 h-2 rounded-full bg-[#e67e5a] mt-2" />
                <span>
                  <strong>Progressive Property</strong> has the highest cumulative increase 
                  at 93.85% since 2020, driven by 16 separate rate filings.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-2 h-2 rounded-full bg-[#3d6b59] mt-2" />
                <span>
                  The market average increase of 45.2% significantly understates the 
                  impact for customers of high-filing carriers.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-2 h-2 rounded-full bg-[#c4a77d] mt-2" />
                <span>
                  Rate increases accelerated notably after Hurricane Ida (2021) and 
                  continued through 2023's active storm season.
                </span>
              </li>
            </ul>
          </div>

          <div className="bg-white rounded-3xl border border-[#e8e3dc] p-8">
            <h3 className="text-xl font-semibold mb-4">Methodology</h3>
            <div className="space-y-4 text-[#2d2926]/70 text-sm">
              <p>
                <strong>Data Source:</strong> All rate filings are pulled from the 
                SERFF (System for Electronic Rates & Forms Filing) database maintained 
                by the Louisiana Department of Insurance.
              </p>
              <p>
                <strong>Cumulative Calculation:</strong> We apply each approved rate 
                change sequentially, compounding on the previous premium level. This 
                reflects the true impact on a policyholder who remained with the carrier.
              </p>
              <p>
                <strong>Effective Dates:</strong> We use the approved effective date 
                of each filing, not the submission or approval date, to accurately 
                reflect when rates actually changed.
              </p>
              <p className="pt-4 border-t border-[#e8e3dc] text-[#2d2926]/50">
                Data last updated: March 2024
              </p>
            </div>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="mt-12 bg-white rounded-3xl border border-[#e8e3dc] overflow-hidden">
          <div className="p-8 border-b border-[#e8e3dc]">
            <h3 className="text-xl font-semibold">Year-over-Year Comparison</h3>
            <p className="text-[#2d2926]/50 mt-1">
              How cumulative increases grew each year
            </p>
          </div>
          
          <table className="w-full">
            <thead className="bg-[#f5f1eb]">
              <tr>
                <th className="text-left px-8 py-4 text-sm font-medium text-[#2d2926]/60">Carrier</th>
                <th className="text-right px-8 py-4 text-sm font-medium text-[#2d2926]/60">End 2020</th>
                <th className="text-right px-8 py-4 text-sm font-medium text-[#2d2926]/60">End 2021</th>
                <th className="text-right px-8 py-4 text-sm font-medium text-[#2d2926]/60">End 2022</th>
                <th className="text-right px-8 py-4 text-sm font-medium text-[#2d2926]/60">End 2023</th>
                <th className="text-right px-8 py-4 text-sm font-medium text-[#2d2926]/60">Current</th>
              </tr>
            </thead>
            <tbody>
              {[
                { name: 'Progressive Property', values: [8.2, 25.4, 52.3, 78.1, 93.85] },
                { name: 'Allied Trust', values: [6.5, 22.1, 48.7, 71.2, 93.70] },
                { name: 'LA Farm Bureau', values: [5.8, 18.9, 45.2, 68.4, 92.60] },
                { name: 'Citizens LA', values: [4.2, 15.6, 38.9, 62.1, 87.43] },
                { name: 'State Farm', values: [3.1, 12.4, 28.5, 42.8, 58.20] },
              ].map((carrier, i) => (
                <tr key={i} className="border-t border-[#e8e3dc]">
                  <td className="px-8 py-4 font-medium">{carrier.name}</td>
                  {carrier.values.map((val, j) => (
                    <td key={j} className="text-right px-8 py-4">
                      <span className={j === carrier.values.length - 1 ? 'font-bold text-[#e67e5a]' : ''}>
                        +{val}%
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
