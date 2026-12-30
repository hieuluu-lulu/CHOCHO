import { PALETTE } from '../../../../data/palette';
import type { PropBuilder } from '../../WorldBuilder';
import { OVERHANG, type CountryHouseFrame } from '../countryHouseFrame';
import { addBalustrade, addNewel, RAIL_HEIGHT } from './balustrade';
import {
  addBougainvillea,
  addWallLadder,
  addWashingLine,
  addWaterTank,
  addYearCrest,
} from './crowns';
import { HOUSE_PAINTS, type HouseModule, type HouseSite } from './site';

/** Underside of the slab where it reaches out over the veranda. */
export const SLAB_UNDERSIDE = 2.76;
/** What one stands on up there lies so far above the walls. */
export const DECK = 0.1;
/** The slab reaches past the walls all round, and is edged like a tray for the rain. */
const LEDGE = { reach: 0.24, high: 0.2 } as const;
const PARAPET = 0.5;

/** The highest thing up there: the washing, the tank and the crest. */
export const FLAT_ROOF_RISE = DECK + 1.78;

/** A slab of concrete that is seen from below and from the side, with two mouldings round it. */
export function addSlab(
  prop: PropBuilder,
  { width, front, edge, depth, wallHeight }: CountryHouseFrame,
  band: string,
): void {
  const { reach, high } = LEDGE;
  const top = wallHeight + DECK;
  const out = edge - OVERHANG.front;
  const canopy = { y: SLAB_UNDERSIDE, z: (front + out) / 2 };
  const wide = width + reach * 2;
  // Over the veranda, and a ledge round the other three sides: inside it is a room.
  prop.box(PALETTE.wallWhite, wide, top - 0.12 - SLAB_UNDERSIDE, front - out, canopy, 'plaster');
  const ledge = { y: top - high };
  const back = depth / 2 + reach / 2;
  prop.box(PALETTE.wallWhite, wide, high - 0.02, reach, { ...ledge, z: back }, 'plaster');
  for (const side of [-1, 1]) {
    const x = side * (width / 2 + reach / 2);
    prop.box(PALETTE.wallWhite, reach, high - 0.02, depth, { ...ledge, x }, 'plaster');
  }
  const whole = depth / 2 + reach - out;
  const middle = { y: top - 0.12, z: (depth / 2 + reach + out) / 2 };
  prop.box(band, wide + 0.08, 0.12, whole + 0.08, middle, 'plaster');
  prop.box(PALETTE.concrete, wide, 0.02, whole, { ...middle, y: top }, 'plaster');
}

/**
 * Mái bằng: a deck of concrete behind a balustrade, with a crest over the front that says when the
 * house was built, and up there whatever a family puts on such a roof: the tank, the washing, and
 * flowers that spill over the edge.
 */
export const flatRoof: HouseModule = (world, site) => {
  const { frame, look, side } = site;
  const { width, depth, edge, wallHeight } = frame;
  const { band } = HOUSE_PAINTS[look.paint];
  world.place({}, (prop) => {
    addSlab(prop, frame, band);
    const y = wallHeight + DECK;
    const [half, before, behind] = [width / 2 + 0.08, edge - 0.06, depth / 2 + 0.08];
    const crest = 1.2;
    addYearCrest(prop, { y, z: before - 0.05 }, look.wall, yearOf(site));
    for (const end of [-1, 1]) {
      addBalustrade(prop, [end * crest, before], [end * half, before], y, PALETTE.wallWhite);
      addNewel(prop, end * half, before, y, PALETTE.wallWhite);
      const wall = { x: end * half, y, z: (before + behind) / 2 };
      prop.box(look.wall, 0.13, PARAPET, behind - before, wall, 'plaster');
      const coping = { ...wall, y: y + PARAPET };
      prop.box(PALETTE.wallWhite, 0.21, 0.07, behind - before + 0.08, coping);
    }
    const rear = { y, z: behind };
    prop.box(look.wall, half * 2, PARAPET, 0.13, rear, 'plaster');
    prop.box(PALETTE.wallWhite, half * 2 + 0.08, 0.07, 0.21, { ...rear, y: y + PARAPET });
    addWaterTank(prop, { x: side * (width / 2 - 1.15), y, z: depth / 2 - 0.85 });
    const line = [side * (0.7 - width / 2), side * (width / 2 - 2.4)] as const;
    if (look.washing) addWashingLine(prop, [line[0], 0.3], [line[1], 0.3], y, Math.round(width));
    const rail = { x: side * (half - 0.9), y: y + RAIL_HEIGHT, z: before - 0.02 };
    addBougainvillea(prop, rail, '#D8437F');
    addWallLadder(prop, -side * (width / 2 - 0.7), depth / 2, wallHeight + 0.6);
  });
};

/** Houses that look different were not built in the same year. */
function yearOf({ frame, look, side }: HouseSite): string {
  const paint = Number.parseInt(look.wall.slice(1), 16) % 101;
  return String(1986 + (Math.round(frame.width * 10 + frame.depth * 7 + paint + side) % 14));
}
