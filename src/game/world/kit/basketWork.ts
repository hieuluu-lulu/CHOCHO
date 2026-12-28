import { CylinderGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { shaded } from './loft';
import { tube, turned } from './shapes';
import { seedAt } from './variation';

/** The outline of a round basket, from the middle of its bottom over the rim and back in. */
const PROFILE = [
  [0, 0],
  [0.62, 0],
  [0.7, 0.06],
  [0.86, 0.5],
  [1, 1],
  [0.93, 1],
  [0.8, 0.55],
  [0.62, 0.1],
  [0, 0.08],
] as const;

/** Rổ tre: a basket of split bamboo, its weave a chequer of light and dark. */
export function basket(radius: number, height: number, sides = 14): BufferGeometry {
  const body = turned(
    PROFILE.map(([out, up]) => [out * radius, up * height] as const),
    sides,
  ).toNonIndexed();
  body.computeVertexNormals();
  return shaded(body, ({ x, y, z }) => {
    const round = Math.round((Math.atan2(z, x) / (Math.PI * 2)) * sides);
    const up = Math.round((y / height) * 5);
    return (round + up) % 2 === 0 ? 1.08 : 0.82;
  });
}

export const basketRim = (radius: number, height: number): BufferGeometry =>
  new TorusGeometry(radius, 0.018, 4, 14).rotateX(Math.PI / 2).translate(0, height, 0);

/** Baskets put into one another, and some turned over beside them, ready for the market. */
export function addBasketStack(
  world: WorldBuilder,
  { count = 5, radius = 0.36, ...origin }: Offset & { count?: number; radius?: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, count));
  world.place(origin, (prop) => {
    const [height, step] = [radius * 0.72, radius * 0.24];
    for (let index = 0; index < count; index += 1) {
      const at = {
        x: (random() - 0.5) * 0.03,
        y: index * step,
        z: (random() - 0.5) * 0.03,
        yaw: random() * 6,
      };
      prop.shape(basket(radius, height), index % 2 ? PALETTE.straw : PALETTE.bambooOld, at);
      prop.shape(basketRim(radius, height), PALETTE.strawShade, at);
    }
    prop.solidCylinder(radius, Math.min(height + (count - 1) * step, 1.1));
  });
}

/** Nong, nia: flat winnowing trays, leant one behind the other against whatever is at +Z. */
export function addTrayRow(
  world: WorldBuilder,
  { count = 4, ...origin }: Offset & { readonly count?: number },
): void {
  world.place(origin, (prop) => {
    for (let index = 0; index < count; index += 1) {
      const radius = 0.52 - (index % 3) * 0.07;
      const lay = (geometry: BufferGeometry): BufferGeometry =>
        geometry
          .rotateX(Math.PI / 2 - 0.24)
          .translate((index - (count - 1) / 2) * 0.62, radius * 0.97, 0.12 - (index % 2) * 0.1);
      const sheet = new CylinderGeometry(radius, radius, 0.02, 16, 3);
      prop.shape(
        lay(
          shaded(sheet, ({ x, z }) =>
            (Math.round(x * 9) + Math.round(z * 9)) % 2 === 0 ? 1.06 : 0.86,
          ),
        ),
        PALETTE.straw,
      );
      prop.shape(
        lay(new TorusGeometry(radius, 0.03, 5, 18).rotateX(Math.PI / 2)),
        PALETTE.strawShade,
      );
    }
    prop.solidBox(count * 0.62 + 0.3, 1.05, 0.34, { z: 0.06 });
  });
}

/** Tre đã đốn: long canes, trimmed and stacked between stakes, along X. */
export function addCanePile(
  world: WorldBuilder,
  { length = 4.2, ...origin }: Offset & { readonly length?: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, length));
  world.place(origin, (prop) => {
    const rows = [6, 5, 4, 3];
    rows.forEach((canes, row) => {
      for (let cane = 0; cane < canes; cane += 1) {
        const z = (cane - (canes - 1) / 2) * 0.13;
        const y = 0.07 + row * 0.115;
        const [from, to] = [-length / 2 - random() * 0.3, length / 2 + random() * 0.4];
        const color = random() < 0.6 ? PALETTE.bamboo : PALETTE.bambooOld;
        prop.shape(tube([from, y, z], [to, y, z], 0.06, 6, 0.045), color);
        // Whoever looks at the cut end sees that a cane is hollow.
        for (const end of [from, to])
          prop.shape(
            new CylinderGeometry(0.044, 0.044, 0.01, 6).rotateZ(Math.PI / 2),
            PALETTE.strawShade,
            {
              x: end,
              y,
              z,
            },
          );
      }
    });
    for (const x of [-length * 0.32, length * 0.32])
      for (const side of [-1, 1])
        prop.shape(tube([x, 0, side * 0.46], [x, 0.72, side * 0.4], 0.03, 5), PALETTE.woodDark);
    prop.solidBox(length + 0.5, 0.55, 0.95);
  });
}

/** Nan tre: split strips in a loose bundle, and the shavings that fly off the knife. */
export function addStrips(prop: PropBuilder, seed: number, { x = 0, y = 0, z = 0 }: Offset): void {
  const random = createRandom(seed);
  for (let strip = 0; strip < 16; strip += 1) {
    const turn = 0.3 + (random() - 0.5) * 0.5;
    const half = 0.5 + random() * 0.25;
    const [dx, dz] = [Math.cos(turn) * half, Math.sin(turn) * half];
    const [atX, atZ, up] = [
      x + (random() - 0.5) * 0.3,
      z + (random() - 0.5) * 0.2,
      y + 0.02 + strip * 0.006,
    ];
    prop.shape(
      tube([atX - dx, up, atZ - dz], [atX + dx, up + random() * 0.04, atZ + dz], 0.011, 3),
      strip % 3 === 0 ? PALETTE.bamboo : PALETTE.straw,
    );
  }
}

/** Of a basket that is being woven: how wide and how high it is, and where it stands on the knees. */
const LAP = { radius: 0.2, height: 0.15, y: -0.09, z: -0.44 } as const;

/**
 * What a weaver has in the lap: the bottom and half of the side are done, and the stakes still
 * stand up all round. It goes with the upper body.
 */
export function wovenInLap(): ColoredPart[] {
  const { radius, height, y, z } = LAP;
  const stakes = 12;
  return [
    { geometry: basket(radius, height, 12), color: PALETTE.straw, y, z },
    ...Array.from({ length: stakes }, (_, index): ColoredPart => {
      const angle = (index / stakes) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      return {
        geometry: tube(
          [cos * radius * 0.94, height * 0.9, sin * radius * 0.94],
          [cos * radius * 1.35, height + 0.17 + (index % 3) * 0.02, sin * radius * 1.35],
          0.007,
          3,
        ),
        color: index % 2 ? PALETTE.bamboo : PALETTE.bambooOld,
        y,
        z,
      };
    }),
  ];
}

/** And the strip in the right hand, drawn through between the stakes. */
export function wovenStrip(): ColoredPart[] {
  return [
    { geometry: tube([0, 0, 0], [-0.1, -0.1, -0.13], 0.008, 3), color: PALETTE.bamboo },
    { geometry: tube([0, 0, 0], [0.16, 0.16, 0.05], 0.008, 3), color: PALETTE.bamboo },
    { geometry: tube([0.16, 0.16, 0.05], [0.36, 0.1, 0.1], 0.008, 3), color: PALETTE.bamboo },
  ];
}
