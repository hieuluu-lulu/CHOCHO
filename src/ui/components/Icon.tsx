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
