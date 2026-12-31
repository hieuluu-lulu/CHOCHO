import { STOCK_ICONS } from './stockIcons';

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
  friends: (
    <>
      <circle cx="8.2" cy="8" r="3.7" />
      <path d="M1.6 20.4c0-4.6 2.6-7.4 6.6-7.4s6.6 2.8 6.6 7.4z" {...ROUND} strokeWidth="1.2" />
      <path d="M13.4 4.9a3.5 3.5 0 1 1 .5 6.2c.9-1.9.8-4.2-.5-6.2zM15 13.2c4.2-.7 7.4 2 7.4 7.2h-5.7c0-3-.5-5.3-1.7-7.2z" />
    </>
  ),
  /** A roof over three heads. */
  village: (
    <>
      <path d="M12 2.6 2.4 9.4h19.2z" {...ROUND} strokeWidth="1.8" />
      <circle cx="6.2" cy="13.6" r="2.1" />
      <circle cx="12" cy="13" r="2.5" />
      <circle cx="17.8" cy="13.6" r="2.1" />
      <path
        d="M2.6 21.2c0-2.9 1.4-4.6 3.6-4.6.9 0 1.6.3 2.2.8.8-1 2-1.6 3.6-1.6s2.8.6 3.6 1.6c.6-.5 1.3-.8 2.2-.8 2.2 0 3.6 1.7 3.6 4.6z"
        {...ROUND}
        strokeWidth="0.9"
      />
    </>
  ),
  camera: (
    <path
      fillRule="evenodd"
      d="M9 4.4h6l1.7 2.7h2.7a2.2 2.2 0 0 1 2.2 2.2v8.5a2.2 2.2 0 0 1-2.2 2.2H4.6a2.2 2.2 0 0 1-2.2-2.2V9.3a2.2 2.2 0 0 1 2.2-2.2h2.7zM12 8.8a4.6 4.6 0 1 0 0 9.2 4.6 4.6 0 0 0 0-9.2zm0 2.4a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4z"
    />
  ),
  download: (
    <>
      <path d="M10.3 3.4h3.4v6.7h3.7L12 15.9l-5.4-5.8h3.7z" {...ROUND} strokeWidth="1.4" />
      <rect x="4.2" y="18" width="15.6" height="2.8" rx="1.4" />
    </>
  ),
  /** A paper plane. */
  share: <path d="M3 11.2 21 3.6l-4.4 16.8-5-5.5 5.2-6.3-7.2 5.2z" {...ROUND} strokeWidth="1.4" />,
  nearer: (
    <>
      <rect x="4.4" y="10.6" width="15.2" height="2.8" rx="1.4" />
      <rect x="10.6" y="4.4" width="2.8" height="15.2" rx="1.4" />
    </>
  ),
  wider: <rect x="4.4" y="10.6" width="15.2" height="2.8" rx="1.4" />,
  cross: (
    <path
      d="m6.4 6.4 11.2 11.2M17.6 6.4 6.4 17.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
  ),
  /** A bubble with something in it. */
  talk: (
    <path
      fillRule="evenodd"
      d="M12 3.4c5.3 0 9.4 3.3 9.4 7.6s-4.1 7.6-9.4 7.6c-.9 0-1.8-.1-2.6-.3L5 21.2l.7-4.3c-1.9-1.4-3.1-3.5-3.1-5.9 0-4.3 4.1-7.6 9.4-7.6zM7.9 9.6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm4.1 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm4.1 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"
    />
  ),
  copy: (
    <>
      <rect x="8.6" y="8.2" width="11.4" height="12.8" rx="2.2" />
      <path
        d="M5.4 16.4V5.6a2 2 0 0 1 2-2h8.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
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
  swimRing: (
    <>
      <circle cx="12" cy="12" r="6.4" fill="none" stroke="currentColor" strokeWidth="5.4" />
      <path
        d="M12 2.4v6M12 15.6v6M2.4 12h6M15.6 12h6"
        fill="none"
        stroke="#1d3b3a"
        strokeOpacity="0.55"
        strokeWidth="1.8"
      />
    </>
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
  bowl: (
    <>
      <path d="M3.4 12h17.2a8.6 8.6 0 0 1-5 7.6v1H8.4v-1a8.6 8.6 0 0 1-5-7.6z" />
      <path d="m9.6 10.4 9-6.6M12.6 10.4l7.6-5" {...ROUND} fill="none" strokeWidth="1.7" />
    </>
  ),
  gift: (
    <>
      <path d="M3.6 12.4h16.8l-1.7 7.1a1.6 1.6 0 0 1-1.6 1.2H6.9a1.6 1.6 0 0 1-1.6-1.2z" />
      <path
        d="M5.8 12.2C5.8 6.4 8.4 3.6 12 3.6s6.2 2.8 6.2 8.6"
        {...ROUND}
        fill="none"
        strokeWidth="1.7"
      />
      <circle cx="9.6" cy="10" r="2" />
      <circle cx="14.4" cy="10" r="2" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4.6" />
      <path
        d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.4 5.4l1.8 1.8M16.8 16.8l1.8 1.8M18.6 5.4l-1.8 1.8M7.2 16.8l-1.8 1.8"
        {...ROUND}
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  moon: <path d="M19.6 14.6A8.3 8.3 0 0 1 9.4 4.4a8.3 8.3 0 1 0 10.2 10.2z" {...ROUND} />,
  shirt: (
    <path
      d="M8.6 3.6 3.4 6.4l1.9 4.3 1.9-.7v10.2h9.6V10l1.9.7 1.9-4.3-5.2-2.8a3.6 3.6 0 0 1-6.8 0z"
      {...ROUND}
      strokeWidth="1.4"
    />
  ),
  coin: (
    <>
      <path
        d="M12 2.8a9.2 9.2 0 1 0 0 18.4 9.2 9.2 0 0 0 0-18.4zm0 2.5a6.7 6.7 0 1 1 0 13.4 6.7 6.7 0 0 1 0-13.4z"
        fillRule="evenodd"
      />
      <path d="M13.3 7.2h1.9v1h1.2v1.5h-1.2v5.6h-1.8v-.5c-.5.5-1.1.7-1.8.7-1.8 0-3-1.3-3-3.1s1.2-3.1 3-3.1c.7 0 1.3.2 1.7.6v-.2h-1.6V8.2h1.6zm-1.3 3.7c-.8 0-1.4.6-1.4 1.5s.6 1.5 1.4 1.5 1.4-.6 1.4-1.5-.6-1.5-1.4-1.5zM8.9 16.3h6.3v1.2H8.9z" />
    </>
  ),
  basket: (
    <>
      <rect x="3.4" y="8.2" width="17.2" height="2.7" rx="1.35" />
      <path d="M4.9 11.9h14.2l-1.9 8a1.5 1.5 0 0 1-1.5 1.1H8.3a1.5 1.5 0 0 1-1.5-1.1z" />
      <path
        d="M6.4 7.6c.8-1.9 2-3 3.4-3M11 7.4c.2-2 1-3.4 2.6-4.2M15.2 7.6c.3-1.4 1.2-2.3 2.6-2.7"
        {...ROUND}
        fill="none"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </>
  ),
  parcel: (
    <>
      <path d="M3.6 9.6h6.9v3.2h3V9.6h6.9v9.2a1.6 1.6 0 0 1-1.6 1.6H5.2a1.6 1.6 0 0 1-1.6-1.6z" />
      <path d="M5.9 3.9h4.8l-.3 4.4H3.6zM13.3 3.9h4.8l2.3 4.4h-6.8z" />
    </>
  ),
  lotus: (
    <>
      <path d="M12 3.4c2.6 2.6 3.7 5.4 3.7 8.2 0 2.7-1.3 5-3.7 6.8-2.4-1.8-3.7-4.1-3.7-6.8 0-2.8 1.1-5.6 3.7-8.2z" />
      <path d="M6.6 7.6C4.9 8.3 3.4 9.6 2 11.4c1.3 4.4 4.6 7 9 7.5-2.8-2-4.4-4.6-4.7-7.6-.1-1.3 0-2.5.3-3.7zM17.4 7.6c1.7.7 3.2 2 4.6 3.8-1.3 4.4-4.6 7-9 7.5 2.8-2 4.4-4.6 4.7-7.6.1-1.3 0-2.5-.3-3.7z" />
      <path d="M5 21h14" {...ROUND} strokeWidth="1.8" />
    </>
  ),
  boat: (
    <>
      <path
        d="M3 14.5h18l-2.6 4.6a2 2 0 0 1-1.7 1H7.3a2 2 0 0 1-1.7-1z"
        {...ROUND}
        strokeWidth="1.2"
      />
      <path d="M11.2 3.6v9H5.4zM13.4 6.2v6.4h4.8z" {...ROUND} strokeWidth="1" />
    </>
  ),
  drop: <path d="M12 3.2c3.4 4.4 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 2.6-6.6 6-11z" />,
  /** Of clay or tin, on a string, seen from the side. */
  whistle: (
    <>
      <path
        d="M9.2 8.2h11.6a1 1 0 0 1 1 1v2.6a1 1 0 0 1-1 1h-5.1a6.4 6.4 0 1 1-6.5-4.6zm-.6 4.1a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z"
        fillRule="evenodd"
      />
      <path
        d="M11.6 5.6 10.4 3M15 5.2l.3-2.8M18.2 5.9l1.7-2.2"
        {...ROUND}
        fill="none"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </>
  ),
  eye: (
    <path
      d="M12 5.4c4.7 0 8.2 2.9 10.2 6.6-2 3.7-5.5 6.6-10.2 6.6S3.8 15.7 1.8 12C3.8 8.3 7.3 5.4 12 5.400zm0 2.600a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2.200a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.600z"
      fillRule="evenodd"
    />
  ),
  /** Of two bare feet on tiptoe, one ahead of the other. */
  footprints: (
    <>
      <ellipse cx="8" cy="15.4" rx="2.7" ry="3.3" />
      <ellipse cx="7.7" cy="20.7" rx="1.8" ry="1.7" />
      <circle cx="4.7" cy="10.9" r="1.050" />
      <circle cx="7" cy="9.9" r="1.2" />
      <circle cx="9.7" cy="10.2" r="1.350" />
      <ellipse cx="16.2" cy="8.6" rx="2.7" ry="3.3" />
      <ellipse cx="16.5" cy="13.9" rx="1.8" ry="1.7" />
      <circle cx="14.5" cy="3.4" r="1.350" />
      <circle cx="17.2" cy="3.1" r="1.2" />
      <circle cx="19.5" cy="4.1" r="1.050" />
    </>
  ),
  /** The ear of a dog, pricked up, and what it hears. */
  ear: (
    <>
      <path
        d="M4.6 20.400C4.2 13.6 5.2 7.4 8 2.900c4 3 6.7 8.2 7 13.6-3 .5-7 1.8-10.4 3.900zm3.2-4.600c1.4-.7 2.8-1.2 4.2-1.5-.6-2.7-1.8-5.1-3.6-7-.7 2.7-.9 5.6-.6 8.500z"
        fillRule="evenodd"
      />
      <path
        d="M17.2 6.300c1 1.2 1.7 2.6 2 4.200M19.4 3.400c1.6 1.8 2.6 4 3 6.5"
        {...ROUND}
        fill="none"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </>
  ),
  alert: (
    <path d="M12 2.600a1.9 1.9 0 0 1 1.9 2l-.6 9.200a1.3 1.3 0 0 1-2.6 0l-.6-9.200a1.9 1.9 0 0 1 1.9-2zm0 14.500a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" />
  ),
  fish: (
    <path
      d="M3.4 12c2.4-3.8 5.6-5.4 8.8-5.4 2.4 0 4.3 1.2 5.6 3l3-2.4v9.6l-3-2.4c-1.3 1.8-3.2 3-5.6 3-3.2 0-6.4-1.6-8.8-5.4zm4.8-1.9a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z"
      fillRule="evenodd"
    />
  ),
  kite: (
    <>
      <path d="M13.6 2.8 20 9.6l-8.2 5.2-4-7.6z" {...ROUND} strokeWidth="1.4" />
      <path
        d="M11.4 15.4c-1 2.6-3.4.8-4.4 2.6-.7 1.3.2 2.2-2.4 3.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  drum: (
    <>
      <ellipse cx="12" cy="7.4" rx="8" ry="3.4" />
      <path d="M4 10.4c1.6 1.8 4.6 2.6 8 2.6s6.4-.8 8-2.6v6.4c0 2-3.6 3.6-8 3.6s-8-1.6-8-3.6z" />
    </>
  ),
  sprout: (
    <>
      <rect x="10.9" y="10" width="2.2" height="11" rx="1.1" />
      <path d="M11.6 11.6C6.4 11.6 4 8.6 4 4.4c5 0 7.6 2.6 7.6 7.2z" />
      <path d="M12.6 14.2c0-4 2.4-6.6 7.4-6.6 0 4.2-2.6 6.6-7.4 6.6z" />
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
  chat: (
    <>
      <path
        d="M5 4.5h14A2.5 2.5 0 0 1 21.5 7v7.5A2.5 2.5 0 0 1 19 17h-6.5L8 21v-4H5a2.5 2.5 0 0 1-2.5-2.5V7A2.5 2.5 0 0 1 5 4.5z"
        {...ROUND}
        strokeWidth="1.2"
      />
      <path
        d="M7.5 9.2h9M7.5 12.6h6"
        fill="none"
        stroke="#fdf6e7"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </>
  ),
  gear: (
    <path
      fillRule="evenodd"
      d="M10.3 2.5h3.4l.5 2.5 1.5.6 2.1-1.4 2.4 2.4-1.4 2.1.6 1.5 2.5.5v3.4l-2.5.5-.6 1.5 1.4 2.1-2.4 2.4-2.1-1.4-1.5.6-.5 2.5h-3.4l-.5-2.5-1.5-.6-2.1 1.4-2.4-2.4 1.4-2.1-.6-1.5-2.5-.5v-3.4l2.5-.5.6-1.5-1.4-2.1 2.4-2.4 2.1 1.4 1.5-.6zM12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z"
    />
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <rect x="10.7" y="10.4" width="2.6" height="7" rx="1.3" />
      <circle cx="12" cy="7.4" r="1.5" />
    </>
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
  sandal: (
    <>
      <path d="M9.2 2.6c2.9-.7 5.4 1.2 5.8 4.2.3 2.2-.5 3.6 0 5.7.5 2.3 1.9 3.8 1.4 6.1-.5 2.3-2.6 3.3-4.8 2.7-2.2-.6-3-2.6-3.5-4.9-.6-2.7-2.3-4.3-2.6-7.2-.3-2.9 1.2-5.9 3.7-6.6z" />
      <path
        d="M6 9.4c2.4-2.3 6.3-2.8 9-.8"
        fill="none"
        stroke="#fdf6e7"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </>
  ),
  bicycle: (
    <>
      <circle cx="5.8" cy="15.8" r="3.9" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="18.2" cy="15.8" r="3.9" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M5.8 15.8 9.6 8.6h6.2l2.4 7.2M9.6 8.6l3.4 7.2h-7.2M15.8 8.6l-2.8 7.2M8.4 6.2h2.8M15.8 8.6l-.8-3h2.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  /** A tube of bamboo with a slit in it, and the stick that strikes it: the mõ of bài chòi. */
  mo: (
    <>
      <path
        fillRule="evenodd"
        d="M5.2 11.4h13.6a2.6 2.6 0 0 1 2.6 2.6v2.6a2.6 2.6 0 0 1-2.6 2.6H5.2a2.6 2.6 0 0 1-2.6-2.6V14a2.6 2.6 0 0 1 2.6-2.6zm1.6 3a1 1 0 0 0 0 2h10.4a1 1 0 0 0 0-2z"
      />
      <path d="M9.6 9 18.4 3.4" {...ROUND} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="9.4" cy="8.6" r="2.1" />
      <path
        d="M4.6 8.6 3.4 6.4M8.2 4.6l-.6-2.2"
        {...ROUND}
        fill="none"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </>
  ),
  /** A hut on stilts, with its ladder. */
  hut: (
    <>
      <path d="M12 2.4 2.2 9.6h19.6z" {...ROUND} strokeWidth="1.6" />
      <rect x="3.6" y="13" width="16.8" height="2.6" rx="1" />
      <path
        d="M5.6 9.8v11.4M18.4 9.8v11.4"
        {...ROUND}
        fill="none"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M10 15.6v5.6M14 15.6v5.6M10 18h4M10 20.6h4"
        {...ROUND}
        fill="none"
        strokeWidth="1.4"
      />
    </>
  ),
  /** A star lantern on its stick, with a candle's light in the middle. */
  lantern: (
    <>
      <path
        fillRule="evenodd"
        d="M12 1.8l2.7 5.3 5.8 1-4.1 4.2.9 5.9L12 15.5l-5.3 2.7.9-5.9-4.1-4.2 5.8-1zm0 6.2a2.6 2.6 0 1 0 0 5.2A2.6 2.6 0 0 0 12 8z"
        {...ROUND}
        strokeWidth="1"
      />
      <rect x="11" y="15" width="2" height="7.4" rx="1" />
      <path
        d="M6 18.6v3M18 18.6v3"
        {...ROUND}
        fill="none"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </>
  ),
  bell: (
    <>
      <path d="M12 3.2a1.5 1.5 0 0 1 1.5 1.5v.5c2.7.7 4.3 3 4.3 6v3.6l1.7 2.6H4.5l1.7-2.6v-3.6c0-3 1.6-5.3 4.3-6v-.5A1.5 1.5 0 0 1 12 3.2z" />
      <path d="M9.6 19.2h4.8a2.4 2.4 0 0 1-4.8 0z" />
    </>
  ),
  ball: (
    <>
      <circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="m12 8.3 3.5 2.6-1.3 4.1H9.8l-1.3-4.1z" {...ROUND} strokeWidth="1" />
      <path
        d="M12 8.3V4.4M15.5 10.9l3.8-1.4M14.2 15l2.4 3.3M9.8 15l-2.4 3.3M8.5 10.9 4.7 9.5"
        {...ROUND}
        fill="none"
        strokeWidth="1.6"
      />
    </>
  ),
  /* It rolls off to somebody, low over the grass. */
  pass: (
    <>
      <circle cx="7" cy="14.6" r="4.4" fill="none" stroke="currentColor" strokeWidth="2.1" />
      <circle cx="7" cy="14.6" r="1.5" />
      <path d="M12.8 10.2h4.6V6.4l5 5.4-5 5.4v-3.8h-4.6z" {...ROUND} strokeWidth="1.2" />
      <rect x="2.4" y="20" width="19.2" height="1.9" rx="0.95" />
    </>
  ),
  dismount: (
    <>
      <path d="M12 16.5 5.5 9h4V3.5h5V9h4z" {...ROUND} strokeWidth="1.8" />
      <rect x="6.5" y="18.8" width="11" height="2.6" rx="1.3" />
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
  ...STOCK_ICONS,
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
