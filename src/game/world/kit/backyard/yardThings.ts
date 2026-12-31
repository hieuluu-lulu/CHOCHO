import { CircleGeometry, SphereGeometry, Vector3 } from 'three';
import { PALETTE } from '../../../../data/palette';
import type { Offset, WorldBuilder } from '../../WorldBuilder';
import { mottle } from '../../weathering';
import { addCulm, addTie } from '../bambooWork';
import { shaded, skin } from '../loft';
import { tube, turned } from '../shapes';
import { createWashing } from '../washing';

/** The hollow in a cut: shares of its radius and heights, thrown up a little at its edge. */
const WALLOW = [
  [1.2, 0.004],
  [1.06, 0.034],
  [0.92, 0.052],
  [0.76, 0.034],
  [0, 0.026],
] as const;
const WALLOW_SIDES = 36;
/** What was thrown out of it when one rolled in it, `[angle, how far out, how big]`. */
const SPLASHES = [
  [0.5, 1.36, 0.1],
  [1.35, 1.3, 0.07],
  [2.3, 1.42, 0.12],
  [3.2, 1.3, 0.06],
  [4.15, 1.37, 0.09],
  [5.4, 1.34, 0.11],
  [5.75, 1.52, 0.05],
] as const;

/** Vũng bùn: a hole full of mud in which pigs cool down, with rainwater left standing in it. */
export function addWallow(
  world: WorldBuilder,
  { radius, ...origin }: Offset & { readonly radius: number },
): void {
  world.place(origin, (prop) => {
    const oval = (reach: number, y: number, seed: number, uneven: number): Vector3[] =>
      Array.from({ length: WALLOW_SIDES + 1 }, (_, side) => {
        const angle = ((side % WALLOW_SIDES) / WALLOW_SIDES) * Math.PI * 2;
        // Lobes, two and three and five of them: soft all round, and no two sides alike.
        const lobes =
          Math.sin(angle * 2 + seed) * 0.5 +
          Math.sin(angle * 3 + seed * 2.3) * 0.34 +
          Math.sin(angle * 5 + seed * 1.7) * 0.16;
        const out = reach * (1 + lobes * uneven);
        return new Vector3(Math.cos(angle) * out * 1.08, y, Math.sin(angle) * out * 0.94);
      });
    const mud = skin(
      WALLOW.map(([share, y]) => oval(share * radius, y, 5, 0.12)),
      [0, 0.2, 0.4, 0.6, 1],
    );
    prop.shape(
      shaded(mud, ({ x, y, z }) => {
        const out = Math.hypot(x, z) / radius;
        // Dry and pale at the edge like the ground about it, dark where it is wet.
        const wet = Math.min(Math.max(1.24 - out, 0) * 2.7, 1);
        const tone = 2.05 - wet * 1.3 + (mottle(x * 7, z * 7) - 0.5) * 0.16 + y * 1.5;
        return [tone, tone * (1 + (1 - wet) * 0.08), tone];
      }),
      PALETTE.soil,
    );
    for (const [angle, out, size] of SPLASHES) {
      const splash = skin([oval(size, 0.008, angle, 0.3), oval(0, 0.022, angle, 0)], [0, 1]);
      const at = { x: Math.cos(angle) * out * radius, z: Math.sin(angle) * out * radius };
      prop.shape(
        shaded(splash, ({ y }) => 1.35 - y * 14),
        PALETTE.soil,
        at,
      );
    }
    for (const [x, z, size, seed] of [
      [0.14, -0.1, 0.44, 9],
      [-0.46, 0.3, 0.17, 14],
    ] as const) {
      const [wide, middle] = [size * radius, { x: x * radius, z: z * radius }];
      // Wet all round it, and paler towards the middle, where the sky lies in it.
      const rim = skin([oval(wide * 1.16, 0.036, seed, 0.2), oval(0, 0.037, seed, 0)], [0, 1]);
      prop.shape(
        shaded(rim, () => 0.52),
        PALETTE.soil,
        middle,
      );
      const water = [1, 0.72, 0].map((share) => oval(wide * share, 0.041, seed, 0.2));
      prop.shape(
        shaded(
          skin(water, [0, 0.4, 1]),
          (spot) => 1.24 - (Math.hypot(spot.x, spot.z) / wide) * 0.4,
        ),
        '#857760',
        middle,
      );
    }
  });
}

