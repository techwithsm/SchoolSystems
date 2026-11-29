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
