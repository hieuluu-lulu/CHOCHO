import type { Beat } from '../tet/drumTune';

/** What the drum of the procession plays, over and over: tùng dinh dinh, cắc tùng dinh dinh. */
interface Stroke {
  readonly what: Beat;
  /** How hard it is struck, 0 to 1. */
  readonly loud: number;
}
const TUNG: Stroke = { what: 'drum', loud: 1 };
const DINH: Stroke = { what: 'drum', loud: 0.55 };
const CAC: Stroke = { what: 'rim', loud: 0.7 };
/** On the last of the eight nobody strikes. */
const TUNE: readonly (Stroke | null)[] = [TUNG, DINH, DINH, CAC, TUNG, DINH, DINH, null];

/** Which of the strokes each hand has. */
export const DRUM_HANDS = { left: [1, 3, 5], right: [0, 2, 4, 6] } as const;
/** So many seconds from one to the next: two steps of a walk. */
const BEAT = 0.42;

/** How far the tune has come `seconds` after they set off, in strokes. */
export const strokesAt = (seconds: number): number => Math.max(seconds, 0) / BEAT;

/** The stroke with this number; null for a rest. */
export const strokeAt = (count: number): Stroke | null => TUNE[count % TUNE.length] ?? null;
