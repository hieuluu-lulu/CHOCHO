import { BoxGeometry } from 'three';
import { PALETTE } from '../../../../data/palette';
import type { PropBuilder } from '../../WorldBuilder';
import {
  COUNTRY_HOUSE_VERANDA,
  EAVE_UNDERSIDE,
  OVERHANG,
  VERANDA_FLOOR,
  type CountryHouseFrame,
} from '../countryHouseFrame';
import { faceted, tube, turned } from '../shapes';
import { bayOf } from './bay';
import type { HouseModule, HouseSite } from './site';

const COLUMNS = 4;
/** The columns stand this far in from the corners and the front edge of the veranda. */
export const COLUMN_INSET = { side: 0.32, front: 0.16 } as const;
const COLUMN_SOLID = 0.2;
/** Rafters show under the roof of the veranda about this often. */
const RAFTER = { every: 0.62, width: 0.06, height: 0.07 } as const;
const BEAM_HEIGHT = 0.14;
/** So far from the gable walls the rafters of a roof end whose other two sides slope as well. */
const HIPPED = 0.95;
/** Profiles from the ground up: radius and height; of a shaft as shares of its own. */
type Profile = readonly (readonly [radius: number, height: number])[];

/** A kind of column: a foot that stands on the floor, and a shaft up to the beam. */
interface Column {
  readonly radius: number;
  readonly foot: Profile;
  readonly footColor: string;
  readonly shaft: Profile;
  readonly color: string;
  /** Corners all round; four make a square pillar. */
  readonly sides: number;
}

/** A turned foot of stone, a shaft that swells a little, and a head that carries the beam. */
const TURNED: Column = {
  radius: 0.09,
  foot: [
    [0.155, 0],
    [0.12, 0.08],
    [0.125, 0.13],
    [0, 0.13],
  ],
  footColor: PALETTE.stone,
  shaft: [
    [0.92, 0],
    [1.06, 0.4],
    [0.88, 0.93],
    [1.2, 0.95],
    [1.35, 1],
  ],
  color: PALETTE.woodDark,
  sides: 8,
};
/** Gỗ lim: heavier and darker, on a stone cut like a lotus. */
const IRONWOOD: Column = {
  ...TURNED,
  radius: 0.105,
  foot: [
    [0.19, 0],
    [0.2, 0.05],
    [0.15, 0.1],
    [0.13, 0.17],
    [0, 0.17],
  ],
  color: '#6B4026',
};
/** What the rafters and rails of such a house are sawn from. */
const PLANK = '#7A4A2C';
/** A square pillar of plaster with a moulded head and foot. */
const PILLAR: Column = {
  radius: 0.155,
  foot: [
    [0.21, 0],
    [0.21, 0.24],
    [0.17, 0.3],
    [0, 0.3],
  ],
  footColor: PALETTE.concrete,
  shaft: [
    [1, 0],
    [0.86, 0.86],
    [1.12, 0.88],
    [1.12, 0.92],
    [0.9, 0.93],
    [1.25, 1],
  ],
  color: PALETTE.wallWhite,
  sides: 4,
};
/** A round one, as the French built them. */
const ROUND_PILLAR: Column = {
  ...PILLAR,
  radius: 0.115,
  foot: [
    [0.18, 0],
    [0.18, 0.1],
    [0.15, 0.13],
    [0.155, 0.19],
    [0, 0.2],
  ],
  footColor: PALETTE.stone,
  shaft: [
    [1, 0],
    [1.04, 0.35],
    [0.86, 0.9],
    [1.1, 0.92],
    [0.95, 0.94],
    [1.45, 1],
  ],
  sides: 9,
};

/** Puts up one column that carries a `beam`. */
function addColumn(prop: PropBuilder, column: Column, x: number, z: number, beam: number): void {
  const { radius, foot, footColor, shaft, color, sides } = column;
  const base = Math.max(...foot.map(([, height]) => height));
  const tall = beam - VERANDA_FLOOR - base;
  const square = sides === 4;
  const raise = (profile: Profile, tint: string, y: number): void => {
    const shape = turned(profile, square ? 4 : sides + (tint === footColor ? 1 : 0));
    // The corners of a square one point along the walls until it is turned by an eighth.
    prop.shape(square ? faceted(shape).rotateY(Math.PI / 4) : shape, tint, { x, y, z });
  };
  raise(foot, footColor, VERANDA_FLOOR);
  const drawn = shaft.map(([wide, share]) => [wide * radius, share * tall] as const);
  raise(drawn, color, VERANDA_FLOOR + base);
}

/** Where the columns stand along X: spread between the corners. */
function columnsOf({ width }: CountryHouseFrame): readonly number[] {
  const reach = width / 2 - COLUMN_INSET.side;
  return Array.from({ length: COLUMNS }, (_, at) => -reach + (at / (COLUMNS - 1)) * reach * 2);
}

