/**
 * About Page - Methodology and project information
 */

export default function About() {
  return (
    <div className="px-6 py-12">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-16">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#3d6b59]/10 px-4 py-2 text-sm text-[#3d6b59] mb-5">
            <span className="h-2 w-2 rounded-full bg-[#3d6b59]" />
            Methodology and scope
          </div>
          <h1 className="text-4xl font-semibold mb-4">About LAHI</h1>
          <p className="max-w-3xl text-xl leading-relaxed text-[#2d2926]/60">
            LAHI helps Louisiana homeowners understand insurance filings in plain English.
            The goal is not to overwhelm you with regulatory detail. It is to surface the changes
            most likely to affect what you pay, what is covered, and whether your home still qualifies.
          </p>
        </div>

        {/* What this site is for */}
        <section className="mb-16">
          <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-3xl border border-[#e8e3dc] bg-white p-10">
              <h2 className="text-2xl font-semibold mb-4">What LAHI is designed to answer</h2>
              <div className="space-y-4 text-[#2d2926]/70 leading-relaxed">
                <p>Most filing databases tell you that a filing exists. LAHI tries to tell you why it matters.</p>
                <p>
                  A homeowner usually needs fast answers to a few practical questions: Is my carrier pushing
                  prices up or down? Are deductibles changing? Is coverage narrowing? Are underwriting rules
                  getting stricter?
                </p>
                <p>
                  That is why LAHI emphasizes homeowner impact categories and plain-language summaries rather
                  than raw filing jargon alone.
                </p>
              </div>
            </div>

            <div className="rounded-3xl bg-[#f5f1eb] p-10">
              <h3 className="text-lg font-semibold mb-4">The core signals we surface</h3>
              <ul className="space-y-3 text-sm text-[#2d2926]/70">
                <li><strong className="text-[#2d2926]">Price:</strong> requested and approved rate movement</li>
                <li><strong className="text-[#2d2926]">Deductibles:</strong> changes that can raise out-of-pocket costs</li>
                <li><strong className="text-[#2d2926]">Coverage:</strong> restrictions, exclusions, or expansions</li>
                <li><strong className="text-[#2d2926]">Eligibility:</strong> tighter or looser underwriting standards</li>
              </ul>
            </div>
          </div>
        </section>

        {/* What homeowners should know */}
        <section className="mb-16">
          <h2 className="text-2xl font-semibold mb-8">What matters most in a filing</h2>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-[#e8e3dc] bg-white p-8">
              <h3 className="text-lg font-semibold mb-3">Headline rates are not the whole story</h3>
              <p className="text-[#2d2926]/60 leading-relaxed">
                A filing can look mild on the surface and still worsen the policy by increasing deductibles,
                narrowing roof or wind treatment, or adding stricter eligibility rules.
              </p>
            </div>

            <div className="rounded-2xl border border-[#e8e3dc] bg-white p-8">
              <h3 className="text-lg font-semibold mb-3">Timing matters</h3>
              <p className="text-[#2d2926]/60 leading-relaxed">
                A filing may be received on one date, approved later, and only affect new business or renewals
                after that. LAHI tries to preserve that timing context where the filing surfaces it.
              </p>
            </div>

            <div className="rounded-2xl border border-[#e8e3dc] bg-white p-8">
              <h3 className="text-lg font-semibold mb-3">Compounding matters too</h3>
              <p className="text-[#2d2926]/60 leading-relaxed">
                Multiple approved changes do not simply add together. Over time, cumulative movement can be
                meaningfully larger than a quick mental estimate.
              </p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="mb-16">
          <h2 className="text-2xl font-semibold mb-8">How the analysis works</h2>

          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-[#e8e3dc] p-8">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-[#3d6b59] text-white flex items-center justify-center font-bold">
                  1
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">We collect and normalize filing records</h3>
                  <p className="text-[#2d2926]/60">
                    We ingest Louisiana filing records into a structured dataset so that carrier names,
                    dates, surfaced rate changes, and related filing details can be compared consistently.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#e8e3dc] p-8">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-[#3d6b59] text-white flex items-center justify-center font-bold">
                  2
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">We calculate cumulative rate movement</h3>
                  <p className="text-[#2d2926]/60">
                    Instead of simply adding percentages, we compound sequential changes to better reflect
                    how repeated rate movement affects the premium base over time.
                  </p>
                  <div className="mt-4 p-4 bg-[#f5f1eb] rounded-xl font-mono text-sm">
                    cumulative = (1 + r1) * (1 + r2) * ... * (1 + rn) - 1
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#e8e3dc] p-8">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-[#3d6b59] text-white flex items-center justify-center font-bold">
                  3
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">We classify filings by homeowner impact</h3>
                  <p className="text-[#2d2926]/60">
                    We use first-pass rules to identify likely price changes, deductible changes, coverage
                    restrictions, and underwriting changes. Those labels are there to help users prioritize
                    review, not to replace reading the filing itself.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#e8e3dc] p-8">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-[#3d6b59] text-white flex items-center justify-center font-bold">
                  4
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">We preserve timing and filing context</h3>
                  <p className="text-[#2d2926]/60">
                    When surfaced in the source data, LAHI distinguishes between filing dates, action dates,
                    and likely effective dates for new business or renewals so homeowners can better judge
                    when a change may matter.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Data Sources */}
        <section className="mb-16">
          <h2 className="text-2xl font-semibold mb-8">Data Sources</h2>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6">
              <h3 className="font-semibold mb-2">Louisiana Department of Insurance</h3>
              <p className="text-sm text-[#2d2926]/60 mb-4 leading-relaxed">
                Primary regulatory context, public-facing insurance information, and related Louisiana market materials.
              </p>
              <a
                href="https://www.ldi.la.gov"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#3d6b59] text-sm hover:underline"
              >
                ldi.la.gov →
              </a>
            </div>

            <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6">
              <h3 className="font-semibold mb-2">Public Records</h3>
              <p className="text-sm text-[#2d2926]/60 mb-4 leading-relaxed">
                Additional context from public filings, notices, and related materials that help interpret what
                carriers are changing and when those changes may take effect.
              </p>
              <a
                href="http://www.ldi.la.gov/public-records"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#3d6b59] text-sm hover:underline"
              >
                LDI Public Records →
              </a>
            </div>
          </div>
        </section>

        {/* Limitations */}
        <section className="mb-16">
          <h2 className="text-2xl font-semibold mb-8">Important Notes</h2>

          <div className="bg-[#f5f1eb] rounded-2xl p-8">
            <ul className="space-y-4 text-[#2d2926]/70">
              <li className="flex items-start gap-3">
                <span className="text-[#c4a77d] font-bold">•</span>
                <span>
                  <strong>Filed rates do not equal your exact premium.</strong> Your individual premium
                  depends on many factors including your home's specifics, claims history,
                  and coverage amounts.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-[#c4a77d] font-bold">•</span>
                <span>
                  <strong>We track homeowners-focused filings only.</strong> Flood insurance is
                  separate (NFIP or private flood) and not included in these calculations.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-[#c4a77d] font-bold">•</span>
                <span>
                  <strong>Some carriers have limited data.</strong> Newer carriers or those
                  with few filings may not have enough history for meaningful cumulative calculations.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-[#c4a77d] font-bold">•</span>
                <span>
                  <strong>Classification is directional, not final legal interpretation.</strong> Filing labels
                  help users triage review quickly, but the underlying filing record remains the source of truth.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-[#c4a77d] font-bold">•</span>
                <span>
                  <strong>This is informational only.</strong> LAHI is not licensed to provide
                  insurance advice. Consult with a licensed insurance professional for decisions
                  about your coverage.
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* Contact */}
        <section>
          <div className="text-center">
            <h2 className="text-2xl font-semibold mb-4">Questions or Feedback?</h2>
            <p className="text-[#2d2926]/60 mb-6">
              We're building this tool to help Louisiana homeowners. Let us know how we can improve.
            </p>
            <a 
              href="mailto:hello@lahi.la"
              className="inline-block px-8 py-4 bg-[#3d6b59] text-white rounded-full font-medium hover:bg-[#2d5445] transition-colors"
            >
              Get in touch
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
