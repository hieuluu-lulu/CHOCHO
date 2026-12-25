import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import type { RoofPlan } from './countryParts';
import { tube } from './shapes';
import { addThatch } from './thatch';
import { seedAt } from './variation';

/** The open deck, half its extent; the walk that leads to it comes in from +Z. */
const DECK = { x: 2, z: 2.6, gate: 0.95 } as const;
/** Beside it, on its right, the hut: from the deck to its far side, and half its depth. */
const HUT = { from: DECK.x, to: 5.5, half: 1.65 } as const;
const EAVE = 2.6;
const RAIL = 0.86;
/** It stands in water so deep. */
const BED = 0.7;
/** The bench along the far side of the hut. */
export const HUT_BENCH = { height: 0.42, x: HUT.to - 0.42, z: 0, length: 2.4 } as const;

type Spot = readonly [x: number, z: number];

/**
 * Chòi ngắm cò: a deck on stilts over the water with a rail of woven bamboo to lean on, open to the
 * sky, so that nothing hides what flies there; and beside it a thatched hut with a bench. One comes
 * in from +Z and looks out towards -Z. `floor` is the height of the deck.
 */
export function addBirdHut(
  world: WorldBuilder,
  { floor, ...origin }: Offset & { readonly floor: number },
): void {
  world.place(origin, (prop) => {
    layDeck(prop, [-DECK.x, -DECK.z], [DECK.x, DECK.z], floor);
    layDeck(prop, [HUT.from, -HUT.half], [HUT.to, HUT.half], floor);
    const middle = (HUT.from + HUT.to) / 2;
    const plan: RoofPlan = {
      minX: HUT.from - middle - 0.3,
      maxX: HUT.to - middle + 0.55,
      halfZ: HUT.half + 0.55,
      rise: 1.25,
      ridge: [-0.75, 0.75],
    };
    const eave = floor + EAVE;
    const top = addThatch(prop, plan, { x: middle, y: eave }, { hang: 0.16 });
    prop.solidBox(plan.maxX - plan.minX, top, plan.halfZ * 2, {
      x: middle + (plan.minX + plan.maxX) / 2,
      y: eave,
    });
    for (const x of [HUT.from + 0.08, HUT.to - 0.08])
      for (const z of [-HUT.half + 0.08, HUT.half - 0.08]) {
        prop.shape(tube([x, -BED, z], [x, eave + 0.16, z], 0.065, 7), PALETTE.bambooOld);
        // The knots of the cane.
        for (let y = 0.1; y < eave; y += 0.52)
          prop.cylinder(PALETTE.bamboo, 0.073, 0.035, { x, y, z, sides: 7 });
        prop.solidCylinder(0.08, EAVE, { x, y: floor, z });
      }
    for (const [x, z] of [
      [-DECK.x, -DECK.z],
      [0, -DECK.z],
      [DECK.x, -DECK.z],
      [-DECK.x, 0],
      [-DECK.x, DECK.z],
      [DECK.x, DECK.z],
    ] as const)
      prop.shape(tube([x, -BED, z], [x, floor + RAIL + 0.08, z], 0.05, 7), PALETTE.bamboo);
    for (const [from, to] of [
      [
        [-DECK.x, -DECK.z],
        [DECK.x, -DECK.z],
      ],
      [
        [-DECK.x, -DECK.z],
        [-DECK.x, DECK.z],
      ],
      [
        [-DECK.x, DECK.z],
        [-DECK.gate, DECK.z],
      ],
      [
        [DECK.gate, DECK.z],
        [DECK.x, DECK.z],
      ],
      [
        [DECK.x, -DECK.z],
        [DECK.x, -HUT.half],
      ],
      [
        [DECK.x, HUT.half],
        [DECK.x, DECK.z],
      ],
      [
        [HUT.from, -HUT.half],
        [HUT.to, -HUT.half],
      ],
      [
        [HUT.to, -HUT.half],
        [HUT.to, HUT.half],
      ],
      [
        [HUT.from, HUT.half],
        [HUT.to, HUT.half],
      ],
    ] as const satisfies readonly (readonly [Spot, Spot])[])
      addWovenRail(prop, from, to, floor);

    const { height, x, z, length } = HUT_BENCH;
    for (const across of [-0.12, 0, 0.12])
      prop.shape(
        tube(
          [x + across, floor + height - 0.045, z - length / 2],
          [x + across, floor + height - 0.045, z + length / 2],
          0.05,
          6,
        ),
        across === 0 ? PALETTE.bamboo : PALETTE.bambooOld,
      );
    for (const end of [-length / 2 + 0.2, length / 2 - 0.2])
      prop.box(PALETTE.woodDark, 0.3, height - 0.08, 0.08, { x, y: floor, z: z + end }, 'wood');
    prop.solidBox(0.36, height, length, { x, y: floor, z });
  });
}

