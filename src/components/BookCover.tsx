import React, { useState } from 'react';
import type { Book } from '../lib/types';

interface BookCoverProps {
  book: Pick<Book, 'title' | 'authors' | 'genreName' | 'coverImage' | 'coverPalette' | 'coverMotif'>;
  className?: string;
  compact?: boolean;
}

const PALETTE_STYLES: Record<string, { bg: string; fg: string; foil: string; spine: string }> = {
  navy: { bg: '#0D1B2A', fg: '#F4F1DE', foil: '#D4C4A8', spine: 'rgba(255,255,255,0.08)' },
  slate: { bg: '#1B263B', fg: '#F4F1DE', foil: '#D4C4A8', spine: 'rgba(255,255,255,0.07)' },
  dusty: { bg: '#415A77', fg: '#F4F1DE', foil: '#EDE4D0', spine: 'rgba(13,27,42,0.18)' },
  sage: { bg: '#5C7260', fg: '#F4F1DE', foil: '#E6DBC4', spine: 'rgba(13,27,42,0.16)' },
  sand: { bg: '#D4C4A8', fg: '#0D1B2A', foil: '#1B263B', spine: 'rgba(13,27,42,0.10)' },
};

function MotifSvg({ motif, color }: { motif: string; color: string }) {
  switch (motif) {
    case 'orbit':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 opacity-80" fill="none" stroke={color} strokeWidth="1.2">
          <circle cx="40" cy="40" r="28" />
          <circle cx="40" cy="40" r="20" strokeDasharray="3 3" />
          <ellipse cx="40" cy="40" rx="34" ry="12" transform="rotate(-24 40 40)" />
          <circle cx="40" cy="40" r="5" fill={color} fillOpacity="0.85" />
        </svg>
      );
    case 'fern':
    case 'leaf':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 opacity-80" fill="none" stroke={color} strokeWidth="1.3">
          <path d="M40 68 C40 46 40 24 40 12" />
          <path d="M40 56 C28 52 22 44 20 36 C30 38 36 45 40 56Z" fill={color} fillOpacity="0.16" />
          <path d="M40 50 C52 46 58 38 60 30 C50 32 44 39 40 50Z" fill={color} fillOpacity="0.16" />
          <path d="M40 36 C30 32 25 25 24 19 C32 21 37 28 40 36Z" fill={color} fillOpacity="0.16" />
          <path d="M40 30 C50 26 55 19 56 14 C48 16 43 22 40 30Z" fill={color} fillOpacity="0.16" />
        </svg>
      );
    case 'arch':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 opacity-80" fill="none" stroke={color} strokeWidth="1.3">
          <path d="M18 68 V36 A22 22 0 0 1 62 36 V68" />
          <path d="M26 68 V38 A14 14 0 0 1 54 38 V68" />
          <line x1="12" y1="68" x2="68" y2="68" />
          <line x1="18" y1="50" x2="62" y2="50" />
        </svg>
      );
    case 'wave':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 opacity-80" fill="none" stroke={color} strokeWidth="1.3">
          <path d="M12 34 Q26 22 40 34 T68 34" />
          <path d="M12 46 Q26 34 40 46 T68 46" />
          <path d="M12 58 Q26 46 40 58 T68 58" />
          <circle cx="40" cy="19" r="5" fill={color} fillOpacity="0.25" />
        </svg>
      );
    case 'moon':
    case 'star':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 opacity-85" fill="none" stroke={color} strokeWidth="1.3">
          <path d="M46 18 A22 22 0 1 0 60 52 A17 17 0 1 1 46 18 Z" fill={color} fillOpacity="0.2" />
          <path d="M55 20 L57 26 L63 28 L57 30 L55 36 L53 30 L47 28 L53 26 Z" fill={color} fillOpacity="0.85" stroke="none" />
        </svg>
      );
    case 'quill':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 opacity-80" fill="none" stroke={color} strokeWidth="1.3">
          <path d="M58 14 C40 16 26 30 22 52 L16 66 L30 60 C52 54 62 36 58 14 Z" fill={color} fillOpacity="0.14" />
          <line x1="20" y1="62" x2="54" y2="20" />
        </svg>
      );
    case 'lighthouse':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 opacity-80" fill="none" stroke={color} strokeWidth="1.3">
          <polygon points="35,66 45,66 43,28 37,28" />
          <rect x="36" y="21" width="8" height="7" />
          <path d="M34 21 L40 14 L46 21 Z" fill={color} fillOpacity="0.3" />
          <line x1="14" y1="66" x2="66" y2="66" />
          <line x1="46" y1="24" x2="68" y2="18" strokeDasharray="3 3" />
          <line x1="34" y1="24" x2="12" y2="18" strokeDasharray="3 3" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 opacity-85" fill="none" stroke={color} strokeWidth="1.2">
          <circle cx="40" cy="40" r="26" />
          <polygon points="40,14 45,35 66,40 45,45 40,66 35,45 14,40 35,35" fill={color} fillOpacity="0.22" />
          <circle cx="40" cy="40" r="3" fill={color} />
        </svg>
      );
  }
}

export function BookCover({ book, className = '', compact = false }: BookCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const style = PALETTE_STYLES[book.coverPalette] ?? PALETTE_STYLES.navy;
  const authorLine = book.authors?.map((a) => a.name).join(', ') || 'The Literary Haven Press';

  if (book.coverImage && !imgFailed) {
    return (
      <div
        className={`relative aspect-[3/4] w-full overflow-hidden rounded-md bg-[#EBE6CC] cover-shadow ${className}`}
      >
        <img
          src={book.coverImage}
          alt={book.title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-[3/4] w-full overflow-hidden rounded-md cover-shadow flex flex-col justify-between select-none ${
        compact ? 'p-3' : 'p-5'
      } ${className}`}
      style={{ backgroundColor: style.bg, color: style.fg }}
    >
      {/* Subtle cloth spine line */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-3"
        style={{ background: `linear-gradient(90deg, ${style.spine} 0%, transparent 100%)` }}
      />
      {/* Hairline foil inner frame */}
      <div
        className={`pointer-events-none absolute border opacity-45 ${
          compact ? 'inset-2' : 'inset-3'
        }`}
        style={{ borderColor: style.foil }}
      />

      <div className="relative z-10 text-center pt-1">
        <p
          className={`tracking-[0.14em] uppercase opacity-80 truncate ${
            compact ? 'text-[8px]' : 'text-[10px]'
          }`}
          style={{ color: style.foil }}
        >
          {book.genreName}
        </p>
        <h4
          className={`font-serif font-semibold leading-tight mt-2 line-clamp-3 ${
            compact ? 'text-xs' : 'text-[1.1rem]'
          }`}
          style={{ color: style.fg }}
        >
          {book.title}
        </h4>
      </div>

      {!compact && (
        <div className="relative z-10 flex justify-center my-1">
          <MotifSvg motif={book.coverMotif} color={style.foil} />
        </div>
      )}

      <div className="relative z-10 text-center pb-1">
        <div className="w-8 h-px mx-auto mb-2 opacity-50" style={{ backgroundColor: style.foil }} />
        <p
          className={`tracking-wide opacity-90 truncate ${
            compact ? 'text-[9px]' : 'text-[11px]'
          }`}
          style={{ color: style.fg }}
        >
          {authorLine}
        </p>
      </div>
    </div>
  );
}
