/**
 * Country code badge. Emoji flags are not drawn on Windows (they appear as
 * two letters), so the same neutral badge is used on every device.
 */
export function CountryMark({ iso2, size = 'md', tone = 'light' }: { iso2: string; size?: 'sm' | 'md' | 'lg'; tone?: 'light' | 'dark' }) {
  const box = size === 'sm' ? 'h-5 min-w-7 px-1 text-[10px]' : size === 'lg' ? 'h-14 min-w-14 px-2 text-lg' : 'h-10 min-w-10 px-1.5 text-xs';
  const colours = tone === 'dark' ? 'bg-white/10 text-white ring-white/20' : 'bg-subtle text-navy-900 ring-line';
  return (
    <span aria-hidden className={`inline-grid shrink-0 place-items-center rounded-md font-semibold tracking-wide ring-1 ring-inset ${box} ${colours}`}>
      {iso2.toUpperCase()}
    </span>
  );
}
