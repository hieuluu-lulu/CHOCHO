import { PALETTE } from './palette';

/** What a paddy holds at the moment: from water that waits for seedlings to the stubble. */
export type CropId = 'bare' | 'seedling' | 'young' | 'green' | 'gold' | 'stubble';

export interface Crop {
  /** How high it stands over the bed, and how far one clump is from the next, in meters. */
  readonly height: number;
  readonly pitch: number;
  /** The share of the ground that the clumps hide, seen from above. */
  readonly cover: number;
  /** Colour in the light, and down between the plants. */
  readonly tone: string;
  readonly deep: string;
  /** What they stand in. */
  readonly bed: string;
  readonly wet: boolean;
  /** How far the ears hang over: 0 for leaves only, 1 for ripe rice. */
  readonly ears: number;
}

const WATER = PALETTE.paddyWater;

export const CROPS: Readonly<Record<CropId, Crop>> = {
  bare: {
    height: 0,
    pitch: 1,
    cover: 0,
    tone: WATER,
    deep: WATER,
    bed: WATER,
    wet: true,
    ears: 0,
  },
  seedling: {
    height: 0.27,
    pitch: 0.42,
    cover: 0.3,
    tone: '#A5D858',
    deep: WATER,
    bed: WATER,
    wet: true,
    ears: 0,
  },
  young: {
    height: 0.44,
    pitch: 0.37,
    cover: 0.62,
    tone: PALETTE.riceYoung,
    deep: '#5F8F3C',
    bed: WATER,
    wet: true,
    ears: 0,
  },
  green: {
    height: 0.58,
    pitch: 0.37,
    cover: 0.7,
    tone: PALETTE.riceGreen,
    deep: '#467536',
    bed: WATER,
    wet: true,
    ears: 0.35,
  },
  gold: {
    height: 0.62,
    pitch: 0.37,
    cover: 0.72,
    tone: PALETTE.riceGold,
    deep: '#94792F',
    bed: PALETTE.bund,
    wet: false,
    ears: 1,
  },
  stubble: {
    height: 0.15,
    pitch: 0.37,
    cover: 0.34,
    tone: '#DCC583',
    deep: PALETTE.bund,
    bed: PALETTE.bund,
    wet: false,
    ears: 0,
  },
};

/** What grows where nobody has said otherwise, by chance: a patchwork of every stage. */
export const CROP_MIX: readonly CropId[] = [
  'green',
  'green',
  'green',
  'young',
  'young',
  'seedling',
  'gold',
  'gold',
];
