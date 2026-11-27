import Link from 'next/link';

/** Horizontal bars for "count by category" (no chart library needed). */
export function BarList({
  rows,
  max = 10,
  colour = 'bg-gradient-to-r from-cyan-400 to-teal-500',
}: {
  rows: { label: string; value: number; href?: string }[];
  max?: number;
  colour?: string;
}) {
  const shown = [...rows].sort((a, b) => b.value - a.value).slice(0, max);
  const top = Math.max(1, ...shown.map((r) => r.value));
  return (
    <ul className="space-y-1.5">
      {shown.map((r) => {
        const label = (
          <span className="relative z-10 flex justify-between gap-3 px-2 py-1 text-sm">
            <span className="truncate font-medium text-sky-950">{r.label}</span>
            <span className="tabular-nums text-sky-700">{r.value.toLocaleString('en')}</span>
          </span>
        );
        return (
          <li key={r.label} className="relative overflow-hidden rounded-md bg-sky-50">
            <span className={`absolute inset-y-0 left-0 opacity-30 ${colour}`} style={{ width: `${(r.value / top) * 100}%` }} aria-hidden />
            {r.href ? (
              <Link href={r.href} className="block hover:bg-cyan-100/50">
                {label}
              </Link>
            ) : (
              label
            )}
          </li>
        );
      })}
    </ul>
  );
}
