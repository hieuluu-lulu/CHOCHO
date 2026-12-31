import { PALETTE } from '../../../data/palette';
import { FRIEND_LOTS } from '../countryside/friendsLaneLayout';
import { addBambooBed } from '../kit/bambooBed';
import { addBananaPlant } from '../kit/banana';
import { VERANDA_FLOOR } from '../kit/countryHouseFrame';
import { addBasketStack } from '../kit/basketWork';
import { addBrickStack } from '../kit/brickYard';
import { addClayJar } from '../kit/farmyard';
import { addHammock } from '../kit/homeRoom';
import { COUNTRY_GATE_PILLAR } from '../kit/countryGate';
import { addBonsai } from '../kit/pagodaYard';
import { addArecaPalm } from '../kit/palms';
import { addPottedPlant, addStoneBench } from '../kit/props';
import { tube } from '../kit/shapes';
import type { WorldBuilder } from '../WorldBuilder';
import type { CompoundOptions, FenceKind, HouseLooks } from './compounds';
import { WEATHERED } from './compoundPlan';
import { HOME } from './homePlan';
import { FACING, HEDGE } from './layout';

const { wallMint, sunlitCream, wallPink, wallWhite, wallBlue, limewash } = PALETTE;

/**
 * What stands in such a yard, beside what they all have. The vegetable beds are to the right of the
 * way in and the basket of the puppies to the left of the door, so each thing has its corner. All
 * of it keeps while a house stands empty: nobody has left the washing or the harvest out to dry.
 */
type Thing =
  | 'palms'
  | 'palm'
  | 'banana'
  | 'bonsai'
  | 'bench'
  | 'baskets'
  | 'bricks'
  | 'flowers'
  | 'hammock'
  | 'bed'
  | 'jars';

interface Household {
  readonly house: Omit<HouseLooks, 'width' | 'depth' | 'rear' | 'gable' | 'back'>;
  readonly fence: FenceKind;
  readonly gate: 'tile' | 'bamboo';
  readonly things: readonly Thing[];
}

/** As seen from the lane: the corners to the left and to the right of the way in. */
const CORNER = FRIEND_LOTS.width / 2 - 0.72;
/** Along the fence to the right, clear of the way from the gate to the door. */
const SIDE = { x: 3.62, z: 2.45 } as const;
const PORCH = { ...HOME.hammock, y: VERANDA_FLOOR };

const GATE = { offset: 1.6, width: 2 } as const;
/** Two poles of bamboo with a double bar across: over a low gate the board needs one to hang from. */
const ARCH = { post: 0.055, bar: 0.035, height: 2.62, bars: [2.5, 2.36] } as const;

function addArch(world: WorldBuilder): void {
  const reach = (GATE.width + COUNTRY_GATE_PILLAR) / 2;
  world.place({ x: GATE.offset, z: HEDGE / 2 }, (prop) => {
    for (const side of [-1, 1]) {
      const x = side * reach;
      prop.solidCylinder(ARCH.post, ARCH.height, { x });
      prop.shape(tube([x, 0, 0], [x, ARCH.height, 0], ARCH.post, 7), PALETTE.bamboo);
    }
    for (const y of ARCH.bars) {
      const past = reach + 0.16;
      prop.shape(tube([-past, y, 0], [past, y, 0], ARCH.bar, 6), PALETTE.bamboo);
    }
  });
}

