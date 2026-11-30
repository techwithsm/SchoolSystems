'use client';

/* eslint-disable @next/next/no-img-element -- third-party icons, unknown sizes */
import { useState } from 'react';
import { initials } from '@/lib/text';
import { typeStyle } from './type-style';

/**
 * The institution's own icon, or its initials on a type-coloured tile when
 * there is no (working) website. Tries the high-resolution touch icon first
 * (usually 180×180) and then favicon.ico. Icons are never stretched much beyond
 * their own size; a site with only a tiny (16px) icon gets the initials tile.
 */
export function InstitutionLogo({
  name,
  website,
  typeCode,
  size = 44,
}: {
  name: string;
  website: string | null;
  typeCode: string;
  size?: number;
}) {
  const [attempt, setAttempt] = useState(0);
  const [natural, setNatural] = useState<number | null>(null);

  let origin: string | null = null;
  if (website) {
    try {
      origin = new URL(website).origin;
    } catch {
      origin = null;
    }
  }
  const candidates = origin ? [`${origin}/apple-touch-icon.png`, `${origin}/favicon.ico`] : [];
  const src = candidates[attempt] ?? null;
  const style = typeStyle(typeCode);
  const box = { width: size, height: size };
  const inner = size - 12;
  // Never stretch an icon much beyond its own pixels (blurry); tiny icons fall back to initials.
  const shown = natural ? Math.min(inner, Math.round(natural * 1.5)) : inner;

  if (src) {
    return (
      <span className="grid shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-white" style={box}>
        <img
          key={src}
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            setNatural(null);
            setAttempt((a) => a + 1);
          }}
          onLoad={(e) => {
            const w = e.currentTarget.naturalWidth || 0;
            // Pixels, HTML pages served as images and tiny icons that would look blurry: try the next one.
            if (w < 24) {
              setNatural(null);
              setAttempt((a) => a + 1);
            } else setNatural(w);
          }}
          className="object-contain"
          style={{ width: shown, height: shown, opacity: natural ? 1 : 0 }}
        />
      </span>
    );
  }
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-lg text-sm font-semibold text-white ${style.dot}`} style={box}>
      {initials(name)}
    </span>
  );
}
