import { ConeGeometry, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { Leaves } from '../foliage/Leaves';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { bough } from './bough';
import { Facets } from './facets';
import { shaded } from './loft';
import { tube, turned, type Point } from './shapes';
import { lump } from './streetLife';
import { seedAt } from './variation';

/** Ghế bố: a folding chair of striped canvas in a wooden frame, for looking at the sea (-Z). */
export function addDeckchair(
  world: WorldBuilder,
  { color, ...origin }: Offset & { color: string },
) {
  world.place(origin, (prop) => {
    prop.solidBox(0.66, 0.5, 1.05);
    for (const side of [-1, 1]) {
      const x = side * 0.33;
      prop.shape(tube([x, 0.02, -0.5], [x, 0.98, 0.62], 0.024, 5), PALETTE.wood);
      prop.shape(tube([x * 0.9, 0.02, 0.5], [x * 0.9, 0.42, -0.56], 0.024, 5), PALETTE.wood);
      prop.shape(tube([x * 0.9, 0.02, 0.5], [x, 0.66, 0.24], 0.018, 5), PALETTE.wood);
    }
    for (const [y, z] of [
      [0.42, -0.56],
      [0.98, 0.62],
      [0.02, 0.5],
    ] as const)
      prop.shape(tube([-0.33, y, z], [0.33, y, z], 0.022, 5), PALETTE.wood);
    // The canvas sags between its two rods.
    const [front, back]: readonly [Point, Point] = [
      [0, 0.42, -0.56],
      [0, 0.98, 0.62],
    ];
    const steps = 8;
    const row = (step: number, x: number): Point => {
      const share = step / steps;
      const sag = Math.sin(share * Math.PI) * 0.26 * (1 - share * 0.35);
      return [
        x,
        front[1] + (back[1] - front[1]) * share - sag,
        front[2] + (back[2] - front[2]) * share,
      ];
    };
    const stripes = 5;
    for (let stripe = 0; stripe < stripes; stripe += 1) {
      const [from, to] = [stripe, stripe + 1].map((at) => (at / stripes - 0.5) * 0.6) as [
        number,
        number,
      ];
      const cloth = new Facets();
      for (let step = 0; step < steps; step += 1)
        for (const behind of [-9, 9])
          cloth.quad(row(step, from), row(step, to), row(step + 1, to), row(step + 1, from), [
            0,
            behind,
            0,
          ]);
      prop.shape(cloth.build(), stripe % 2 === 0 ? color : PALETTE.wallWhite);
    }
  });
}

/** Lâu đài cát: towers turned out of a bucket, walls between them, a moat, and the bucket. */
export function addSandcastle(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const damp = PALETTE.sandWet;
    prop.solidBox(1.1, 0.45, 1.1);
    prop.shape(
      turned(
        [
          [0.98, 0],
          [0.84, 0.07],
          [0.72, 0.05],
          [0.62, 0.13],
          [0, 0.15],
        ],
        18,
      ),
      damp,
    );
    const tower = (x: number, z: number, radius: number, height: number): void => {
      prop.cylinder(PALETTE.sandWet, radius, height, { x, y: 0.1, z, topRadius: radius * 0.8 });
      for (let tooth = 0; tooth < 5; tooth += 1) {
        const angle = (tooth / 5) * Math.PI * 2;
        const at = {
          x: x + Math.cos(angle) * radius * 0.62,
          y: 0.1 + height,
          z: z + Math.sin(angle) * radius * 0.62,
        };
        prop.box(damp, radius * 0.4, 0.05, radius * 0.4, { ...at, yaw: -angle });
      }
    };
    const corners = [
      [-0.38, -0.38],
      [0.38, -0.38],
      [0.38, 0.38],
      [-0.38, 0.38],
    ] as const;
    for (const [index, [x, z]] of corners.entries()) {
      tower(x, z, 0.15, 0.32);
      const [nextX, nextZ] = corners[(index + 1) % 4] ?? [0, 0];
      const alongX = nextZ === z;
      prop.box(damp, alongX ? 0.6 : 0.1, 0.2, alongX ? 0.1 : 0.6, {
        x: (x + nextX) / 2,
        y: 0.1,
        z: (z + nextZ) / 2,
      });
    }
    tower(0, 0, 0.2, 0.52);
    prop.shape(tube([0, 0.6, 0], [0, 0.98, 0], 0.01, 3), PALETTE.bambooOld);
    const flag = new Facets();
    for (const side of [-1, 1])
      flag.triangle([0, 0.96, 0], [0.2, 0.89, 0], [0, 0.82, 0], [0, 0.9, side]);
    prop.shape(flag.build(), PALETTE.paperRed);
    for (const [x, z] of [
      [-0.12, 0.64],
      [0.16, 0.66],
      [0.66, 0.1],
    ] as const)
      addShell(prop, x, 0.08, z, 0.06, PALETTE.wallWhite);
    prop.cylinder(PALETTE.plasticBlue, 0.1, 0.2, { x: 0.95, z: 0.5, topRadius: 0.14, sides: 10 });
    prop.shape(tube([-0.95, 0.03, 0.3], [-0.62, 0.05, 0.52], 0.018, 4), PALETTE.plasticRed);
    prop.box(PALETTE.plasticRed, 0.16, 0.02, 0.13, { x: -0.56, y: 0.04, z: 0.56, yaw: 0.6 });
  });
}

