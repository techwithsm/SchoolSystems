/** Grey placeholders shown while content loads (instead of "Loading…"). */

export function SkeletonCards({ count = 5 }: { count?: number }) {
  return (
    <ul className="space-y-2" aria-busy="true" aria-label="Loading results">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex animate-pulse gap-3 rounded-xl border border-cyan-100 bg-white p-4">
          <span className="h-11 w-11 shrink-0 rounded-xl bg-cyan-100" />
          <span className="flex-1 space-y-2">
            <span className="block h-4 w-2/3 rounded bg-cyan-100" />
            <span className="block h-3 w-1/2 rounded bg-sky-100" />
            <span className="block h-3 w-1/3 rounded bg-sky-100" />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function SkeletonPanel() {
  return (
    <div className="animate-pulse overflow-hidden rounded-2xl border border-cyan-100 bg-white" aria-busy="true" aria-label="Loading details">
      <div className="space-y-3 bg-gradient-to-br from-sky-100 via-cyan-50 to-teal-100 p-5">
        <span className="block h-5 w-24 rounded-full bg-white/70" />
        <span className="block h-7 w-3/4 rounded bg-white/70" />
        <span className="block h-4 w-1/2 rounded bg-white/70" />
      </div>
      <div className="space-y-3 p-5">
        {[70, 85, 60, 90, 75, 65].map((w, i) => (
          <span key={i} className="block h-4 rounded bg-sky-100" style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
}

export function SkeletonBlock({ className = 'h-40' }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl border border-cyan-100 bg-white ${className}`} aria-busy="true" />;
}
