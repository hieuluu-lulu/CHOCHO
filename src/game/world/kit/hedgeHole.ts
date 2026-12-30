import { Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { Leaves } from '../foliage/Leaves';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { bough } from './bough';
import { Facets } from './facets';
import { tube, type Point } from './shapes';
import { seedAt } from './variation';

/** Twigs that dogs have pushed aside: on which side, how high they begin, and how far they bend. */
const TWIGS = [
  [-1, 0.22, 0.75],
  [1, 0.3, 0.7],
  [-1, 0.55, 0.9],
  [1, 0.62, 0.95],
  [-1, 0.95, 0.8],
  [1, 0.88, 0.72],
] as const;

/**
 * The boughs that would close the hole again, if nobody kept coming through: on which side, how deep
 * in the hedge, how high they get and how far they hang in. They leave the middle open, so that one
 * sees from behind who creeps in there, and what lies beyond.
 */
const BOUGHS = [
  [-1, -0.12, 1.62, 0.3],
  [1, 0.1, 1.7, 0.26],
  [1, -0.24, 1.42, 0.16],
  [-1, 0.2, 1.4, 0.12],
] as const;

/**
 * What tells a hole in a hedge from a gap that somebody has cut: branches pushed outwards and bent
 * towards it, gnawed ends, leaves on the ground, a tuft of dog's hair on a twig, and a sandal that
 * did not make it. It stands in a hedge that runs along X; outside is towards -Z.
 */
export function addHedgeHole(
  world: WorldBuilder,
  { width, thickness, ...origin }: Offset & { readonly width: number; readonly thickness: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, width));
  const jitter = (reach: number): number => (random() - 0.5) * 2 * reach;
  world.place(origin, (prop) => {
    const leaves = new Leaves();
    const spray = (at: Vector3, along: Vector3, size: number, shade: number): void => {
      const out = new Vector3(0, 0.5, -1).normalize();
      const aside = new Vector3()
        .crossVectors(out, along)
        .normalize()
        .multiplyScalar(size * 0.72);
      leaves.card(
        CELLS.hedge,
        at,
        along.clone().normalize().multiplyScalar(size),
        aside,
        new Vector3(0, 0.9, -0.4).normalize(),
        { shade, warm: 0.1 + random() * 0.2 },
      );
    };
    for (const [side, low, bend] of TWIGS) {
      const z = -thickness * (0.1 + random() * 0.3);
      const root: Point = [side * (width / 2 + 0.16), low, z + 0.2];
      const knee: Point = [side * (width / 2 - 0.02), low + 0.26 * bend, z];
      const tip: Point = [
        side * (width / 2 - 0.16 * bend + 0.02),
        low + 0.5 * bend,
        z - 0.26 - 0.16 * bend,
      ];
      prop.sheet(bough([root, knee, tip], [0.024, 0.018, 0.009], { sides: 4 }), PALETTE.bark);
      const along = new Vector3(tip[0] - knee[0], tip[1] - knee[1], tip[2] - knee[2]);
      spray(new Vector3(...tip), along, 0.2 + random() * 0.06, 1.15);
    }
    // Gnawed off short, with the pale wood showing at the end.
    for (const [side, y, z] of [
      [-1, 0.14, -0.1],
      [-1, 0.4, 0.16],
      [1, 0.18, 0.08],
      [1, 0.46, -0.14],
    ] as const) {
      const [from, to] = [side * (width / 2 + 0.12), side * (width / 2 - 0.07)];
      prop.shape(tube([from, y, z], [to, y + 0.05, z], 0.022, 5, 0.017), PALETTE.bark);
      prop.shape(
        tube([to, y + 0.05, z], [to - side * 0.03, y + 0.058, z], 0.017, 5, 0.004),
        '#E3C793',
      );
    }
    // From above both halves are reaching for each other.
    for (const [side, z, high, reach] of BOUGHS) {
      const line: readonly Point[] = [
        [side * (width / 2 + 0.34), 0.7, z],
        [side * (width / 2 + 0.24), high - 0.28, z * 1.2],
        [side * (width / 2 + 0.04), high, z * 1.3],
        [side * (width / 2 - reach), high - 0.14, z * 1.1],
      ];
      prop.sheet(bough(line, [0.036, 0.03, 0.022, 0.01], { sides: 5 }), PALETTE.bark);
      line.slice(1).forEach(([x, y], bend) => {
        const [fromX, fromY] = line[bend] ?? [x, y];
        for (const share of [0.45, 1]) {
          const at = new Vector3(
            fromX + (x - fromX) * share,
            fromY + (y - fromY) * share + 0.05,
            z * 1.2 + jitter(0.07),
          );
          const along = new Vector3(-side, 0.6 - bend * 0.55 + jitter(0.2), jitter(0.3));
          spray(at, along, bend === 2 ? 0.17 : 0.24, 1.15);
        }
      });
    }
    prop.sheet(leaves.build(), PALETTE.leafGreen);

    // Torn leaves, trodden into the earth.
    const fallen = new Leaves({ under: false });
    for (let leaf = 0; leaf < 5; leaf += 1) {
      const turn = random() * Math.PI * 2;
      const size = 0.12 + random() * 0.08;
      const away = 0.4 + random() * 0.36;
      fallen.card(
        CELLS.hedge,
        new Vector3(jitter(width * 0.75), 0.03, -away),
        new Vector3(Math.cos(turn) * size, 0, Math.sin(turn) * size),
        new Vector3(Math.sin(turn) * size, 0, -Math.cos(turn) * size),
        new Vector3(0, 1, 0),
        { shade: 1.2, warm: 0.25 },
      );
    }
    prop.sheet(fallen.build(), PALETTE.grassDry);
    addLostSandal(prop, { x: -0.74, y: 0.02, z: -0.6, yaw: 0.9 });

    // Hair of the brindled one, caught as it squeezed through.
    for (let hair = 0; hair < 7; hair += 1) {
      const from: Point = [-width / 2 + 0.05, 0.47 + jitter(0.03), -0.2 + jitter(0.03)];
      const to: Point = [
        from[0] + 0.05 + jitter(0.05),
        from[1] - 0.05 + jitter(0.06),
        from[2] - 0.07 + jitter(0.04),
      ];
      prop.shape(tube(from, to, 0.007, 3, 0.002), hair % 3 === 0 ? '#4A3626' : '#B98F5A');
    }
  });
}

