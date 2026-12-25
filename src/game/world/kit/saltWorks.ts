import { CylinderGeometry, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import type { RoofPlan } from './countryParts';
import { loft, shaded, skin } from './loft';
import { tube, type Point } from './shapes';
import { addThatch } from './thatch';
import { seedAt } from './variation';

/** How high salt stands on a foot of one meter: it runs off anything steeper. */
const STEEP = 0.78;

/** Đống muối: a white cone of salt, raked together and heaped up by hand. */
export function addSaltHeap(
  world: WorldBuilder,
  {
    size = 0.62,
    solid = true,
    sides = 11,
    ...origin
  }: Offset & { readonly size?: number; readonly solid?: boolean; readonly sides?: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, size));
  world.place({ ...origin, yaw: random() * 6 }, (prop) => {
    const tall = size * STEEP;
    // Steep near the top and running out at the foot.
    const profile = [
      [1.12, -0.02],
      [0.86, 0.16],
      [0.46, 0.62],
      [0.13, 0.95],
      [0, 1],
    ] as const;
    const grid = profile.map(([out, up]) => {
      const ring = Array.from({ length: sides }, (_, side) => {
        const angle = (side / sides) * Math.PI * 2;
        const reach = size * out * (1 + (random() - 0.5) * 0.12);
        return new Vector3(Math.cos(angle) * reach, tall * up, Math.sin(angle) * reach);
      });
      return [...ring, (ring[0] ?? new Vector3()).clone()];
    });
    const cone = skin(
      grid,
      profile.map(([, up]) => Math.max(up, 0)),
    );
    // Damp and a little grey where it stands in the clay.
    prop.shape(
      shaded(cone, ({ y }) => 0.86 + Math.min(y / tall, 0.5) * 0.3),
      PALETTE.salt,
    );
    if (solid) prop.solidCylinder(size * 0.72, tall * 0.8);
  });
}

/** What the rake has pushed together so far: a low ridge along X. */
export function addSaltRidge(
  world: WorldBuilder,
  { length, ...origin }: Offset & { readonly length: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, length));
  world.place(origin, (prop) => {
    const pieces = Math.max(Math.round(length / 0.4), 4);
    const rings = Array.from({ length: pieces + 1 }, (_, piece) => {
      const end = piece === 0 || piece === pieces;
      const at: Point = [(piece / pieces - 0.5) * length, 0.02, (random() - 0.5) * 0.08];
      return end
        ? { at, wide: 0, up: 0 }
        : { at, wide: 0.17 + random() * 0.09, up: 0.11 + random() * 0.07, down: 0.03 };
    });
    prop.shape(
      shaded(loft(rings, { sides: 8 }), ({ y }) => 0.88 + y),
      PALETTE.salt,
    );
  });
}

/** A long pile of salt under mats of palm leaf, for the traders to come: its length lies along X. */
export function addSaltStore(world: WorldBuilder, origin: Offset): void {
  const [length, half, tall] = [4.6, 1.25, 1.5];
  world.place(origin, (prop) => {
    const pile = loft(
      [-0.5, -0.46, -0.36, -0.12, 0.12, 0.36, 0.46, 0.5].map((share, index) => {
        const full = [0, 0.32, 0.86, 1, 1, 0.86, 0.32, 0][index] ?? 0;
        return {
          at: [share * length, -0.03, 0] as const,
          wide: half * full,
          up: tall * full,
          down: 0.02,
        };
      }),
      {
        sides: 16,
        swell: (angle) => (Math.sin(angle) > 0 ? 1 - 0.16 * Math.sin(angle * 2) ** 2 : 1),
      },
    );
    prop.shape(
      shaded(pile, ({ y }) => 0.86 + (y / tall) * 0.2),
      PALETTE.salt,
    );
    // The mats lie over the ridge like a roof and leave its ends to be seen.
    const roof: RoofPlan = {
      minX: -length * 0.3,
      maxX: length * 0.3,
      halfZ: half * 0.92,
      rise: tall * 0.86,
      ridge: [-length * 0.3, length * 0.3],
    };
    addThatch(prop, roof, { y: tall * 0.26 }, { hang: 0.1 });
    // Too tall to get onto, wherever one begins.
    prop.solidBox(length - 0.7, 2.5, half * 1.75);
  });
}

