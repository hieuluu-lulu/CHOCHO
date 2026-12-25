import { IcosahedronGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { Leaves, type Stretch } from '../foliage/Leaves';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { bough } from './bough';
import { shaded } from './loft';
import type { Point } from './shapes';
import { seedAt } from './variation';

const FRONDS = 15;
const FROND_STEPS = [0, 0.14, 0.32, 0.52, 0.7, 0.86, 1] as const;
const FROND = { long: 3, spread: 0.7, wide: 0.6 } as const;
const NUTS = 7;
const TRUNK = 0.17;
/**
 * The trunk is solid up to where nobody can touch it any more. As it leans it is made of pieces,
 * one beginning so far above the other, and each too tall to be a step to climb up by.
 */
const SOLID = { pieces: 3, apart: 0.95, height: 2.5, radius: 0.24 } as const;
const HUSKS = ['#7FA046', '#96A548', '#C08A3A'] as const;

/**
 * Cây dừa: a coconut palm that has leaned over in the wind from the sea and grown up again, its
 * crown of long hanging fronds heavy with nuts. It leans towards -Z, by `lean` meters.
 */
export function addCoconutPalm(
  world: WorldBuilder,
  {
    height = 7,
    lean = 2,
    ...origin
  }: Offset & { readonly height?: number; readonly lean?: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, height));
  world.place(origin, (prop) => {
    /** The middle of the trunk: low down it goes over quickly, farther up it stands up again. */
    const spot = (share: number): Point => [
      Math.sin(share * 2.4) * 0.12,
      height * share,
      -lean * (1 - (1 - share) ** 1.9),
    ];
    const stations = [0, 0.05, 0.16, 0.32, 0.5, 0.68, 0.85, 1];
    prop.sheet(
      bough(
        stations.map(spot),
        [TRUNK * 1.7, TRUNK * 1.2, TRUNK, TRUNK * 0.92, 0.145, 0.135, 0.125, 0.12],
        { cell: CELLS.palmTrunk, times: 3, sides: 9 },
      ),
      PALETTE.arecaTrunk,
    );
    for (let piece = 0; piece < SOLID.pieces; piece += 1) {
      const [x, , z] = spot(((piece + 0.5) * SOLID.apart) / height);
      prop.solidCylinder(SOLID.radius, SOLID.height, { x, y: piece * SOLID.apart, z });
    }
    const top = spot(1);
    for (let index = 0; index < FRONDS; index += 1) addFrond(prop, random, index, top);
    for (let nut = 0; nut < NUTS; nut += 1) {
      const angle = nut * 2.4 + random();
      const size = 0.13 + random() * 0.035;
      const shell = new IcosahedronGeometry(size, 1).scale(1, 1.18, 1);
      prop.shape(
        shaded(shell, (_, normal) => 0.8 + normal.y * 0.28),
        HUSKS[nut % HUSKS.length] ?? HUSKS[0],
        {
          x: top[0] + Math.cos(angle) * 0.24,
          y: top[1] - 0.1 - (nut % 3) * 0.13,
          z: top[2] + Math.sin(angle) * 0.24,
        },
      );
    }
  });
}

/** One frond: the young ones stand up in the middle, the old ones hang down round the trunk. */
function addFrond(prop: PropBuilder, random: () => number, index: number, top: Point): void {
  const age = (index % 5) / 4;
  const angle = index * 2.4 + (random() - 0.5) * 0.3;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const length = FROND.long + random() * FROND.spread - (age === 0 ? 0.7 : 0);
  const rise = 2.2 - age * 1.9;
  const droop = rise + 0.5 + age * 0.75;
  const twist = (random() - 0.5) * 0.8;
  const stretches = FROND_STEPS.map((along): Stretch => {
    const out = 0.08 + length * along * (1 - 0.2 * along * (0.6 + age));
    const aside = twist * along * along;
    return {
      at: [
        top[0] + cos * out - sin * aside,
        top[1] + rise * along - droop * along * along,
        top[2] + sin * out + cos * aside,
      ],
      wide: FROND.wide,
      // Its leaflets hang the more the farther out they grow.
      sag: 0.08 + 0.34 * along,
      tint: { shade: 1.12 - age * 0.24 + 0.34 * along, warm: 0.02 + age * 0.12 },
    };
  });
  prop.sheet(
    new Leaves().ribbon(CELLS.palm, stretches).build(),
    age > 0.7 ? PALETTE.leafGreen : PALETTE.palmLeaf,
  );
}
