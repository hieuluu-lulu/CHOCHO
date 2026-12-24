import { TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { bough } from './bough';
import { addBeard, addDome, addLimb, addRootedTrunk, type RootedTrunk } from './rootedTrunk';
import { tube, turned, type Point } from './shapes';
import { lump } from './streetLife';
import { seedAt } from './variation';

const BARK = '#B7A487';
const BEARD = '#A08B6A';
const LEAVES = ['#3E6B37', '#55853F', '#7FA54C'] as const;
const TRUNK: RootedTrunk = {
  color: BARK,
  height: 3.7,
  foot: 1.2,
  waist: 0.82,
  top: 0.95,
  strands: 19,
  reach: 1.5,
};
/** How far its leaves reach, and between which heights they are. */
export const BANYAN_CROWN = { reach: 6, low: 5.7, high: 10.4, underside: 4.5 } as const;
/** Nobody walks into a hanging beard. */
const HEADROOM = 2.75;

/** Where each limb ends, and which of them has let a pillar of roots down to the ground. */
const LIMBS: readonly (readonly [end: Point, girth: number, pillar: number])[] = [
  [[4.7, 6.1, 1.1], 0.4, 0.66],
  [[2.2, 6.9, 4], 0.34, 0],
  [[-1.9, 6, 4.5], 0.38, 0.7],
  [[-4.6, 6.3, 1], 0.36, 0],
  [[-3.6, 6.1, -3.2], 0.4, 0.72],
  [[0.6, 6.8, -4.4], 0.35, 0],
  [[3.6, 6.3, -3.1], 0.36, 0.7],
  [[0.5, 9, 0.4], 0.42, 0],
];

/**
 * The oldest tree of a pagoda, a cây đa about 11 m tall: a trunk that has wrapped itself in its
 * own roots, limbs that hold themselves up on pillars of them, beards of thin ones in the air, and
 * a crown that shades half a court. Between the roots stand what people leave at such a tree:
 * a bowl of incense, and lime pots that are too old to use and too dear to throw away.
 */
export function addOldBanyan(world: WorldBuilder, origin: Offset): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, 11));
  world.place(origin, (prop) => {
    const { reach, low, high, underside } = BANYAN_CROWN;
    prop.solidCylinder(1.12, underside);
    prop.solidCylinder(reach * 0.94, high - underside, { y: underside });
    addRootedTrunk(prop, TRUNK, random);
    for (const [end, girth, pillar] of LIMBS) {
      const [x, y, z] = end;
      const from: Point = [x * 0.06, TRUNK.height - 0.75, z * 0.06];
      const line: Point[] = [
        from,
        [x * 0.17, TRUNK.height + (y - TRUNK.height) * 0.42, z * 0.17],
        [x * 0.42, TRUNK.height + (y - TRUNK.height) * 0.76, z * 0.42 + 0.1],
        [x * 0.7, y - 0.12, z * 0.7 - 0.1],
        end,
      ];
      addLimb(prop, BARK, line, [girth, girth * 0.86, girth * 0.66, girth * 0.44, girth * 0.2]);
      // Two smaller ones fork off on the way out.
      for (const [part, turn] of [
        [0.46, 0.75],
        [0.62, -0.7],
      ] as const) {
        const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
        const [dx, dz] = [(x * cos - z * sin) * 0.42, (x * sin + z * cos) * 0.42];
        const start: Point = [x * part, TRUNK.height + (y - TRUNK.height) * 0.8, z * part];
        addLimb(
          prop,
          BARK,
          [
            start,
            [start[0] + dx * 0.5, start[1] + 0.55, start[2] + dz * 0.5],
            [start[0] + dx, start[1] + 1.1, start[2] + dz],
          ],
          [girth * 0.46, girth * 0.3, girth * 0.12],
        );
      }
      for (const along of [0.34, 0.52, 0.72, 0.88]) {
        const top: Point = [x * along, y - 0.25 - (1 - along) * 1.2, z * along];
        const long = Math.min(1.5 + random() * 1.7, top[1] - HEADROOM);
        if (random() < 0.2 || y > 8) continue;
        addBeard(prop, BEARD, top, { half: 0.4 + random() * 0.4, long, yaw: random() * 3 });
      }
      if (pillar > 0) addPillar(prop, [x * pillar, y - 0.2, z * pillar], random);
    }
    addDome(
      prop,
      { clumps: 38, reach: reach - 1.1, low, high: high - 0.9, size: [1.75, 1.6], colors: LEAVES },
      random,
      { cell: CELLS.rosettes, flat: 0.78, floor: underside + 0.15 },
    );
    addLeftThings(prop);
  });
}

