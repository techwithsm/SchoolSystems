'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BookOpen, Bookmark, Compass, Globe2, GraduationCap, Menu, ShieldCheck, X } from 'lucide-react';
import { useShortlist } from './shortlist';

const NAV = [
  { href: '/search', label: 'Discover', icon: Compass, match: (p: string) => p.startsWith('/search') || p.startsWith('/institutions') },
  { href: '/countries', label: 'Countries', icon: Globe2, match: (p: string) => p.startsWith('/countries') },
  { href: '/education-systems', label: 'Compare', icon: BookOpen, match: (p: string) => p.startsWith('/education-systems') || p.startsWith('/compare') },
  { href: '/methodology', label: 'Data & Methodology', icon: ShieldCheck, match: (p: string) => p.startsWith('/methodology') },
];

/** Site header with the active page highlighted (reads the URL: render inside <Suspense>). */
export function SiteHeader() {
  return <HeaderView pathname={usePathname() ?? '/'} />;
}

/** Same header without an active item: the Suspense fallback while the URL is read. */
export function SiteHeaderFallback() {
  return <HeaderView pathname="" />;
}

/** Logo, main navigation, shortlist, mobile menu. */
function HeaderView({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const { items } = useShortlist();

  // Close the mobile menu after navigating.
  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener('popstate', close);
    return () => window.removeEventListener('popstate', close);
  }, []);

  const shortlistActive = pathname.startsWith('/shortlist');

  return (
    <header className="sticky top-0 z-[1100] h-[var(--header-h)] border-b border-white/10 bg-navy-950 text-white">
      <div className="mx-auto flex h-full w-full max-w-[1600px] items-center gap-6 px-4 lg:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" onClick={() => setOpen(false)}>
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600">
            <GraduationCap className="h-5 w-5" aria-hidden />
          </span>
          <span className="text-[15px] font-semibold tracking-tight">
            School Systems<span className="font-normal text-white/60"> Directory</span>
          </span>
        </Link>

        <nav aria-label="Main" className="hidden flex-1 items-center gap-1 md:flex">
          {NAV.map((n) => {
            const active = n.match(pathname);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? 'page' : undefined}
                className={`relative rounded-md px-3 py-2 text-sm font-medium transition ${
                  active ? 'text-white' : 'text-white/70 hover:bg-white/5 hover:text-white'
                }`}
              >
                {n.label}
                {active && <span className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-brand-500" aria-hidden />}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/shortlist"
            aria-current={shortlistActive ? 'page' : undefined}
            className={`hidden items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition md:inline-flex ${
              shortlistActive ? 'border-brand-500 bg-white/10 text-white' : 'border-white/15 text-white/85 hover:bg-white/5'
            }`}
          >
            <Bookmark className="h-4 w-4" aria-hidden />
            My Shortlist
            {items.length > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-xs font-semibold text-white">{items.length}</span>}
          </Link>
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-white/85 hover:bg-white/10 md:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Main" className="border-t border-white/10 bg-navy-950 px-4 pb-4 md:hidden">
          <ul className="space-y-1 pt-2">
            {[...NAV, { href: '/shortlist', label: `My Shortlist${items.length ? ` (${items.length})` : ''}`, icon: Bookmark, match: (p: string) => p.startsWith('/shortlist') }].map(
              (n) => {
                const active = n.match(pathname);
                const Icon = n.icon;
                return (
                  <li key={n.href}>
                    <Link
                      href={n.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-3 text-base font-medium ${
                        active ? 'bg-white/10 text-white' : 'text-white/80 hover:bg-white/5'
                      }`}
                    >
                      <Icon className="h-5 w-5 text-brand-500" aria-hidden />
                      {n.label}
                    </Link>
                  </li>
                );
              },
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
