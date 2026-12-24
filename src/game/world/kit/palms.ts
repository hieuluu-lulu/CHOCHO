import { OctahedronGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { Leaves, type Stretch } from '../foliage/Leaves';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { bough } from './bough';
import { tube, turned } from './shapes';
import { seedAt } from './variation';

const TRUNK_RADIUS = 0.1;
const TRUNK_TOP_RADIUS = 0.075;
const SOLID_RADIUS = 0.14;
/** The crown shaft and the spear of the newest frond, above the trunk. */
const CROWN = 1.5;
const SHAFT = 0.8;
/** Shorter palms would hang their fronds within reach. */
const MIN_HEIGHT = 4.5;
const FRONDS = 9;
/** Stations along a frond, and how far its leaflets reach to either side. */
const FROND_STEPS = [0, 0.18, 0.4, 0.62, 0.82, 1] as const;
const FROND_WIDTH = 0.44;

/**
 * Cây cau: an areca palm, a slim ringed trunk under a tuft of arching fronds with a bunch of nuts
 * below the crown. `height` is that of the whole palm, at least 4.5 m. The trunk blocks the way;
 * the fronds stay far overhead.
 */
export function addArecaPalm(
  world: WorldBuilder,
  { height = 6.5, ...origin }: Offset & { readonly height?: number },
): void {
  const trunk = Math.max(height, MIN_HEIGHT) - CROWN;
  world.place(origin, (prop) => {
    prop.solidCylinder(SOLID_RADIUS, trunk);
    // It stands on a small swelling of roots; its rings are the scars of old fronds.
    prop.sheet(
      bough(
        [
          [0, 0, 0],
          [0, 0.35, 0],
          [0, trunk, 0],
        ],
        [TRUNK_RADIUS, 0.085, TRUNK_TOP_RADIUS],
        { cell: CELLS.palmTrunk, times: 1, sides: 8 },
      ),
      PALETTE.arecaTrunk,
    );

    const shaft = turned(
      [
        [0.08, 0],
        [0.125, 0.12],
        [0.1, 0.5],
        [0.045, SHAFT],
      ],
      8,
    );
    prop.shape(shaft, PALETTE.banana, { y: trunk });
    // The newest frond still stands as a closed spear.
    const spear = tube([0, trunk + SHAFT - 0.05, 0], [0.05, trunk + CROWN, 0.03], 0.035, 3, 0.006);
    prop.shape(spear, PALETTE.leafLight);

    const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, trunk + CROWN));
    for (let index = 0; index < FRONDS; index += 1) addFrond(prop, random, index, trunk + SHAFT);
    for (const side of [-1, 1]) addNuts(prop, side, trunk);
  });
}

/** One frond: a long feathered leaf that springs from the crown shaft, rises and arches over. */
function addFrond(prop: PropBuilder, random: () => number, index: number, base: number): void {
  const low = index % 2;
  const angle = (index / FRONDS) * Math.PI * 2 + low * 0.18 + (random() - 0.5) * 0.24;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const length = 2.1 + random() * 0.35;
  const rise = 1.35 - low * 0.75 + random() * 0.15;
  const droop = rise + 0.62 + low * 0.2;
  // It twists a little to one side on its way out.
  const twist = (random() - 0.5) * 0.5;
  const stretches = FROND_STEPS.map((along): Stretch => {
    const out = 0.04 + length * along * (1 - 0.14 * along);
    const aside = twist * along * along;
    return {
      at: [
        cos * out - sin * aside,
        base + rise * along - droop * along * along,
        sin * out + cos * aside,
      ],
      wide: FROND_WIDTH,
      sag: 0.06 + 0.2 * along,
      tint: { shade: 1.05 + 0.4 * along - low * 0.12, warm: 0.03 + along * 0.06 },
    };
  });
  const color = low === 1 ? PALETTE.leafGreen : PALETTE.palmLeaf;
  prop.sheet(new Leaves().ribbon(CELLS.palm, stretches).build(), color);
}

/** A hanging bunch of nuts under the crown shaft. */
function addNuts(prop: PropBuilder, side: number, trunk: number): void {
  const [x, z] = [0.12 * side, 0.09];
  prop.shape(
    tube([0.05 * side, trunk + 0.04, 0.04], [x * 1.3, trunk - 0.3, z * 1.3], 0.014, 3),
    PALETTE.leafLight,
  );
  for (let nut = 0; nut < 6; nut += 1) {
    const turn = nut * 2.4;
    const spread = 0.055 + (nut % 3) * 0.012;
    prop.shape(new OctahedronGeometry(0.05, 0).scale(1, 1.3, 1), PALETTE.arecaNut, {
      x: x * (1 + nut * 0.06) + Math.cos(turn) * spread,
      y: trunk - 0.06 - nut * 0.045,
      z: z * (1 + nut * 0.06) + Math.sin(turn) * spread,
      yaw: turn,
    });
  }
}
