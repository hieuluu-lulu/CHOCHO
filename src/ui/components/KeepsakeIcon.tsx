import type { ReactNode } from 'react';
import type { KeepsakeId } from '../../data/collectibles';

const LINE = { stroke: '#4a3327', strokeWidth: 1.6, strokeLinejoin: 'round' } as const;
const THREAD = { ...LINE, fill: 'none', strokeLinecap: 'round' } as const;
const STAR = 'M24 6l4.6 10.3 11.2 1.2-8.4 7.5 2.4 11L24 30.3l-9.8 5.7 2.4-11-8.4-7.5 11.2-1.2z';

/** Original drawings of the keepsakes on a 48 px grid, in the colours they have in the world. */
const DRAWINGS: Readonly<Record<KeepsakeId, ReactNode>> = {
  'honeycomb-sandal': (
    <g transform="rotate(24 24 24)">
      <path
        d="M17 40c-4-7 0-12-2-20C13 10 18 5 25 5s11 6 9 14c-2 7 1 13-1 20-2 6-13 7-16 1z"
        fill="#e9a640"
        {...LINE}
      />
      <path d="M13 21c1-9 21-10 22-1l-1 8c-3-5-17-5-20 0z" fill="#f6c868" {...LINE} />
      <g fill="#8e5a1e">
        <circle cx="18.5" cy="19" r="1.3" />
        <circle cx="24" cy="17.5" r="1.3" />
        <circle cx="29.5" cy="18.5" r="1.3" />
        <circle cx="21" cy="22" r="1.3" />
        <circle cx="27" cy="21.8" r="1.3" />
      </g>
    </g>
  ),
  'spinning-top': (
    <g transform="rotate(12 24 24)">
      <path d="M22 5h4l1 8h-6z" fill="#b87a3e" {...LINE} />
      <path d="M8 22c1-7 8-10 16-10s15 3 16 10z" fill="#4d9a91" {...LINE} />
      <path d="M8 22h32c0 10-10 14-14 21h-4C18 36 8 32 8 22z" fill="#d99c5b" {...LINE} />
      <path d="M8 21.5h32l-1.4 5.5H9.4z" fill="#c8402f" {...LINE} />
    </g>
  ),
  marbles: (
    <>
      <circle cx="25" cy="14" r="9" fill="#c9b4e4" {...LINE} />
      <path d="M19 19c2-7 7-9 12-10" {...THREAD} stroke="#4c9a52" strokeWidth="3" />
      <circle cx="15" cy="31" r="11" fill="#8fd0c4" {...LINE} />
      <path d="M7 35c8 1 13-5 15-12" {...THREAD} stroke="#e2553d" strokeWidth="3.4" />
      <circle cx="35" cy="33" r="9.5" fill="#f3d27a" {...LINE} />
      <path d="M28 30c4 5 10 5 14 2" {...THREAD} stroke="#3f7fb5" strokeWidth="3" />
      <g fill="#fff">
        <circle cx="11" cy="26" r="2" />
        <circle cx="22" cy="10" r="1.6" />
        <circle cx="32" cy="28" r="1.6" />
      </g>
    </>
  ),
  'clay-pig': (
    <>
      <path d="M12 36h6v6h-6zM29 36h6v6h-6z" fill="#a93a28" {...LINE} />
      <path d="M9 13l8 3-5 5zM31 11l-4 7 7 1z" fill="#a93a28" {...LINE} />
      <ellipse cx="23" cy="27" rx="17" ry="13" fill="#d8523a" {...LINE} />
      <ellipse cx="11" cy="28" rx="5" ry="4.2" fill="#f0a07e" {...LINE} />
      <path d="M24 16.5h8" {...THREAD} strokeWidth="2.4" />
      <path d="M40 25c5-1 4-6 1-5" {...THREAD} />
      <g fill="#fbf0d9">
        <circle cx="29" cy="24" r="2.3" />
        <circle cx="33" cy="27" r="2.3" />
        <circle cx="31" cy="31.5" r="2.3" />
        <circle cx="26.5" cy="31.5" r="2.3" />
        <circle cx="25" cy="27" r="2.3" />
      </g>
      <circle cx="29" cy="28" r="2" fill="#e0b050" />
      <g fill="#2a1b16">
        <circle cx="16" cy="22" r="1.7" />
        <circle cx="9.5" cy="28" r=".9" />
        <circle cx="12.5" cy="28" r=".9" />
      </g>
    </>
  ),
  pinwheel: (
    <>
      <path d="M24 20v25" {...THREAD} stroke="#8a6238" strokeWidth="3" />
      <path d="M24 19C24 9 30 4 38 5c0 7-6 13-14 14z" fill="#c8402f" {...LINE} />
      <path d="M24 19c10 0 15 6 14 14-7 0-13-6-14-14z" fill="#e0b050" {...LINE} />
      <path d="M24 19c0 10-6 15-14 14 0-7 6-13 14-14z" fill="#4d9a91" {...LINE} />
      <path d="M24 19C14 19 9 13 10 5c7 0 13 6 14 14z" fill="#e899b1" {...LINE} />
      <circle cx="24" cy="19" r="2.6" fill="#fbf0d9" {...LINE} />
    </>
  ),
  'star-lantern': (
    <>
      <path d="M24 34v11" {...THREAD} stroke="#8a6238" strokeWidth="3" />
      <circle cx="24" cy="22" r="17" fill="none" stroke="#3e9c7c" strokeWidth="2.6" />
      <path d={STAR} fill="#c8402f" {...LINE} />
      <circle cx="24" cy="22" r="4.6" fill="#f7c948" {...LINE} />
      <path d="M7 24l-2 9h4zM41 24l-2 9h4z" fill="#e899b1" {...LINE} />
    </>
  ),
  kite: (
    <g transform="rotate(16 24 24)">
      <path d="M24 32c4 4-4 6 0 12" {...THREAD} />
      <path d="M24 3l14 12-14 18L10 15z" fill="#3f7fb5" {...LINE} />
      <path d="M24 7.5l9.5 8L24 27.5l-9.5-12z" fill="#fad766" {...LINE} />
      <circle cx="21" cy="14.5" r="1.2" fill="#2a1b16" />
      <circle cx="27" cy="14.5" r="1.2" fill="#2a1b16" />
      <path d="M21 18.5c1.5 2 4.5 2 6 0" {...THREAD} />
      <path d="M20 36l5 2-5 2zM29 36l-5 2 5 2z" fill="#c8402f" {...LINE} />
    </g>
  ),
  'dough-rooster': (
    <>
      <path d="M22 34v12" {...THREAD} stroke="#8a6238" strokeWidth="3" />
      <path d="M14 27C5 25 3 15 7 9c5 3 9 9 10 15z" fill="#3e9c7c" {...LINE} />
      <path d="M14 26C9 20 10 10 15 6c4 5 5 13 3 19z" fill="#c8402f" {...LINE} />
      <path
        d="M12 26c2 11 19 12 22 1 1-5 4-6 4-11 0-9-12-9-12 0 0 6-7 9-14 10z"
        fill="#f7c948"
        {...LINE}
      />
      <path d="M27 10c-1-5 3-5 3-2 1-4 5-3 4 0 3-2 5 1 2 3z" fill="#c8402f" {...LINE} />
      <path d="M38 14l6 2-6 2z" fill="#e58b36" {...LINE} />
      <path d="M17 27c3 5 9 5 11 0-4-2-8-2-11 0z" fill="#3e9c7c" {...LINE} />
      <circle cx="33" cy="14" r="1.4" fill="#2a1b16" />
    </>
  ),
  'paper-drum': (
    <>
      <path d="M24 34v12" {...THREAD} stroke="#8a6238" strokeWidth="3.4" />
      <path d="M9 20l-4 8M39 20l4 8" {...THREAD} />
      <circle cx="24" cy="19" r="15" fill="#c8402f" {...LINE} />
      <circle cx="24" cy="19" r="11.5" fill="#fbf0d9" {...LINE} />
      <circle cx="24" cy="19" r="6" fill="none" stroke="#4d9a91" strokeWidth="2.2" />
      <circle cx="24" cy="19" r="2.2" fill="#c8402f" />
      <circle cx="5" cy="29" r="3" fill="#3e9c7c" {...LINE} />
      <circle cx="43" cy="29" r="3" fill="#3e9c7c" {...LINE} />
    </>
  ),
  'bamboo-dragonfly': (
    <g transform="rotate(28 24 24)">
      <path d="M22 17C14 8 5 8 3 13c2 5 11 7 19 6z" fill="#8fd0c4" {...LINE} />
      <path d="M26 17C34 8 43 8 45 13c-2 5-11 7-19 6z" fill="#8fd0c4" {...LINE} />
      <path d="M22 20C13 20 7 25 8 29c5 3 11-2 14-7z" fill="#f7c948" {...LINE} />
      <path d="M26 20c9 0 15 5 14 9-5 3-11-2-14-7z" fill="#f7c948" {...LINE} />
      <path d="M21.5 14h5l-1 30h-3z" fill="#e3553b" {...LINE} />
      <path d="M22.3 29h3.6M22.6 35h3" {...THREAD} stroke="#f7c948" />
      <ellipse cx="24" cy="11" rx="5.5" ry="4" fill="#f2a23a" {...LINE} />
      <circle cx="20" cy="10" r="1.9" fill="#2a1b16" />
      <circle cx="28" cy="10" r="1.9" fill="#2a1b16" />
    </g>
  ),
};

/** Decorative: what it shows is always named beside it. Not found yet, it is only a silhouette. */
export function KeepsakeIcon({ id, found }: { readonly id: KeepsakeId; readonly found: boolean }) {
  return (
    <svg
      className={found ? 'keepsake-icon' : 'keepsake-icon keepsake-icon--unknown'}
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      {DRAWINGS[id]}
    </svg>
  );
}