/** Half the outline of a sole, from the heel to the toes: how far along, and how wide it is there. */
const SOLE = [
  [0.13, 0.03],
  [0.1, 0.044],
  [0.02, 0.036],
  [-0.06, 0.05],
  [-0.12, 0.034],
] as const;
const [RUBBER, STRAP] = ['#D9A23C', '#F0C768'] as const;

/** One of a pair of honeycomb sandals: whoever crept in here has gone home without it. */
function addLostSandal(prop: PropBuilder, origin: Offset): void {
  const outline = (y: number): Point[] => [
    ...SOLE.map(([z, x]): Point => [x, y, z]),
    ...SOLE.map(([z, x]): Point => [-x, y, z]).reverse(),
  ];
  const [low, high] = [outline(0), outline(0.026)];
  const [heel, ...round] = high;
  if (!heel) return;
  const inside: Point = [0, 0.01, 0];
  prop.shape(
    new Facets().band(low, high, inside).fan(heel, round, inside, false).build(),
    RUBBER,
    origin,
  );
  // The strap over the toes, seen from outside and from within.
  const arch = (z: number): Point[] =>
    [-1, -0.55, 0, 0.55, 1].map((x) => [x * 0.056, 0.02 + 0.05 * (1 - x ** 2) ** 0.6, z]);
  const [front, back] = [arch(-0.095), arch(-0.015)];
  const strap = new Facets()
    .band(front, back, [0, 0, -0.05], false)
    .band(front, back, [0, 1, -0.05], false);
  prop.shape(strap.build(), STRAP, origin);
}
