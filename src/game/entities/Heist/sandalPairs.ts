import type { BufferGeometry } from 'three';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import type { FigurePart } from '../Figure/figureModel';
import {
  clog,
  flower,
  heelStrap,
  honeycombBand,
  over,
  sole,
  strap,
  thong,
  type Side,
} from './sandalParts';

/** One pair, which looks like no other in the heap. */
export interface SandalPair {
  /** Of a figure's own foot. */
  readonly size: number;
  readonly make: (side: Side) => ColoredPart[];
}

const HOLES = '#5A3B1E';

const honeycomb =
  (color: string, bed: string, holes = HOLES) =>
  (side: Side): ColoredPart[] => [
    ...sole({ side, thick: 0.034, color, bed }),
    ...honeycombBand(0.03, color, holes),
  ];

const flipFlop =
  (under: string, bed: string, straps: string, gnawed: Side | null = null) =>
  (side: Side): ColoredPart[] => [
    ...sole({ side, thick: 0.026, color: under, bed, gnawed: side === gnawed }),
    ...thong(side, 0.026, straps, side === gnawed),
  ];

/** Dép nhựa: moulded, two straps that cross, one behind them, and one round the heel. */
const moulded =
  (color: string, bed: string, buckle: string) =>
  (side: Side): ColoredPart[] => [
    ...sole({ side, thick: 0.028, color, bed }),
    { geometry: strap(over(0.026, -0.1, -0.03, 0.07), 0.022), color },
    { geometry: strap(over(0.026, -0.03, -0.1, 0.078), 0.022), color },
    { geometry: strap(over(0.026, 0.002, 0.002, 0.088), 0.022), color },
    ...heelStrap(side, 0.026, color, buckle),
  ];

const clogs =
  (wood: string, bed: string, band: string, painted: string) =>
  (side: Side): ColoredPart[] => [
    ...clog(side, wood, bed),
    { geometry: strap(over(0.05, -0.055, -0.055, 0.082), 0.052, 0.05), color: band },
    ...flower(painted, 0.03, 0.082, 0.082),
  ];

/** Dép râu: cut out of an old tyre, with straps from its tube. */
const tyre = (side: Side): ColoredPart[] => [
  ...sole({ side, thick: 0.032, color: '#2B2C2E', bed: '#4A4B4B' }),
  { geometry: strap(over(0.03, -0.1, -0.035, 0.072), 0.02), color: '#17181A' },
  { geometry: strap(over(0.03, -0.035, -0.1, 0.08), 0.02), color: '#17181A' },
  ...heelStrap(side, 0.03, '#17181A', '#2B2C2E'),
];

const little = (side: Side): ColoredPart[] => [
  ...sole({ side, thick: 0.034, color: '#F07FA2', bed: '#FFD3DE' }),
  { geometry: strap(over(0.032, -0.05, -0.05), 0.075, 0.03), color: '#F07FA2' },
  ...flower('#FFFDF6', 0.052, 0.118, -0.05),
];

const GROWN = 1.2;

/** By their numbers in the game; see `HEIST_PLACE.heap`. */
export const SANDAL_PAIRS: readonly SandalPair[] = [
  // The one that everybody had, and still has.
  { size: GROWN, make: honeycomb('#C98A3A', '#B0722A') },
  // Dép lào, white with blue straps.
  { size: GROWN, make: flipFlop('#2F74B8', '#F6F1E2', '#2F74B8') },
  // Dép nhựa trắng: mệ Nậy's.
  { size: 1.14, make: moulded('#F1EDE2', '#D9D3C3', '#B9B2A2') },
  // Somebody very small misses these.
  { size: 0.74, make: little },
  { size: GROWN, make: flipFlop('#3C8F5A', '#F2D25C', '#3C8F5A') },
  // Guốc: O Lụa's, red, with a flower painted on the heel.
  { size: 1.12, make: clogs('#A8322B', '#C04A38', '#2A2024', '#FFE9C9') },
  // White, as they come from the shop.
  { size: GROWN, make: honeycomb('#F4F0E4', '#DED8C8', '#A89F8B') },
  // Somebody's teeth have been in the right one of these.
  { size: GROWN, make: flipFlop('#B8322C', '#F0D9C8', '#D4443A', 1) },
  { size: 1.08, make: moulded('#8A4B32', '#6E3A26', '#E0B050') },
  { size: 0.96, make: honeycomb('#4F9FC4', '#3C86A8', '#235468') },
  { size: 1.1, make: clogs('#D7A765', '#E6C084', '#7A2F4E', '#C8402F') },
  // Dép râu: dượng Thể's, older than his nephews.
  { size: 1.28, make: tyre },
];

/** How large somebody's foot is who is as large as the player. */
export const pairOf = (index: number): SandalPair => {
  const pair = SANDAL_PAIRS[index];
  if (!pair) throw new Error(`There is no pair ${String(index)}`);
  return pair;
};

/** One of the two, in its own size, lying flat with its toes towards -Z. */
export function createSandal(pair: number, side: Side): BufferGeometry {
  const { size, make } = pairOf(pair);
  return mergeColoredParts(make(side)).scale(size, size, size);
}

/** The foot of a figure under its shin, whose origin is the knee: the sole, and its middle. */
export const FOOT = { sole: -0.232, middle: -0.05 } as const;

/** The left one of a pair on the foot of somebody, whose look has this scale. */
export function wornSandal(pair: number, scale: number): FigurePart[] {
  const { size, make } = pairOf(pair);
  const fit = size / scale;
  return make(-1).map((part) => {
    part.geometry.scale(fit, fit, fit).translate(0, FOOT.sole, FOOT.middle);
    return { ...part, bone: 'left-shin' as const };
  });
}

/**
 * Whose sandals are missing: of these three the left one is still on somebody's foot, so that only
 * the right one lies in the heap. In the order of `HEIST_VICTIMS`.
 */
export const VICTIM_PAIRS = [2, 5, 11] as const;
