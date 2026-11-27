/** 'IN' -> 🇮🇳 (regional indicator symbols). */
export function flag(iso2: string): string {
  if (!/^[A-Za-z]{2}$/.test(iso2)) return '🏳️';
  return String.fromCodePoint(...[...iso2.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
