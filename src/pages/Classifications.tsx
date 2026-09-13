/**
 * Classifications Page - Filing type breakdown
 * Powered by real data from API
 */

import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useClassifications } from "../api/hooks";
import {
  filingImpactFilterTypes,
  getFilingTaxonomyMeta,
} from "../lib/filingTaxonomy";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const defaultDistributionTypes = filingImpactFilterTypes.filter(
  (type) => type !== "informational_or_unclear",
);

// Custom tooltip for pie chart
function CustomPieTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; payload: { color: string } }>;
}) {
  if (!active || !payload || !payload[0]) return null;
  const data = payload[0];
  return (
    <div className="bg-white rounded-xl shadow-lg border border-[#e8e3dc] p-3">
      <div className="flex items-center gap-2">
        <div
          className="w-3 h-3 rounded-full"
          style={{ backgroundColor: data.payload.color }}
        />
        <span className="font-medium">{data.name}</span>
      </div>
      <div className="text-lg font-bold mt-1">{data.value} filings</div>
    </div>
  );
}

export default function Classifications() {
  const navigate = useNavigate();
  const [hoveredType, setHoveredType] = useState<string | null>(null);
  const [includedDistributionTypes, setIncludedDistributionTypes] = useState<
    string[]
  >(defaultDistributionTypes);
  const {
    data: classifications,
    isLoading: loadingClassifications,
    error,
  } = useClassifications();

  // Transform classification data for display
  const classificationData = useMemo(() => {
    const classificationMap = new Map(
      (classifications ?? []).map((classification) => [
        classification.classificationType,
        classification,
      ]),
    );

    return filingImpactFilterTypes.map((type) => {
      const classification = classificationMap.get(type);
      return {
        type,
        ...getFilingTaxonomyMeta(type),
        count: classification?.filingCount ?? 0,
        count12mo: classification?.filingCount12mo ?? 0,
        avgChange: classification?.avgApprovedChangePct
          ? parseFloat(classification.avgApprovedChangePct)
          : null,
        avgConfidence: parseFloat(classification?.avgConfidence || "0"),
        pctOfTotal: parseFloat(classification?.pctOfTotal || "0"),
      };
    });
  }, [classifications]);

  const distributionData = useMemo(
    () =>
      classificationData
        .filter((classification) =>
          includedDistributionTypes.includes(classification.type),
        )
        .sort((a, b) => b.count - a.count),
    [classificationData, includedDistributionTypes],
  );

  const totalFilings = distributionData.reduce((sum, c) => sum + c.count, 0);

  const pieData = distributionData.map((c) => ({
    type: c.type,
    name: c.label,
    value: c.count,
    color: c.color,
  }));

  const displayClassificationData = useMemo(() => {
    if (!hoveredType) return distributionData;

    const hovered = distributionData.find(
      (classification) => classification.type === hoveredType,
    );
    if (!hovered) return distributionData;

    return [
      hovered,
      ...distributionData.filter(
        (classification) => classification.type !== hoveredType,
      ),
    ];
  }, [distributionData, hoveredType]);

  // Calculate non-rate impacts total
  const nonRateImpacts = classificationData
    .filter((c) =>
      [
        "deductible_change",
        "underwriting_tightening",
        "coverage_restriction",
        "mitigation_credit_change",
      ].includes(c.type),
    )
    .reduce((sum, c) => sum + c.count12mo, 0);

  if (error) {
    return (
      <div className="px-6 py-12">
        <div className="max-w-6xl mx-auto text-center">
          <div className="text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-semibold mb-2">
            Unable to load classifications
          </h1>
          <p className="text-[#2d2926]/60">
            Please make sure the API server is running.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 py-12">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <h1 className="text-4xl font-semibold mb-4">
            Filing Classifications
          </h1>
          <p className="text-[#2d2926]/60 text-lg max-w-2xl">
            Not all rate changes are created equal. We categorize every filing
            so you can understand <em>how</em> carriers are impacting your
            premiums — not just the headline percentage.
          </p>
          <p className="text-[#2d2926]/45 text-sm mt-3 max-w-2xl">
            Tap any category below to jump straight into the filings behind it.
          </p>
        </div>

        {/* Key Insight Box */}
        <div className="bg-gradient-to-r from-[#faf5ef] to-[#f5f1eb] rounded-3xl p-8 mb-10 border border-[#e8e3dc]">
          <div className="flex items-start gap-4">
            <div className="text-4xl">💡</div>
            <div>
              <h3 className="text-xl font-semibold mb-2">
                Why classifications matter
              </h3>
              <p className="text-[#2d2926]/70 leading-relaxed">
                A carrier can keep their "rate" flat while increasing your
                effective cost through higher deductibles, stricter
                underwriting, or coverage exclusions. We call these{" "}
                <strong>"shadow increases"</strong> — they don't show up in rate
                filings but hit your wallet just the same.
              </p>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 items-start lg:grid-cols-3 gap-8 mb-12">
          {/* Pie Chart */}
          <div className="self-start bg-white rounded-3xl border border-[#e8e3dc] p-6">
            <h3 className="text-lg font-semibold mb-4">Filing Distribution</h3>
            {loadingClassifications ? (
              <div className="h-[280px] flex items-center justify-center">
                <div className="animate-pulse text-[#2d2926]/30">
                  Loading...
                </div>
              </div>
            ) : (
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="value"
                      onMouseEnter={(_, index) =>
                        setHoveredType(pieData[index]?.type || null)
                      }
                      onMouseLeave={() => setHoveredType(null)}
                      onClick={(_, index) => {
                        const selectedType = pieData[index]?.type;
                        if (selectedType) {
                          navigate(`/filings?type=${selectedType}`);
                        }
                      }}
                    >
                      {pieData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.color}
                          stroke="#fff"
                          strokeWidth={2}
                          style={{ cursor: "pointer" }}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomPieTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="text-center mt-4">
              <div className="text-3xl font-bold text-[#2d2926]">
                {totalFilings.toLocaleString()}
              </div>
              <div className="text-sm text-[#2d2926]/50">
                classified filings
              </div>
            </div>
            <div className="mt-5 pt-5 border-t border-[#e8e3dc]">
              <div className="text-xs font-medium text-[#2d2926]/40 uppercase tracking-[0.16em] mb-3">
                Include In Distribution
              </div>
              <div className="space-y-2">
                {filingImpactFilterTypes.map((type) => {
                  const meta = getFilingTaxonomyMeta(type);
                  const isChecked = includedDistributionTypes.includes(type);

                  return (
                    <label
                      key={type}
                      className="flex items-center gap-3 rounded-2xl px-3 py-2 transition-colors hover:bg-[#faf8f5]"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {
                          setIncludedDistributionTypes((current) =>
                            current.includes(type)
                              ? current.filter((value) => value !== type)
                              : [...current, type],
                          );
                        }}
                        className="h-4 w-4 rounded border-[#d8cec2]"
                        style={{ accentColor: meta.color }}
                      />
                      <span className="text-lg leading-none">{meta.icon}</span>
                      <span className="text-sm text-[#2d2926]">
                        {meta.label}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Classification Cards */}
          <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
            {loadingClassifications
              ? Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="bg-white rounded-2xl border border-[#e8e3dc] p-5 animate-pulse"
                  >
                    <div className="h-6 w-24 bg-[#f5f1eb] rounded mb-3" />
                    <div className="h-8 w-16 bg-[#f5f1eb] rounded mb-2" />
                    <div className="h-4 w-full bg-[#f5f1eb] rounded" />
                  </div>
                ))
              : displayClassificationData.map((classification) => (
                  <Link
                    key={classification.type}
                    to={`/filings?type=${classification.type}`}
                    className={`bg-white rounded-2xl border p-5 transition-all hover:border-[#c4a77d] hover:shadow-md ${
                      hoveredType === classification.type
                        ? "border-[#3d6b59] shadow-md ring-2 ring-[#3d6b59]/10"
                        : "border-[#e8e3dc]"
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{classification.icon}</span>
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: classification.color }}
                        />
                      </div>
                      <div className="text-right">
                        <div
                          className="text-2xl font-bold"
                          style={{ color: classification.color }}
                        >
                          {classification.count.toLocaleString()}
                        </div>
                        <div className="text-xs text-[#2d2926]/40">total</div>
                      </div>
                    </div>
                    <h4 className="font-semibold text-[#2d2926] mb-1">
                      {classification.label}
                    </h4>
                    <p className="text-sm text-[#2d2926]/50 leading-relaxed">
                      {classification.description}
                    </p>
                    {classification.examples.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {classification.examples.slice(0, 2).map((ex, i) => (
                          <span
                            key={i}
                            className="px-3 py-1 rounded-full text-xs bg-[#f5f1eb] text-[#2d2926]/70"
                          >
                            {ex}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-3 pt-3 border-t border-[#e8e3dc] flex justify-between text-sm">
                      <span className="text-[#2d2926]/40">
                        {classification.count > 0
                          ? `${classification.count12mo} in 12mo`
                          : "Not currently present"}
                      </span>
                      <span className="text-[#3d6b59] font-medium">
                        View filings →
                      </span>
                    </div>
                  </Link>
                ))}
          </div>
        </div>

        {/* Non-Rate Impact Callout */}
        <div className="mt-10 bg-[#3d6b59] rounded-3xl p-8 text-white">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="text-2xl font-semibold mb-2">
                Tracking "Shadow Increases"
              </h3>
              <p className="text-white/70 max-w-xl">
                We separately track non-rate changes that effectively increase
                your costs. In the last 12 months, these filings changed
                deductibles, underwriting rules, or coverage — even when rates
                stayed "flat."
              </p>
            </div>
            <div className="text-right">
              <div className="text-5xl font-bold">{nonRateImpacts}</div>
              <div className="text-white/60 text-sm">
                non-rate filings (12mo)
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
