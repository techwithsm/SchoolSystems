import type { Metadata } from 'next';
import { RecentlyViewed } from '@/components/recently-viewed';
import { ShortlistView } from './shortlist-view';

export const metadata: Metadata = {
  title: 'My shortlist',
  description: 'Institutions you saved, to compare and share.',
  robots: { index: false },
};

export default function ShortlistPage() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-sky-950">My shortlist</h1>
        <p className="text-sky-700">Saved in this browser only. No account needed.</p>
      </header>
      <ShortlistView />
      <RecentlyViewed />
    </main>
  );
}
