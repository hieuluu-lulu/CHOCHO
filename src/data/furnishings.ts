/**
 * What a home can be furnished with. Each spot in the room has a few things to choose from; every
 * one is bought once, with money, and is its owner's from then on. Prices in đồng, lengths in
 * meters, times in seconds.
 */
export const FURNISHING_SPOTS = ['wall', 'sideboard', 'bed', 'floor', 'ceiling'] as const;
export type FurnishingSpot = (typeof FURNISHING_SPOTS)[number];

interface FurnishingDefinition {
  readonly id: string;
  readonly spot: FurnishingSpot;
  readonly price: number;
}

/** In the order in which they are shown at their spot: the dearer the later. */
export const FURNISHINGS = [
  { id: 'calendar', spot: 'wall', price: 20_000 },
  { id: 'family-photo', spot: 'wall', price: 40_000 },
  { id: 'painting', spot: 'wall', price: 60_000 },
  { id: 'clock', spot: 'wall', price: 90_000 },
  { id: 'fan', spot: 'sideboard', price: 70_000 },
  { id: 'radio', spot: 'sideboard', price: 110_000 },
  { id: 'television', spot: 'sideboard', price: 180_000 },
  { id: 'flower-mat', spot: 'bed', price: 30_000 },
  { id: 'checked-blanket', spot: 'bed', price: 45_000 },
  { id: 'peacock-blanket', spot: 'bed', price: 80_000 },
  { id: 'sedge-mat', spot: 'floor', price: 30_000 },
  { id: 'red-rug', spot: 'floor', price: 70_000 },
  { id: 'brocade-rug', spot: 'floor', price: 100_000 },
  { id: 'wind-chime', spot: 'ceiling', price: 35_000 },
  { id: 'star-lantern', spot: 'ceiling', price: 50_000 },
  { id: 'silk-lantern', spot: 'ceiling', price: 60_000 },
] as const satisfies readonly FurnishingDefinition[];
export type FurnishingId = (typeof FURNISHINGS)[number]['id'];
export const FURNISHING_IDS: readonly FurnishingId[] = FURNISHINGS.map(({ id }) => id);

/** What stands at each spot; null where it is as bare as on the first day. */
export type Furnished = Readonly<Record<FurnishingSpot, FurnishingId | null>>;
export const UNFURNISHED: Furnished = {
  wall: null,
  sideboard: null,
  bed: null,
  floor: null,
  ceiling: null,
};

const LIST: readonly (FurnishingDefinition & { readonly id: FurnishingId })[] = FURNISHINGS;
const at = (spot: FurnishingSpot): readonly FurnishingId[] =>
  LIST.filter((each) => each.spot === spot).map(({ id }) => id);
const BY_SPOT: Readonly<Record<FurnishingSpot, readonly FurnishingId[]>> = {
  wall: at('wall'),
  sideboard: at('sideboard'),
  bed: at('bed'),
  floor: at('floor'),
  ceiling: at('ceiling'),
};

/** Everything there is for a spot, in the order in which it is shown there. */
export function choicesAt(spot: FurnishingSpot): readonly FurnishingId[] {
  return BY_SPOT[spot];
}

export function priceOf(id: FurnishingId): number {
  return LIST.find((each) => each.id === id)?.price ?? 0;
}

export function spotOf(id: FurnishingId): FurnishingSpot {
  return LIST.find((each) => each.id === id)?.spot ?? 'wall';
}

/**
 * A home is told to friends as one number: for every spot a digit, 0 for nothing and else the
 * place of what stands there among its choices. No spot has more choices than this, less one.
 */
export const FURNISHING_DIGIT = 5;

export function furnishedCode(furnished: Furnished): number {
  let [code, weight] = [0, 1];
  for (const spot of FURNISHING_SPOTS) {
    const id = furnished[spot];
    code += (id === null ? 0 : BY_SPOT[spot].indexOf(id) + 1) * weight;
    weight *= FURNISHING_DIGIT;
  }
  return code;
}

/** The other way round. A number that says nothing sensible about a spot leaves it bare. */
export function furnishedFrom(code: number): Furnished {
  let rest = Number.isSafeInteger(code) && code > 0 ? code : 0;
  const furnished: Record<FurnishingSpot, FurnishingId | null> = { ...UNFURNISHED };
  for (const spot of FURNISHING_SPOTS) {
    furnished[spot] = BY_SPOT[spot][(rest % FURNISHING_DIGIT) - 1] ?? null;
    rest = Math.floor(rest / FURNISHING_DIGIT);
  }
  return furnished;
}

export const FURNISH_CONFIG = {
  /** From this near a spot one can set about it; whoever goes this far away has done with it. */
  reach: 0.8,
  leave: 1.05,
  /** Or is nearer to another spot than to this one by so much. */
  nearer: 0.2,
  /** What has been bought, or cannot be, is told for so long. */
  told: 4,
} as const;
