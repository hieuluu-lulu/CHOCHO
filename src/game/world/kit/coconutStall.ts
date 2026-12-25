import { IcosahedronGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import type { RoofPlan } from './countryParts';
import { addLettering } from './lettering';
import { shaded } from './loft';
import { tube, turned } from './shapes';
import { addThatch } from './thatch';

const EAVE = 2.5;
const HALF = { x: 1.5, z: 1.1 } as const;
export const COCONUT_COUNTER = { z: -0.62, depth: 0.6, height: 0.9 } as const;

/** A green coconut; opened it is flat and white on top, with a straw in it. */
function addCoconut(prop: PropBuilder, x: number, y: number, z: number, open = false): void {
  const husk = new IcosahedronGeometry(0.125, 1).scale(1, 1.1, 1);
  prop.shape(
    shaded(husk, (_, normal) => 0.82 + normal.y * 0.26),
    '#86AE4A',
    { x, y: y + 0.12, z },
  );
  if (!open) return;
  prop.cylinder(PALETTE.wallWhite, 0.085, 0.03, { x, y: y + 0.225, z, topRadius: 0.07, sides: 9 });
  prop.shape(
    tube([x, y + 0.2, z], [x + 0.06, y + 0.42, z - 0.05], 0.009, 4),
    x > 0 ? PALETTE.plasticRed : PALETTE.plasticBlue,
  );
}

/**
 * Quán nước dừa: a counter under a roof of leaves on four posts, open towards -Z. Green coconuts
 * lie on it, hang from the beam and are heaped beside it. Whoever sells stands behind it, at
 * z = 0.35.
 */
export function addCoconutStall(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    const { z, depth, height } = COCONUT_COUNTER;
    const plan: RoofPlan = {
      minX: -HALF.x - 0.45,
      maxX: HALF.x + 0.45,
      halfZ: HALF.z + 0.5,
      rise: 0.9,
      ridge: [-1, 1],
    };
    const rise = addThatch(prop, plan, { y: EAVE }, { hang: 0.14 });
    prop.solidBox(HALF.x * 2 + 0.9, rise, HALF.z * 2 + 1, { y: EAVE });
    for (const x of [-HALF.x, HALF.x])
      for (const postZ of [-HALF.z, HALF.z]) {
        prop.shape(tube([x, -0.3, postZ], [x, EAVE + 0.12, postZ], 0.06, 6), PALETTE.bambooOld);
        prop.solidCylinder(0.08, EAVE, { x, z: postZ });
      }
    for (const postZ of [-HALF.z, HALF.z])
      prop.shape(tube([-1.6, EAVE, postZ], [1.6, EAVE, postZ], 0.05, 6), PALETTE.bambooOld);

    prop.solidBox(2.5, height + 0.15, depth, { z });
    prop.box(PALETTE.wood, 2.6, 0.06, depth + 0.1, { y: height - 0.06, z }, 'wood');
    // Split bamboo all along its front.
    for (let slat = 0; slat < 26; slat += 1)
      prop.box(slat % 3 === 0 ? PALETTE.bamboo : PALETTE.bambooOld, 0.085, height - 0.06, 0.03, {
        x: (slat - 12.5) * 0.097,
        z: z - depth / 2,
      });
    for (const [x, open] of [
      [-1, false],
      [-0.72, false],
      [-0.86, false],
      [0.15, true],
      [0.5, true],
      [0.98, false],
    ] as const)
      addCoconut(prop, x, x === -0.86 ? height + 0.2 : height, z + (x === -0.86 ? 0 : 0.05), open);
    // The knife, a box of ice, and a cup full of straws.
    prop.box(PALETTE.steel, 0.3, 0.015, 0.09, { x: -0.3, y: height, z: z + 0.1, yaw: 0.4 });
    prop.box(PALETTE.woodDark, 0.14, 0.03, 0.04, { x: -0.5, y: height, z: z + 0.19, yaw: 0.4 });
    prop.box(PALETTE.warningOrange, 0.62, 0.42, 0.42, { x: 1, z: 0.55 });
    prop.box(PALETTE.wallWhite, 0.66, 0.08, 0.46, { x: 1, y: 0.42, z: 0.55 });
    prop.solidBox(0.66, 0.5, 0.46, { x: 1, z: 0.55 });
    prop.cylinder(PALETTE.wallWhite, 0.045, 0.12, { x: 0.74, y: height, z, sides: 8 });
    // Two bunches from the beam, and a heap at the side.
    for (const x of [-1.15, 1.15])
      for (let nut = 0; nut < 5; nut += 1)
        addCoconut(
          prop,
          x + Math.cos(nut * 2.4) * 0.13,
          EAVE - 0.42 - nut * 0.085,
          -HALF.z + Math.sin(nut * 2.4) * 0.12,
        );
    prop.solidBox(0.9, 0.5, 0.9, { x: -2.15, z: -0.3 });
    for (let nut = 0; nut < 14; nut += 1) {
      const layer = nut < 9 ? 0 : nut < 13 ? 1 : 2;
      const reach = [0.36, 0.2, 0][layer] ?? 0;
      const angle = nut * 2.4;
      const share = nut === 0 ? 0 : 1;
      addCoconut(
        prop,
        -2.15 + Math.cos(angle) * reach * share,
        layer * 0.19,
        -0.3 + Math.sin(angle) * reach * share,
      );
    }
    prop.shape(
      turned(
        [
          [0.2, 0],
          [0.27, 0.34],
          [0.25, 0.34],
          [0, 0.3],
        ],
        10,
      ),
      PALETTE.plasticBlue,
      { x: -0.9, z: 0.6 },
    );
    prop.box(PALETTE.sunlitCream, 2, 0.4, 0.05, { y: EAVE - 0.52, z: -HALF.z - 0.1 }, 'wood');
    addLettering(prop, 'NƯỚC DỪA', {
      x: 0,
      y: EAVE - 0.42,
      z: -HALF.z - 0.13,
      height: 0.2,
      color: PALETTE.leafGreen,
      depth: 0.02,
    });
  });
}
