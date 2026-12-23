import { MathUtils } from 'three';
import type { SpeakerId } from '../../../data/story';
import { STORY_CONFIG } from '../../../data/story';
import { moveTowardsAngle } from '../../../utils/moveTowardsAngle';
import type { Point3 } from '../../physics/CollisionWorld';

/** Where somebody of the village stands. */
export interface VillagerPlacement {
  readonly id: SpeakerId;
  readonly x: number;
  /** Height of what they stand on; the ground if left out. */
  readonly y?: number;
  readonly z: number;
  /** The way they face while nobody is near, around Y; 0 looks along negative Z. */
  readonly facing: number;
  /**
   * Whether they stand in the open and are in the way. Somebody behind a counter is not: the
   * counter is.
   */
  readonly solid: boolean;
  /**
   * Where their speech bubble shows while they have something new to say; over their head if
   * left out. For somebody under a roof that the bubble would vanish into.
   */
  readonly sign?: Point3;
}

/** How far a head turns to either side before the body has to follow. */
const HEAD_TURN = 1;
/** How fast a body turns to face somebody, in radians per second. */
const TURN_RATE = 2.6;
/** How far the body turns towards somebody: not all the way, the head does the rest. */
const BODY_SHARE = 0.75;

/**
 * Somebody of the village: they stand where they stand and turn to look at whoever comes near.
 * Simulation only; `VillagersView` shows them.
 */
export class Villager {
  readonly placement: VillagerPlacement;
  #facing: number;
  #previousFacing: number;
  #headYaw = 0;
  /** Counts up while they have somebody to look at, for a wave at the right moment. */
  #greeted = false;

  constructor(placement: VillagerPlacement) {
    this.placement = placement;
    this.#facing = placement.facing;
    this.#previousFacing = placement.facing;
  }

  get facing(): number {
    return this.#facing;
  }

  /** Turn of the head against the body, to the left for positive. */
  get headYaw(): number {
    return this.#headYaw;
  }

  facingAt(alpha: number): number {
    return MathUtils.lerp(this.#previousFacing, this.#facing, alpha);
  }

  /** One step. Returns true in the step in which they first notice whoever has come near. */
  update(dt: number, player: Point3): boolean {
    this.#previousFacing = this.#facing;
    const { x, z, facing: home } = this.placement;
    const [dx, dz] = [player.x - x, player.z - z];
    const near = Math.hypot(dx, dz) <= STORY_CONFIG.attentionRange;
    const towards = Math.atan2(-dx, -dz);
    // How far round they would have to look, from the way they stand when alone.
    const off = MathUtils.euclideanModulo(towards - home + Math.PI, Math.PI * 2) - Math.PI;
    const body = near ? home + off * BODY_SHARE : home;
    this.#facing = moveTowardsAngle(this.#facing, body, TURN_RATE * dt);
    const rest = near
      ? MathUtils.euclideanModulo(towards - this.#facing + Math.PI, Math.PI * 2) - Math.PI
      : 0;
    const head = MathUtils.clamp(rest, -HEAD_TURN, HEAD_TURN);
    this.#headYaw = MathUtils.damp(this.#headYaw, head, 8, dt);
    const noticed = near && !this.#greeted;
    this.#greeted = near;
    return noticed;
  }
}

/** The collision of somebody who stands in the open: nobody walks through, or jumps onto, a person. */
export const VILLAGER_SOLID = { radius: 0.3, height: 2.4 } as const;
