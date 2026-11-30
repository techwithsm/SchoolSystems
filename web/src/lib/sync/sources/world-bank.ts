import { fetchJson } from '../http';
import { stableId } from '../ids';
import { applyProfileFacts, listCountries, type ProfileFact, type ProfileFactField } from '../profile-facts';
import type { SourceInput } from '../citations';
import type { SyncSource } from '../types';

/**
 * World Bank Indicators API (https://api.worldbank.org/v2). Free, no key.
 * Pulls the most recent observed value per country for each indicator.
 */
const INDICATORS: { code: string; field: ProfileFactField; title: string }[] = [
  { code: 'SE.XPD.TOTL.GD.ZS', field: 'public_spending_pct_gdp', title: 'Government expenditure on education, total (% of GDP)' },
  { code: 'SE.ADT.LITR.ZS', field: 'literacy_rate_pct', title: 'Literacy rate, adult total (% of people ages 15 and above)' },
  { code: 'SE.PRM.PRIV.ZS', field: 'private_enrollment_pct', title: 'School enrollment, primary, private (% of total primary)' },
];

/** Years fetched per indicator: enough to find the latest observation. */
const YEARS_BACK = 15;

interface WbRow {
  countryiso3code: string;
  date: string;
  value: number | null;
}

/**
 * The most recent value and the year it was really observed. The World Bank
 * series sometimes repeat the last observation in later years (e.g. Mexico's
 * private primary enrolment: 10.1812295913696 for both 2024 and 2025). An
 * identical value in consecutive years is treated as carried forward, so the
 * reference year is the first year of that run (2024), not the latest (2025).
 */
export function latestObservation(series: { year: number; value: number | null }[]): { year: number; value: number } | null {
  const points = series
    .filter((p): p is { year: number; value: number } => p.value !== null && Number.isFinite(p.value) && Number.isFinite(p.year))
    .sort((a, b) => b.year - a.year);
  if (!points.length) return null;
  let latest = points[0];
  for (const p of points.slice(1)) {
    if (p.year === latest.year - 1 && p.value === latest.value) latest = p;
    else break;
  }
  return { year: latest.year, value: latest.value };
}

export const worldBankSource: SyncSource = {
  key: 'world_bank',
  label: 'World Bank indicators',
  description:
    'Education spending (% of GDP), adult literacy rate and private primary enrolment share for every country, with the year each value was observed (values the World Bank carries forward keep their original year).',

  async run(ctx) {
    const countries = await listCountries(ctx);
    const iso2ByIso3 = new Map(countries.map((c) => [c.iso3, c.iso2]));
    const thisYear = new Date().getUTCFullYear();

    const sources: SourceInput[] = [];
    const facts: ProfileFact[] = [];

    for (const ind of INDICATORS) {
      const sourceKey = `wb_${ind.code}`;
      const sourceId = stableId(`API/src/${sourceKey}`);
      sources.push({
        id: sourceId,
        title: ind.title,
        url: `https://data.worldbank.org/indicator/${ind.code}`,
        publisher: 'World Bank',
        source_type_code: 'world_bank',
        country_iso2: null,
        accessed_on: ctx.today,
        notes: 'Synced automatically from the World Bank Indicators API (most recent observed value; carried-forward repeats keep their original year).',
      });

      // Several years per country, in chunks of countries (URL length).
      const byCountry = new Map<string, { year: number; value: number | null }[]>();
      for (let i = 0; i < countries.length; i += 60) {
        const iso3List = countries
          .slice(i, i + 60)
          .map((c) => c.iso3)
          .join(';');
        const url = `https://api.worldbank.org/v2/country/${iso3List}/indicator/${ind.code}?format=json&date=${thisYear - YEARS_BACK}:${thisYear}&per_page=20000`;
        const body = await fetchJson<[unknown, WbRow[] | null]>(url);
        if (!Array.isArray(body)) ctx.warn(`${ind.code}: unexpected response shape`);
        for (const r of Array.isArray(body) ? (body[1] ?? []) : []) {
          const list = byCountry.get(r.countryiso3code) ?? [];
          list.push({ year: Number(r.date), value: r.value });
          byCountry.set(r.countryiso3code, list);
        }
      }

      let found = 0;
      let carried = 0;
      for (const [iso3, series] of byCountry) {
        const iso2 = iso2ByIso3.get(iso3);
        const obs = iso2 ? latestObservation(series) : null;
        if (!iso2 || !obs) continue;
        found++;
        const newestYear = Math.max(...series.filter((p) => p.value !== null).map((p) => p.year));
        if (obs.year !== newestYear) carried++;
        facts.push({
          countryIso2: iso2,
          field: ind.field,
          value: Math.round(obs.value * 100) / 100,
          year: obs.year,
          sourceId,
          sourceKey,
        });
      }
      if (found < countries.length) ctx.warn(`${ind.code}: no value for ${countries.length - found} of ${countries.length} countries`);
      if (carried) ctx.warn(`${ind.code}: ${carried} countries had the last value repeated in later years; their original year is used.`);
    }

    await applyProfileFacts(ctx, sources, facts);
  },
};
