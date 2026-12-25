import { MathUtils } from 'three';
import type { SpeakerId } from '../../../data/story';
import { STORY_CONFIG } from '../../../data/story';
import { moveTowardsAngle } from '../../../utils/moveTowardsAngle';
import type { Point3 } from '../../physics/CollisionWorld';
import { restingArms, type Arms } from '../Figure/dealPoses';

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

/** Where somebody of the village sleeps: where one stands to wake them. */
export interface VillagerBed extends VillagerPlacement {
  /**
   * How high above the floor they lie, their feet the way they face. Left out for whoever sleeps
   * behind a door, and is not to be seen.
   */
  readonly lies?: number;
}

/** How far a head turns to either side before the body has to follow. */
const HEAD_TURN = 1;
/** How fast a body turns to face somebody, in radians per second. */
const TURN_RATE = 2.6;
/** How far the body turns towards somebody: not all the way, the head does the rest. */
const BODY_SHARE = 0.75;
/** Without a word from whoever trades with them for so long, they put their hands down. */
const DEAL_TIME = 0.1;
/** They wave once the head can do what is left of the turn, with something to spare. */
const FACING = 0.9;

/**
 * Somebody of the village: they stand where they stand and turn to look at whoever comes near.
 * Where that is only changes while nobody looks. Simulation only; `VillagersView` shows them.
 */
export class Villager {
  readonly #home: VillagerPlacement;
  #placement: VillagerPlacement;
  /** What their arms do for somebody they trade with. */
  readonly arms = restingArms();
  /** One goes up to them, not to a counter. */
  readonly sells = false;
  #post: { readonly x: number; readonly z: number; readonly yaw: number };
  #dealing = 0;
  #facing: number;
  #previousFacing: number;
  #headYaw = 0;
  /** Counts up while they have somebody to look at, for a wave at the right moment. */
  #greeted = false;
  /** For how much longer they face whoever greeted them, and whether the wave is still to come. */
  #hailed = 0;
  #owesWave = false;
  /** Where they sleep now; null while they are up. */
  #bed: VillagerBed | null = null;

  constructor(placement: VillagerPlacement) {
    this.#home = placement;
    this.#placement = placement;
    this.#post = { x: placement.x, z: placement.z, yaw: placement.facing };
    this.#facing = placement.facing;
    this.#previousFacing = placement.facing;
  }

  /** Whether they stand where they can be found every day. */
  get isHome(): boolean {
    return this.#placement === this.#home;
  }

  get bed(): VillagerBed | null {
    return this.#bed;
  }

  get asleep(): boolean {
    return this.#bed !== null;
  }

  get placement(): VillagerPlacement {
    return this.#placement;
  }

  get post(): { readonly x: number; readonly z: number; readonly yaw: number } {
    return this.#post;
  }

  /** Good night: until they move somewhere else they lie there. */
  goToBed(bed: VillagerBed): void {
    this.moveTo(bed);
    this.#bed = bed;
  }

  /** From now on they stand somewhere else. */
  moveTo(placement: VillagerPlacement): void {
    this.#bed = null;
    this.#placement = placement;
    this.#post = { x: placement.x, z: placement.z, yaw: placement.facing };
    this.#facing = placement.facing;
    this.#previousFacing = placement.facing;
    this.#headYaw = 0;
    this.#greeted = false;
    this.#hailed = 0;
    this.#owesWave = false;
  }

  /** For this step: they turn to the player, and their arms do this. */
  deal(arms: Readonly<Arms>): void {
    this.#dealing = DEAL_TIME;
    Object.assign(this.arms, arms);
    this.#hailed = Math.max(this.#hailed, DEAL_TIME * 2);
    this.#owesWave = false;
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

  /** Somebody greets them: from a little farther than they look up by themselves. */
  hail(x: number, z: number): void {
    const { x: atX, z: atZ } = this.placement;
    if (Math.hypot(x - atX, z - atZ) > STORY_CONFIG.hailRange) return;
    this.#hailed = STORY_CONFIG.hailTime;
    this.#owesWave = true;
  }

  /**
   * One step. Returns true in the step in which they wave: when they have turned to somebody who
   * has just come near, or who greeted them.
   */
  update(dt: number, player: Point3): boolean {
    this.#previousFacing = this.#facing;
    if (this.#dealing <= 0) {
      this.arms.hold = MathUtils.damp(this.arms.hold, 0, 14, dt);
      this.arms.reach = MathUtils.damp(this.arms.reach, 0, 14, dt);
      this.arms.busy = 0;
    }
    this.#dealing = Math.max(this.#dealing - dt, 0);
    const { x, z, facing: home } = this.placement;
    const [dx, dz] = [player.x - x, player.z - z];
    const hailed = this.#hailed > 0;
    const near = hailed || Math.hypot(dx, dz) <= STORY_CONFIG.attentionRange;
    const towards = Math.atan2(-dx, -dz);
    // How far round they would have to look, from the way they stand when alone.
    const off = MathUtils.euclideanModulo(towards - home + Math.PI, Math.PI * 2) - Math.PI;
    // Whoever is greeted turns all the way.
    const body = near ? home + off * (hailed ? 1 : BODY_SHARE) : home;
    this.#facing = moveTowardsAngle(this.#facing, body, TURN_RATE * (hailed ? 2 : 1) * dt);
    const rest = near
      ? MathUtils.euclideanModulo(towards - this.#facing + Math.PI, Math.PI * 2) - Math.PI
      : 0;
    const head = MathUtils.clamp(rest, -HEAD_TURN, HEAD_TURN);
    this.#headYaw = MathUtils.damp(this.#headYaw, head, 8, dt);
    if (near && !this.#greeted) this.#owesWave = true;
    if (!near) this.#owesWave = false;
    this.#greeted = near;
    if (!this.#owesWave) this.#hailed = Math.max(this.#hailed - dt, 0);
    // Nobody waves with their back to whoever it is for.
    const waves = this.#owesWave && Math.abs(rest) < HEAD_TURN * FACING;
    if (waves) this.#owesWave = false;
    return waves;
  }
}

/** The collision of somebody who stands in the open: nobody walks through, or jumps onto, a person. */
export const VILLAGER_SOLID = { radius: 0.3, height: 2.4 } as const;
