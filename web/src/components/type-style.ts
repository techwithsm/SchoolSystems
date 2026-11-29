/**
 * Restrained visual language per institution type: one neutral label and a
 * single accent colour (used for map markers and a small dot), no loud badges.
 */
export interface TypeStyle {
  /** Short label for cards. */
  short: string;
  /** Hex colour for map markers and dots. */
  hex: string;
  /** Tailwind background class for the small dot / avatar. */
  dot: string;
  /** Tailwind classes for the (rare) soft badge. */
  badge: string;
  /** Kept for compatibility with older components. */
  accent: string;
  icon: string;
}

const STYLES: Record<string, TypeStyle> = {
  higher_ed_university: { short: 'University', hex: '#142b45', dot: 'bg-navy-900', badge: 'bg-subtle text-navy-900', accent: 'bg-navy-900', icon: '' },
  higher_ed_college: { short: 'College', hex: '#168c87', dot: 'bg-brand-600', badge: 'bg-brand-50 text-brand-700', accent: 'bg-brand-600', icon: '' },
};
const DEFAULT: TypeStyle = { short: 'School', hex: '#64748b', dot: 'bg-slate-500', badge: 'bg-subtle text-muted', accent: 'bg-slate-500', icon: '' };

export function typeStyle(code: string | null | undefined): TypeStyle {
  return (code && STYLES[code]) || DEFAULT;
}
