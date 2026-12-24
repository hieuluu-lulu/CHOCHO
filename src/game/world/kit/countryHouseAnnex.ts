import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import { COUNTRY_HOUSE_ANNEX, type CountryHouseFrame } from './countryHouseFrame';
import { createEarthWalls } from './earthWalls';
import { tube } from './shapes';
import { addThatch } from './thatch';

/** The wing's front wall stands this far behind the front wall of the house. */
const SETBACK = 0.6;
const WALL_HEIGHT = 2.36;
/** Underside of the thatch at its edge, and how far it reaches past the walls. */
const EAVE = 2.26;
/** Its straw reaches this far beyond the eaves. */
const FRINGE = 0.14;
const OVERHANG = 0.25;
const PITCH = 0.55;
/** How far the ridge stops short of the outer eave, which makes that end hipped. */
const HIP = 0.95;
const RIDGE_POLE = 0.035;

/**
 * Kitchen wing against one gable wall: earthen walls under a lower thatched roof that tucks in
 * below the tiles, with a plank door and a small barred window. `side` is -1 on the house's left
 * (-X) and 1 on its right.
 */
export function addCountryAnnex(
  prop: PropBuilder,
  { width, depth, front }: CountryHouseFrame,
  side: -1 | 1,
  solid: boolean,
): void {
  const inner = (side * width) / 2;
  const x = inner + (side * COUNTRY_HOUSE_ANNEX) / 2;
  const length = depth - SETBACK;
  const z = (SETBACK + front + depth / 2) / 2;
  const face = front + SETBACK;

  // The roof, in coordinates whose origin is the middle of the wing.
  const half = COUNTRY_HOUSE_ANNEX / 2;
  const halfZ = length / 2 + OVERHANG;
  const [minX, maxX] = side > 0 ? [-half, half + OVERHANG] : [-half - OVERHANG, half];
  const ridge = side > 0 ? ([minX, maxX - HIP] as const) : ([minX + HIP, maxX] as const);
  const rise = addThatch(
    prop,
    { minX, maxX, halfZ, rise: PITCH * halfZ, ridge },
    { x, y: EAVE, z },
  );
  const top = EAVE + rise + RIDGE_POLE;
  // A pole holds down the ridge; it sticks out over the hipped end.
  const [wallEnd, hipEnd] = side > 0 ? ridge : [ridge[1], ridge[0]];
  const pole = tube([x + wallEnd, top, z], [x + hipEnd + side * 0.2, top, z], RIDGE_POLE);
  prop.shape(pole, PALETTE.bambooOld);

  if (solid) {
    prop.solidBox(COUNTRY_HOUSE_ANNEX, top + RIDGE_POLE, length, { x, z });
    // The thatch hangs low enough to bump a head on.
    const eaves = { x: x + (side * (OVERHANG + FRINGE)) / 2, y: EAVE, z };
    const reach = COUNTRY_HOUSE_ANNEX + OVERHANG + FRINGE;
    prop.solidBox(reach, top + RIDGE_POLE - EAVE, (halfZ + FRINGE) * 2, eaves);
  }

  // Let into the wall of the house, so that no rounded corner shows a gap there.
  const walls = createEarthWalls(COUNTRY_HOUSE_ANNEX + 0.2, WALL_HEIGHT, length);
  prop.shape(walls, PALETTE.earthWall, { x: x - side * 0.1, z }, 'plaster');

  const door = x - side * 0.3;
  prop.box(PALETTE.woodDark, 0.96, 1.9, 0.05, { x: door, z: face - 0.015 }, 'wood');
  prop.box(PALETTE.wood, 0.8, 1.8, 0.04, { x: door, y: 0.02, z: face - 0.035 }, 'wood');
  for (const y of [0.4, 1.4]) {
    prop.box(PALETTE.woodDark, 0.8, 0.09, 0.03, { x: door, y, z: face - 0.06 }, 'wood');
  }

  // Window in the end wall, to let the smoke out.
  const outer = inner + side * COUNTRY_HOUSE_ANNEX;
  prop.box(PALETTE.soil, 0.03, 0.5, 0.7, { x: outer + side * 0.005, y: 1.25, z });
  for (const across of [-0.12, 0.12]) {
    prop.box(PALETTE.wood, 0.05, 0.5, 0.05, { x: outer + side * 0.03, y: 1.25, z: z + across });
  }
}
