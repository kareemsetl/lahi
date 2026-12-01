export type FilingImpactType =
  | 'rate_increase'
  | 'rate_decrease'
  | 'deductible_change'
  | 'coverage_restriction'
  | 'coverage_expansion'
  | 'underwriting_tightening'
  | 'underwriting_relief'
  | 'mitigation_credit_change'
  | 'informational_or_unclear';

export type FilingImpactAnalysis = {
  primaryImpactType: FilingImpactType;
  impactBadges: string[];
  impactSummary: string;
  effectiveDateLabel: string | null;
  changeDirection: 'increase' | 'decrease' | 'flat' | 'unclear';
  isRateChange: boolean;
  isShadowIncrease: boolean;
};

export type FilingRow = {
  filingType: string | null;
  filingProvision: string | null;
  description: string | null;
  requestedChangePct: string | null;
  finalChangePct: string | null;
  effectiveDateNew: string | Date | null;
  effectiveDateRenewal: string | Date | null;
  filingStatus: string | null;
};

type FilingSignal = {
  type: FilingImpactType;
  badges: string[];
  summary: string;
  isShadowIncrease: boolean;
};

const DEDUCTIBLE_KEYWORDS = ['deductible', 'wind', 'hail', 'hurricane', 'named storm', 'all peril'];
const MITIGATION_KEYWORDS = ['fortified', 'mitigation', 'discount', 'credit', 'ibhs'];
const UNDERWRITING_TIGHTENING_KEYWORDS = [
  'roof age',
  'ineligible',
  'ineligibility',
  'underwriting restriction',
  'restrict eligibility',
  'inspection required',
  'inspection requirement',
  'stricter',
];
const UNDERWRITING_RELIEF_KEYWORDS = [
  'expanded eligibility',
  'broaden eligibility',
  'eligibility expansion',
  'inspection waiver',
  'relaxed underwriting',
  'underwriting relief',
];
const COVERAGE_EXPANSION_KEYWORDS = [
  'expanded coverage',
  'coverage enhancement',
  'broadened coverage',
  'additional protection',
  'coverage expansion',
];
const COVERAGE_RESTRICTION_KEYWORDS = [
  'exclusion',
  'actual cash value',
  'acv',
  'limitation',
  'restrict',
  'excluded',
  'sublimit',
  'actual cash settlement',
];

