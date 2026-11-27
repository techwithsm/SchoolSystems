/** Colour and icon per institution type: one visual language across the site. */
export interface TypeStyle {
  icon: string;
  /** Tailwind classes for badges. */
  badge: string;
  /** Tailwind classes for the avatar / accent bar. */
  accent: string;
  /** Hex colour for map markers. */
  hex: string;
  short: string;
}

const STYLES: Record<string, TypeStyle> = {
  higher_ed_university: { icon: '🏛️', badge: 'bg-teal-100 text-teal-800', accent: 'bg-teal-500', hex: '#0d9488', short: 'University' },
  higher_ed_college: { icon: '🎓', badge: 'bg-cyan-100 text-cyan-800', accent: 'bg-cyan-500', hex: '#0891b2', short: 'College' },
};
const DEFAULT: TypeStyle = { icon: '🏫', badge: 'bg-sky-100 text-sky-800', accent: 'bg-sky-500', hex: '#0284c7', short: 'School' };

export function typeStyle(code: string | null | undefined): TypeStyle {
  return (code && STYLES[code]) || DEFAULT;
}
