import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addCulm, addTie } from './bambooWork';
import type { RoofPlan } from './countryParts';
import { addLettering } from './lettering';
import { tube } from './shapes';
import { addThatch } from './thatch';

/** Room that a pillar takes on either side of the opening, up to the hedge. */
export const DOG_YARD_GATE_POST = 0.5;

/** The pillars, their plaster gone at the foot, and how far their caps reach out. */
const PILLAR = { side: 0.42, height: 1.75, bare: 0.5, cap: 0.05 } as const;
/** Bamboo posts beside them carry a little roof of thatch, over the head of whoever jumps. */
const ROOF = { under: 2.62, half: 0.46, rise: 0.3, beyond: 0.42 } as const;
const BLOCKS = 2.5;
const SIGN = { width: 1.84, height: 0.4, y: 2.05, letters: 0.2 } as const;

/**
 * The gate of ông Cửu: two old pillars of plastered brick, and over them, on bamboo posts, a strip
 * of thatch that keeps the rain off a board that warns of his dogs. It stands in a hedge that runs
 * along X, its front towards -Z, and there has been no leaf in it for years.
 */
export function addDogYardGate(
  world: WorldBuilder,
  { width, text, ...origin }: Offset & { readonly width: number; readonly text: string },
): void {
  const half = width / 2;
  world.place(origin, (prop) => {
    for (const side of [-1, 1]) {
      const x = side * (half + DOG_YARD_GATE_POST / 2);
      prop.solidBox(DOG_YARD_GATE_POST, BLOCKS, 0.62, { x });
      addPillar(prop, x, side * 0.03);
      for (const z of [-0.27, 0.27]) {
        const [foot, top] = [side * (half + 0.36), side * (half + 0.33)];
        addCulm(prop, [foot, 0, z], [top, ROOF.under + 0.05, z], 0.045);
      }
      addCulm(
        prop,
        [side * (half + 0.33), ROOF.under, -0.42],
        [side * (half + 0.33), ROOF.under, 0.42],
        0.035,
      );
    }
    for (const z of [-0.27, 0.27]) {
      const reach = half + ROOF.beyond;
      addCulm(prop, [-reach, ROOF.under + 0.05, z], [reach, ROOF.under + 0.07, z], 0.04);
    }
    const end = half + ROOF.beyond + 0.12;
    const plan: RoofPlan = {
      ...{ minX: -end, maxX: end, halfZ: ROOF.half, rise: ROOF.rise },
      ridge: [-end, end],
    };
    const ridge =
      ROOF.under + 0.08 + addThatch(prop, plan, { y: ROOF.under + 0.08 }, { hang: 0.03 });
    addCulm(prop, [-end - 0.06, ridge, 0], [end + 0.06, ridge, 0], 0.03);
    prop.solidBox(end * 2, ROOF.rise + 0.3, 1, { y: ROOF.under });
    addSign(prop, text);
  });
}

/** A pillar out of plumb: bare brick at its foot, plaster green with age, and a cap in two steps. */
function addPillar(prop: PropBuilder, x: number, yaw: number): void {
  const { side, height, bare, cap } = PILLAR;
  const at = { x, yaw };
  prop.box(PALETTE.white, side - 0.03, bare, side - 0.03, at, 'brick');
  prop.box('#C9BC93', side, height - bare, side, { ...at, y: bare - 0.04 }, 'plaster');
  prop.box('#A9A184', side + cap * 2, 0.08, side + cap * 2, { ...at, y: height - 0.06 }, 'plaster');
  prop.cylinder('#A9A184', (side / 2) * Math.SQRT2, 0.2, {
    ...{ x, y: height + 0.02, yaw: yaw + Math.PI / 4 },
    ...{ topRadius: 0.03, sides: 4 },
  });
}

/** A plank on two strings of cane, painted by hand and hanging a little askew. */
function addSign(prop: PropBuilder, text: string): void {
  const { width, height, y, letters } = SIGN;
  const z = -0.27;
  const board = { y, z };
  prop.box(PALETTE.woodDark, width, height, 0.045, board, 'wood');
  prop.box('#E9DFC4', width - 0.09, height - 0.08, 0.012, { ...board, y: y + 0.04, z: z - 0.026 });
  addLettering(prop, text, {
    ...{ x: 0, y: y + 0.09, z: z - 0.032 },
    ...{ height: letters, depth: 0.012, color: PALETTE.paperRed },
  });
  for (const x of [-width / 2 + 0.16, width / 2 - 0.16]) {
    prop.shape(
      tube([x, y + height - 0.02, z], [x * 1.03, ROOF.under + 0.06, z], 0.012, 4),
      PALETTE.strawShade,
    );
    addTie(prop, [x * 1.03, ROOF.under + 0.06, z], 0.05, 'x');
  }
}
