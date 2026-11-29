import type { EducationStage } from '@/lib/directory';

const STAGE_COLOURS: Record<string, string> = {
  early_childhood: 'bg-slate-400',
  primary: 'bg-brand-500',
  lower_secondary: 'bg-brand-600',
  basic_combined: 'bg-brand-600',
  upper_secondary: 'bg-brand-700',
  post_secondary: 'bg-navy-700',
  tertiary_short: 'bg-navy-700',
  tertiary_bachelor: 'bg-navy-800',
  tertiary_master: 'bg-navy-900',
  tertiary_doctoral: 'bg-navy-950',
};

/**
 * Ages 0-25 on a horizontal axis; each stage of the education system as a bar
 * at its typical ages. Compulsory years are highlighted on the axis.
 */
export function EducationTimeline({
  stages,
  compulsoryStart,
  compulsoryEnd,
}: {
  stages: EducationStage[];
  compulsoryStart: number | null;
  compulsoryEnd: number | null;
}) {
  const MAX_AGE = 25;
  const pct = (age: number) => `${(Math.min(Math.max(age, 0), MAX_AGE) / MAX_AGE) * 100}%`;
  const withAges = stages.filter((s) => s.start_age != null || s.end_age != null);
  const withoutAges = stages.filter((s) => s.start_age == null && s.end_age == null);

  return (
    <div className="space-y-4">
      <div className="relative">
        {/* Compulsory band */}
        {compulsoryStart != null && compulsoryEnd != null && (
          <div
            className="absolute -top-1 bottom-6 rounded-lg bg-brand-50 ring-1 ring-brand-100"
            style={{ left: pct(compulsoryStart), width: `calc(${pct(compulsoryEnd)} - ${pct(compulsoryStart)})` }}
            aria-hidden
          />
        )}
        <ol className="relative space-y-2 py-1">
          {withAges.map((s) => {
            const start = s.start_age ?? (s.end_age != null && s.duration_years ? s.end_age - s.duration_years : 0);
            const end = s.end_age ?? (s.start_age != null ? s.start_age + (s.duration_years ?? 3) : MAX_AGE);
            return (
              <li key={`${s.sort_order}-${s.name}`} className="relative h-9">
                <div
                  className={`absolute top-0 flex h-9 items-center overflow-hidden rounded-lg px-2 text-xs font-semibold text-white shadow-sm ${STAGE_COLOURS[s.stage_type_code] ?? 'bg-slate-500'}`}
                  style={{ left: pct(start), width: `max(calc(${pct(end)} - ${pct(start)}), 5.5rem)` }}
                  title={`${s.name}${s.local_name ? ` (${s.local_name})` : ''}: ages ${start}–${end}`}
                >
                  <span className="truncate">
                    {s.name}
                    {s.is_compulsory ? ' •' : ''}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
        {/* Age axis */}
        <div className="relative mt-1 h-5 border-t border-line text-[10px] text-muted">
          {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((a) => (
            <span key={a} className="absolute -translate-x-1/2 pt-1" style={{ left: pct(a) }}>
              {a}
            </span>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted">
          Age in years.{' '}
          {compulsoryStart != null && compulsoryEnd != null && (
            <>
              <span className="inline-block h-2 w-3 rounded-sm bg-brand-100 align-middle" /> Compulsory education ({compulsoryStart}–{compulsoryEnd}). • = compulsory stage.
            </>
          )}
        </p>
      </div>
      {withoutAges.length > 0 && (
        <p className="text-xs text-ink">Also: {withoutAges.map((s) => s.name).join(', ')}.</p>
      )}
    </div>
  );
}
