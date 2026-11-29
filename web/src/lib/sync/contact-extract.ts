import { safeCodePoint } from '@/lib/text';
import { findPhoneNumbersInText, type CountryCode } from 'libphonenumber-js';
import { cleanPhoneNumber } from './cleanse';

/**
 * Reads an institution's public contact details from its own web page.
 *
 * Phone: click-to-call links first; otherwise numbers in the visible text that
 *   follow a contact word ("Call", "Phone", "Tel", "Toll-Free", ...), never
 *   fax numbers. Every number must be valid for the country.
 * Email: mailto links, Cloudflare-protected addresses and plain text. Only
 *   institutional addresses are kept (privacy): on the site's own domain, or a
 *   role address (info@, admissions@, office@...) on any non-placeholder domain.
 */

export interface Contacts {
  phone: string | null;
  email: string | null;
}

function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#(\d+);/g, (_, n) => safeCodePoint(Number(n)))
    .replace(/\s+/g, ' ');
}

// ---------------------------------------------------------------------------
// Phone
// ---------------------------------------------------------------------------

const PHONE_CONTEXT =
  /(phone|ph\.?|\bph\b|tel\b|tel\.|telephone|call|contact|mobile|\bmob\b|mob\.|toll|helpline|help line|landline|office|enquir|inquir|admission|reception|whatsapp|hotline|teléfono|telefono|teléfono|फोन|दूरभाष|संपर्क|هاتف)/i;
const FAX_CONTEXT = /fax/i;

export function extractPhone(html: string, countryIso2: string): string | null {
  for (const m of html.matchAll(/href\s*=\s*["']\s*tel:([^"'<>]{5,40})["']/gi)) {
    let raw = m[1];
    try {
      raw = decodeURIComponent(raw);
    } catch {
      /* keep raw */
    }
    const phone = cleanPhoneNumber(raw.trim(), countryIso2);
    if (phone) return phone;
  }

  const text = visibleText(html);
  let found: ReturnType<typeof findPhoneNumbersInText>;
  try {
    found = findPhoneNumbersInText(text, countryIso2 as CountryCode);
  } catch {
    return null;
  }
  for (const f of found) {
    const before = text.slice(Math.max(0, f.startsAt - 45), f.startsAt);
    if (!PHONE_CONTEXT.test(before) || FAX_CONTEXT.test(before.slice(-20))) continue;
    if (!f.number.isValid()) continue;
    if (f.number.country && f.number.country !== countryIso2) continue;
    return f.number.formatInternational();
  }
  return null;
}

// ---------------------------------------------------------------------------
// Email
// ---------------------------------------------------------------------------

const ROLE =
  /^(info|contact|contactus|enquiry|enquiries|inquiry|inquiries|admission|admissions|admin|office|registrar|principal|director|dean|helpdesk|help|support|mail|email|hello|reception|academic|academics|exam|exams|placement|placements|tpo|accounts|hr|iqac|secretary|vc|rector|rectoria|informes|contacto|informacion|admisiones|servicios)([._-]|\d|$)/i;
const PLACEHOLDER = /(example\.(com|org)|domain\.com|yourdomain|yoursite|email\.com|sentry\.io|wixpress\.com|godaddy\.com|test\.com|abc\.com|xyz\.com)$/i;
const FILE_TLD = /\.(png|jpe?g|gif|svg|webp|css|js|ico|bmp|tiff?)$/i;

/** Cloudflare "email protection": hex string XOR-ed with its first byte. */
function decodeCloudflare(hex: string): string | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length < 4) return null;
  const key = parseInt(hex.slice(0, 2), 16);
  let out = '';
  for (let i = 2; i < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
  return out;
}

/** 'www.tkietwarana.ac.in' -> 'tkietwarana.ac.in'. */
const bareHost = (h: string) => h.toLowerCase().replace(/^www\d?\./, '');

function sameOrganisation(emailDomain: string, siteHost: string): boolean {
  const d = bareHost(emailDomain);
  const h = bareHost(siteHost);
  return d === h || h.endsWith(`.${d}`) || d.endsWith(`.${h}`);
}

