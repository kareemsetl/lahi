/**
 * About Page - Methodology and project information
 */

export default function About() {
  return (
    <div className="px-6 py-12">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-16">
          <h1 className="text-4xl font-semibold mb-4">About LAHI</h1>
          <p className="text-[#2d2926]/60 text-xl">
            Making Louisiana insurance data accessible and understandable.
          </p>
        </div>

        {/* Mission */}
        <section className="mb-16">
          <div className="bg-[#3d6b59] text-white rounded-3xl p-12">
            <h2 className="text-2xl font-semibold mb-4">Our Mission</h2>
            <p className="text-white/80 text-lg leading-relaxed">
              Louisiana homeowners face some of the highest insurance rates in the nation, 
              and the situation is getting worse every year. We believe transparency is the 
              first step toward fixing a broken market. LAHI tracks every rate filing, 
              calculates cumulative impacts, and presents the data in a way that anyone can understand.
            </p>
          </div>
        </section>

        {/* How it works */}
        <section className="mb-16">
          <h2 className="text-2xl font-semibold mb-8">How We Calculate Cumulative Rates</h2>
          
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-[#e8e3dc] p-8">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-[#3d6b59] text-white flex items-center justify-center font-bold">
                  1
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">We pull every rate filing</h3>
                  <p className="text-[#2d2926]/60">
                    Insurance companies must file rate changes with the Louisiana Department 
                    of Insurance through SERFF (System for Electronic Rates & Forms Filing). 
                    We monitor these filings daily.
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
                  <h3 className="text-lg font-semibold mb-2">We compound the increases</h3>
                  <p className="text-[#2d2926]/60">
                    Unlike simple addition, we apply each rate change to the already-increased 
                    premium. If your rate goes up 10% then 15%, you don't pay 25% more — 
                    you pay 26.5% more. This reflects reality.
                  </p>
                  <div className="mt-4 p-4 bg-[#f5f1eb] rounded-xl font-mono text-sm">
                    cumulative = (1 + r₁) × (1 + r₂) × ... × (1 + rₙ) - 1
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
                  <h3 className="text-lg font-semibold mb-2">We track by effective date</h3>
                  <p className="text-[#2d2926]/60">
                    We use the actual effective date of each rate change, not when it was 
                    filed or approved. This gives an accurate picture of when rates actually 
                    changed for policyholders.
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
                  <h3 className="text-lg font-semibold mb-2">We present it clearly</h3>
                  <p className="text-[#2d2926]/60">
                    No insurance jargon, no hidden complexity. Just clear numbers and 
                    visualizations that show the real impact on Louisiana homeowners.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Data Sources */}
        <section className="mb-16">
          <h2 className="text-2xl font-semibold mb-8">Data Sources</h2>
          
          <div className="grid grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6">
              <h3 className="font-semibold mb-2">SERFF Filing Access</h3>
              <p className="text-sm text-[#2d2926]/60 mb-4">
                Official rate filings from the Louisiana Department of Insurance.
              </p>
              <a 
                href="https://filingaccess.serff.com/sfa/home/LA" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-[#3d6b59] text-sm hover:underline"
              >
                filingaccess.serff.com →
              </a>
            </div>

            <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6">
              <h3 className="font-semibold mb-2">Louisiana Dept. of Insurance</h3>
              <p className="text-sm text-[#2d2926]/60 mb-4">
                Regulatory information and consumer resources.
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
              <h3 className="font-semibold mb-2">NAIC Consumer Information</h3>
              <p className="text-sm text-[#2d2926]/60 mb-4">
                National insurance carrier data and complaint ratios.
              </p>
              <a 
                href="https://content.naic.org/cis_consumer_information.htm" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-[#3d6b59] text-sm hover:underline"
              >
                naic.org →
              </a>
            </div>

            <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6">
              <h3 className="font-semibold mb-2">Public Records</h3>
              <p className="text-sm text-[#2d2926]/60 mb-4">
                Additional context from LDI press releases and public filings.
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
                  <strong>Filed rates ≠ your actual premium.</strong> Your individual premium 
                  depends on many factors including your home's specifics, claims history, 
                  and coverage amounts.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-[#c4a77d] font-bold">•</span>
                <span>
                  <strong>We track homeowners insurance only.</strong> Flood insurance is 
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
