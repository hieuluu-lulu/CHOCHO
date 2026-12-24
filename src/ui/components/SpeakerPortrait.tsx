import { FIGURE_LOOKS } from '../../data/figureLooks';
import { SPEAKER_LOOKS, type Emotion, type SpeakerId } from '../../data/story';

const INK = '#4a3327';
const LINE = {
  stroke: INK,
  strokeWidth: 1.8,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const;
const STROKE = { ...LINE, fill: 'none', strokeWidth: 2.2 } as const;

/** Brows and mouth for each mood, drawn around a face 64 units wide. */
const MOODS: Readonly<Record<Emotion, { brows: string; mouth: string; open: boolean }>> = {
  happy: {
    brows: 'M20.5 24.5q4-2.5 8 0M35.5 24.5q4-2.5 8 0',
    mouth: 'M25 37.5q7 8 14 0z',
    open: true,
  },
  curious: { brows: 'M20.5 23q4-3 8-.5M35.5 25.5h8', mouth: 'M27 39q5 3.5 10 0', open: false },
  worried: { brows: 'M20.5 26.5l8-3M43.5 26.5l-8-3', mouth: 'M27 41q5-3.5 10 0', open: false },
  surprised: {
    brows: 'M20.5 22q4-3 8 0M35.5 22q4-3 8 0',
    mouth: 'M32 36.5a3.2 4 0 1 0 0 8a3.2 4 0 1 0 0-8z',
    open: true,
  },
  annoyed: { brows: 'M20.5 23l8 3M43.5 23l-8 3', mouth: 'M27 40.5h10', open: false },
};

interface PortraitProps {
  readonly speaker: SpeakerId;
  readonly emotion: Emotion | null;
}

/**
 * Who is speaking, and in what mood: a face in the colours of their figure in the world. Drawn
 * here, not taken from anywhere. Decorative: the name beside it says who it is.
 */
export function SpeakerPortrait({ speaker, emotion }: PortraitProps) {
  const look = FIGURE_LOOKS[SPEAKER_LOOKS[speaker]];
  const { skin, blush, hair, shirt, trim, mouth, tongue, straw, strawShade } = look.colors;
  const mood = MOODS[emotion ?? 'happy'];
  const smiling = emotion === 'happy' || emotion === null;
  // Under a moustache the mouth sits lower.
  const drop = look.moustache ? 4 : 0;
  return (
    <svg className="portrait" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M9 64c1-11 10-16 23-16s22 5 23 16z" fill={shirt} {...LINE} />
      {look.apron === null ? (
        <path
          d="M25 48.5q7 5 14 0"
          fill="none"
          stroke={trim}
          strokeWidth="3"
          strokeLinecap="round"
        />
      ) : (
        <path d="M22 64V52l4-3.5h12l4 3.5v12z" fill={look.apron} {...LINE} />
      )}
      {look.hair === 'pigtails' && (
        <>
          <circle cx="10.5" cy="31" r="7" fill={hair} {...LINE} />
          <circle cx="53.5" cy="31" r="7" fill={hair} {...LINE} />
          <circle cx="16" cy="25.5" r="2.6" fill="#d8402f" {...LINE} strokeWidth="1.2" />
          <circle cx="48" cy="25.5" r="2.6" fill="#d8402f" {...LINE} strokeWidth="1.2" />
        </>
      )}
      {look.hair === 'bun' && look.hat === 'none' && (
        <circle cx="32" cy="9.5" r="6.5" fill={hair} {...LINE} />
      )}
      <circle cx="14.5" cy="32" r="3.4" fill={skin} {...LINE} />
      <circle cx="49.5" cy="32" r="3.4" fill={skin} {...LINE} />
      <circle cx="32" cy="30" r="17.5" fill={skin} {...LINE} />
      <path d={HAIR[look.hair]} fill={hair} {...LINE} />
      <circle cx="21.5" cy="36" r="3.2" fill={blush} opacity="0.55" />
      <circle cx="42.5" cy="36" r="3.2" fill={blush} opacity="0.55" />
      {smiling ? (
        <path d="M21.5 31.5q3-4 6 0M36.5 31.5q3-4 6 0" {...STROKE} />
      ) : (
        <>
          <circle cx="24.5" cy="31" r={emotion === 'surprised' ? 2.9 : 2.3} fill={INK} />
          <circle cx="39.5" cy="31" r={emotion === 'surprised' ? 2.9 : 2.3} fill={INK} />
        </>
      )}
      <path d={mood.brows} {...STROKE} stroke={look.moustache ? hair : INK} />
      <g transform={`translate(0 ${String(drop)})`}>
        {mood.open ? (
          <>
            <path d={mood.mouth} fill={mouth} {...LINE} />
            {smiling && <path d="M28.5 42.2q3.5-2.4 7 0q-3.5 2.6-7 0z" fill={tongue} />}
          </>
        ) : (
          <path d={mood.mouth} {...STROKE} />
        )}
      </g>
      {look.hat === 'leaf' && (
        <>
          <path d="M32 2l29 20.5c-14 5-44 5-58 0z" fill={straw} {...LINE} />
          <path d="M19 12.5c7 3 19 3 26 0" {...STROKE} stroke={strawShade} strokeWidth="1.6" />
        </>
      )}
      {look.moustache && (
        <path
          d="M22.5 39.5c3-4 7-4 9.5-1.5c2.5-2.5 6.5-2.5 9.5 1.5c-3.5 1.5-7 1.3-9.5-.6c-2.5 1.9-6 2.1-9.5.6z"
          fill={hair}
          {...LINE}
          strokeWidth="1.2"
        />
      )}
    </svg>
  );
}

/** Hair over the brow: a bowl cut, a crop with a tuft that will not lie down, a fringe, a parting. */
const HAIR = {
  bowl: 'M14 30c-2-14 7-21.5 18-21.5s20 7.5 18 21.5c-2-5-4-7-6-8h-24c-2 1-4 3-6 8z',
  cropped:
    'M14.5 27c-1-12 7-18.5 17.5-18.5c1-3.5 4-5 6.5-4.5c-1.5 1.5-2 3-1.5 5c8 1.5 13.5 8 12.5 18c-3-5.5-8.5-8.5-17.5-8.5s-14.5 3-17.5 8.5z',
  pigtails:
    'M14 29c-2-13.5 7-20.5 18-20.5s20 7 18 20.5c-3-6-7-8.5-11-9.5c-2 2-4.5 3-7 3s-5-1-7-3c-4 1-8 3.5-11 9.5z',
  bun: 'M14.5 29c-2.5-13 6.5-20.5 17.5-20.5s20 7.5 17.5 20.5c-2-6-7.5-11-17.5-14c-10 3-15.5 8-17.5 14z',
} as const;
