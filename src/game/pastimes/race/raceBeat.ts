import { MathUtils } from 'three';
import { beatLength, type RaceState } from '../../../../shared/boatRace';
import { RACE_CONFIG as CONFIG } from '../../../data/race';
import { PADDLE_DIP } from '../../entities/Player/paddlePose';

const { clamp, lerp, smoothstep } = MathUtils;
const TAU = Math.PI * 2;

/** How far the beat has got that is on, from 0 to 1. `left` is the time until it is over. */
export const beatShare = ({ beat }: RaceState, left: number): number =>
  clamp(1 - left / beatLength(beat), 0, 1);

/** What a stroke at this moment is worth, of 100. */
export function effortAt({ beat }: RaceState, share: number): number {
  const off = Math.abs(share - CONFIG.call) * beatLength(beat);
  return Math.round(Math.max(1 - off / CONFIG.off, CONFIG.least / 100) * 100);
}

/** The boat runs fastest once the paddles have been pulled through, and between two strokes slows. */
const FASTEST = 0.82;
const RUSH = 0.44 / TAU;
/** How much of the way of a beat a boat has gone, a share of the beat into it. */
export const surgeAt = (share: number): number =>
  share + RUSH * (Math.sin(TAU * (share - FASTEST)) + Math.sin(TAU * FASTEST));

/** How hard the paddles pull just now, from 0 to 1: with that the bow comes up. */
export const heaveAt = (share: number): number =>
  smoothstep(share, CONFIG.call, CONFIG.call + 0.14) *
  (1 - smoothstep(share, CONFIG.call + 0.2, CONFIG.call + 0.45));

/** So much of a beat the blades are in the water. */
const PULL = 0.34;
/**
 * How far the stroke of a crew is that keeps to the drum: the blades go in with it, whatever the
 * length of a beat, and come out before it is over; see `paddle` for the poses.
 */
export function strokeAt(share: number): number {
  const { from, to } = PADDLE_DIP;
  const since = MathUtils.euclideanModulo(share - CONFIG.call, 1);
  if (since < PULL) return lerp(from, to, since / PULL);
  const back = (1 - PULL) * 0.45;
  if (since < PULL + back) return lerp(to, 1, (since - PULL) / back);
  return lerp(0, from, (since - PULL - back) / (1 - PULL - back));
}

/** On the way home nobody beats the drum: so many strokes in a second, all at their ease. */
const EASY = 0.6;
export const easyStroke = (time: number): number => MathUtils.euclideanModulo(time * EASY, 1);
