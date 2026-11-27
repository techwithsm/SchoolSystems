'use client';

/* eslint-disable @next/next/no-img-element -- third-party favicons, unknown sizes */
import { useState } from 'react';
import { initials } from '@/lib/text';
import { typeStyle } from './type-style';

/**
 * The institution's own website icon (favicon), or its initials on a
 * type-coloured tile when there is no (working) website.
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
  const [failed, setFailed] = useState(false);
  let src: string | null = null;
  if (website && !failed) {
    try {
      src = `${new URL(website).origin}/favicon.ico`;
    } catch {
      src = null;
    }
  }
  const style = typeStyle(typeCode);
  const box = { width: size, height: size };

  if (src) {
    return (
      <span className="grid shrink-0 place-items-center overflow-hidden rounded-xl border border-cyan-100 bg-white" style={box}>
        <img
          src={src}
          alt=""
          width={size - 12}
          height={size - 12}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          onLoad={(e) => {
            // Some servers answer with a 1x1 pixel or an HTML page: treat as missing.
            if ((e.currentTarget.naturalWidth || 0) < 8) setFailed(true);
          }}
          className="object-contain"
          style={{ width: size - 12, height: size - 12 }}
        />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-xl text-sm font-bold text-white ${style.accent}`}
      style={box}
    >
      {initials(name)}
    </span>
  );
}
