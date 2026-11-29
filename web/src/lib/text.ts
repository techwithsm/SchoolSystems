/**
 * Text helpers safe to use anywhere (server, browser, sync jobs).
 * Kept free of heavy dependencies so client components can import them.
 */

/**
 * Character from an HTML numeric entity (&#233; or &#xE9;). Web pages can
 * contain malformed codes (e.g. &#43173011324431;): those become a space
 * instead of throwing.
 */
export function safeCodePoint(code: number): string {
  return Number.isInteger(code) && code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
    ? String.fromCodePoint(code)
    : ' ';
}

/** 'Tatyasaheb Kore Institute (TKIET)' -> 'tatyasaheb-kore-institute-tkiet' (for readable URLs). */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

/** Readable, shareable address of an institution's page. */
export function institutionHref(id: string, name?: string | null): string {
  const slug = name ? slugify(name) : '';
  return slug ? `/institutions/${id}/${slug}` : `/institutions/${id}`;
}

/** Initials for an avatar: 'Tatyasaheb Kore Institute' -> 'TK'. */
export function initials(name: string): string {
  const skip = new Set(['of', 'and', 'the', 'for', 'de', 'del', 'la', 'y']);
  return (
    name
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w && !skip.has(w.toLowerCase()))
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join('') || '?'
  );
}

/** Words kept lower-case inside a title (English and Spanish/Portuguese/French). */
const SMALL_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'via', 'with',
  'de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'en', 'para', 'por', 'con', 'al', 'da', 'do', 'dos', 'das', 'et', 'du', 'des', 'le',
]);
const ROMAN = /^(?=[ivxlcdm]+$)m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/i;

/**
 * 'private university' -> 'Private University'; 'Public, 4-year or above' ->
 * 'Public, 4-Year or Above'. Keeps acronyms (IT, UPN), roman numerals and
 * tokens with digits or dots (A.C., 2-year) sensible.
 */
export function titleCase(text: string | null | undefined): string | null {
  if (!text) return null;
  const words = text.trim().replace(/\s+/g, ' ').split(' ');
  return words
    .map((word, i) => {
      // Hyphenated parts are cased separately: '4-year' -> '4-Year'.
      return word
        .split('-')
        .map((part, j) => {
          const bare = part.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '');
          if (!bare) return part;
          if (ROMAN.test(bare) && bare.length > 1) return part.toUpperCase();
          if (/[.\d]/.test(bare)) return part; // 'A.C.', '5/1', '2nd': keep as written
          if (bare.length <= 4 && bare === bare.toUpperCase() && /\p{Lu}/u.test(bare)) return part; // acronym
          const lower = part.toLowerCase();
          const isFirst = i === 0 && j === 0;
          const afterParen = /^[(“"']/.test(part);
          if (!isFirst && !afterParen && SMALL_WORDS.has(bare.toLowerCase())) return lower;
          const k = lower.search(/\p{L}/u);
          return k < 0 ? lower : lower.slice(0, k) + lower.charAt(k).toUpperCase() + lower.slice(k + 1);
        })
        .join('-');
    })
    .join(' ');
}
