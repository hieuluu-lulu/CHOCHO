import { SphereGeometry, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS, type Cell } from '../foliage/atlas';
import { Leaves } from '../foliage/Leaves';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { shaded } from './loft';
import { tube, type Point } from './shapes';

/** A bed of sand and straw for melons, broad and low. */
export const MELON_BED = { width: 1.5, height: 0.13 } as const;

const STRIPES = 7;
const SMOOTH: Cell = [2, 2, 10, 10];
const UP = new Vector3(0, 1, 0);

/** Dưa hấu: a watermelon that lies on its side, striped light and dark from end to end. */
export function addWatermelon(prop: PropBuilder, [x, y, z]: Point, radius: number, turn = 0): void {
  const body = new SphereGeometry(radius, STRIPES * 2, 7);
  shaded(body, (spot, normal) => {
    // Its stripes run from stalk to blossom, which is along Y before it is laid down.
    const angle = Math.atan2(spot.z, spot.x) + Math.sin((spot.y / radius) * 5) * 0.12;
    const light = 0.5 + 0.5 * Math.cos(angle * STRIPES);
    const tone = 0.78 + normal.x * 0.12 + light * 0.34;
    return [tone * (1 + light * 1.7), tone * (1 + light * 0.72), tone * (1 + light * 0.45)];
  });
  body.scale(0.94, 1.16, 0.94).rotateZ(Math.PI / 2);
  prop.shape(body, PALETTE.melon, { x, y: y + radius * 0.84, z, yaw: turn });
}

/** Rows of melons lie among grey-green leaves, whose vines creep over the sand of the bed. */
export function addMelonRow(
  world: WorldBuilder,
  { length, seed, ...origin }: Offset & { readonly length: number; readonly seed: number },
): void {
  const random = createRandom(seed);
  world.place(origin, (prop) => {
    const { width, height } = MELON_BED;
    prop.solidBox(length - 0.3, height, width - 0.3);
    const fruits: (readonly [x: number, z: number, radius: number])[] = [];
    const count = Math.round(length / 1.45);
    for (let index = 0; index < count; index += 1) {
      const x = ((index + 0.5) / count - 0.5) * (length - 0.8) + (random() - 0.5) * 0.5;
      const z = (index % 2 === 0 ? 1 : -1) * (0.2 + random() * 0.24);
      const radius = 0.17 + random() * 0.075;
      addWatermelon(prop, [x, height - 0.02, z], radius, random() * 3);
      fruits.push([x, z, radius]);
    }
    const [leaves, vines, flowers] = [new Leaves({ under: false }), new Leaves(), new Leaves()];
    const plants = Math.round(length / 0.21);
    for (let index = 0; index < plants * 2; index += 1) {
      const x = ((Math.floor(index / 2) + random()) / plants - 0.5) * (length - 0.3);
      const z = (((index % 2) + random()) / 2 - 0.5) * (width + 0.25);
      // The melons are left to be seen.
      if (fruits.some(([fx, fz, radius]) => Math.hypot(x - fx, z - fz) < radius + 0.05)) continue;
      const edge = Math.abs(z) > width * 0.42;
      const foot = edge ? 0.03 : height;
      const [tall, turn] = [0.07 + random() * 0.12, random() * 6.3];
      const [shade, warm] = [0.8 + random() * 0.42, (random() - 0.4) * 0.12];
      // One leaf has three lobes, the middle one the longest.
      for (const [aside, long, wide] of [
        [0, 0.24, 0.092],
        [1.05, 0.18, 0.082],
        [-1.05, 0.18, 0.082],
      ] as const) {
        const [cos, sin] = [Math.cos(turn + aside), Math.sin(turn + aside)];
        const at = (out: number, up: number): Point => [
          x + cos * out,
          foot + tall + up,
          z + sin * out,
        ];
        leaves.ribbon(SMOOTH, [
          { at: at(-0.03, 0), wide: wide * 0.7, sag: 0, tint: { shade: shade * 0.7, warm } },
          { at: at(long * 0.62, 0.022), wide, sag: -0.012, tint: { shade, warm } },
          { at: at(long, -0.012), wide: wide * 0.45, sag: 0, tint: { shade: shade * 1.16, warm } },
        ]);
      }
      if (index % 4 === 0)
        vines.card(
          CELLS.grass,
          new Vector3(x, foot + tall * 0.45, z),
          new Vector3(Math.cos(turn), 0, Math.sin(turn)).multiplyScalar(0.12),
          new Vector3(0, tall * 0.55, 0),
          UP,
          { shade: 0.9 },
        );
      if (index % 23 === 7)
        flowers.card(
          CELLS.blossom,
          new Vector3(x, foot + tall + 0.05, z),
          new Vector3(0.045, 0.01, 0),
          new Vector3(0, 0.02, 0.06),
          UP,
          { shade: 1.3 },
        );
    }
    prop
      .sheet(leaves.build(), PALETTE.melonLeaf)
      .sheet(vines.build(), PALETTE.leafGreen)
      .sheet(flowers.build(), '#F2D23C');
  });
}

/** What has been picked: melons in a heap, layer upon layer. */
export function addMelonHeap(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const RADIUS = 0.21;
    // On straw, so that none of them gets a dent.
    prop.cylinder(PALETTE.straw, 0.95, 0.05, { topRadius: 0.8, sides: 12 });
    for (const [layer, spots] of [
      [
        [0, 0],
        [0.44, 0],
        [-0.44, 0],
        [0.22, 0.4],
        [-0.22, 0.4],
        [0.22, -0.4],
        [-0.22, -0.4],
      ],
      [
        [0, 0.24],
        [0.22, -0.14],
        [-0.22, -0.14],
      ],
    ].entries())
      for (const [index, [x = 0, z = 0]] of spots.entries())
        addWatermelon(prop, [x, 0.04 + layer * 0.31, z], RADIUS, index * 1.9 + layer);
    prop.solidCylinder(0.72, 0.62);
  });
}

/** One that has been cut open for whoever wants to see how red it is. */
export function addMelonSlices(prop: PropBuilder, [x, y, z]: Point): void {
  const half = new SphereGeometry(0.17, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI);
  prop.shape(half, PALETTE.melon, { x, y: y + 0.17, z });
  prop.cylinder('#F3EBCB', 0.168, 0.008, { x, y: y + 0.166, z, sides: 12 });
  prop.cylinder('#E2453B', 0.148, 0.008, { x, y: y + 0.172, z, sides: 12 });
  for (let seed = 0; seed < 7; seed += 1) {
    const [cos, sin] = [Math.cos(seed * 2.4), Math.sin(seed * 2.4)];
    const [px, pz] = [x + cos * 0.085, z + sin * 0.085];
    prop.shape(
      tube([px - 0.01, y + 0.182, pz], [px + 0.01, y + 0.182, pz], 0.008, 3),
      PALETTE.woodDark,
    );
  }
}
