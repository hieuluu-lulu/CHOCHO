import type { FaceLook, FaceMark } from '../../data/faceLooks';
import type { FigureLook } from '../../data/figureLooks';
import type { Emotion } from '../../data/story';

export const INK = '#4a3327';
export const LINE = {
  stroke: INK,
  strokeWidth: 1.8,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const;
const STROKE = { ...LINE, fill: 'none', strokeWidth: 2.2 } as const;
const LIPSTICK = '#c2424a';

/** The middle of the head on a portrait 64 units wide, and its usual radius. */
const HEAD = { x: 32, y: 30, radius: 17.5 } as const;

/** How the inner and the outer end of a brow move with the mood; up is negative. */
const BROWS: Readonly<Record<Emotion, readonly [inner: number, outer: number]>> = {
  happy: [-1, -1],
  curious: [-2.5, -1],
  worried: [-3, 1],
  surprised: [-3, -3],
  annoyed: [2, -1.5],
};

/** The mouth in the moods that are the same for everybody. */
const MOUTHS: Readonly<Record<Exclude<Emotion, 'happy'>, string>> = {
  curious: 'M27 39q5 3.5 10 0',
  worried: 'M27 41q5-3.5 10 0',
  surprised: 'M32 36.5a3.2 4 0 1 0 0 8a3.2 4 0 1 0 0-8z',
  annoyed: 'M27 40.5h10',
};

/** Outline of the head: an egg, fuller or hollower at the cheeks and at the jaw. */
function outline({ head, cheeks, jaw }: FaceLook): string {
  const [x, y] = [HEAD.radius * head.width, HEAD.radius * head.height];
  const cheek = x * (1 + cheeks * 0.8);
  const chin = x * (0.56 + jaw * 1.3);
  const at = (dx: number, dy: number): string =>
    `${(HEAD.x + dx).toFixed(1)} ${(HEAD.y + dy).toFixed(1)}`;
  return [
    `M${at(0, -y)}`,
    `C${at(x * 0.6, -y)} ${at(x, -y * 0.5)} ${at(x, 0)}`,
    `C${at(cheek, y * 0.55)} ${at(chin, y)} ${at(0, y)}`,
    `C${at(-chin, y)} ${at(-cheek, y * 0.55)} ${at(-x, 0)}`,
    `C${at(-x, -y * 0.5)} ${at(-x * 0.6, -y)} ${at(0, -y)}z`,
  ].join('');
}

/** Ears, head and everything on it, in one mood. */
export function PortraitFace({
  look,
  emotion,
}: {
  readonly look: FigureLook;
  readonly emotion: Emotion | null;
}) {
  const { face, colors } = look;
  const mood = emotion ?? 'happy';
  const has = (mark: FaceMark): boolean => face.marks.includes(mark);
  const ear = HEAD.radius * face.head.width;
  const eyeX = face.eyes.apart * 65;
  return (
    <>
      {[-1, 1].map((side) => (
        <g key={side}>
          <circle cx={32 + side * ear} cy="32" r={3.4 * face.ears} fill={colors.skin} {...LINE} />
          {has('earrings') && (
            <circle cx={32 + side * (ear + 1)} cy="37.6" r="1.5" fill="#e0b050" stroke="none" />
          )}
        </g>
      ))}
      <path d={outline(face)} fill={colors.skin} {...LINE} />
      {has('stubble') && (
        <path d="M17 36q15 5 30 0q-2 11-15 11.5q-13-.5-15-11.5z" fill={colors.hair} opacity="0.2" />
      )}
      {face.blush > 0 &&
        [-1, 1].map((side) => (
          <circle
            key={side}
            cx={32 + side * 10.5}
            cy="36"
            r={3.2 * face.blush}
            fill={colors.blush}
            opacity="0.55"
          />
        ))}
      <Marks look={look} has={has} />
      {[-1, 1].map((side) => (
        <g key={side}>
          <Eye face={face} x={32 + side * eyeX} side={side} mood={mood} lashes={has('lashes')} />
          <Brow look={look} x={32 + side * eyeX} side={side} mood={mood} />
        </g>
      ))}
      <Nose look={look} />
      <Mouth look={look} mood={mood} />
      {has('spectacles') && (
        <path
          d={`M${String(32 - eyeX - 5)} 31a5 5 0 1 0 10 0a5 5 0 1 0-10 0M${String(32 + eyeX - 5)} 31a5 5 0 1 0 10 0a5 5 0 1 0-10 0M${String(32 - eyeX + 5)} 30.4q${String(eyeX - 5)}-1.6 ${String(2 * eyeX - 10)} 0`}
          {...LINE}
          fill="none"
          strokeWidth="1.5"
        />
      )}
    </>
  );
}

function Eye({
  face: { eyes },
  x,
  side,
  mood,
  lashes,
}: {
  readonly face: FaceLook;
  readonly x: number;
  readonly side: number;
  readonly mood: Emotion;
  readonly lashes: boolean;
}) {
  const s = eyes.size;
  if (mood === 'happy' || (eyes.kind === 'smiling' && mood !== 'surprised')) {
    // A happy eye is closed; whose eyes are narrow anyway barely changes.
    const lift = eyes.kind === 'narrow' ? 2.4 : 4;
    const from = String(x - 3 * s);
    return (
      <path d={`M${from} 31.8q${String(3 * s)}-${String(lift)} ${String(6 * s)} 0`} {...STROKE} />
    );
  }
  const wide = mood === 'surprised' ? 1.25 : 1;
  const [rx, ry] = { round: [2.4, 2.6], almond: [2.8, 2], narrow: [2.5, 1.3], smiling: [2.2, 2.2] }[
    eyes.kind
  ] as [number, number];
  return (
    <>
      <ellipse cx={x} cy="31" rx={rx * s * wide} ry={ry * s * wide} fill={INK} />
      <circle cx={x - 0.8} cy="30.2" r={0.7 * s} fill="#fff" />
      {lashes && (
        <path
          d={`M${String(x + side * rx * s)} 30l${String(side * 2)}-1.6M${String(x + side * rx * 0.7 * s)} 28.8l${String(side * 1.4)}-2`}
          {...STROKE}
          strokeWidth="1.3"
        />
      )}
    </>
  );
}

function Brow({
  look: { face, colors },
  x,
  side,
  mood,
}: {
  readonly look: FigureLook;
  readonly x: number;
  readonly side: number;
  readonly mood: Emotion;
}) {
  const { brows } = face;
  const half = brows.length * 65;
  const [inner, outer] = BROWS[mood];
  // Seen from the front, the figure's right brow is on the left of the picture.
  const y = 24.8 - (side < 0 ? brows.cocked * 60 : 0);
  const tilt = brows.tilt * 4;
  const from = `${String(x - side * half)} ${String(y + inner + tilt * 0.5)}`;
  const to = `${String(x + side * half)} ${String(y + outer - tilt * 0.5)}`;
  return (
    <path
      d={`M${from}Q${String(x)} ${String(y - 1.8 + (inner + outer) / 2)} ${to}`}
      {...STROKE}
      stroke={colors.hair}
      strokeWidth={1.1 + brows.thick * 130}
    />
  );
}

function Nose({ look: { face, colors } }: { readonly look: FigureLook }) {
  const { kind, size } = face.nose;
  if (kind === 'button') return <circle cx="32" cy="34.6" r={1.2 * size} fill={colors.skinShade} />;
  if (kind === 'long') {
    return (
      <path
        d="M32.6 29.5q2.6 5 0 6.2q-1.2.6-2.2-.2"
        {...STROKE}
        stroke={colors.skinShade}
        strokeWidth={1.4 + size * 0.5}
      />
    );
  }
  return (
    <path
      d="M28.4 35.6a1.7 1.7 0 0 1 1.6-2a2.3 2.3 0 0 1 4 0a1.7 1.7 0 0 1 1.6 2q-3.6 1.6-7.2 0z"
      fill={colors.skinShade}
    />
  );
}

/** Everybody laughs in a way of their own; the other moods are drawn alike. */
function Mouth({ look, mood }: { readonly look: FigureLook; readonly mood: Emotion }) {
  const { face, colors } = look;
  // Under a moustache the mouth sits lower.
  const drop = face.beard === 'none' ? 0 : 3.6;
  const line = face.mouth === 'lips' ? LIPSTICK : INK;
  return (
    <g transform={`translate(0 ${String(drop)})`}>
      {mood === 'happy' ? (
        <Laugh look={look} />
      ) : mood === 'surprised' ? (
        <path d={MOUTHS.surprised} fill={colors.mouth} {...LINE} />
      ) : (
        <path d={MOUTHS[mood]} {...STROKE} stroke={line} />
      )}
      {face.beard !== 'none' && (
        <path
          d="M22.5 36c3-4 7-4 9.5-1.5c2.5-2.5 6.5-2.5 9.5 1.5c-3.5 1.5-7 1.3-9.5-.6c-2.5 1.9-6 2.1-9.5.6z"
          fill={colors.hair}
          {...LINE}
          strokeWidth="1.2"
        />
      )}
      {face.beard === 'long' && (
        <path
          d="M25 41.5q7 4 14 0q1.5 9-7 18q-8.5-9-7-18z"
          fill={colors.hair}
          {...LINE}
          strokeWidth="1.4"
        />
      )}
    </g>
  );
}

function Laugh({ look: { face, colors } }: { readonly look: FigureLook }) {
  switch (face.mouth) {
    case 'grin':
    case 'gapped':
      return (
        <>
          <path
            d={face.mouth === 'grin' ? 'M25 37.5q7 8 14 0z' : 'M23.5 37q8.5 11 17 0z'}
            fill={colors.mouth}
            {...LINE}
          />
          <path
            d={
              face.mouth === 'grin'
                ? 'M28 38.3h3.5v1.7h-3.5z'
                : 'M26 37.9h4.5v2h-3.5zM34 37.9h4l-1.5 2h-2.5z'
            }
            fill={colors.trim}
          />
          <path d="M28.5 42.2q3.5-2.4 7 0q-3.5 2.6-7 0z" fill={colors.tongue} />
        </>
      );
    case 'smile':
      return <path d="M26 38q6 5 12 0" {...STROKE} />;
    case 'smirk':
      return (
        <>
          <path d="M27 40.5q6 1.5 10-3" {...STROKE} />
          <path d="M36.5 38.5l8.5-3.5" {...STROKE} stroke={colors.straw} strokeWidth="1.5" />
        </>
      );
    case 'lips':
      return (
        <path
          d="M26.5 38q3-2 5.5-.5q2.5-1.5 5.5 .5q-5.5 6-11 0z"
          fill={LIPSTICK}
          {...LINE}
          strokeWidth="1.2"
        />
      );
    case 'betel':
      return (
        <>
          <path d="M25 37.5q7 8 14 0z" fill={colors.mouth} {...LINE} stroke="#a92c2a" />
          <path d="M29.5 38.3h2v1.7h-2zM34 38.3h2v1.5h-2z" fill={colors.trim} />
        </>
      );
  }
}

function Marks({
  look: { colors },
  has,
}: {
  readonly look: FigureLook;
  readonly has: (mark: FaceMark) => boolean;
}) {
  const wrinkle = { ...STROKE, stroke: colors.skinShade, strokeWidth: 1.3 } as const;
  return (
    <>
      {has('forehead-lines') && <path d="M26 19.5h12M27.5 16.8h9" {...wrinkle} />}
      {has('crow-feet') && (
        <path d="M18.5 29l-2-1M18.2 31h-2.2M45.5 29l2-1M45.8 31h2.2" {...wrinkle} />
      )}
      {has('laugh-lines') && <path d="M26 35q-3 2-2.5 5M38 35q3 2 2.5 5" {...wrinkle} />}
      {has('smudge') && (
        <path
          d="M41 35.5l5-2.5M42 38l3-1.5"
          {...STROKE}
          stroke="#5a4a42"
          strokeWidth="2.4"
          opacity="0.7"
        />
      )}
      {has('freckles') &&
        [19.5, 21.8, 23.5, 40.5, 42.2, 44.5].map((x, index) => (
          <circle key={x} cx={x} cy={index % 2 === 0 ? 35.5 : 37} r="0.7" fill="#b8713f" />
        ))}
      {has('mole') && <circle cx="37.5" cy="36.6" r="0.9" fill="#3a2620" />}
      {has('plaster') && (
        <g transform="rotate(-28 21 36.5)">
          <rect
            x="17.5"
            y="35.2"
            width="7"
            height="2.8"
            rx="1.2"
            fill="#e9cb9a"
            {...LINE}
            strokeWidth="0.8"
          />
          <rect x="19.8" y="35.5" width="2.4" height="2.2" fill="#fff8e8" />
        </g>
      )}
    </>
  );
}
