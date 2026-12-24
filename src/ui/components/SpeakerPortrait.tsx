import { FIGURE_LOOKS } from '../../data/figureLooks';
import { SPEAKER_LOOKS, type Emotion, type SpeakerId } from '../../data/story';
import { LINE, PortraitFace } from './PortraitFace';

interface PortraitProps {
  readonly speaker: SpeakerId;
  readonly emotion: Emotion | null;
}

/**
 * Who is speaking, and in what mood: the face and the colours of their figure in the world. Drawn
 * here, not taken from anywhere. Decorative: the name beside it says who it is.
 */
export function SpeakerPortrait({ speaker, emotion }: PortraitProps) {
  const look = FIGURE_LOOKS[SPEAKER_LOOKS[speaker]];
  const { hair, shirt, trim, straw, strawShade } = look.colors;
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
      <PortraitFace look={look} emotion={emotion} />
      <path d={HAIR[look.hair]} fill={hair} {...LINE} />
      {look.hat === 'leaf' && (
        <>
          <path d="M32 2l29 20.5c-14 5-44 5-58 0z" fill={straw} {...LINE} />
          <path
            d="M19 12.5c7 3 19 3 26 0"
            {...LINE}
            fill="none"
            stroke={strawShade}
            strokeWidth="1.6"
          />
        </>
      )}
    </svg>
  );
}

/** Hair over the brow: a bowl cut, a crop with a tuft that will not lie down, a fringe, a parting… */
const HAIR = {
  bowl: 'M14 30c-2-14 7-21.5 18-21.5s20 7.5 18 21.5c-2-5-4-7-6-8h-24c-2 1-4 3-6 8z',
  cropped:
    'M14.5 27c-1-12 7-18.5 17.5-18.5c1-3.5 4-5 6.5-4.5c-1.5 1.5-2 3-1.5 5c8 1.5 13.5 8 12.5 18c-3-5.5-8.5-8.5-17.5-8.5s-14.5 3-17.5 8.5z',
  pigtails:
    'M14 29c-2-13.5 7-20.5 18-20.5s20 7 18 20.5c-3-6-7-8.5-11-9.5c-2 2-4.5 3-7 3s-5-1-7-3c-4 1-8 3.5-11 9.5z',
  crew: 'M15 25.5c-1-11 7-17 17-17s18 6 17 17c-2-3.5-4-5.5-6-6h-22c-2 .5-4 2.5-6 6z',
  receding:
    'M13.8 30c-1.8-8 .7-15 6.4-18.5c-1.6 4.5-2 8.5-3 11.5c-1.6 2-2.4 4-3.4 7zM50.2 30c1.8-8-.7-15-6.4-18.5c1.6 4.5 2 8.5 3 11.5c1.6 2 2.4 4 3.4 7z',
  bun: 'M14.5 29c-2.5-13 6.5-20.5 17.5-20.5s20 7.5 17.5 20.5c-2-6-7.5-11-17.5-14c-10 3-15.5 8-17.5 14z',
} as const;
