const ROUND = { stroke: 'currentColor', strokeLinejoin: 'round' } as const;

/** Original icons on a 24 px grid, drawn in the current text colour. */
const ICONS = {
  pause: (
    <>
      <rect x="5.5" y="4.5" width="5" height="15" rx="1.6" />
      <rect x="13.5" y="4.5" width="5" height="15" rx="1.6" />
    </>
  ),
  play: <path d="M8.5 5.5v13l10.5-6.5z" {...ROUND} strokeWidth="2.4" />,
  jump: (
    <>
      <path d="M12 3.5 5.5 11h4v5.5h5V11h4z" {...ROUND} strokeWidth="1.8" />
      <rect x="6.5" y="18.8" width="11" height="2.6" rx="1.3" />
    </>
  ),
  sprint: <path d="M13.6 2.8 5.4 13.2h5l-1.2 8 8.4-10.6h-5.2z" {...ROUND} strokeWidth="1.6" />,
  wave: (
    <>
      <rect x="6.3" y="5.4" width="2.7" height="9" rx="1.35" />
      <rect x="9.5" y="3.2" width="2.7" height="10" rx="1.35" />
      <rect x="12.7" y="3.8" width="2.7" height="10" rx="1.35" />
      <rect x="15.9" y="6" width="2.7" height="8" rx="1.35" />
      <path d="M6.3 11h12.3v4.5a6 6 0 0 1-6 6h-.3a6 6 0 0 1-6-6z" />
      <rect x="2.9" y="11.2" width="2.8" height="7" rx="1.4" transform="rotate(-32 4.3 14.7)" />
    </>
  ),
  home: (
    <path
      d="M12 3.4 3.2 11h2.6v8.2a.8.8 0 0 0 .8.8h3.6v-5.4h3.6V20h3.6a.8.8 0 0 0 .8-.8V11h2.6z"
      {...ROUND}
      strokeWidth="1.2"
    />
  ),
  retry: (
    <>
      <path
        d="M18.6 12a6.6 6.6 0 1 1-2.2-4.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M19.6 3.6v5.2h-5.2z" {...ROUND} strokeWidth="1.4" />
    </>
  ),
  star: (
    <path
      d="M12 3.2l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z"
      {...ROUND}
      strokeWidth="1.4"
    />
  ),
  flag: (
    <>
      <rect x="4.6" y="3" width="2.6" height="18.5" rx="1.3" />
      <path
        d="M8.6 4.5c4-1.8 6.5 1.8 11 .2l-2 4.5 2 4.6c-4.5 1.6-7-2-11-.2z"
        {...ROUND}
        strokeWidth="1.2"
      />
    </>
  ),
  check: (
    <path
      d="M4.8 12.8l4.7 4.7L19.4 7"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  lock: (
    <>
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
      <rect x="5" y="10" width="14" height="10.5" rx="2.2" />
    </>
  ),
  pin: (
    <path
      d="M12 3a6.5 6.5 0 0 0-6.5 6.5C5.5 14.3 12 21 12 21s6.5-6.7 6.5-11.5A6.5 6.5 0 0 0 12 3zm0 4.1a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"
      fillRule="evenodd"
    />
  ),
  book: (
    <path
      d="M11 6.2C9 4.8 6 4.3 3 4.8v13.5c3-.5 6 0 8 1.4zM13 6.2c2-1.4 5-1.9 8-1.4v13.5c-3-.5-6 0-8 1.4z"
      {...ROUND}
      strokeWidth="1.2"
    />
  ),
  back: (
    <path
      d="M19 12H6.5M12 5.5L5.5 12l6.5 6.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  trash: (
    <>
      <rect x="4.5" y="5.5" width="15" height="2.6" rx="1.3" />
      <rect x="9" y="3" width="6" height="3.5" rx="1.3" />
      <path d="M6.5 9.5h11l-.9 10.2a1.5 1.5 0 0 1-1.5 1.3H8.9a1.5 1.5 0 0 1-1.5-1.3z" />
    </>
  ),
  paw: (
    <>
      <ellipse cx="12" cy="15.75" rx="4.9" ry="3.9" />
      <ellipse cx="5.7" cy="10.95" rx="1.95" ry="2.55" />
      <ellipse cx="9.75" cy="7.05" rx="1.95" ry="2.7" />
      <ellipse cx="14.25" cy="7.05" rx="1.95" ry="2.7" />
      <ellipse cx="18.3" cy="10.95" rx="1.95" ry="2.55" />
    </>
  ),
};

export type IconName = keyof typeof ICONS;

/** Decorative icon. The control it sits in carries the accessible name. */
export function Icon({ name }: { readonly name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
