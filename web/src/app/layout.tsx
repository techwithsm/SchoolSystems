import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import { Suspense } from "react";
import { SiteHeader, SiteHeaderFallback } from "@/components/site-header";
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
    default: `${SITE_NAME}: discover colleges and universities, country by country`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Discover colleges and universities on a map, explore countries and compare education systems. Every record traced to official or open data. Free, no sign-up.",
  openGraph: { siteName: SITE_NAME, type: "website" },
  // Google Search Console ownership (public value, appears in every page's <head>).
  verification: { google: "AqAAoqCE4SfrXrExPmqeT2zuFm3rG5nkwK2bN3TlMtc" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-canvas text-ink">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[1200] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-navy-900 focus:shadow-lg"
        >
          Skip to content
        </a>
        <Suspense fallback={<SiteHeaderFallback />}>
          <SiteHeader />
        </Suspense>
        <div id="main" className="flex-1">
          {children}
        </div>
        <footer className="border-t border-line bg-white">
          <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 text-sm text-muted sm:grid-cols-[2fr_1fr_1fr]">
            <div>
              <p className="font-semibold text-navy-900">{SITE_NAME}</p>
              <p className="mt-2 max-w-sm leading-relaxed">
                Discover colleges and universities and understand how education works in each country. Built from official and open data, with sources on every record.
              </p>
            </div>
            <nav aria-label="Footer">
              <p className="mb-2 font-semibold text-navy-900">Explore</p>
              <ul className="space-y-1.5">
                <li><Link href="/search" className="hover:text-navy-900">Discover</Link></li>
                <li><Link href="/countries" className="hover:text-navy-900">Countries</Link></li>
                <li><Link href="/education-systems" className="hover:text-navy-900">Compare education systems</Link></li>
                <li><Link href="/shortlist" className="hover:text-navy-900">My shortlist</Link></li>
                <li><Link href="/methodology" className="hover:text-navy-900">Data &amp; methodology</Link></li>
              </ul>
            </nav>
            <div>
              <p className="mb-2 font-semibold text-navy-900">Data</p>
              <p className="text-xs leading-relaxed">
                Ministries of education (AISHE, SEP), NCES IPEDS, World Bank, UNESCO UIS, Wikidata (CC0). Maps © OpenStreetMap contributors.
              </p>
              <Link href="/admin" className="mt-3 inline-block text-xs text-muted hover:text-ink">
                Administrator sign-in
              </Link>
            </div>
          </div>
        </footer>
        {/* Vercel Web Analytics: visitors, countries, pages, referrers. No cookies. */}
        <Analytics />
      </body>
    </html>
  );
}
