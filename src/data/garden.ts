/**
 * The vegetable beds in the yard of the player's home. Prices are in đồng, lengths in meters,
 * times in seconds. A crop grows by a day over every night after a day on which it was watered:
 * whoever forgets it finds it as it was, and thirsty.
 */

/**
 * What can be sown, the quickest first: how many watered days it takes, what its seed costs and
 * what the market pays for it. Mother keeps the seed of the water spinach from one crop to the
 * next, so that there is always something to begin with.
 */
export const CROPS = [
  { id: 'spinach', days: 1, seed: 0, price: 5_000 },
  { id: 'tomato', days: 2, seed: 4_000, price: 16_000 },
  { id: 'pumpkin', days: 3, seed: 6_000, price: 27_000 },
] as const;
export type Crop = (typeof CROPS)[number];
export type CropId = Crop['id'];
export const CROP_IDS: readonly CropId[] = CROPS.map(({ id }) => id);

export function cropOf(id: CropId): Crop {
  return CROPS.find((crop) => crop.id === id) ?? CROPS[0];
}

/** So many beds there are, each so long and wide, and so much goes into the basket for the market. */
export const BED_COUNT = 6;
export const BED_SIZE = 0.72;
export const BASKET_ROOM = 12;

/** How far a crop has got, as it looks: just up, half grown, or ready to be picked. */
export const CROP_STAGES = ['sprout', 'half', 'ripe'] as const;
export type CropStage = (typeof CROP_STAGES)[number];

/** A bed as it is seen: what grows there, how far it is, and whether the soil is dark with water. */
export interface BedLook {
  readonly crop: CropId;
  readonly stage: CropStage;
  readonly wet: boolean;
}
/** Every bed, in their order; null for a bare one. */
export type GardenLook = readonly (BedLook | null)[];

export const BARE_BEDS: GardenLook = Array.from({ length: BED_COUNT }, () => null);

/** What is to be seen of a crop: two stages that are dry or wet, and a ripe one that needs nothing. */
const CROP_LOOKS = 5;
/** A bed is told as one digit to this base: 0 for a bare one. */
export const BED_LOOKS = 1 + CROPS.length * CROP_LOOKS;

/** The garden as one number, for friends who come to see it: a digit for every bed. */
export function gardenCode(look: GardenLook): number {
  let code = 0;
  for (let index = BED_COUNT - 1; index >= 0; index -= 1) {
    const bed = look[index] ?? null;
    let digit = 0;
    if (bed) {
      const stage = bed.stage === 'ripe' ? 4 : (bed.stage === 'half' ? 2 : 0) + (bed.wet ? 1 : 0);
      digit = 1 + CROP_IDS.indexOf(bed.crop) * CROP_LOOKS + stage;
    }
    code = code * BED_LOOKS + digit;
  }
  return code;
}

/** Reads it back. A number that is none leaves the garden bare. */
export function gardenFrom(code: number): GardenLook {
  if (!Number.isSafeInteger(code) || code <= 0) return BARE_BEDS;
  let rest = code;
  return BARE_BEDS.map((): BedLook | null => {
    const digit = rest % BED_LOOKS;
    rest = Math.floor(rest / BED_LOOKS);
    const crop = digit === 0 ? undefined : CROP_IDS[Math.floor((digit - 1) / CROP_LOOKS)];
    if (crop === undefined) return null;
    const stage = (digit - 1) % CROP_LOOKS;
    if (stage === 4) return { crop, stage: 'ripe', wet: false };
    return { crop, stage: stage >= 2 ? 'half' : 'sprout', wet: stage % 2 === 1 };
  });
}

export const GARDEN_CONFIG = {
  /** From so near its middle a bed is tended, and whoever chooses seed for it leaves it this far off. */
  reach: 0.62,
  leave: 0.95,
  /** Or as soon as another bed is nearer by this much. */
  nearer: 0.2,
  /** For so long it is said that the money is short, or the basket full. */
  told: 4,
} as const;

export const PRODUCE_TRADE_CONFIG = {
  /** From here one can hold out the basket to whoever buys. */
  reach: 1.9,
  /** For so long they have something to say about it. */
  thanks: 5,
} as const;