/** A root that has reached the ground and grown thick: others have wound themselves round it. */
function addPillar(prop: PropBuilder, [x, y, z]: Point, random: () => number): void {
  prop.barrierBox(0.42, 3, 0.42, { x, z });
  const [lean, girth] = [(random() - 0.5) * 0.35, 0.08 + random() * 0.04];
  const line = (up: number): Point => [
    x + Math.sin(up * 5 + lean * 9) * 0.05,
    y * up,
    z + lean * up * (1 - up) * 1.6,
  ];
  prop.sheet(
    bough(
      [0, 0.1, 0.35, 0.7, 1].map(line),
      [girth * 1.35, girth * 1.05, girth * 0.9, girth, girth * 1.25],
      { sides: 8, roots: [4, 0.8], times: 2 },
    ),
    BARK,
  );
  for (let twin = 0; twin < 3; twin += 1) {
    const turn = twin * 2.1 + random();
    const winds = (random() - 0.5) * 5;
    const points = [-0.02, 0.06, 0.2, 0.4, 0.6, 0.8, 1].map((up): Point => {
      const [mx, my, mz] = line(up);
      const out = girth * (0.95 + Math.max(0.12 - up, 0) * 14);
      const angle = turn + winds * up;
      return [mx + Math.cos(angle) * out, my, mz + Math.sin(angle) * out];
    });
    prop.sheet(bough(points, [0.03, 0.045, 0.04, 0.036, 0.034, 0.036, 0.04], { sides: 5 }), BARK);
  }
}

/** On a flat stone in front, where the roots leave room. */
function addLeftThings(prop: PropBuilder): void {
  const z = -1.95;
  prop.shape(lump(0.62, 0.1, 0.34), PALETTE.stone, { x: 0, y: 0.06, z });
  prop.shape(
    turned(
      [
        [0.07, 0],
        [0.075, 0.03],
        [0.13, 0.09],
        [0.12, 0.17],
        [0.135, 0.19],
        [0.115, 0.19],
        [0.1, 0.165],
        [0, 0.165],
      ],
      14,
    ),
    '#F1EDE2',
    { x: 0, y: 0.14, z },
  );
  for (let stick = 0; stick < 7; stick += 1) {
    const angle = stick * 2.4;
    const [dx, dz] = [Math.cos(angle) * 0.05, Math.sin(angle) * 0.05];
    const tall = 0.13 + (stick % 3) * 0.05;
    prop.shape(
      tube([dx, 0.3, z + dz], [dx * 1.5, 0.3 + tall, z + dz * 1.5], 0.005, 3),
      stick % 3 === 0 ? '#8A8378' : '#B5483C',
    );
  }
  for (const [x, size, tone] of [
    [-0.42, 0.15, '#D8D2C2'],
    [-0.72, 0.12, '#B9C2B8'],
    [0.4, 0.13, '#C9BFA8'],
    [0.68, 0.16, '#E2DCCB'],
  ] as const) {
    // Bình vôi: round as an apple, a loop on its top to hang it by, its mouth white with lime.
    const spot = { x, z: z + 0.1 - Math.abs(x) * 0.25 };
    prop.shape(lump(size, size * 0.9, size), tone, { ...spot, y: 0.06 + size * 0.86 });
    prop.shape(new TorusGeometry(size * 0.45, size * 0.12, 5, 12, Math.PI), tone, {
      ...spot,
      y: 0.05 + size * 1.68,
    });
    prop.shape(lump(size * 0.3, size * 0.3, size * 0.2), '#FBF8EF', {
      x,
      y: 0.06 + size * 1.15,
      z: spot.z - size * 0.86,
    });
  }
}
