/**
 * Country indicators shown in the app: one definition each (label, unit,
 * meaning and source), used by the country pages, the comparison and the
 * methodology page so every figure is explained the same way.
 */
export interface IndicatorDef {
  key: 'compulsory_years' | 'compulsory_ages' | 'public_spending_pct_gdp' | 'private_enrollment_pct' | 'literacy_rate_pct';
  label: string;
  unit: string;
  definition: string;
  source: string;
  sourceUrl: string;
  group: 'structure' | 'spending' | 'outcomes';
}

export const INDICATORS: IndicatorDef[] = [
  {
    key: 'compulsory_years',
    label: 'Years of compulsory education',
    unit: 'years',
    definition: 'Number of years that children are legally obliged to attend school (not the total length of schooling).',
    source: 'UNESCO Institute for Statistics, indicator 400',
    sourceUrl: 'https://uis.unesco.org/',
    group: 'structure',
  },
  {
    key: 'compulsory_ages',
    label: 'Compulsory school ages',
    unit: 'age in years',
    definition: 'Official age at which compulsory education starts and ends.',
    source: 'UNESCO Institute for Statistics, indicator 401, or the country’s education law',
    sourceUrl: 'https://uis.unesco.org/',
    group: 'structure',
  },
  {
    key: 'public_spending_pct_gdp',
    label: 'Public spending on education',
    unit: '% of GDP',
    definition: 'Government expenditure on education (all levels, current and capital) as a share of gross domestic product.',
    source: 'World Bank, SE.XPD.TOTL.GD.ZS (from UNESCO UIS)',
    sourceUrl: 'https://data.worldbank.org/indicator/SE.XPD.TOTL.GD.ZS',
    group: 'spending',
  },
  {
    key: 'private_enrollment_pct',
    label: 'Primary pupils in private schools',
    unit: '% of primary enrolment',
    definition: 'Share of all primary-school pupils enrolled in privately managed schools.',
    source: 'World Bank, SE.PRM.PRIV.ZS (from UNESCO UIS)',
    sourceUrl: 'https://data.worldbank.org/indicator/SE.PRM.PRIV.ZS',
    group: 'structure',
  },
  {
    key: 'literacy_rate_pct',
    label: 'Adult literacy',
    unit: '% of people aged 15+',
    definition: 'Share of people aged 15 and over who can read and write a short simple statement about their everyday life.',
    source: 'World Bank, SE.ADT.LITR.ZS (from UNESCO UIS)',
    sourceUrl: 'https://data.worldbank.org/indicator/SE.ADT.LITR.ZS',
    group: 'outcomes',
  },
];

export const INDICATOR = Object.fromEntries(INDICATORS.map((i) => [i.key, i])) as Record<IndicatorDef['key'], IndicatorDef>;

export const GROUP_LABELS: Record<IndicatorDef['group'], string> = {
  structure: 'Structure of the school system',
  spending: 'Spending',
  outcomes: 'Outcomes',
};

/** "Reference years differ (2008–2023)" when values compared side by side come from different years. */
export function yearSpread(years: (number | null | undefined)[]): string | null {
  const ys = [...new Set(years.filter((y): y is number => typeof y === 'number'))].sort();
  if (ys.length < 2) return null;
  return `Reference years differ (${ys[0]}–${ys[ys.length - 1]}): compare with care.`;
}
