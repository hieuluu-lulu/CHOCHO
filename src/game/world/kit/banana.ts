import { OctahedronGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { Leaves, type Stretch } from '../foliage/Leaves';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { bough } from './bough';
import { loft, shaded } from './loft';
import { tube } from './shapes';
import { seedAt } from './variation';

const LEAVES = 8;
const LEAF_LENGTH = 1.75;
const LEAF_WIDTH = 0.27;
/** Stations along a leaf. */
const STEPS = [0, 0.16, 0.38, 0.6, 0.82, 1] as const;
const STEM = 1.5;
/** Anything that blocks the way is at least this tall, so that nobody ends up standing on it. */
const MIN_BLOCKING_HEIGHT = 2.4;
/** One plant in so many carries fruit. */
const FRUITING = 0.45;

/**
 * Cây chuối: a stem of rolled sheaths under broad leaves that rise, arch over and are torn by the
 * wind; a dry one or two hang down along the stem, and some plants bear a bunch with its red bud.
 * About 3 m tall at scale 1.6. With `solid` its stem blocks the way; the soft leaves droop to head
 * height and are brushed through.
 */
export function addBananaPlant(
  world: WorldBuilder,
  { scale, solid = false, ...origin }: Offset & { scale: number; solid?: boolean },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, scale));
  world.place(origin, (prop) => {
    if (solid) prop.solidCylinder(0.14 * scale, MIN_BLOCKING_HEIGHT);
    const stem = loft(
      [
        { at: [0, 0, 0], wide: 0.14 * scale, up: 0.14 * scale },
        { at: [0, 0.3 * scale, 0], wide: 0.12 * scale, up: 0.12 * scale },
        { at: [0, 1.1 * scale, 0], wide: 0.095 * scale, up: 0.095 * scale },
        { at: [0, STEM * scale, 0], wide: 0.06 * scale, up: 0.06 * scale },
      ],
      { sides: 9, up: [0, 0, -1] },
    );
    // Sheath over sheath: brown and dry at the foot, fresh towards the crown.
    prop.shape(
      shaded(stem, ({ x, y, z }) => {
        const fresh = Math.min(y / (0.7 * scale), 1);
        const stripe = 0.88 + 0.16 * Math.sin(Math.atan2(z, x) * 4);
        return [stripe * (1.15 - fresh * 0.15), stripe * (0.72 + fresh * 0.3), stripe * 0.8];
      }),
      PALETTE.leafLight,
    );
    const turn = random() * Math.PI * 2;
    for (let index = 0; index < LEAVES; index += 1) {
      addLeaf(prop, scale, {
        angle: turn + index * 2.4 + (random() - 0.5) * 0.4,
        // The youngest stand almost upright, the oldest have sunk to the side.
        rise: 1.3 - (index / LEAVES) * 0.85 + random() * 0.15,
        droop: 0.95 + random() * 0.25,
        length: LEAF_LENGTH * (0.82 + random() * 0.3),
        light: 1.35 - (index / LEAVES) * 0.3,
        color: index % 3 === 1 ? PALETTE.leafLight : PALETTE.banana,
      });
    }
    for (let dry = 0; dry < 2; dry += 1) {
      addLeaf(prop, scale, {
        angle: turn + 1.1 + dry * 2.7,
        rise: 0.05,
        droop: 0.62,
        length: 1.15,
        light: 1,
        color: PALETTE.bark,
      });
    }
    if (random() < FRUITING) addBunch(prop, scale, turn + 0.6);
  });
}

interface LeafShape {
  readonly angle: number;
  readonly rise: number;
  readonly droop: number;
  readonly length: number;
  readonly light: number;
  readonly color: string;
}

function addLeaf(prop: PropBuilder, scale: number, leaf: LeafShape): void {
  const { angle, rise, droop, length, light, color } = leaf;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const stretches = STEPS.map((along): Stretch => {
    // What goes up does not go out: a leaf that rises steeply reaches less far.
    const out = (0.04 + length * along * (1 - rise * 0.32 * (1 - along))) * scale;
    const y = (STEM - 0.08 + length * (rise * along - droop * along * along)) * scale;
    return {
      at: [cos * out, y, sin * out],
      wide: LEAF_WIDTH * scale,
      sag: 0.1 * scale * Math.sin(Math.PI * Math.min(along + 0.1, 1)),
      tint: { shade: light * (0.86 + 0.3 * along), warm: along * 0.05 },
    };
  });
  prop.sheet(new Leaves().ribbon(CELLS.banana, stretches).build(), color);
}

/** A bunch on its bent stalk, hand above hand, with the bud below. */
function addBunch(prop: PropBuilder, scale: number, angle: number): void {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const spot = (out: number, y: number) =>
    [cos * out * scale, y * scale, sin * out * scale] as const;
  prop.sheet(
    bough(
      [spot(0.02, STEM - 0.05), spot(0.2, STEM + 0.05), spot(0.3, 1.2), spot(0.31, 0.86)],
      [0.03 * scale, 0.028 * scale, 0.024 * scale, 0.014 * scale],
      { sides: 4, cell: CELLS.cane },
    ),
    PALETTE.leafLight,
  );
  for (let hand = 0; hand < 4; hand += 1) {
    const [x, y, z] = spot(0.3, 1.32 - hand * 0.1);
    for (let finger = 0; finger < 6; finger += 1) {
      const turn = (finger / 6) * Math.PI * 2 + hand * 0.5;
      const [outX, outZ] = [Math.cos(turn), Math.sin(turn)];
      const reach = (0.1 - hand * 0.012) * scale;
      const fruit = tube(
        [x + outX * 0.02 * scale, y, z + outZ * 0.02 * scale],
        [x + outX * reach, y + 0.07 * scale, z + outZ * reach],
        0.022 * scale,
        4,
        0.012 * scale,
      );
      prop.shape(fruit, hand < 2 ? PALETTE.leafLight : PALETTE.banana);
    }
  }
  const [x, y, z] = spot(0.31, 0.8);
  const bud = new OctahedronGeometry(0.055 * scale, 1).scale(1, 1.8, 1);
  prop.shape(bud, PALETTE.budPurple, { x, y, z });
}
