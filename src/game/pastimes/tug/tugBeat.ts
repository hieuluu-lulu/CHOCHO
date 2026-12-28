import { MathUtils } from 'three';
import { TUG_RULES, type TugState } from '../../../../shared/tugOfWar';
import { TUG_CONFIG as CONFIG } from '../../../data/tug';

const { clamp, lerp, smoothstep } = MathUtils;

/** How far the beat has got that is on, from 0 to 1. `left` is the time until the round is over. */
export function beatShare({ beat }: TugState, left: number): number {
  const { beats, beat: long } = TUG_RULES;
  return clamp((beats * long - left) / long - beat, 0, 1);
}

/** Where the middle of the rope is: after each beat it slides to where that has pulled it. */
export function ropeAt({ before, rope }: TugState, share: number): number {
  return lerp(before, rope, smoothstep(share, 0, CONFIG.slide));
}

/** How hard everybody pulls just now: hò, dô, and with `ta!` all together. */
export function strainAt(share: number): number {
  const heave = smoothstep(share, CONFIG.call - 0.1, CONFIG.call + 0.1);
  return 0.16 + 0.84 * Math.max(heave, 1 - smoothstep(share, 0.16, 0.42));
}

/** What a pull at this moment is worth, of 100. */
export function effortAt(share: number): number {
  const off = Math.abs(share - CONFIG.call) * TUG_RULES.beat;
  return Math.round(Math.max(1 - off / CONFIG.off, CONFIG.least / 100) * 100);
}

/** Which of the three calls the beat has got to: hò, dô, ta. */
export function callAt(share: number): number {
  if (share >= CONFIG.call) return 2;
  return share >= CONFIG.call / 2 ? 1 : 0;
}