function furnish(world: WorldBuilder, things: readonly Thing[], seed: number): void {
  addClayJar(world, HOME.jar);
  for (const thing of things)
    switch (thing) {
      case 'palms':
        addArecaPalm(world, { x: -CORNER, z: 1.15, yaw: seed, height: 6.9 });
        addArecaPalm(world, { x: CORNER, z: 1.05, yaw: seed + 2, height: 6.1 });
        break;
      case 'palm':
        addArecaPalm(world, { x: CORNER, z: 1.1, yaw: seed, height: 7.3 });
        break;
      case 'banana':
        addBananaPlant(world, { x: CORNER, z: 1.35, yaw: seed, scale: 1.2, solid: true });
        break;
      case 'bonsai':
        addBonsai(world, { ...SIDE, yaw: FACING.west });
        break;
      case 'bench':
        addStoneBench(world, { ...SIDE, yaw: -FACING.west });
        break;
      case 'baskets':
        addBasketStack(world, { ...SIDE, count: 4, radius: 0.34 });
        break;
      case 'bricks':
        // Left over from the building of it.
        addBrickStack(world, { ...SIDE, yaw: FACING.west, length: 1.1 });
        break;
      case 'flowers':
        for (const [side, kind] of [
          [1, 'bush'],
          [-1, 'spiky'],
        ] as const)
          addPottedPlant(world, { x: side * 1.32, y: VERANDA_FLOOR, z: 5.02, kind });
        break;
      case 'hammock':
        addHammock(world, PORCH);
        break;
      case 'bed':
        addBambooBed(world, { ...PORCH, x: PORCH.x + 0.2 });
        break;
      case 'jars':
        addClayJar(world, { x: -CORNER, z: 1.15, lid: false });
        break;
    }
}

const HOUSEHOLDS: readonly Household[] = [
  {
    house: { model: 'gian', wall: sunlitCream, roof: WEATHERED, paint: 'green' },
    ...{ fence: 'hedge', gate: 'tile' },
    things: ['palms', 'bench', 'hammock'],
  },
  {
    house: { model: 'bang', wall: wallMint, paint: 'blue' },
    ...{ fence: 'brick', gate: 'tile' },
    things: ['banana', 'jars', 'flowers'],
  },
  {
    house: { model: 'chu-l', side: -1, wall: wallPink, paint: 'red' },
    ...{ fence: 'bamboo', gate: 'bamboo' },
    things: ['palm', 'bricks', 'bed'],
  },
  {
    house: { model: 'ruong', wall: wallWhite },
    ...{ fence: 'hedge', gate: 'tile' },
    things: ['palms', 'bonsai', 'flowers'],
  },
  {
    house: { model: 'gian', wall: wallBlue, paint: 'brown' },
    ...{ fence: 'bamboo', gate: 'bamboo' },
    things: ['banana', 'baskets', 'bed'],
  },
  {
    house: { model: 'bang', wall: sunlitCream, paint: 'green' },
    ...{ fence: 'brick', gate: 'tile' },
    things: ['palm', 'jars', 'flowers'],
  },
  {
    house: { model: 'chu-l', side: -1, wall: limewash, roof: WEATHERED, paint: 'blue' },
    ...{ fence: 'hedge', gate: 'tile' },
    things: ['banana', 'bench', 'hammock'],
  },
];

/**
 * The houses of the friends, from the cross lane on. No two that stand side by side look the same;
 * where everything is in the yard and behind the door is the same in all of them as in the one by
 * the gate: see `HOME`.
 */
export const FRIEND_COMPOUNDS: readonly CompoundOptions[] = HOUSEHOLDS.map(
  ({ house, fence, gate, things }, index) => {
    const { front, south, width } = FRIEND_LOTS;
    return {
      x: front,
      z: south - (index + 0.5) * width,
      yaw: FACING.west,
      width,
      fence,
      gate: { ...GATE, style: gate },
      house: {
        ...{ ...house, washing: false },
        width: HOME.house.width,
        depth: HOME.house.depth,
        rear: [HOME.windows.parents],
        back: HOME.back.door.x,
        gable: HOME.windows.bedroom,
        yard: 4,
        open: {
          id: `friend-${String(index + 1)}`,
          // All of them are furnished alike, so one room is baked for all: see `friendsRooms.ts`.
          furnish: null,
        },
      },
      brick: [-0.7, width / 2 - HEDGE],
      furnish(world) {
        if (gate === 'bamboo') addArch(world);
        furnish(world, things, index * 1.3);
      },
    };
  },
);