/** Before a house with a bay there are two, and the bay carries the other end of their beam. */
function columnsBeside({ frame, side }: HouseSite): readonly number[] {
  const reach = frame.width / 2 - COLUMN_INSET.side;
  const middle = Math.min((bayOf(frame).inner - reach) / 2, -1.12);
  return [-reach * side, middle * side];
}

interface PorchPlan {
  readonly column: Column;
  /** Underside of what the columns carry, and what that is. */
  readonly beam: number;
  readonly along: readonly number[];
}

/** A row of columns along the edge of the veranda, each as solid as it looks. */
function addColumns(prop: PropBuilder, site: HouseSite, { column, beam, along }: PorchPlan): void {
  const z = site.frame.edge + COLUMN_INSET.front;
  for (const x of along) {
    if (site.solid) prop.solidBox(COLUMN_SOLID, Math.max(beam, 2.4), COLUMN_SOLID, { x, z });
    addColumn(prop, column, x, z, beam);
  }
}

/** The raised floor in front of the house. */
export const verandaFloor: HouseModule = (world, { frame, solid }) => {
  const { width, front, edge } = frame;
  world.place({}, (prop) => {
    const floor = { z: (front + edge) / 2 };
    if (solid) prop.solidBox(width, VERANDA_FLOOR, COUNTRY_HOUSE_VERANDA, floor);
    prop.box(PALETTE.stone, width, VERANDA_FLOOR, COUNTRY_HOUSE_VERANDA, floor, 'plaster');
    // A course of bricks on edge holds the floor together, and stands out of it by a hair.
    prop.box(PALETTE.white, width + 0.04, VERANDA_FLOOR + 0.006, 0.12, { z: edge + 0.04 }, 'brick');
  });
};

/** The same of beaten clay, held together by a log. */
export const clayFloor: HouseModule = (world, { frame, solid }) => {
  const { width, front, edge } = frame;
  world.place({}, (prop) => {
    const floor = { z: (front + edge) / 2 + 0.03 };
    if (solid)
      prop.solidBox(width, VERANDA_FLOOR, COUNTRY_HOUSE_VERANDA, { z: (front + edge) / 2 });
    prop.box(
      PALETTE.dirt,
      width - 0.06,
      VERANDA_FLOOR,
      COUNTRY_HOUSE_VERANDA - 0.06,
      floor,
      'plaster',
    );
    const [half, y] = [width / 2, VERANDA_FLOOR - 0.07];
    const log = (from: number, to: number): void => {
      prop.shape(tube([from, y, edge + 0.06], [to, y, edge + 0.06], 0.075, 7, 0.065), PALETTE.bark);
    };
    log(-half, 0.3);
    log(half, 0.24);
  });
};

/** The roof over the veranda: low enough to bump a head on, high enough to walk under. */
export function addPorchShade(
  prop: PropBuilder,
  { frame, solid }: HouseSite,
  y: number,
  top: number,
): void {
  if (!solid) return;
  const span = COUNTRY_HOUSE_VERANDA + OVERHANG.front;
  prop.solidBox(frame.width + OVERHANG.side * 2, top - y, span, { y, z: frame.front - span / 2 });
}

/** The rafters over the veranda, from the front wall to the eave. */
function addRafters(
  prop: PropBuilder,
  { width, front, edge, under }: CountryHouseFrame,
  color: string,
  [from, to]: readonly [number, number] = [-Infinity, Infinity],
): void {
  const [inner, outer] = [front + 0.05, edge - 0.05];
  const reach = width / 2 + OVERHANG.side - 0.3;
  const count = Math.round((reach * 2) / RAFTER.every);
  const run = Math.hypot(inner - outer, under(inner) - under(outer));
  const slope = Math.atan2(under(inner) - under(outer), inner - outer);
  for (let index = 0; index <= count; index += 1) {
    const x = -reach + (index / count) * reach * 2;
    if (x < from || x > to) continue;
    const rafter = new BoxGeometry(RAFTER.width, RAFTER.height, run).rotateX(-slope);
    prop.shape(rafter, color, {
      x,
      y: (under(inner) + under(outer)) / 2 - RAFTER.height * 0.75,
      z: (inner + outer) / 2,
    });
  }
}

/** The columns along the edge of the veranda, the beam they carry, and the roof above it. */
export const timberPorch: HouseModule = (world, site) => {
  const { frame } = site;
  world.place({}, (prop) => {
    const z = frame.edge + COLUMN_INSET.front;
    const beam = frame.under(z) - BEAM_HEIGHT;
    addColumns(prop, site, { column: TURNED, beam, along: columnsOf(frame) });
    addRafters(prop, frame, PALETTE.wood);
    prop.box(PALETTE.woodDark, frame.width - 0.2, BEAM_HEIGHT, 0.14, { y: beam, z }, 'wood');
    addPorchShade(prop, site, EAVE_UNDERSIDE, frame.wallHeight + 0.25);
  });
};

/**
 * Hiên nhà rường: columns of ironwood, and from the head of each a carved arm, kẻ, that bends back
 * to the front wall and carries the purlins.
 */
