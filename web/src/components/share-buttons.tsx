'use client';

import { useState } from 'react';

/** Share via the phone's share sheet, WhatsApp, or copy the link. */
export function ShareButtons({ title, path }: { title: string; path: string }) {
  const [copied, setCopied] = useState(false);
  const url = () => `${window.location.origin}${path}`;
  const cls =
    'inline-flex items-center gap-1 rounded-full border border-cyan-200 bg-white/80 px-3 py-1 text-sm font-medium text-teal-800 shadow-sm hover:border-teal-400 hover:bg-white';

  return (
    <>
      <button
        type="button"
        className={cls}
        onClick={async () => {
          if (navigator.share) {
            try {
              await navigator.share({ title, url: url() });
              return;
            } catch {
              /* cancelled: fall through to copy */
            }
          }
          try {
            await navigator.clipboard.writeText(url());
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            /* clipboard blocked */
          }
        }}
      >
        🔗 {copied ? 'Link copied' : 'Share'}
      </button>
      <a
        className={cls}
        href={`https://wa.me/?text=${encodeURIComponent(title)}`}
        onClick={(e) => {
          e.currentTarget.href = `https://wa.me/?text=${encodeURIComponent(`${title} ${url()}`)}`;
        }}
        target="_blank"
        rel="noopener noreferrer"
      >
        💬 WhatsApp
      </a>
    </>
  );
}
