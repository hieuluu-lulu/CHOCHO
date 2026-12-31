/** Depth of the veranda in front of the front wall. */
export const COUNTRY_HOUSE_VERANDA = 1.4;
/** Extra width that the kitchen wing adds on its side of the house. */
export const COUNTRY_HOUSE_ANNEX = 2.8;

/** How thick the walls are of a house that one can go into. */
export const WALL = 0.16;
/** The double door in the middle of the front, and the frame round it. */
export const DOOR = { width: 1.5, height: 2.05, frame: 0.1 } as const;
/** Cửa sau: the narrow one of the kitchen, for whoever has a bucket in each hand. */
export const BACK_DOOR = { width: 1.1, height: 1.98, frame: 0.08 } as const;
/** The barred windows on either side of it: how high they begin over the floor. */
export const WINDOW = { size: 1, lift: 0.95, bars: 5 } as const;

/** Height of the veranda floor: a step for a person, too high for a dog. */
export const VERANDA_FLOOR = 0.14;
/** Rise of the tiled roof per meter. */
export const ROOF_PITCH = 0.5;
export const ROOF_THICKNESS = 0.14;
/** Underside of the roof at its front edge: a standing person walks under it. */
export const EAVE_UNDERSIDE = 2.3;
/** How far the roof reaches past the veranda, the rear wall and the gable walls. */
export const OVERHANG = { front: 0.3, rear: 0.3, side: 0.35 } as const;
/** Height of the ridge beam and its raised ends above the underside of the roof at the ridge. */
const RIDGE_TOP = 0.55;

/** The measures that the parts of a country house agree on, in the house's own coordinates. */
export interface CountryHouseFrame {
  readonly width: number;
  readonly depth: number;
  /** The front wall, and the front edge of the veranda before it. */
  readonly front: number;
  readonly edge: number;
  /** Top of the walls, where the underside of the roof meets them. */
  readonly wallHeight: number;
  /** Underside of the roof at the ridge, which runs along X above the middle of the house. */
  readonly peak: number;
  /** Nothing of the house reaches higher. */
  readonly top: number;
  /** Underside of the roof above a spot `z` from the ridge. */
  readonly under: (z: number) => number;
}

export function frameCountryHouse(width: number, depth: number): CountryHouseFrame {
  const front = -depth / 2;
  const wallHeight = EAVE_UNDERSIDE + ROOF_PITCH * (COUNTRY_HOUSE_VERANDA + OVERHANG.front);
  const peak = wallHeight + (ROOF_PITCH * depth) / 2;
  return {
    width,
    depth,
    front,
    edge: front - COUNTRY_HOUSE_VERANDA,
    wallHeight,
    peak,
    top: peak + RIDGE_TOP,
    under: (z) => peak - ROOF_PITCH * Math.abs(z),
  };
}
