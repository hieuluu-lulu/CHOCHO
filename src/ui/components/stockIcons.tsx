const ROUND = { stroke: 'currentColor', strokeLinejoin: 'round' } as const;
const LINE = { ...ROUND, fill: 'none', strokeLinecap: 'round' } as const;

/** What belongs to raising animals, on the same 24 px grid as all other icons. */
export const STOCK_ICONS = {
  /** From the side, with her tail up and a comb. */
  hen: (
    <>
      <path
        fillRule="evenodd"
        d="M2.4 7.1c.6 1.7 2 2.9 3.9 3.3 2.4.5 4.5-.3 5.5-2.3.4-.8.6-1.6.9-2.3.5-1.3 1.7-2.1 3.2-2.1 1.7 0 3 1.1 3.3 2.7l2.4 1.3-2.4 1.1c0 .8.1 1.5.1 2.3 0 4.3-3.1 7.4-7.6 7.4H9.7c-4.7 0-7.9-3.2-7.9-7.7 0-1.3.2-2.5.6-3.7zm13.7-.9a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"
      />
      <circle cx="13.9" cy="3.3" r="1.25" />
      <circle cx="15.9" cy="2.6" r="1.35" />
      <circle cx="17.9" cy="3.3" r="1.15" />
      <path d="M9.4 18.2v2.9m-1.5.3h3M13.4 18.2v2.9m-1.5.3h3" {...LINE} strokeWidth="1.5" />
    </>
  ),
  /** On the water, with a flat bill. */
  duck: (
    <>
      <path
        fillRule="evenodd"
        d="M14.6 3.2c2.2 0 3.9 1.5 4.2 3.5l3 .7c.5.1.7.7.4 1.1-.7.9-1.8 1.3-3.3 1.2-.4 1-1 1.8-1 2.9 0 3.4-2.7 5.8-6.7 5.8H8.5c-3.7 0-6.3-2.4-6.3-6 0-1.2.2-2.3.6-3.4 1.7 1.5 3.5 2 5.5 1.9 1.7-.1 2.9-.6 3.3-1.3-.8-.8-1.2-1.8-1.2-2.7 0-2.1 1.8-3.7 4.2-3.7zm.6 2.3a1.05 1.05 0 1 0 0 2.1 1.05 1.05 0 0 0 0-2.1z"
      />
      <path
        d="M1.8 21.1c1.3-1.2 2.7-1.2 4 0s2.8 1.2 4.1 0 2.8-1.2 4.1 0 2.8 1.2 4.1 0 2.8-1.2 4.1 0"
        {...LINE}
        strokeWidth="1.5"
      />
    </>
  ),
  /** Its face, with both ears hanging and the snout in the middle. */
  pig: (
    <path
      fillRule="evenodd"
      d="M4 3.3c2.1-.3 3.9.3 5.2 1.5a11 11 0 0 1 5.6 0c1.3-1.2 3.1-1.8 5.2-1.5.7.1 1 .7.9 1.3-.3 1.7-.8 3-1.7 4.1 1 1.4 1.5 3 1.5 4.7 0 4.5-3.9 7.8-8.7 7.8s-8.7-3.3-8.7-7.8c0-1.7.5-3.3 1.5-4.7-.9-1.1-1.4-2.4-1.7-4.1-.1-.6.2-1.2.9-1.3zm4.3 6.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm7.4 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zM12 12.4c-2.5 0-4.3 1.2-4.3 3s1.8 3 4.3 3 4.3-1.2 4.3-3-1.8-3-4.3-3zm-1.6 1.7c.5 0 .8.6.8 1.3s-.3 1.3-.8 1.3-.8-.6-.8-1.3.3-1.3.8-1.3zm3.2 0c.5 0 .8.6.8 1.3s-.3 1.3-.8 1.3-.8-.6-.8-1.3.3-1.3.8-1.3z"
    />
  ),
  egg: (
    <path
      fillRule="evenodd"
      d="M12 2.6c3.7 0 7 5.5 7 10.6 0 4.7-2.9 8.2-7 8.2s-7-3.5-7-8.2c0-5.1 3.3-10.6 7-10.6zm-2.7 5c-1.2 1.5-2 3.5-2 5.3 0 .6.4 1 .9 1s.9-.4 1-1c.1-1.5.6-2.9 1.4-4.1.3-.5.3-1-.1-1.3s-.9-.3-1.2.1z"
    />
  ),
  /** Eggs in the straw, which sticks out all around. */
  nest: (
    <>
      <path d="M8.2 3.6c1.9 0 3.5 2.7 3.5 5.3v2.3H4.7V8.9c0-2.6 1.6-5.3 3.5-5.3zM15.8 3.6c1.9 0 3.5 2.7 3.5 5.3v2.3h-7V8.9c0-2.6 1.6-5.3 3.5-5.3z" />
      <path d="M1.6 11.3l3.5 1.3h13.8l3.5-1.3-1.5 2.7 1.7 1-2.4.9c-1.3 3-4.4 4.7-8.2 4.7s-6.9-1.7-8.2-4.7l-2.4-.9 1.7-1z" />
    </>
  ),
  bucket: (
    <>
      <path d="M4.9 10.1h14.2l-1.7 9.8a1.7 1.7 0 0 1-1.7 1.4H8.3a1.7 1.7 0 0 1-1.7-1.4z" />
      <rect x="3.7" y="7" width="16.6" height="2.3" rx="1.15" />
      <path d="M5.4 6.8C6 3.9 8.6 2.5 12 2.5s6 1.4 6.6 4.3" {...LINE} strokeWidth="1.7" />
    </>
  ),
  /** The bell of bamboo that fowls are carried and kept in. */
  cage: (
    <>
      <path d="M10.3 3.5a1.7 1.7 0 0 1 3.4 0" {...LINE} strokeWidth="1.6" />
      <path d="M4 20.2v-5.9C4 8.7 7.3 5.3 12 5.3s8 3.4 8 9v5.9z" {...LINE} strokeWidth="2.1" />
      <path
        d="M8.4 6.6c-.5 2.2-.7 4.7-.7 7.3v6M12 5.3v14.6M15.6 6.6c.5 2.2.7 4.7.7 7.3v6M4 14h16"
        {...LINE}
        strokeWidth="1.5"
      />
      <rect x="2.7" y="18.9" width="18.6" height="2.7" rx="1.35" />
    </>
  ),
  /** Two grains and more of them, out of a hand. */
  grain: (
    <>
      <path d="M2.6 6.4c2.6-2 5-2.7 7.4-2.3l6.4 1.2c1.1.2 1.7 1.2 1.3 2.2-.3.9-1.2 1.3-2.2 1.2l-2.3-.3c-.7 2-2.7 3.3-5.2 3.1-2-.1-3.7.3-5.4 1.2z" />
      <ellipse cx="16" cy="12.4" rx="1.15" ry="1.9" transform="rotate(-24 16 12.4)" />
      <ellipse cx="11.4" cy="15" rx="1.15" ry="1.9" transform="rotate(14 11.4 15)" />
      <ellipse cx="19.6" cy="16.2" rx="1.15" ry="1.9" transform="rotate(-34 19.6 16.2)" />
      <ellipse cx="15.3" cy="17.8" rx="1.15" ry="1.9" transform="rotate(-8 15.3 17.8)" />
      <ellipse cx="8.4" cy="19.7" rx="1.15" ry="1.9" transform="rotate(30 8.4 19.7)" />
      <ellipse cx="19.3" cy="21" rx="1.9" ry="1.1" />
      <ellipse cx="13" cy="21.8" rx="1.9" ry="1.1" />
    </>
  ),
  /** A long bamboo with a rag at its tip, to drive a flock with. */
  pole: (
    <>
      <path d="M3.3 21 17.6 5.2" {...LINE} strokeWidth="2.4" />
      <path d="M17.3 3.2c1.5-1 3.2-.9 4.6.2-1 .9-1.2 1.9-.8 3.1-1.5-.3-2.5 0-3.4.9-1-1.2-1.3-2.7-.4-4.2z" />
      <path d="m6.6 15.2 2 1.9M11.2 10.1l2 1.9" {...LINE} strokeWidth="1.4" />
    </>
  ),
  /** Coiled up, with its end hanging. */
  rope: (
    <>
      <ellipse cx="11" cy="9.4" rx="7.3" ry="5.9" {...LINE} strokeWidth="2.2" />
      <ellipse cx="11" cy="9.4" rx="3.3" ry="2.3" {...LINE} strokeWidth="1.9" />
      <path d="M18.1 10.6c1.9 2.8 1.7 5.2-.7 6.4-2 1-2.6 2.2-1.9 4.2" {...LINE} strokeWidth="2.2" />
    </>
  ),
  /** A sty with its roof of thatch, and the way in. */
  pen: (
    <>
      <path d="M15 2.8 23 9.9l-1.6 1.5L15 6.8l-6.4 4.6L7 9.9z" {...ROUND} strokeWidth="1.3" />
      <path d="M20.4 12.4v8" {...LINE} strokeWidth="2.2" />
      <rect x="8.6" y="19.3" width="13.6" height="2.3" rx="1.15" />
      <path d="M1.8 15.7h12.6m-3.3-3.2 3.5 3.2-3.5 3.2" {...LINE} strokeWidth="2.3" />
    </>
  ),
};
