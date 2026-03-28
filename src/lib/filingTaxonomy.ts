export type FilingTaxonomyType =
  | 'rate_increase'
  | 'rate_decrease'
  | 'flat'
  | 'deductible_change'
  | 'coverage_restriction'
  | 'coverage_expansion'
  | 'underwriting_tightening'
  | 'underwriting_relief'
  | 'mitigation_credit_change'
  | 'informational_or_unclear';

export type ImpactBadge = 'Price' | 'Deductible' | 'Coverage' | 'Eligibility' | 'Discounts' | 'Monitor';

type FilingTaxonomyMeta = {
  label: string;
  description: string;
  icon: string;
  color: string;
  examples: string[];
  toneClass: string;
};

const fallbackTaxonomyMeta: FilingTaxonomyMeta = {
  label: 'Other Filing Type',
  description: 'Other filing type',
  icon: '📄',
  color: '#888',
  examples: [],
  toneClass: 'border-[#e8e3dc] bg-[#faf8f5]',
};

export const filingTaxonomyMeta: Record<FilingTaxonomyType, FilingTaxonomyMeta> = {
  rate_increase: {
    label: 'Rate Increases',
    description: 'Direct premium increases approved by LDI',
    icon: '📈',
    color: '#e67e5a',
    examples: ['Overall rate revision', 'Premium adjustment', 'Base rate change'],
    toneClass: 'border-[#e67e5a]/20 bg-[#fff8f5]',
  },
  rate_decrease: {
    label: 'Rate Decreases',
    description: 'Premium reductions for homeowners policies',
    icon: '📉',
    color: '#3d6b59',
    examples: ['Competitive adjustment', 'Loss ratio improvement'],
    toneClass: 'border-[#3d6b59]/20 bg-[#f7fbf9]',
  },
  flat: {
    label: 'No Change',
    description: 'Filings with 0% rate impact',
    icon: '➡️',
    color: '#8db58a',
    examples: ['Rule update only', 'Form revision'],
    toneClass: 'border-[#e8e3dc] bg-[#faf8f5]',
  },
  deductible_change: {
    label: 'Deductible Changes',
    description: 'Changes to wind, hail, hurricane, or standard deductibles',
    icon: '🎯',
    color: '#c4a77d',
    examples: ['Wind/hail deductible increase', 'Hurricane deductible revision'],
    toneClass: 'border-[#c4a77d]/20 bg-[#fffcf7]',
  },
  coverage_restriction: {
    label: 'Coverage Restrictions',
    description: 'New exclusions or reduced coverage limits',
    icon: '🚫',
    color: '#5a7a9a',
    examples: ['Cosmetic damage exclusion', 'ACV roof settlement'],
    toneClass: 'border-[#5a7a9a]/15 bg-[#f7f9fc]',
  },
  coverage_expansion: {
    label: 'Coverage Expansions',
    description: 'Broader coverage terms or improved homeowner protections',
    icon: '🛡️',
    color: '#3d6b59',
    examples: ['Coverage enhancement', 'Broadened protection'],
    toneClass: 'border-[#3d6b59]/15 bg-[#f7fbf9]',
  },
  underwriting_tightening: {
    label: 'Underwriting Changes',
    description: 'Stricter eligibility rules, inspections, or restrictions',
    icon: '📋',
    color: '#7a5a8a',
    examples: ['Roof age requirements', 'Coastal restrictions'],
    toneClass: 'border-[#7a5a8a]/15 bg-[#faf8fc]',
  },
  underwriting_relief: {
    label: 'Underwriting Relief',
    description: 'Easier eligibility rules or fewer underwriting restrictions',
    icon: '✅',
    color: '#3d6b59',
    examples: ['Eligibility expansion', 'Inspection relief'],
    toneClass: 'border-[#3d6b59]/15 bg-[#f7fbf9]',
  },
  mitigation_credit_change: {
    label: 'Mitigation Credit Changes',
    description: 'Changes to discounts for FORTIFIED, wind mitigation, and similar credits',
    icon: '🏠',
    color: '#9a6b3a',
    examples: ['FORTIFIED credit changes', 'Wind mitigation discount'],
    toneClass: 'border-[#9a6b3a]/15 bg-[#fcfaf7]',
  },
  informational_or_unclear: {
    label: 'Monitor',
    description: 'The filing does not surface a clear homeowner impact from the parsed snapshot',
    icon: '👀',
    color: '#2d2926',
    examples: ['Informational update', 'Unclear filing language'],
    toneClass: 'border-[#e8e3dc] bg-[#faf8f5]',
  },
};

export const impactBadgeStyles: Record<ImpactBadge, string> = {
  Price: 'text-[#e67e5a] bg-[#e67e5a]/10',
  Deductible: 'text-[#c4a77d] bg-[#c4a77d]/15',
  Coverage: 'text-[#5a7a9a] bg-[#5a7a9a]/10',
  Eligibility: 'text-[#7a5a8a] bg-[#7a5a8a]/10',
  Discounts: 'text-[#3d6b59] bg-[#3d6b59]/10',
  Monitor: 'text-[#2d2926]/60 bg-[#f5f1eb]',
};

export const filingImpactFilterTypes: Exclude<FilingTaxonomyType, 'flat'>[] = [
  'rate_increase',
  'rate_decrease',
  'deductible_change',
  'coverage_restriction',
  'coverage_expansion',
  'underwriting_tightening',
  'underwriting_relief',
  'mitigation_credit_change',
  'informational_or_unclear',
];

export function getFilingTaxonomyMeta(type: string): FilingTaxonomyMeta {
  return filingTaxonomyMeta[type as FilingTaxonomyType] ?? {
    ...fallbackTaxonomyMeta,
    label: type,
  };
}
