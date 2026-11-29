'use client';

import { useState } from 'react';
import { Check, Link2 } from 'lucide-react';

/** Share via the device's share sheet (WhatsApp, mail…) or copy the link. */
export function ShareButtons({ title, path }: { title: string; path: string }) {
  const [copied, setCopied] = useState(false);
  const url = () => `${window.location.origin}${path}`;
  const cls = 'btn-secondary';

  return (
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
        {copied ? <Check className="h-4 w-4" aria-hidden /> : <Link2 className="h-4 w-4" aria-hidden />}
        {copied ? 'Link copied' : 'Share'}
      </button>
  );
}
