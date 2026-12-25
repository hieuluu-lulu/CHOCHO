import { BoxGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addCountryAnnex } from './countryHouseAnnex';
import {
  COUNTRY_HOUSE_VERANDA,
  DOOR,
  EAVE_UNDERSIDE,
  frameCountryHouse,
  OVERHANG,
  VERANDA_FLOOR,
  WALL,
  type CountryHouseFrame,
} from './countryHouseFrame';
import { addCountryFront } from './countryHouseFront';
import { addCountryRoof } from './countryHouseRoof';
import { turned } from './shapes';

export { COUNTRY_HOUSE_ANNEX, COUNTRY_HOUSE_VERANDA } from './countryHouseFrame';

const DEFAULT_DEPTH = 4.6;
const COLUMNS = 4;
/** The columns stand this far in from the corners and the front edge of the veranda. */
const COLUMN_INSET = { side: 0.32, front: 0.16 };
const COLUMN_RADIUS = 0.09;
const COLUMN_SOLID = 0.2;
/** Profiles from the ground up: radius and height; of the shaft as shares of its own. */
const COLUMN_FOOT = [
  [0.155, 0],
  [0.12, 0.08],
  [0.125, 0.13],
  [0, 0.13],
] as const;
const COLUMN_SHAFT = [
  [0.92, 0],
  [1.06, 0.4],
  [0.88, 0.93],
  [1.2, 0.95],
  [1.35, 1],
] as const;
/** Rafters show under the roof of the veranda about this often. */
const RAFTER = { every: 0.62, width: 0.06, height: 0.07 } as const;
const BEAM_HEIGHT = 0.14;
/** The walls stand on a footing of concrete that shows this high. */
const FOOTING = 0.26;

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
   * Whether the door stands open and one can go in. This is only the outside of such a house: walls,
   * porch and roof. The floor and everything on it is `addCountryRoom`.
   */
  readonly open?: boolean;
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
    open = false,
    solid = true,
    ...origin
  }: CountryHouseOptions,
): void {
  world.place(origin, (prop) => {
    const frame = frameCountryHouse(width, depth);
    if (open) addWalls(prop, frame, wall);
    else {
      if (solid) prop.solidBox(width, frame.top, depth);
      prop.box(wall, width, frame.wallHeight, depth, {}, 'plaster');
      prop.box(PALETTE.concrete, width + 0.08, FOOTING, depth + 0.08, {}, 'plaster');
      addVerandaFloor(prop, frame, solid);
    }
    addPorch(prop, frame, solid);
    addCountryFront(prop, frame, open);
    addCountryRoof(prop, frame, wall, roof);
    if (annex) addCountryAnnex(prop, frame, annex === 'left' ? -1 : 1, solid);
  });
}

/** Four walls with a doorway in the front one, each standing on its footing, and what is over them. */
function addWalls(prop: PropBuilder, frame: CountryHouseFrame, color: string): void {
  const { width, depth, front, wallHeight, top } = frame;
  const wall = (wide: number, deep: number, x: number, z: number, y = 0): void => {
    const height = wallHeight - y;
    prop.solidBox(wide, height, deep, { x, y, z });
    prop.box(color, wide, height, deep, { x, y, z }, 'plaster');
    if (y > 0) return;
    prop.box(PALETTE.concrete, wide + 0.08, FOOTING, deep + 0.08, { x, z }, 'plaster');
  };
  const beside = (width - DOOR.width) / 2;
  wall(width, WALL, 0, depth / 2 - WALL / 2);
  for (const side of [-1, 1]) {
    wall(WALL, depth - WALL * 2, side * (width / 2 - WALL / 2), 0);
    wall(beside, WALL, side * (width / 2 - beside / 2), front + WALL / 2);
  }
  wall(DOOR.width, WALL, 0, front + WALL / 2, VERANDA_FLOOR + DOOR.height);
  prop.solidBox(width, top - wallHeight, depth, { y: wallHeight });
}

/** The raised floor in front of the house. */
export function addVerandaFloor(
  prop: PropBuilder,
  { width, front, edge }: CountryHouseFrame,
  solid: boolean,
): void {
  const floor = { z: (front + edge) / 2 };
  if (solid) prop.solidBox(width, VERANDA_FLOOR, COUNTRY_HOUSE_VERANDA, floor);
  prop.box(PALETTE.stone, width, VERANDA_FLOOR, COUNTRY_HOUSE_VERANDA, floor, 'plaster');
  // A course of bricks on edge holds the floor together.
  prop.box(PALETTE.white, width + 0.04, VERANDA_FLOOR, 0.12, { z: edge + 0.04 }, 'brick');
}

/** The columns along the edge of the veranda, the beam they carry, and the roof above it. */
function addPorch(prop: PropBuilder, frame: CountryHouseFrame, solid: boolean): void {
  const { width, front, edge } = frame;
  const z = edge + COLUMN_INSET.front;
  const eave = frame.under(z);
  const beam = eave - BEAM_HEIGHT;
  const reach = width / 2 - COLUMN_INSET.side;
  for (let column = 0; column < COLUMNS; column += 1) {
    const x = -reach + (column / (COLUMNS - 1)) * reach * 2;
    if (solid) prop.solidBox(COLUMN_SOLID, eave, COLUMN_SOLID, { x, z });
    // A turned foot of stone, a shaft that swells a little, and a head that carries the beam.
    prop.shape(turned(COLUMN_FOOT, 9), PALETTE.stone, { x, y: VERANDA_FLOOR, z });
    const foot = VERANDA_FLOOR + 0.13;
    const tall = beam - foot;
    prop.shape(
      turned(
        COLUMN_SHAFT.map(([radius, share]) => [radius * COLUMN_RADIUS, share * tall] as const),
        8,
      ),
      PALETTE.woodDark,
      { x, y: foot, z },
    );
  }
  addRafters(prop, frame);
  prop.box(PALETTE.woodDark, width - 0.2, BEAM_HEIGHT, 0.14, { y: beam, z }, 'wood');

  if (!solid) return;
  // The roof over the veranda: low enough to bump a head on, high enough to walk under.
  const span = COUNTRY_HOUSE_VERANDA + OVERHANG.front;
  const slab = { y: EAVE_UNDERSIDE, z: front - span / 2 };
  prop.solidBox(width + OVERHANG.side * 2, frame.wallHeight + 0.25 - EAVE_UNDERSIDE, span, slab);
}

/** The rafters over the veranda, from the front wall to the eave. */
function addRafters(prop: PropBuilder, { width, front, edge, under }: CountryHouseFrame): void {
  const [inner, outer] = [front + 0.05, edge - 0.05];
  const reach = width / 2 + OVERHANG.side - 0.3;
  const count = Math.round((reach * 2) / RAFTER.every);
  const run = Math.hypot(inner - outer, under(inner) - under(outer));
  const slope = Math.atan2(under(inner) - under(outer), inner - outer);
  for (let index = 0; index <= count; index += 1) {
    const x = -reach + (index / count) * reach * 2;
    const rafter = new BoxGeometry(RAFTER.width, RAFTER.height, run).rotateX(-slope);
    prop.shape(rafter, PALETTE.wood, {
      x,
      y: (under(inner) + under(outer)) / 2 - RAFTER.height * 0.75,
      z: (inner + outer) / 2,
    });
  }
}