function parseNumericChange(value: string | null) {
  if (!value) return null;

  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function containsAny(text: string, keywords: string[]) {
  return keywords.some((keyword) => text.includes(keyword));
}

function formatEffectiveDate(dateValue: string | Date | null) {
  if (!dateValue) return null;

  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;

  return date.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getEffectiveDateLabel(filing: FilingRow) {
  const renewalDate = formatEffectiveDate(filing.effectiveDateRenewal);
  const newDate = formatEffectiveDate(filing.effectiveDateNew);

  if (renewalDate && newDate) {
    if (renewalDate === newDate) {
      return `Likely effective for new business and renewals on ${renewalDate}.`;
    }

    return `Likely effective for new business on ${newDate} and renewals on ${renewalDate}.`;
  }

  if (renewalDate) {
    return `Likely affects renewals starting ${renewalDate}.`;
  }

  if (newDate) {
    return `Likely affects new business starting ${newDate}.`;
  }

  return null;
}

function dedupeBadges(badges: string[]) {
  return Array.from(new Set(badges));
}

function detectNonRateSignals(filingText: string): FilingSignal[] {
  const signals: FilingSignal[] = [];

  if (containsAny(filingText, DEDUCTIBLE_KEYWORDS)) {
    signals.push({
      type: 'deductible_change',
      badges: ['Deductible'],
      summary: 'This filing appears to change deductible terms, which can raise out-of-pocket costs even if the headline rate looks flat.',
      isShadowIncrease: true,
    });
  }

  if (containsAny(filingText, MITIGATION_KEYWORDS)) {
    signals.push({
      type: 'mitigation_credit_change',
      badges: ['Discounts'],
      summary: 'This filing appears to change mitigation or discount treatment, which may affect premium credits for some homeowners.',
      isShadowIncrease: true,
    });
  }

  if (containsAny(filingText, UNDERWRITING_RELIEF_KEYWORDS)) {
    signals.push({
      type: 'underwriting_relief',
      badges: ['Eligibility'],
      summary: 'This filing appears to ease eligibility or underwriting rules for some homes.',
      isShadowIncrease: false,
    });
  } else if (containsAny(filingText, UNDERWRITING_TIGHTENING_KEYWORDS) || containsAny(filingText, ['underwriting', 'eligibility', 'inspection'])) {
    signals.push({
      type: 'underwriting_tightening',
      badges: ['Eligibility'],
      summary: 'This filing appears to tighten underwriting or eligibility rules for some homes.',
      isShadowIncrease: true,
    });
  }

  if (containsAny(filingText, COVERAGE_EXPANSION_KEYWORDS)) {
    signals.push({
      type: 'coverage_expansion',
      badges: ['Coverage'],
      summary: 'This filing appears to expand or improve coverage terms for homeowners.',
      isShadowIncrease: false,
    });
  } else if (containsAny(filingText, COVERAGE_RESTRICTION_KEYWORDS)) {
    signals.push({
      type: 'coverage_restriction',
      badges: ['Coverage'],
      summary: 'This filing appears to narrow coverage or add limitations that homeowners should review carefully.',
      isShadowIncrease: true,
    });
  }

  return signals;
}

export function analyzeFilingImpact(filing: FilingRow): FilingImpactAnalysis {
  const filingText = [
    filing.filingType,
    filing.filingProvision,
    filing.description,
    filing.filingStatus,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const finalChange = parseNumericChange(filing.finalChangePct);
  const requestedChange = parseNumericChange(filing.requestedChangePct);
  const effectiveDateLabel = getEffectiveDateLabel(filing);
  const isPending = filing.filingStatus?.toLowerCase().includes('pending') ?? false;
  const nonRateSignals = detectNonRateSignals(filingText);
  const primaryNonRateSignal = nonRateSignals[0] ?? null;
  const nonRateBadges = nonRateSignals.flatMap((signal) => signal.badges);
  const hasNegativeNonRateSignal = nonRateSignals.some((signal) => signal.isShadowIncrease);

  if (finalChange !== null) {
    if (finalChange > 0) {
      return {
        primaryImpactType: 'rate_increase',
        impactBadges: dedupeBadges(['Price', ...nonRateBadges]),
        impactSummary: hasNegativeNonRateSignal
          ? 'This filing appears to increase homeowners pricing and may also worsen deductibles, coverage, or eligibility terms.'
          : 'This filing appears to increase homeowners pricing for this carrier.',
        effectiveDateLabel,
        changeDirection: 'increase',
        isRateChange: true,
        isShadowIncrease: hasNegativeNonRateSignal,
      };
    }

    if (finalChange < 0) {
      return {
        primaryImpactType: 'rate_decrease',
        impactBadges: dedupeBadges(['Price', ...nonRateBadges]),
        impactSummary: hasNegativeNonRateSignal
          ? 'This filing appears to reduce pricing, but homeowners should still review related deductible, coverage, or eligibility changes.'
          : 'This filing appears to reduce homeowners pricing for this carrier.',
        effectiveDateLabel,
        changeDirection: 'decrease',
        isRateChange: true,
        isShadowIncrease: hasNegativeNonRateSignal,
      };
    }
  }

  if (requestedChange !== null) {
    if (requestedChange > 0) {
      return {
        primaryImpactType: 'rate_increase',
        impactBadges: dedupeBadges(['Price', 'Monitor', ...nonRateBadges]),
        impactSummary: hasNegativeNonRateSignal
          ? 'This filing requests a price increase and may also change deductibles, coverage, or eligibility terms before final approval.'
          : isPending
            ? 'This filing requests a price increase, but it is still pending and could change before approval.'
            : 'This filing requests a price increase, though the final approved outcome is not surfaced here yet.',
        effectiveDateLabel,
        changeDirection: 'increase',
        isRateChange: true,
        isShadowIncrease: hasNegativeNonRateSignal,
      };
    }

    if (requestedChange < 0) {
      return {
        primaryImpactType: 'rate_decrease',
        impactBadges: dedupeBadges(['Price', 'Monitor', ...nonRateBadges]),
        impactSummary: hasNegativeNonRateSignal
          ? 'This filing requests a price decrease, but related deductible, coverage, or eligibility changes could still matter for homeowners.'
          : isPending
            ? 'This filing requests a price decrease, but it is still pending and could change before approval.'
            : 'This filing requests a price decrease, though the final approved outcome is not surfaced here yet.',
        effectiveDateLabel,
        changeDirection: 'decrease',
        isRateChange: true,
        isShadowIncrease: hasNegativeNonRateSignal,
      };
    }
  }

  if (primaryNonRateSignal) {
    return {
      primaryImpactType: primaryNonRateSignal.type,
      impactBadges: dedupeBadges(primaryNonRateSignal.badges),
      impactSummary: primaryNonRateSignal.summary,
      effectiveDateLabel,
      changeDirection: 'unclear',
      isRateChange: false,
      isShadowIncrease: primaryNonRateSignal.isShadowIncrease,
    };
  }

  return {
    primaryImpactType: 'informational_or_unclear',
    impactBadges: ['Monitor'],
    impactSummary: 'This filing does not surface a clear homeowner impact from the parsed snapshot, so it is best treated as something to monitor.',
    effectiveDateLabel,
    changeDirection: finalChange === 0 || requestedChange === 0 ? 'flat' : 'unclear',
    isRateChange: false,
    isShadowIncrease: false,
  };
}