export const carvedPorch: HouseModule = (world, site) => {
  const { frame } = site;
  const { front, under } = frame;
  world.place({}, (prop) => {
    const z = frame.edge + COLUMN_INSET.front;
    const beam = under(z) - BEAM_HEIGHT;
    const along = columnsOf(frame);
    addColumns(prop, site, { column: IRONWOOD, beam, along });
    addRafters(prop, frame, PLANK);
    prop.box(IRONWOOD.color, frame.width - 0.2, BEAM_HEIGHT, 0.14, { y: beam, z }, 'wood');
    const rail = frame.width / 2 - COLUMN_INSET.side;
    prop.shape(tube([-rail, beam - 0.13, z], [rail, beam - 0.13, z], 0.035, 6), PLANK);
    for (const x of along) {
      // It hangs through between the column and the wall like the neck of a bird.
      const spots = [0, 0.3, 0.65, 1].map((share) => {
        const at = z + (front - z) * share;
        return [x, under(at) - 0.12 - Math.sin(share * Math.PI) * 0.09, at] as const;
      });
      spots.slice(1).forEach((to, index) => {
        const from = spots[index];
        if (from)
          prop.shape(
            tube(from, to, 0.05 + index * 0.006, 6, 0.056 + index * 0.006),
            IRONWOOD.color,
          );
      });
    }
    addPorchShade(prop, site, EAVE_UNDERSIDE, frame.wallHeight + 0.25);
  });
};

/** Square pillars of plaster; the front bay of the house stands on the other side. */
export const pillarPorch: HouseModule = (world, site) => {
  const { frame, side } = site;
  world.place({}, (prop) => {
    const z = frame.edge + COLUMN_INSET.front;
    const beam = frame.under(z) - BEAM_HEIGHT;
    addColumns(prop, site, { column: PILLAR, beam, along: columnsBeside(site) });
    const inner = bayOf(frame).inner;
    const [outer, middle] = [frame.width / 2 - 0.1, (inner - frame.width / 2 + 0.1) / 2];
    prop.box(
      PALETTE.wallWhite,
      inner + outer,
      BEAM_HEIGHT + 0.02,
      0.18,
      { x: middle * side, y: beam, z },
      'plaster',
    );
    addRafters(prop, frame, PALETTE.wood, side > 0 ? [-Infinity, inner] : [-inner, Infinity]);
    addPorchShade(prop, site, EAVE_UNDERSIDE, frame.wallHeight + 0.25);
  });
};

/** Pillars under a slab of concrete, on which one could stand. */
const underSlab =
  (column: Column): HouseModule =>
  (world, site) => {
    const { frame } = site;
    world.place({}, (prop) => {
      const beam = frame.under(frame.edge);
      addColumns(prop, site, { column, beam, along: columnsOf(frame) });
      addPorchShade(prop, site, beam, frame.wallHeight + 0.25);
    });
  };
/** One pillar of plaster by itself, for whatever else there is to carry. */
export function addPillar(prop: PropBuilder, site: HouseSite, x: number, beam: number): void {
  addColumns(prop, site, { column: PILLAR, beam, along: [x] });
}
export const squarePorch = underSlab(PILLAR);
export const roundPorch = underSlab(ROUND_PILLAR);

/** Four posts of old bamboo with their knots, and the culm that they carry. */
export const bambooPorch: HouseModule = (world, site) => {
  const { frame, solid } = site;
  world.place({}, (prop) => {
    const z = frame.edge + COLUMN_INSET.front;
    const beam = frame.under(z) - 0.1;
    const reach = frame.width / 2;
    for (const x of columnsOf(frame)) {
      if (solid) prop.solidBox(COLUMN_SOLID, Math.max(beam, 2.4), COLUMN_SOLID, { x, z });
      prop.shape(tube([x, 0, z], [x, beam + 0.05, z], 0.062, 7, 0.052), PALETTE.bambooOld);
      for (const knot of [0.56, 1.08, 1.6, 2.06])
        prop.shape(
          turned(
            [
              [0.056, 0],
              [0.074, 0.02],
              [0.056, 0.04],
            ],
            6,
          ),
          PALETTE.strawShade,
          {
            x,
            y: knot + ((x * 7) % 0.1),
            z,
          },
        );
      // Bound with cane where they meet.
      prop.shape(
        turned(
          [
            [0.07, 0],
            [0.085, 0.05],
            [0.07, 0.1],
          ],
          7,
        ),
        PALETTE.bark,
        { x, y: beam - 0.08, z },
      );
    }
    prop.shape(
      tube([-reach, beam + 0.02, z], [reach, beam + 0.05, z], 0.06, 7, 0.05),
      PALETTE.bambooOld,
    );
    // The ends of the thatch slope too: there is no room for any under them.
    addRafters(prop, frame, PALETTE.bamboo, [HIPPED - reach, reach - HIPPED]);
  });
};
