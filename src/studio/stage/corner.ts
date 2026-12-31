import { PALETTE } from '../../data/palette';
import type { Bounds } from '../../game/physics/CollisionWorld';
import { addChickenCoop } from '../../game/world/kit/backyard/chickenCoop';
import { addPigsty } from '../../game/world/kit/backyard/pigsty';
import { addClayJar, BRAN_JAR } from '../../game/world/kit/farmyard';
import { HOME } from '../../game/world/neighborhood/homePlan';
import { FACING } from '../../game/world/neighborhood/layout';
import type { Offset, WorldBuilder } from '../../game/world/WorldBuilder';

interface Point {
  readonly x: number;
  readonly z: number;
}

const { back } = HOME;
const middleOf = ({ minX, maxX, minZ, maxZ }: Bounds): Point => ({
  x: (minX + maxX) / 2,
  z: (minZ + maxZ) / 2,
});
const [STY, COOP] = [middleOf(back.solid[0]), middleOf(back.solid[1])];

/**
 * A corner of a back yard, moved to the stage: whoever stands at one spot of it is in the middle and
 * looks to the front, and everything else is as far from them as it is behind the houses.
 */
export class Corner {
  readonly #stand: Point;
  readonly #yaw: number;

  constructor(stand: Point, to: Point) {
    this.#stand = stand;
    this.#yaw = Math.atan2(stand.x - to.x, stand.z - to.z);
  }

  /** Where something of the yard is on the stage, and how it is turned there. */
  at({ x, z }: Point, yaw = 0): Required<Pick<Offset, 'x' | 'z' | 'yaw'>> {
    const [dx, dz] = [x - this.#stand.x, z - this.#stand.z];
    const [sin, cos] = [Math.sin(this.#yaw), Math.cos(this.#yaw)];
    return { x: dx * cos - dz * sin, z: dx * sin + dz * cos, yaw: yaw - this.#yaw };
  }
}

/** Before the trough, before the gap in the wall, before the nest, and by the jar with the bran. */
export const AT_TROUGH = new Corner(back.sty.stand, back.sty.trough);
export const AT_GAP = new Corner({ x: back.sty.gap.x - 0.62, z: back.sty.gap.z }, back.sty.gap);
export const AT_NEST = new Corner(back.coop.stand, back.coop.nest);
export const AT_JAR = new Corner(back.bran, back.jar);

export const raiseSty =
  (corner: Corner) =>
  (world: WorldBuilder): void => {
    addPigsty(world, corner.at(STY, FACING.west));
  };
export const raiseCoop =
  (corner: Corner) =>
  (world: WorldBuilder): void => {
    addChickenCoop(world, corner.at(COOP, FACING.east));
  };
export const raiseJar =
  (corner: Corner) =>
  (world: WorldBuilder): void => {
    const jar = { lid: false, tall: BRAN_JAR.tall, heap: PALETTE.strawShade };
    addClayJar(world, { ...corner.at(back.jar), ...jar });
  };
/** How high the straw lies in which the eggs are. */
export const NEST_HEIGHT = back.coop.nest.y;
