import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, Check, Info, Plus } from "lucide-react";
import { EducationTimeline } from "@/components/education-timeline";
import { SkeletonBlock } from "@/components/skeletons";
import {
  getCountryDetail,
  getCountryOverviews,
  getSiteStats,
  type CountryDetail,
  type CountryOverview,
} from "@/lib/directory";
import { flag } from "@/lib/flags";

export const metadata: Metadata = {
  title: "Education systems compared",
  description:
    "Compare how education works across countries: compulsory school ages, school year, public spending on education, private schooling and institutions.",
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const MAX_COMPARE = 4;

export default function EducationSystemsPage({
  searchParams,
}: PageProps<"/education-systems">) {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:py-10">
      <header className="max-w-3xl">
        <p className="eyebrow">Education Systems</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
          How education works, country by country
        </h1>
        <p className="mt-3 text-muted">
          Pick up to {MAX_COMPARE} countries to compare compulsory schooling,
          the school year, public spending and the institutions in our
          directory. Every figure comes from a cited source; gaps are shown as
          gaps.
        </p>
      </header>
      <Suspense fallback={<SkeletonBlock className="h-[60vh]" />}>
        <Compare searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Compare({
  searchParams,
}: {
  searchParams: PageProps<"/education-systems">["searchParams"];
}) {
  const sp = await searchParams;
  await connection();
  let countries: CountryOverview[];
  let stats;
  try {
    [countries, stats] = await Promise.all([
      getCountryOverviews(),
      getSiteStats(),
    ]);
  } catch (err) {
    console.error(err);
    return (
      <p className="card p-5 text-ink">
        Country data is not available right now. Please try again later.
      </p>
    );
  }
  if (!countries.length)
    return (
      <p className="card p-5 text-ink">No countries have been published yet.</p>
    );

  const inst = new Map(stats.countries.map((c) => [c.iso2, c]));
  const known = new Set(countries.map((c) => c.iso2));
  const raw = (
    Array.isArray(sp.c) ? sp.c.join(",") : (sp.c ?? "")
  ).toUpperCase();
  let picked = [...new Set(raw.split(",").filter((x) => known.has(x)))].slice(
    0,
    MAX_COMPARE,
  );
  if (!picked.length) {
    // Default: the three countries with the most institutions.
    picked = [...countries]
      .sort(
        (a, b) =>
          (inst.get(b.iso2)?.institutions ?? 0) -
          (inst.get(a.iso2)?.institutions ?? 0),
      )
      .slice(0, 3)
      .map((c) => c.iso2);
  }
  const details = (
    await Promise.all(
      picked.map((iso) => getCountryDetail(iso).catch(() => null)),
    )
  ).filter((d): d is CountryDetail => !!d);
  const hrefWith = (list: string[]) =>
    list.length
      ? `/education-systems?c=${list.join(",")}`
      : "/education-systems";
  const maxSpend = Math.max(
    1,
    ...countries.map((c) => Number(c.public_spending_pct_gdp ?? 0)),
  );

  return (
    <div className="space-y-8">
      {/* Country picker: plain links, works without JavaScript */}
      <section aria-labelledby="pick-title" className="card p-4 sm:p-5">
        <h2 id="pick-title" className="text-sm font-semibold text-ink">
          Countries to compare{" "}
          <span className="font-normal text-muted">
            ({picked.length} of {MAX_COMPARE})
          </span>
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {countries.map((c) => {
            const on = picked.includes(c.iso2);
            const full = !on && picked.length >= MAX_COMPARE;
            const next = on
              ? picked.filter((x) => x !== c.iso2)
              : [...picked, c.iso2];
            return (
              <li key={c.iso2}>
                {full ? (
                  <span
                    className="chip cursor-not-allowed opacity-50"
                    title={`Up to ${MAX_COMPARE} countries`}
                  >
                    <span aria-hidden>{flag(c.iso2)}</span> {c.name}
                  </span>
                ) : (
                  <Link
                    href={hrefWith(next)}
                    scroll={false}
                    aria-pressed={on}
                    className={on ? "chip-active" : "chip hover:bg-subtle"}
                  >
                    <span aria-hidden>{flag(c.iso2)}</span> {c.name}
                    {on ? (
                      <Check className="h-3.5 w-3.5" aria-hidden />
                    ) : (
                      <Plus className="h-3.5 w-3.5 text-muted" aria-hidden />
                    )}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {details.length > 0 && (
        <>
          {/* Compulsory schooling length */}
          <section aria-labelledby="path-title" className="card p-5 sm:p-6">
            <h2 id="path-title" className="section-title">
              Years of compulsory education
            </h2>
            <p className="mt-1 text-sm text-muted">
              How many years children must attend school, with the ages where
              the source gives them.
            </p>
            <div className="mt-6 space-y-3">
              {details.map(({ overview: c }) => (
                <YearsBar
                  key={c.iso2}
                  c={c}
                  max={Math.max(
                    15,
                    ...details.map((d) => d.overview.compulsory_years ?? 0),
                  )}
                />
              ))}
            </div>
          </section>

          {/* Side-by-side facts */}
          <section
            aria-labelledby="facts-title"
            className="card overflow-hidden"
          >
            <h2
              id="facts-title"
              className="section-title border-b border-line px-5 py-4"
            >
              Side by side
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="bg-subtle text-left">
                    <th
                      scope="col"
                      className="w-52 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted"
                    >
                      <span className="sr-only">Measure</span>
                    </th>
                    {details.map(({ overview: c }) => (
                      <th
                        key={c.iso2}
                        scope="col"
                        className="px-5 py-3 font-semibold text-navy-900"
                      >
                        <Link
                          href={`/countries/${c.iso2.toLowerCase()}`}
                          className="hover:text-brand-700 hover:underline"
                        >
                          <span aria-hidden>{flag(c.iso2)}</span> {c.name}
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  <FactRow
                    label="Compulsory school ages"
                    values={details.map(({ overview: c }) =>
                      c.compulsory_start_age != null &&
                      c.compulsory_end_age != null
                        ? `${c.compulsory_start_age}–${c.compulsory_end_age}`
                        : null,
                    )}
                  />
                  <FactRow
                    label="Years of compulsory education"
                    values={details.map(({ overview: c }) =>
                      c.compulsory_years != null
                        ? `${c.compulsory_years} years`
                        : null,
                    )}
                  />
                  <FactRow
                    label="School year"
                    values={details.map(({ overview: c }) =>
                      c.academic_year_start_month
                        ? `${MONTHS[c.academic_year_start_month - 1]}${c.academic_year_end_month ? `–${MONTHS[c.academic_year_end_month - 1]}` : ""}`
                        : null,
                    )}
                  />
                  {details.some(
                    ({ overview: c }) => c.public_spending_pct_gdp != null,
                  ) && (
                    <tr>
                      <th
                        scope="row"
                        className="px-5 py-3 text-left font-medium text-muted"
                      >
                        Public spending on education
                      </th>
                      {details.map(({ overview: c }) => (
                        <td key={c.iso2} className="px-5 py-3">
                          {c.public_spending_pct_gdp != null ? (
                            <div>
                              <span className="font-medium text-ink">
                                {Number(c.public_spending_pct_gdp).toFixed(1)}%
                                of GDP
                              </span>
                              <span className="text-xs text-muted">
                                {" "}
                                ({c.public_spending_year})
                              </span>
                              <div className="mt-1.5 h-1.5 w-full max-w-40 rounded-full bg-subtle">
                                <div
                                  className="h-full rounded-full bg-brand-600"
                                  style={{
                                    width: `${(Number(c.public_spending_pct_gdp) / maxSpend) * 100}%`,
                                  }}
                                />
                              </div>
                            </div>
                          ) : (
                            <NotAvailable />
                          )}
                        </td>
                      ))}
                    </tr>
                  )}
                  <FactRow
                    label="Primary pupils in private schools"
                    values={details.map(({ overview: c }) =>
                      c.private_enrollment_pct != null
                        ? `${Number(c.private_enrollment_pct).toFixed(1)}% (${c.private_enrollment_year})`
                        : null,
                    )}
                  />
                  <FactRow
                    label="Adult literacy"
                    values={details.map((d) =>
                      d.literacy
                        ? `${d.literacy.pct.toFixed(1)}%${d.literacy.year ? ` (${d.literacy.year})` : ""}`
                        : null,
                    )}
                  />
                  <FactRow
                    label="Institutions in our directory"
                    values={details.map(
                      ({ overview: c }) =>
                        inst.get(c.iso2)?.institutions.toLocaleString("en") ??
                        "0",
                    )}
                  />
                  <FactRow
                    label="of which universities"
                    values={details.map(
                      ({ overview: c }) =>
                        inst.get(c.iso2)?.universities.toLocaleString("en") ??
                        "0",
                    )}
                  />
                  <tr>
                    <th
                      scope="row"
                      className="px-5 py-3 text-left font-medium text-muted"
                    >
                      Explore
                    </th>
                    {details.map(({ overview: c }) => (
                      <td key={c.iso2} className="px-5 py-3">
                        <Link
                          href={`/search?country=${c.iso2}`}
                          className="link inline-flex items-center gap-1"
                        >
                          Institutions{" "}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="border-t border-line px-5 py-3 text-xs text-muted">
              Sources: World Bank and UNESCO Institute for Statistics (country
              indicators, year shown where known), national and open datasets
              (institutions). Figures are imported automatically and awaiting
              review.
            </p>
          </section>

          {/* Stage-by-stage pathways where researched */}
          <section aria-labelledby="stages-title" className="space-y-4">
            <h2 id="stages-title" className="section-title">
              Education pathway, stage by stage
            </h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {details.map((d) => (
                <div key={d.overview.iso2} className="card p-5">
                  <p className="font-semibold text-navy-900">
                    <span aria-hidden>{flag(d.overview.iso2)}</span>{" "}
                    {d.overview.name}
                  </p>
                  {d.stages.length ? (
                    <div className="mt-4">
                      <EducationTimeline
                        stages={d.stages}
                        compulsoryStart={d.overview.compulsory_start_age}
                        compulsoryEnd={d.overview.compulsory_end_age}
                      />
                    </div>
                  ) : (
                    <p className="mt-2 flex items-start gap-2 text-sm text-muted">
                      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      The stage-by-stage profile (pre-primary to doctorate) for{" "}
                      {d.overview.name} has not been researched yet. We only
                      publish stages backed by an official source.
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function YearsBar({ c, max }: { c: CountryOverview; max: number }) {
  const years = c.compulsory_years;
  const ages =
    c.compulsory_start_age != null && c.compulsory_end_age != null
      ? `ages ${c.compulsory_start_age}–${c.compulsory_end_age}`
      : null;
  return (
    <div className="grid grid-cols-[110px_1fr] items-center gap-3 sm:grid-cols-[160px_1fr]">
      <span className="truncate text-sm font-medium text-ink">
        <span aria-hidden>{flag(c.iso2)}</span> {c.name}
      </span>
      <div className="relative h-8 rounded-md bg-subtle">
        {years != null ? (
          <div
            className="absolute inset-y-0 left-0 flex min-w-fit items-center whitespace-nowrap rounded-md bg-brand-600 px-2.5 text-xs font-semibold text-white"
            style={{ width: `${(years / max) * 100}%` }}
          >
            {years} years{ages ? ` · ${ages}` : ""}
          </div>
        ) : (
          <span className="absolute inset-0 grid place-items-center text-xs text-muted">
            Not available
          </span>
        )}
      </div>
    </div>
  );
}

/** One measure across the chosen countries; hidden when no country has a value. */
function FactRow({
  label,
  values,
}: {
  label: string;
  values: (string | null)[];
}) {
  if (values.every((v) => v == null)) return null;
  return (
    <tr>
      <th scope="row" className="px-5 py-3 text-left font-medium text-muted">
        {label}
      </th>
      {values.map((v, i) => (
        <td key={i} className="px-5 py-3 font-medium text-ink">
          {v ?? <NotAvailable />}
        </td>
      ))}
    </tr>
  );
}

function NotAvailable() {
  return <span className="font-normal text-slate-400">Not available</span>;
}