/** A lamp under the eaves: a shade of green enamel on an arm of iron, out from a wall towards -Z. */
export function addYardLamp(world: WorldBuilder, origin: Offset): void {
  const [out, high] = [0.42, 2.36];
  world.place(origin, (prop) => {
    const iron = PALETTE.gateCharcoal;
    prop.cylinder(iron, 0.05, 0.02, { y: high + 0.14, sides: 8 });
    prop.shape(tube([0, high + 0.12, 0], [0, high + 0.2, -out], 0.013, 5), iron);
    prop.shape(tube([0, high - 0.06, 0], [0, high + 0.17, -out * 0.7], 0.009, 4), iron);
    const shade = turned(
      [
        [0.035, 0.18],
        [0.06, 0.12],
        [0.17, 0.02],
        [0.165, 0.012],
        [0.03, 0.1],
      ],
      14,
    );
    prop.shape(shade, PALETTE.turquoiseDeep, { y: high, z: -out });
    prop.shape(new SphereGeometry(0.045, 8, 6), PALETTE.sunlitCream, { y: high + 0.03, z: -out });
    prop.glow({ y: high, z: -out });
    prop.pool(2.8, { z: -out - 0.5 });
  });
}

/** Four pegs in a board on a wall, and two lower down, on which what is long can lie. */
export function addPegRack(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.box(PALETTE.woodDark, 0.78, 0.09, 0.03, { y: 1.58, z: -0.015 }, 'wood');
    const peg = (x: number, y: number, long: number): void => {
      prop.shape(tube([x, y, -0.02], [x, y + 0.05, -long], 0.013, 5), PALETTE.wood);
    };
    for (const x of [-0.3, -0.1, 0.1, 0.3]) peg(x, 1.61, 0.12);
    for (const x of [-0.34, 0.34]) {
      prop.box(PALETTE.woodDark, 0.07, 0.13, 0.03, { x, y: 1.06, z: -0.015 }, 'wood');
      peg(x, 1.1, 0.13);
    }
  });
}

/** A bowl of clay with water in it, for the hens. */
export function addWaterBowl(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const bowl = turned(
      [
        [0.11, 0],
        [0.2, 0.1],
        [0.185, 0.1],
        [0.15, 0.055],
      ],
      14,
    );
    const glaze = ({ x, y, z }: Vector3): number => 0.8 + y * 2.4 + mottle(x * 14, z * 14) * 0.2;
    prop.shape(shaded(bowl, glaze), PALETTE.pot);
    const water = new CircleGeometry(0.172, 14).rotateX(-Math.PI / 2);
    prop.shape(water, PALETTE.water, { y: 0.075 });
  });
}

const LINE = { height: 1.86, post: 0.036 } as const;
const COLORS = [PALETTE.plasticBlue, PALETTE.wallWhite, PALETTE.hibiscus, PALETTE.accentTurquoise];

/** Dây phơi: a line between two posts of bamboo with the washing of the family on it, along X. */
export function addWashingLine(
  world: WorldBuilder,
  { long, ...origin }: Offset & { readonly long: number },
): void {
  world.place(origin, (prop) => {
    const { height, post } = LINE;
    const half = long / 2;
    for (const side of [-1, 1]) {
      const x = side * half;
      prop.solidCylinder(post, 2.4, { x });
      addCulm(prop, [x, 0, 0], [x + side * 0.05, height + 0.14, 0], post, PALETTE.bambooOld);
      addTie(prop, [x + side * 0.046, height, 0], post * 1.3, 'y');
    }
    const sag = (share: number): number => height - Math.sin(share * Math.PI) * 0.07;
    const steps = 8;
    for (let step = 0; step < steps; step += 1) {
      const [from, to] = [step / steps, (step + 1) / steps];
      const at = (share: number): [number, number, number] => [(share - 0.5) * long, sag(share), 0];
      prop.shape(tube(at(from), at(to), 0.006, 3), PALETTE.stone);
    }
    const pieces = Math.floor(long / 0.52);
    for (let piece = 0; piece < pieces; piece += 1) {
      const share = (piece + 0.5) / pieces;
      const at = { x: (share - 0.5) * long, y: sag(share) };
      prop.shape(createWashing(piece % 3, piece + 2), COLORS[piece % COLORS.length] ?? '#FFF', at);
    }
  });
}