export function extractEmail(html: string, pageUrl: string): string | null {
  const candidates: string[] = [];
  for (const m of html.matchAll(/href\s*=\s*["']\s*mailto:([^"'?<>\s]+)/gi)) candidates.push(m[1]);
  for (const m of html.matchAll(/(?:data-cfemail=["']|email-protection#)([0-9a-f]{6,})/gi)) {
    const e = decodeCloudflare(m[1]);
    if (e) candidates.push(e);
  }
  candidates.push(...(visibleText(html).match(/[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi) ?? []));

  let siteHost = '';
  try {
    siteHost = new URL(pageUrl).hostname;
  } catch {
    /* no host */
  }

  let best: { email: string; score: number } | null = null;
  for (const raw of candidates) {
    let email = raw.trim().toLowerCase().replace(/[.,;:)]+$/, '');
    try {
      email = decodeURIComponent(email);
    } catch {
      /* keep */
    }
    const m = email.match(/^([a-z0-9._%+-]+)@([a-z0-9-]+(?:\.[a-z0-9-]+)+)$/);
    if (!m) continue;
    const [, local, domain] = m;
    if (PLACEHOLDER.test(domain) || FILE_TLD.test(domain)) continue;
    const own = siteHost !== '' && sameOrganisation(domain, siteHost);
    const role = ROLE.test(local);
    // Institutional only: own domain, or a role address elsewhere (e.g. info.college@gmail.com is NOT a role address).
    const score = own && role ? 3 : own ? 2 : role ? 1 : 0;
    if (score > 0 && (!best || score > best.score)) best = { email, score };
  }
  return best?.email ?? null;
}

// ---------------------------------------------------------------------------
// Contact page
// ---------------------------------------------------------------------------

/** Link to the site's contact page on the same site, if the page has one. */
export function findContactPage(html: string, pageUrl: string): string | null {
  let base: URL;
  try {
    base = new URL(pageUrl);
  } catch {
    return null;
  }
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]{0,120}?)<\/a>/gi)) {
    const [, href, label] = m;
    if (!/contact|reach us|get in touch|contacto|संपर्क/i.test(`${href} ${label}`)) continue;
    try {
      const url = new URL(href, base);
      if (bareHost(url.hostname) === bareHost(base.hostname) && /^https?:$/.test(url.protocol)) return url.toString();
    } catch {
      /* ignore bad links */
    }
  }
  return null;
}

export function extractContacts(html: string, pageUrl: string, countryIso2: string): Contacts {
  return { phone: extractPhone(html, countryIso2), email: extractEmail(html, pageUrl) };
}

// ---------------------------------------------------------------------------
// Postal address (India)
// ---------------------------------------------------------------------------

export interface AddressParts {
  address_line: string | null;
  postal_code: string | null;
  district: string | null;
  subdivision_code: string | null;
}

export interface Subdivision {
  code: string;
  name: string;
}

const PIN_KEYWORD = /(?:pin\s*code|pincode|pin|postal\s*code|zip)\s*(?:no\.?)?\s*[.:\-–]*\s*$/i;
const ADDRESS_START = /(?:address|contact us|reach us|get in touch|campus|location)\s*[:\-–]?\s*/gi;

/**
 * State from the first digits of an Indian PIN code, only where the postal
 * circle covers a single state (ambiguous prefixes are left out on purpose).
 */
const PIN_STATE_3: Record<string, string> = { '403': 'IN-GA' };
const PIN_STATE_2: Record<string, string> = {
  '11': 'IN-DL', '12': 'IN-HR', '13': 'IN-HR', '14': 'IN-PB', '15': 'IN-PB', '17': 'IN-HP',
  '20': 'IN-UP', '21': 'IN-UP', '22': 'IN-UP', '23': 'IN-UP', '25': 'IN-UP', '27': 'IN-UP', '28': 'IN-UP',
  '30': 'IN-RJ', '31': 'IN-RJ', '32': 'IN-RJ', '33': 'IN-RJ', '34': 'IN-RJ',
  '36': 'IN-GJ', '37': 'IN-GJ', '38': 'IN-GJ',
  '40': 'IN-MH', '41': 'IN-MH', '42': 'IN-MH', '43': 'IN-MH', '44': 'IN-MH',
  '45': 'IN-MP', '46': 'IN-MP', '47': 'IN-MP', '48': 'IN-MP', '49': 'IN-CG',
  '50': 'IN-TS', '52': 'IN-AP', '53': 'IN-AP',
  '56': 'IN-KA', '57': 'IN-KA', '58': 'IN-KA', '59': 'IN-KA',
  '61': 'IN-TN', '62': 'IN-TN', '63': 'IN-TN', '64': 'IN-TN',
  '67': 'IN-KL', '68': 'IN-KL', '69': 'IN-KL',
  '70': 'IN-WB', '71': 'IN-WB', '72': 'IN-WB', '75': 'IN-OD', '76': 'IN-OD', '77': 'IN-OD', '78': 'IN-AS',
};
const stateFromPin = (pin: string) => PIN_STATE_3[pin.slice(0, 3)] ?? PIN_STATE_2[pin.slice(0, 2)] ?? null;

const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The institution's postal address from its own page, for India: a 6-digit
 * PIN code that is labelled as one ("Pin: 416113") or sits next to a state
 * name. Around it: the state (by name), the district ("Dist. Kolhapur") and
 * the street part (after the institution's name or an "Address" label).
 * Returns nothing unless a PIN code is found, to avoid picking up random text.
 */
export function extractAddress(html: string, countryIso2: string, name: string, subdivisions: Subdivision[]): AddressParts | null {
  if (countryIso2 !== 'IN') return null;
  const text = visibleText(html);
  const states = subdivisions
    .filter((s) => s.code.startsWith('IN-') && s.name.length >= 3)
    .map((s) => ({ ...s, re: new RegExp(`(^|[^A-Za-z])${escapeRe(s.name)}(?![A-Za-z])`, 'i') }));

  for (const m of text.matchAll(/(?<![\d(+\-/])([1-8]\d{2})\s?(\d{3})(?![\d)\-/])/g)) {
    const at = m.index ?? 0;
    const before = text.slice(Math.max(0, at - 240), at);
    const after = text.slice(at + m[0].length, at + m[0].length + 140);
    const labelled = PIN_KEYWORD.test(before.slice(-24));

    // Nearest state name in the surrounding text.
    let state: { code: string; name: string; pos: number } | null = null;
    for (const s of states) {
      for (const [chunk, offset] of [
        [before, -before.length],
        [after, m[0].length],
      ] as const) {
        const hit = chunk.match(s.re);
        if (!hit || hit.index === undefined) continue;
        const pos = offset < 0 ? offset + hit.index : offset + hit.index;
        if (!state || Math.abs(pos) < Math.abs(state.pos)) state = { code: s.code, name: s.name, pos };
      }
    }
    const nearState = state && Math.abs(state.pos) <= 80;
    // "…, Kharghar, Navi Mumbai - 410 210" right after an "Address" label.
    const placeDashPin = /[A-Za-z]\s*[-–,]\s*$/.test(before) && /\baddress\b/i.test(before.slice(-200));
    if (!labelled && !nearState && !placeDashPin) continue;
    const pinState = stateFromPin(`${m[1]}${m[2]}`);
    if (state && pinState && state.code !== pinState) continue; // the number is probably not a PIN code
    if (!state && pinState) state = { code: pinState, name: '', pos: Number.MAX_SAFE_INTEGER };

    const windowText = `${before}${m[0]}${after}`;
    let district = windowText.match(/\b(?:Dist(?:rict)?|Dt)\s*[.:\-–]*\s*([A-Z][A-Za-z]+(?:\s[A-Z][a-z]+)?)/)?.[1] ?? null;

    // "Dist. Kolhapur Maharashtra": a second word that is the state is not part of the district.
    if (district?.includes(' ')) {
      const [first, second] = district.split(' ');
      if (/^(india|pin)$/i.test(second) || states.some((x) => fold(x.name).startsWith(fold(second)))) district = first;
    }

    // Street part: from the institution's name or an address label to the PIN / state.
    let start = -1;
    const lowBefore = fold(before);
    const nameAt = lowBefore.lastIndexOf(fold(name));
    if (nameAt >= 0) start = nameAt + name.length;
    for (const a of before.matchAll(ADDRESS_START)) start = Math.max(start, (a.index ?? 0) + a[0].length);
    let line: string | null = null;
    if (start >= 0) {
      const tail = after.slice(0, state?.name && state.pos > 0 ? state.pos - m[0].length : 0);
      line = `${before.slice(start)} ${tail}`
        .replace(/^\s*\([A-Za-z.&\s]{2,15}\)/, '') // "(TKIET)."
        .replace(/\b(?:pin\s*code|pincode|pin|postal\s*code)\b\s*(?:no\.?)?\s*[.:\-–]*\s*/gi, ' ')
        .replace(/\b(?:Dist(?:rict)?|Dt)\s*[.:\-–]*\s*[A-Z][A-Za-z]+(?:\s[A-Z][a-z]+)?/g, '')
        .replace(state?.name ? new RegExp(escapeRe(state.name), 'gi') : /$^/, '')
        .replace(/\b(?:India|Maharashtra)\b\.?\s*$/i, '')
        .replace(/(?:phone|tel|mob|email|e-mail|call|fax)[\s\S]*$/i, '')
        .replace(/\s+/g, ' ')
        .replace(/\s*,(\s*,)+/g, ',')
        .replace(/^[\s.,:;\-–]+|[\s.,:;\-–]+$/g, '')
        .trim();
      if (line.length < 8 || line.length > 200 || !/[A-Za-z]{3}/.test(line)) line = null;
    }
    return {
      address_line: line,
      postal_code: `${m[1]}${m[2]}`,
      district,
      subdivision_code: state?.code ?? null,
    };
  }
  return null;
}
