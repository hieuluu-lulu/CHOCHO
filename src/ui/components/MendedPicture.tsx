/** Shirts of the four in the picture, from the left: Tư, Lái, Sáu and little Bảy. */
const CHILDREN = [
  { x: 84, y: 82, size: 1, shirt: '#8f8a7c', hair: '#4b4038', girl: false },
  { x: 108, y: 78, size: 1.08, shirt: '#a39c8a', hair: '#463c35', girl: false },
  { x: 133, y: 81, size: 1, shirt: '#b9b09a', hair: '#4b4038', girl: true },
  { x: 156, y: 90, size: 0.8, shirt: '#9a9484', hair: '#463c35', girl: false },
] as const;

/**
 * The mended photograph that ends the second part of the story: four children arm in arm under
 * the banyan, brown with age, its corners stuck back on. Drawn for this game; it says nothing the
 * text beside it does not say, so it is hidden from screen readers.
 */
export function MendedPicture() {
  const line = { stroke: '#5a4a3a', strokeWidth: 1.5, strokeLinejoin: 'round' } as const;
  return (
    <svg className="postcard-picture" viewBox="0 0 240 150" aria-hidden="true" focusable="false">
      <rect width="240" height="150" fill="#e6d6b4" />
      <path d="M0 74c40-10 80-4 120-8s80-4 120 4v80H0z" fill="#cdb98f" />
      <path d="M0 98c60-8 180-8 240 0v52H0z" fill="#b9a478" />
      {/* The banyan in the middle of the fields, with its hanging roots. */}
      <path d="M104 98c6-20 2-34-2-46h36c-4 12-8 26-2 46z" fill="#8a7355" {...line} />
      <path
        d="M38 44c-6-18 16-32 38-26 10-18 44-20 56-6 20-10 48 0 48 18 18 8 12 30-8 28-12 10-34 8-46 0-16 10-40 10-52 0-16 6-34 0-36-14z"
        fill="#94875f"
        {...line}
      />
      <path d="M70 58v26M82 60v18M170 58v24M160 60v16" stroke="#8a7355" strokeWidth="1.8" />
      {/* Four friends, arm in arm. */}
      <g {...line} strokeLinecap="round">
        {CHILDREN.map(({ x, y, size, shirt, hair, girl }) => (
          <g key={x} transform={`translate(${String(x)} ${String(y)}) scale(${String(size)})`}>
            <path d="M-5 28v17M5 28v17" stroke="#c9a982" strokeWidth="5" />
            <path d="M-8 20h16l1 12H1l-1-4-1 4h-8z" fill="#6f6656" />
            <path d="M-9 6c5-3 13-3 18 0l1 16h-20z" fill={shirt} />
            <path d="M-9 8l-7 3M9 8l7 3" stroke={shirt} strokeWidth="5" />
            {girl && (
              <path d="M-8-6c-4 6-3 12-1 14M8-6c4 6 3 12 1 14" stroke={hair} strokeWidth="3" />
            )}
            <circle cy="-4" r="8.5" fill="#dcbf97" />
            <path d="M-8.6-5c0-12 17.2-12 17.2 0-4-3-13-3-17.2 0z" fill={hair} />
            <path d="M-3-3v.6M3-3v.6" strokeWidth="2" />
            <path d="M-3 .4q3 3.4 6 0z" fill="#fff8e6" strokeWidth="1" />
          </g>
        ))}
      </g>
      {/* The smallest of them has a tooth missing. */}
      <path d="M155.6 87.600h1.500v1.300h-1.500z" fill="#5a4a3a" />
      {/* Its corners were torn off, and are stuck back on. */}
      <g fill="none" stroke="#fff6dd" strokeWidth="2.2">
        <path d="M0 30l12-6 5-9 13-15M210 0l9 14 9 4 12 12" />
        <path d="M0 122l10 5 6 10 12 13M212 150l8-12 9-5 11-11" />
      </g>
      <g fill="#fffaec" fillOpacity="0.72" stroke="#c9b68c" strokeWidth="0.8">
        <path d="M8 24l16-14 7 8-16 14zM216 8l16 15-7 8-16-15z" />
        <path d="M9 126l7-8 16 15-7 8zM224 118l7 8-16 15-7-8z" />
      </g>
    </svg>
  );
}
