const FUR = '#E0A860';
const FUR_DARK = '#C4873F';
const CREAM = '#F5E9D2';
const INK = '#263238';
const EAR = '#A94F3B';

interface DogMascotProps {
  /** `puzzled` tilts the head and droops an ear: something went wrong. */
  readonly mood: 'happy' | 'puzzled';
}

/** Low-poly village dog, the face of the game. Purely decorative. */
export function DogMascot({ mood }: DogMascotProps) {
  const happy = mood === 'happy';
  return (
    <svg className={`mascot mascot--${mood}`} viewBox="0 0 120 112" aria-hidden="true">
      {happy ? (
        <>
          <polygon points="24,10 50,30 22,54" fill={FUR_DARK} />
          <polygon points="28,21 42,32 27,45" fill={EAR} />
        </>
      ) : (
        <polygon points="4,46 40,28 26,58" fill={FUR_DARK} />
      )}
      <polygon points="96,10 70,30 98,54" fill={FUR_DARK} />
      <polygon points="92,21 78,32 93,45" fill={EAR} />

      <polygon points="26,38 60,24 94,38 102,68 80,100 40,100 18,68" fill={FUR} />
      <polygon points="60,24 94,38 102,68 80,100 60,100" fill="#000" opacity="0.07" />
      <polygon points="26,38 60,24 94,38 60,50" fill="#fff" opacity="0.16" />

      <ellipse cx="43" cy="46" rx="5" ry="3" fill="#F2D9A6" />
      <ellipse cx="77" cy={happy ? 46 : 43} rx="5" ry="3" fill="#F2D9A6" />
      <polygon points="60,58 82,72 75,96 45,96 38,72" fill={CREAM} />
      <polygon points="51,66 69,66 60,77" fill={INK} />
      <circle cx="43" cy="58" r="4.5" fill={INK} />
      <circle cx="44.6" cy="56.4" r="1.4" fill="#fff" />
      <circle cx="77" cy="58" r="4.5" fill={INK} />
      <circle cx="78.6" cy="56.4" r="1.4" fill="#fff" />

      <g fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round">
        {happy ? (
          <path d="M60 77v5M60 82q-6 6-12 2M60 82q6 6 12 2" />
        ) : (
          <path d="M60 77v5M54 87q6-5 12 0" />
        )}
      </g>
      {happy && <path d="M55 86.5h10v5a5 5 0 0 1-10 0z" fill="#D9705F" />}
      {!happy && (
        <text x="100" y="30" fontSize="30" fontWeight="800" fill="#2F6F68">
          ?
        </text>
      )}
    </svg>
  );
}
