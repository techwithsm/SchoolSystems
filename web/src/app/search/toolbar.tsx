'use client';

import { useRouter } from 'next/navigation';

/** Sort dropdown: each option's URL is computed on the server. */
export function SortSelect({ value, options }: { value: string; options: { value: string; label: string; href: string }[] }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm text-sky-800">
      <span className="hidden sm:inline">Sort</span>
      <select
        value={value}
        onChange={(e) => {
          const o = options.find((x) => x.value === e.target.value);
          if (o) router.push(o.href, { scroll: false });
        }}
        className="rounded-lg border border-cyan-200 bg-white px-2 py-1.5 text-sm text-sky-950 shadow-sm outline-none focus:border-teal-400 focus:ring-2 focus:ring-cyan-100"
        aria-label="Sort results"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