/** One half of a shell: a ribbed fan that lies on its hollow side. */
function addShell(
  prop: PropBuilder,
  x: number,
  y: number,
  z: number,
  size: number,
  color: string,
  yaw = 0,
): void {
  const fan = new Facets();
  const ribs = 6;
  const rim = Array.from({ length: ribs + 1 }, (_, rib): Point => {
    const angle = (rib / ribs) * Math.PI;
    const reach = size * (rib % 2 === 0 ? 1 : 0.9);
    return [Math.cos(angle) * reach, 0, Math.sin(angle) * reach];
  });
  fan.fan([0, size * 0.5, size * 0.25], rim, [0, -1, 0], false);
  fan.triangle([0, size * 0.5, size * 0.25], [size, 0, 0], [-size, 0, 0], [0, 0, 1]);
  prop.shape(fan.build(), color, { x, y, z, yaw });
}

const SHELLS = [PALETTE.wallWhite, '#F1C9B0', '#D98F78', '#EFE0B8'] as const;

/** What the tide has left along its line: shells, starfish and weed, within some meters round. */
export function addFlotsam(
  world: WorldBuilder,
  { spread = 2.4, count = 9, ...origin }: Offset & { spread?: number; count?: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, count));
  world.place(origin, (prop) => {
    for (let index = 0; index < count; index += 1) {
      const [x, z] = [(random() - 0.5) * 1.1, (random() - 0.5) * 2 * spread];
      // The beach falls away to the sea, along +X.
      const y = -x * 0.055 + 0.005;
      const turn = random() * 6;
      if (index % 5 === 4) {
        const star = new Facets();
        const arm = 0.1 + random() * 0.05;
        const tips = Array.from({ length: 10 }, (_, tip): Point => {
          const reach = tip % 2 === 0 ? arm : arm * 0.38;
          return [Math.cos(tip * 0.628) * reach, 0, Math.sin(tip * 0.628) * reach];
        });
        star.fan([0, 0.035, 0], tips, [0, -1, 0]);
        prop.shape(star.build(), '#D9643A', { x, y, z, yaw: turn });
      } else {
        const size = 0.045 + random() * 0.05;
        addShell(prop, x, y, z, size, SHELLS[index % SHELLS.length] ?? SHELLS[0], turn);
      }
    }
  });
}

/** Khúc gỗ trôi: a bleached trunk that the sea has brought back. One can step up onto it. */
export function addDriftwood(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(2.6, 0.34, 0.36);
    const trunk: Point[] = [
      [-1.5, 0.1, 0.05],
      [-0.7, 0.16, -0.05],
      [0.2, 0.17, 0.04],
      [1.1, 0.2, -0.02],
      [1.6, 0.34, 0.1],
    ];
    const grey = '#C9BBA2';
    prop.sheet(bough(trunk, [0.1, 0.17, 0.18, 0.15, 0.05], { sides: 8, times: 2 }), grey);
    for (const [from, to] of [
      [
        [0.6, 0.24, 0],
        [0.95, 0.72, -0.3],
      ],
      [
        [-0.4, 0.25, 0],
        [-0.75, 0.6, 0.25],
      ],
    ] as const)
      prop.sheet(bough([from, to], [0.06, 0.02], { sides: 5 }), grey);
  });
}

/** Rau muống biển: a creeper that holds the dune together, with purple flowers like trumpets. */
export function addSeaBindweed(
  world: WorldBuilder,
  {
    reach = 1.8,
    heightAt,
    ...origin
  }: Offset & { reach?: number; heightAt: (x: number, z: number) => number },
): void {
  const [atX, atZ] = [origin.x ?? 0, origin.z ?? 0];
  const random = createRandom(seedAt(atX, atZ, reach));
  world.place({ x: atX, z: atZ }, (prop) => {
    const leaves = new Leaves({ under: false });
    const runners = 5;
    for (let runner = 0; runner < runners; runner += 1) {
      const angle = (runner / runners) * Math.PI * 2 + random();
      const steps = 4 + Math.floor(random() * 3);
      for (let step = 0; step < steps; step += 1) {
        const out = (step / steps) * reach;
        const turn = angle + Math.sin(step * 1.3 + runner) * 0.35;
        const [x, z] = [Math.cos(turn) * out, Math.sin(turn) * out];
        const y = heightAt(atX + x, atZ + z) + 0.07 + random() * 0.05;
        const half = 0.24 + random() * 0.1;
        const spin = random() * 6;
        const [cos, sin] = [Math.cos(spin), Math.sin(spin)];
        leaves.card(
          CELLS.hearts,
          new Vector3(x, y, z),
          new Vector3(cos * half, (random() - 0.5) * 0.08, sin * half),
          new Vector3(-sin * half, 0.05, cos * half),
          new Vector3(0, 1, 0),
          { shade: 0.95 + random() * 0.35, warm: random() * 0.06 },
        );
        if (random() > 0.42) continue;
        const flower = new ConeGeometry(0.085, 0.13, 7, 1, true).rotateX(Math.PI);
        prop.shape(
          shaded(flower, (spot) => (spot.y > 0 ? 1.15 : 0.62)),
          '#C77BD0',
          { x: x + 0.08, y: y + 0.12, z: z - 0.06 },
        );
        prop.shape(lump(0.024), PALETTE.wallWhite, { x: x + 0.08, y: y + 0.13, z: z - 0.06 });
      }
    }
    prop.sheet(leaves.build(), PALETTE.leafLight);
  });
}
