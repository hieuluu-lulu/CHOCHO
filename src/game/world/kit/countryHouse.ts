import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addCountryAnnex } from './countryHouseAnnex';
import {
  COUNTRY_HOUSE_VERANDA,
  EAVE_UNDERSIDE,
  frameCountryHouse,
  OVERHANG,
  VERANDA_FLOOR,
  type CountryHouseFrame,
} from './countryHouseFrame';
import { addCountryFront } from './countryHouseFront';
import { addCountryRoof } from './countryHouseRoof';

export { COUNTRY_HOUSE_ANNEX, COUNTRY_HOUSE_VERANDA } from './countryHouseFrame';

const DEFAULT_DEPTH = 4.6;
const COLUMNS = 4;
/** The columns stand this far in from the corners and the front edge of the veranda. */
const COLUMN_INSET = { side: 0.32, front: 0.16 };
const COLUMN_RADIUS = 0.09;
const COLUMN_SOLID = 0.2;
const BEAM_HEIGHT = 0.14;

export interface CountryHouseOptions extends Offset {
  /** Width of the body along X: 7 to 11 m. */
  readonly width: number;
  /** Depth of the body along Z, without the veranda. */
  readonly depth?: number;
  /** Limewash of the walls. */
  readonly wall: string;
  /** Tint of the roof tiles, which are terracotta by themselves; a darker one weathers them. */
  readonly roof?: string;
  /** Thatched kitchen wing against the gable wall on the house's left (-X) or right (+X). */
  readonly annex?: 'left' | 'right';
  /**
   * Whether the house blocks movement and the camera. Without it the house is backdrop and has to
   * stay out of reach.
   */
  readonly solid?: boolean;
}

/**
 * Nhà ba gian: a single-storey country house under a broad tiled roof, its front towards -Z. The
 * origin is the middle of the body; the veranda lies `COUNTRY_HOUSE_VERANDA` in front of the front
 * wall, behind four wooden columns. A solid house blocks as one box up to its ridge, plus the
 * veranda floor, which can be walked onto, its columns and the roof above it.
 */
export function addCountryHouse(
  world: WorldBuilder,
  {
    width,
    depth = DEFAULT_DEPTH,
    wall,
    roof = PALETTE.white,
    annex,
    solid = true,
    ...origin
  }: CountryHouseOptions,
): void {
  world.place(origin, (prop) => {
    const frame = frameCountryHouse(width, depth);
    if (solid) prop.solidBox(width, frame.top, depth);
    prop.box(wall, width, frame.wallHeight, depth, {}, 'plaster');
    prop.box(PALETTE.moss, width + 0.08, 0.4, depth + 0.08, {}, 'plaster');

    addVeranda(prop, frame, solid);
    addCountryFront(prop, frame);
    addCountryRoof(prop, frame, wall, roof);
    if (annex) addCountryAnnex(prop, frame, annex === 'left' ? -1 : 1, solid);
  });
}

/** The raised floor in front of the house, the columns along its edge and the beam they carry. */
function addVeranda(prop: PropBuilder, frame: CountryHouseFrame, solid: boolean): void {
  const { width, front, edge } = frame;
  const floor = { z: (front + edge) / 2 };
  if (solid) prop.solidBox(width, VERANDA_FLOOR, COUNTRY_HOUSE_VERANDA, floor);
  prop.box(PALETTE.stone, width, VERANDA_FLOOR, COUNTRY_HOUSE_VERANDA, floor, 'plaster');
  // A course of bricks on edge holds the floor together.
  prop.box(PALETTE.white, width + 0.04, VERANDA_FLOOR, 0.12, { z: edge + 0.04 }, 'brick');

  const z = edge + COLUMN_INSET.front;
  const eave = frame.under(z);
  const beam = eave - BEAM_HEIGHT;
  const reach = width / 2 - COLUMN_INSET.side;
  for (let column = 0; column < COLUMNS; column += 1) {
    const x = -reach + (column / (COLUMNS - 1)) * reach * 2;
    if (solid) prop.solidBox(COLUMN_SOLID, eave, COLUMN_SOLID, { x, z });
    prop.box(PALETTE.stone, 0.26, 0.12, 0.26, { x, y: VERANDA_FLOOR, z });
    const foot = VERANDA_FLOOR + 0.12;
    const shaft = { x, y: foot, z, sides: 8 };
    prop.cylinder(PALETTE.woodDark, COLUMN_RADIUS, beam - 0.08 - foot, shaft);
    prop.box(PALETTE.woodDark, 0.24, 0.08, 0.24, { x, y: beam - 0.08, z });
  }
  prop.box(PALETTE.woodDark, width - 0.2, BEAM_HEIGHT, 0.14, { y: beam, z }, 'wood');

  if (!solid) return;
  // The roof over the veranda: low enough to bump a head on, high enough to walk under.
  const span = COUNTRY_HOUSE_VERANDA + OVERHANG.front;
  const slab = { y: EAVE_UNDERSIDE, z: front - span / 2 };
  prop.solidBox(width + OVERHANG.side * 2, frame.wallHeight + 0.25 - EAVE_UNDERSIDE, span, slab);
}