/** Chòi muối: a low roof of thatch on six posts, a heap of salt and the tools in its shade. */
export function addSaltShed(world: WorldBuilder, origin: Offset): void {
  const [halfX, halfZ, eave] = [2.1, 1.5, 2.1];
  world.place(origin, (prop) => {
    const roof: RoofPlan = {
      minX: -halfX - 0.45,
      maxX: halfX + 0.45,
      halfZ: halfZ + 0.5,
      rise: 1.35,
      ridge: [-halfX + 0.5, halfX - 0.5],
    };
    const top = eave + addThatch(prop, roof, { y: eave }, { hang: 0.18 });
    prop.solidBox(halfX * 2 + 0.7, top - eave - 0.3, halfZ * 2 + 0.7, { y: eave + 0.3 });
    for (const x of [-halfX, 0, halfX])
      for (const z of [-halfZ, halfZ]) {
        prop.shape(tube([x, -0.1, z], [x, eave + 0.24, z], 0.06, 6), PALETTE.bambooOld);
        prop.solidCylinder(0.08, 2.4, { x, z });
      }
    for (const z of [-halfZ, halfZ])
      prop.shape(tube([-halfX, eave, z], [halfX, eave, z], 0.045, 5), PALETTE.bambooOld);
    // Two rakes lean against the beam at the back.
    for (const x of [0.5, 0.95]) {
      prop.shape(
        tube([x, 0.05, halfZ - 0.55], [x + 0.1, 1.95, halfZ - 0.08], 0.018, 5),
        PALETTE.bamboo,
      );
      prop.box(PALETTE.woodDark, 0.5, 0.16, 0.03, { x, z: halfZ - 0.58 });
    }
  });
}

/** Where the wheel of a windmill turns: so high above the ground, before its stand. */
export const MILL_HUB = { height: 2.45, ahead: 0.42 } as const;

/** The stand of a windmill that lifts sea water into the pans; `SaltMills` turns its wheel. */
export function addMillStand(world: WorldBuilder, origin: Offset): void {
  const { height, ahead } = MILL_HUB;
  world.place(origin, (prop) => {
    for (const [x, z] of [
      [-0.62, 0.35],
      [0.62, 0.35],
      [0, -0.35],
    ] as const)
      prop.shape(
        tube([x, -0.05, z], [x * 0.08, height + 0.1, z * 0.2], 0.045, 6),
        PALETTE.bambooOld,
      );
    for (const [y, reach] of [
      [0.8, 0.44],
      [1.5, 0.27],
    ] as const)
      prop.shape(tube([-reach, y, 0.22], [reach, y, 0.22], 0.025, 5), PALETTE.bamboo);
    prop.shape(tube([0, height, 0.5], [0, height, -ahead], 0.04, 6), PALETTE.woodDark);
    // The crank goes down to a box that scoops, and a gutter carries the water over the bund.
    prop.shape(tube([0, height, 0.46], [0.05, 0.4, 0.5], 0.016, 4), PALETTE.steel);
    prop.box(PALETTE.wood, 0.42, 0.34, 0.5, { z: 0.55 });
    prop.box(PALETTE.woodDark, 0.2, 0.05, 1.3, { x: 0.02, y: 0.2, z: 1.3 });
    prop.solidCylinder(0.42, 2.6);
  });
}

/** Its wheel round Z at the origin: six arms, each with a sail of old rice sacks. */
export function addMillWheel(world: WorldBuilder, colors: readonly string[]): void {
  world.place({}, (prop) => {
    const [arms, reach] = [6, 1.42];
    prop.shape(new CylinderGeometry(0.1, 0.1, 0.16, 8).rotateX(Math.PI / 2), PALETTE.woodDark);
    for (let arm = 0; arm < arms; arm += 1) {
      const angle = (arm / arms) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      /** So far out along the arm, so far behind it, and out of its plane. */
      const spot = (out: number, back: number, off: number): Point => [
        cos * out + sin * back,
        sin * out - cos * back,
        off,
      ];
      prop.shape(tube([0, 0, 0], spot(reach, 0, 0), 0.02, 5), PALETTE.bamboo);
      // The cloth is turned out of the plane, so that the wind drives it, and bellies a little.
      const cloth = loft(
        [0.34, 0.6, 0.9, 1.2, reach - 0.04].map((out, index) => ({
          at: spot(out, 0.19, -0.07 - (index % 4 === 0 ? 0 : 0.03)),
          wide: 0.02,
          up: 0.2 + out * 0.05,
        })),
        { sides: 6, up: spot(0, -1, 0.55) },
      );
      prop.shape(cloth, colors[arm % colors.length] ?? PALETTE.sunlitCream);
    }
  });
}
