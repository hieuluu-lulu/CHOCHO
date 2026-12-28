import { MathUtils } from 'three';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import type { Spot } from '../../navigation/Spot';
import { tube } from './shapes';

/** A line from pole to pole, with lanterns on it. */
export interface LanternLine {
  readonly from: Spot;
  readonly to: Spot;
  readonly height: number;
}

/** Where something hangs. */
export interface Hanging {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Between two lanterns on a line, and how far the line sags in the middle. */
const SPACING = 1.35;
const SAG = 0.35;
const PIECES = 8;
const POLE = 0.045;

/** Where along a line something hangs, from 0 to 1. */
function pointOn({ from, to, height }: LanternLine, share: number): Hanging {
  return {
    x: MathUtils.lerp(from.x, to.x, share),
    y: height - SAG * 4 * share * (1 - share),
    z: MathUtils.lerp(from.z, to.z, share),
  };
}

/** The lanterns on a line, evenly apart and clear of its poles. */
export function hangOn(line: LanternLine): Hanging[] {
  const { from, to } = line;
  const count = Math.max(Math.round(Math.hypot(to.x - from.x, to.z - from.z) / SPACING) - 1, 1);
  return Array.from({ length: count }, (_, index) => pointOn(line, (index + 1) / (count + 1)));
}

/** The string of a line. */
export function stringOf(line: LanternLine): ColoredPart[] {
  return Array.from({ length: PIECES }, (_, index) => {
    const [a, b] = [pointOn(line, index / PIECES), pointOn(line, (index + 1) / PIECES)];
    return { geometry: tube([a.x, a.y, a.z], [b.x, b.y, b.z], 0.009, 4), color: PALETTE.woodDark };
  });
}

/** A bamboo pole that holds lines at this height. */
export function poleAt({ x, z }: Spot, height: number): ColoredPart {
  return {
    geometry: tube([x, 0, z], [x, height + 0.12, z], POLE, 7, 0.032),
    color: PALETTE.straw,
  };
}
