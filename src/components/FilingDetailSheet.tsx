import { useEffect } from "react";
import type { Filing } from "../api/client";
import {
  getFilingTaxonomyMeta,
  impactBadgeStyles,
} from "../lib/filingTaxonomy";

const statusColors: Record<string, string> = {
  Approved: "text-[#3d6b59] bg-[#3d6b59]/10",
  "Approved - Amended Rate": "text-[#3d6b59] bg-[#3d6b59]/10",
  "Approved - Corrected Rate": "text-[#3d6b59] bg-[#3d6b59]/10",
  "Approved - Amended Other": "text-[#3d6b59] bg-[#3d6b59]/10",
  Pending: "text-[#c4a77d] bg-[#c4a77d]/10",
  Acknowledged: "text-[#c4a77d] bg-[#c4a77d]/10",
  "Meets Requirements": "text-[#c4a77d] bg-[#c4a77d]/10",
  Withdrawn: "text-[#2d2926]/40 bg-[#2d2926]/5",
  Disapproved: "text-[#e67e5a] bg-[#e67e5a]/10",
};

function formatDate(value: string | null) {
  if (!value) return "Not In Filing";
  return new Date(value).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatPercent(value: string | null) {
  if (!value) return "Not In Filing";
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) return value;
  return `${parsed >= 0 ? "+" : ""}${parsed.toFixed(1)}%`;
}

function formatCurrency(value: string | null) {
  if (!value) return "Not In Filing";
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) return value;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(parsed);
}

function formatCount(value: number | null) {
  if (value === null || value === undefined) return "Not In Filing";
  return value.toLocaleString();
}

function formatText(value: string | null) {
  return value?.trim() || "Not In Filing";
}

function FilingLedgerRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="grid grid-cols-[120px_1fr] gap-3 border-b border-[#dccdb9]/70 py-3 text-sm last:border-b-0">
      <div className="text-[#7d6852] uppercase tracking-[0.16em] text-[10px] font-semibold pt-1">
        {label}
      </div>
      <div
        className={`text-[#2d2926] ${mono ? "font-mono text-[13px] break-all" : ""}`}
      >
        {value}
      </div>
    </div>
  );
}