/** Split bamboo over beams, on the water. */
function layDeck(prop: PropBuilder, [fromX, fromZ]: Spot, [toX, toZ]: Spot, floor: number): void {
  prop.solidBox(toX - fromX, floor + BED, toZ - fromZ, {
    x: (fromX + toX) / 2,
    y: -BED,
    z: (fromZ + toZ) / 2,
  });
  const canes = Math.round((toZ - fromZ) / 0.14);
  for (let cane = 0; cane < canes; cane += 1) {
    const z = fromZ + ((cane + 0.5) / canes) * (toZ - fromZ);
    prop.shape(
      tube([fromX, floor - 0.05, z], [toX, floor - 0.05, z], 0.05, 5),
      cane % 4 === 0 ? PALETTE.bamboo : PALETTE.bambooOld,
    );
  }
  for (const z of [fromZ + 0.3, toZ - 0.3])
    prop.shape(
      tube([fromX - 0.1, floor - 0.15, z], [toX + 0.1, floor - 0.15, z], 0.07, 6),
      PALETTE.woodDark,
    );
}

/** Rails and a mat of split bamboo between them, over and under the stakes. It can be leant on. */
function addWovenRail(
  prop: PropBuilder,
  [fromX, fromZ]: Spot,
  [toX, toZ]: Spot,
  floor: number,
): void {
  const random = createRandom(seedAt(fromX, toZ, 3));
  const [dx, dz] = [toX - fromX, toZ - fromZ];
  const length = Math.hypot(dx, dz);
  const [alongX, alongZ] = [dx / length, dz / length];
  const spot = (at: number, y: number, out: number): [number, number, number] => [
    fromX + alongX * at - alongZ * out,
    floor + y,
    fromZ + alongZ * at + alongX * out,
  ];
  for (const [y, radius] of [
    [RAIL - 0.04, 0.05],
    [0.12, 0.032],
  ] as const)
    prop.shape(tube(spot(-0.1, y, 0), spot(length + 0.1, y, 0), radius, 6), PALETTE.bambooOld);
  const stakes = Math.max(Math.round(length / 0.38), 2);
  for (let stake = 0; stake <= stakes; stake += 1) {
    const at = (stake / stakes) * length;
    prop.shape(tube(spot(at, 0, 0), spot(at, RAIL, 0), 0.018, 4), PALETTE.bamboo);
  }
  const strips = 6;
  for (let strip = 0; strip < strips; strip += 1) {
    const y = 0.19 + (strip / strips) * (RAIL - 0.26);
    for (let bay = 0; bay < stakes; bay += 1) {
      const side = (bay + strip) % 2 === 0 ? 1 : -1;
      prop.box(
        random() < 0.4 ? PALETTE.straw : PALETTE.bambooOld,
        Math.abs(alongX) > 0.5 ? length / stakes : 0.012,
        0.075,
        Math.abs(alongX) > 0.5 ? 0.012 : length / stakes,
        {
          x: fromX + alongX * ((bay + 0.5) / stakes) * length - alongZ * side * 0.022,
          y: floor + y,
          z: fromZ + alongZ * ((bay + 0.5) / stakes) * length + alongX * side * 0.022,
        },
      );
    }
  }
  prop.solidBox(Math.abs(dx) + 0.12, RAIL, Math.abs(dz) + 0.12, {
    x: (fromX + toX) / 2,
    y: floor,
    z: (fromZ + toZ) / 2,
  });
}
