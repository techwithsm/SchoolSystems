import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import { ShortlistCount } from "@/components/shortlist";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME}: find schools, colleges and universities`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Search 40,000+ schools, colleges and universities: addresses, contacts, maps, and how education works in each country. Free, no sign-up.",
  openGraph: { siteName: SITE_NAME, type: "website" },
  // Google Search Console ownership (public value, appears in every page's <head>).
  verification: { google: "AqAAoqCE4SfrXrExPmqeT2zuFm3rG5nkwK2bN3TlMtc" },
};

const NAV = [
  { href: "/search", label: "Search", icon: "🔎" },
  { href: "/search?view=map", label: "Map", icon: "🗺️" },
  { href: "/countries", label: "Countries", icon: "🌍" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
          Skip to content
        </a>
        <nav className="sticky top-0 z-40 bg-gradient-to-r from-sky-500 via-cyan-500 to-teal-500 text-white shadow-sm">
          <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="flex shrink-0 items-center gap-2 text-lg font-semibold tracking-tight">
              <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-white/20 text-base">
                🎓
              </span>
              <span className="hidden sm:inline">School Systems Directory</span>
            </Link>
            <ul className="flex items-center gap-1 text-sm">
              {NAV.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium text-white/95 hover:bg-white/15">
                    <span aria-hidden>{n.icon}</span>
                    <span className="hidden md:inline">{n.label}</span>
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/shortlist" className="flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium text-white/95 hover:bg-white/15">
                  <span aria-hidden>★</span>
                  <span className="hidden md:inline">Shortlist</span>
                  <ShortlistCount />
                </Link>
              </li>
              <li>
                <Link href="/admin" className="rounded-md px-2.5 py-1.5 text-white/80 hover:bg-white/15">
                  Admin
                </Link>
              </li>
            </ul>
          </div>
        </nav>
        <div id="main" className="flex-1">
          {children}
        </div>
        <footer className="mt-12 border-t border-cyan-100 bg-white/70">
          <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8 text-sm text-sky-700 sm:grid-cols-3">
            <div>
              <p className="font-semibold text-sky-950">🎓 {SITE_NAME}</p>
              <p className="mt-1">Free directory of schools, colleges and universities, built from official and open data.</p>
            </div>
            <ul className="space-y-1">
              <li>
                <Link href="/search" className="hover:underline">Search</Link>
              </li>
              <li>
                <Link href="/search?view=map" className="hover:underline">Map</Link>
              </li>
              <li>
                <Link href="/countries" className="hover:underline">Education systems by country</Link>
              </li>
              <li>
                <Link href="/shortlist" className="hover:underline">My shortlist</Link>
              </li>
            </ul>
            <p className="text-xs leading-relaxed">
              Data: Ministry of Education (AISHE, SEP), NCES IPEDS, World Bank, UNESCO UIS, Wikidata (CC0). Maps © OpenStreetMap contributors. Spot a mistake? Use “Suggest a correction” on any profile.
            </p>
          </div>
        </footer>
        {/* Vercel Web Analytics: visitors, countries, pages, referrers. No cookies. */}
        <Analytics />
      </body>
    </html>
  );
}