export function FilingDetailSheet({
  filing,
  open,
  onClose,
}: {
  filing: Filing | null;
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return undefined;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open || !filing) return null;

  const taxonomyMeta = getFilingTaxonomyMeta(filing.primaryImpactType);
  const statusClass =
    Object.entries(statusColors).find(([key]) =>
      filing.filingStatus?.includes(key),
    )?.[1] || "text-[#2d2926]/60 bg-[#f5f1eb]";

  const metadataRows = [
    { label: "Filing #", value: formatText(filing.filingNumber), mono: true },
    {
      label: "SERFF",
      value: formatText(filing.serffTrackingNumber),
      mono: true,
    },
    { label: "Company Ref", value: formatText(filing.companyReference) },
    { label: "State", value: formatText(filing.state) },
    { label: "Line", value: formatText(filing.lineOfBusiness) },
    { label: "Product", value: formatText(filing.productLine) },
    { label: "Type", value: formatText(filing.filingType) },
    { label: "Provision", value: formatText(filing.filingProvision) },
    { label: "Received", value: formatDate(filing.dateReceived) },
    { label: "Action Date", value: formatDate(filing.actionDate) },
    { label: "Effective New", value: formatDate(filing.effectiveDateNew) },
    { label: "Effective Ren.", value: formatDate(filing.effectiveDateRenewal) },
    { label: "Status", value: formatText(filing.filingStatus) },
  ];

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label="Close filing detail"
        onClick={onClose}
        className="absolute inset-0 bg-[#2d2926]/45 backdrop-blur-[2px]"
      />

      <aside className="absolute inset-y-0 right-0 w-full max-w-2xl">
        <div className="relative h-full overflow-hidden border-l border-[#cbb59a] bg-[#efe1cc] shadow-[-24px_0_80px_rgba(45,41,38,0.28)]">
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.42),rgba(255,255,255,0.02)),repeating-linear-gradient(0deg,transparent,transparent_31px,rgba(122,93,65,0.04)_32px)]" />
          <div className="absolute left-6 top-8 flex flex-col gap-6">
            <span className="h-4 w-4 rounded-full border border-[#cbb59a] bg-[#f7efe2]" />
            <span className="h-4 w-4 rounded-full border border-[#cbb59a] bg-[#f7efe2]" />
            <span className="h-4 w-4 rounded-full border border-[#cbb59a] bg-[#f7efe2]" />
          </div>

          <div className="relative h-full overflow-y-auto px-8 pb-10 pl-14 pt-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex rotate-[-2deg] items-center gap-2 rounded-sm border border-[#9a6b3a]/30 bg-[#f6ead7] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#9a6b3a] shadow-sm">
                  File Copy
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#cbb59a] bg-[#f7efe2] text-xl text-[#5c4d3f] transition-colors hover:bg-white"
              >
                ×
              </button>
            </div>

            <section className="relative mb-6 overflow-hidden rounded-[28px] border border-[#d4c1a8] bg-[#f8f1e5] p-6 shadow-[0_12px_30px_rgba(103,79,55,0.08)]">
              <div className="absolute right-5 top-5 rotate-3 rounded-md border border-[#3d6b59]/25 bg-[#3d6b59]/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#3d6b59]">
                Homeowners View
              </div>
              <div className="pr-28">
                <div className="text-xs uppercase tracking-[0.18em] text-[#7d6852]">
                  Carrier
                </div>
                <div className="mt-2 text-2xl font-semibold text-[#2d2926]">
                  {filing.companyName || "Unknown Carrier"}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#efe4d3] px-3 py-1 text-xs font-medium text-[#5c4d3f]">
                    {filing.filingType ||
                      filing.productLine ||
                      filing.lineOfBusiness ||
                      "Filing"}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${statusClass}`}
                  >
                    {filing.filingStatus || "Unknown"}
                  </span>
                  <span className="rounded-full border border-[#d4c1a8] bg-white/80 px-3 py-1 font-mono text-xs text-[#6f5a47]">
                    {filing.serffTrackingNumber ||
                      filing.filingNumber ||
                      `#${filing.id}`}
                  </span>
                </div>
              </div>

              <div className="mt-5 rounded-3xl border border-[#d9cab8] bg-white/55 p-5">
                <div className="flex items-start gap-3">
                  <div className="mt-1 text-2xl">{taxonomyMeta.icon}</div>
                  <div>
                    <div className="text-sm font-semibold text-[#2d2926]">
                      {taxonomyMeta.label}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[#5c4d3f]">
                      {filing.impactSummary}
                    </p>
                    {filing.effectiveDateLabel && (
                      <p className="mt-2 text-xs leading-relaxed text-[#7d6852]">
                        {filing.effectiveDateLabel}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {filing.impactBadges.map((badge) => (
                    <span
                      key={badge}
                      className={`rounded-full px-3 py-1 text-xs font-medium ${impactBadgeStyles[badge] || impactBadgeStyles.Monitor}`}
                    >
                      {badge}
                    </span>
                  ))}
                  {filing.isShadowIncrease && (
                    <span className="rounded-full bg-[#c4a77d]/15 px-3 py-1 text-xs font-medium text-[#9a6b3a]">
                      Shadow increase risk
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 border-t border-dashed border-[#d4c1a8] pt-5">
                <div className="text-xs uppercase tracking-[0.18em] text-[#7d6852]">
                  Filed description
                </div>
                <p className="mt-3 whitespace-pre-wrap text-[15px] leading-7 text-[#2d2926]">
                  {filing.description ||
                    "No description was surfaced for this filing."}
                </p>
              </div>
            </section>

            <section className="mb-6 rounded-[28px] border border-[#d4c1a8] bg-[#f8f1e5] p-6 shadow-[0_12px_30px_rgba(103,79,55,0.08)]">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#2d2926]">
                  Financial Footprint
                </h3>
                <span className="text-[10px] uppercase tracking-[0.22em] text-[#7d6852]">
                  Rates and dollars
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[#dfcfbb] bg-white/70 p-4">
                  <div className="text-xs uppercase tracking-[0.16em] text-[#7d6852]">
                    Approved change
                  </div>
                  <div className="mt-2 text-2xl font-semibold text-[#2d2926]">
                    {formatPercent(filing.finalChangePct)}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#dfcfbb] bg-white/70 p-4">
                  <div className="text-xs uppercase tracking-[0.16em] text-[#7d6852]">
                    Requested change
                  </div>
                  <div className="mt-2 text-2xl font-semibold text-[#2d2926]">
                    {formatPercent(filing.requestedChangePct)}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#dfcfbb] bg-white/70 p-4">
                  <div className="text-xs uppercase tracking-[0.16em] text-[#7d6852]">
                    Approved impact
                  </div>
                  <div className="mt-2 text-xl font-semibold text-[#2d2926]">
                    {formatCurrency(filing.finalImpactDollars)}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#dfcfbb] bg-white/70 p-4">
                  <div className="text-xs uppercase tracking-[0.16em] text-[#7d6852]">
                    Requested impact
                  </div>
                  <div className="mt-2 text-xl font-semibold text-[#2d2926]">
                    {formatCurrency(filing.requestedImpactDollars)}
                  </div>
                </div>
              </div>
              <div className="mt-4 rounded-2xl border border-dashed border-[#d4c1a8] bg-[#fbf6ef] p-4 text-sm text-[#5c4d3f]">
                Policyholders affected:{" "}
                <span className="font-semibold text-[#2d2926]">
                  {formatCount(filing.policyholdersAffected)}
                </span>
              </div>
            </section>

            <section className="rounded-[28px] border border-[#d4c1a8] bg-[#f8f1e5] p-6 shadow-[0_12px_30px_rgba(103,79,55,0.08)]">
              <div className="mb-4 flex items-center justify-between gap-4">
                <h3 className="text-lg font-semibold text-[#2d2926]">
                  Archive Ledger
                </h3>
                <div className="text-[10px] uppercase tracking-[0.22em] text-[#7d6852]">
                  Full surfaced record
                </div>
              </div>

              <div className="rounded-2xl border border-[#dfcfbb] bg-white/75 px-4">
                {metadataRows.map((row) => (
                  <FilingLedgerRow
                    key={row.label}
                    label={row.label}
                    value={row.value}
                    mono={row.mono}
                  />
                ))}
                {filing.sourceUrl && (
                  <div className="grid grid-cols-[120px_1fr] gap-3 border-b border-[#dccdb9]/70 py-3 text-sm last:border-b-0">
                    <div className="text-[#7d6852] uppercase tracking-[0.16em] text-[10px] font-semibold pt-1">
                      Source URL
                    </div>
                    <div>
                      <a
                        href={filing.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all text-[#3d6b59] underline decoration-[#3d6b59]/30 underline-offset-4"
                      >
                        {filing.sourceUrl}
                      </a>
                    </div>
                  </div>
                )}
                {filing.serffTrackingNumber && (
                  <div className="grid grid-cols-[120px_1fr] gap-3 border-b border-[#dccdb9]/70 py-3 text-sm last:border-b-0">
                    <div className="text-[#7d6852] uppercase tracking-[0.16em] text-[10px] font-semibold pt-1">
                      Documents
                    </div>
                    <div className="text-[#2d2926]/70">
                      Rate pages and the actuarial memo are on{" "}
                      <a
                        href="https://filingaccess.serff.com/sfa/home/LA"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#3d6b59] underline decoration-[#3d6b59]/30 underline-offset-4"
                      >
                        SERFF Filing Access
                      </a>
                      : choose Property &amp; Casualty and search SERFF Tracking
                      Number{" "}
                      <span className="font-mono">{filing.serffTrackingNumber}</span>.
                      Recent filings appear there once they close.
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </aside>
    </div>
  );
}
