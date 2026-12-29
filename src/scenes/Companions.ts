import { Vector3 } from 'three';
import type { Sitting } from '../../shared/boardGame';
import { BICYCLE_RIDDEN } from '../../shared/motion';
import { DEFAULT_OUTFIT, OUTFITS, type OutfitId } from '../data/outfits';
import type { Spot } from '../game/navigation/Spot';
import type { FerryGuest } from '../game/pastimes/Ferry';
import type { RiverGuest } from './RiverStage';
import type { Rack } from '../game/systems/PillionSystem';
import type { Friend } from '../net/Company';
import { createMoment } from '../net/Moment';

/** Farther than this in one step they did not ride: they are somewhere else now. */
const LEAP = 4;
/** How quickly the speed of a bicycle is made out from where it has been, per second. */
const STEADY = 10;

/** Somebody else, as this window's own play has to do with them in the present step. */
export class Companion implements Rack, FerryGuest, RiverGuest {
  readonly friend: Friend;
  /** Everything that their window tells, for the time of this step. */
  readonly moment = createMoment();
  /** Where they stand, and where their bicycle does. */
  readonly feet = new Vector3();
  readonly position = new Vector3();
  facing = 0;
  speed = 0;
  ridden = false;
  free = true;
  /** Whether anything is known of them yet. */
  known = false;

  constructor(friend: Friend) {
    this.friend = friend;
  }

  get seat(): number {
    return this.friend.seat;
  }

  get name(): string {
    return this.friend.name;
  }

  /** On whose rack they sit: that place in the room; null on nobody's. */
  get behind(): number | null {
    const { aboard } = this.moment.motion;
    return aboard === 0 ? null : aboard - 1;
  }

  /** Whether a dog has them by the shorts. */
  get held(): boolean {
    return this.moment.motion.held === 1;
  }

  /** Whether they are on the ferry, and from which side of the river they call for it. */
  get afloat(): boolean {
    return this.moment.motion.afloat === 1;
  }

  get calls(): number {
    return this.moment.motion.calls;
  }

  /** In which boat of the river they sit, and how often they have rowed along. */
  get lift(): number | null {
    const { lift } = this.moment.motion;
    return lift === 0 ? null : lift - 1;
  }

  get strokes(): number {
    return this.moment.motion.strokes;
  }

  /** Whether they lie in bed. */
  get asleep(): boolean {
    return this.moment.motion.asleep === 1;
  }

  /** How they have furnished their home, as one number. */
  get home(): number {
    return this.moment.motion.home;
  }

  /** And how the beds in their yard look. */
  get garden(): number {
    return this.moment.motion.garden;
  }

  /** And their patches in the fields. */
  get farm(): number {
    return this.moment.motion.farm;
  }

  /** Their puppy, as one number, and where it is. */
  get puppy(): number {
    return this.moment.motion.puppy;
  }

  get puppySpot(): Spot {
    const { puppyX, puppyZ } = this.moment.motion;
    return { x: puppyX, z: puppyZ };
  }

  /** What they call it, where that is no name on the list. */
  get puppyName(): string {
    return this.friend.puppy;
  }

  /** As whom they go in a game of trốn tìm; 0 as themselves. And the way they face. */
  get guise(): number {
    return this.moment.motion.guise;
  }

  get yaw(): number {
    return this.moment.motion.facing;
  }

  /** The game of ô ăn quan that they sit at. */
  get sitting(): Sitting | null {
    return this.moment.board;
  }

  /** What they have on, and how many sandals. */
  get outfit(): OutfitId {
    return OUTFITS[this.moment.motion.outfit]?.id ?? DEFAULT_OUTFIT;
  }

  get sandals(): number {
    return this.moment.motion.sandals;
  }

  /** Works out how things are with them `ahead` seconds after what was drawn last. */
  sample(dt: number, ahead: number): void {
    const { track } = this.friend;
    const { moment, position } = this;
    const before = this.known;
    this.known = track.known;
    this.ridden = false;
    if (!this.known) return;
    track.peek(ahead, moment);
    const { motion } = moment;
    this.feet.set(motion.x, motion.y, motion.z);
    const moved = Math.hypot(motion.bicycleX - position.x, motion.bicycleZ - position.z);
    const speed = before && moved < LEAP ? moved / dt : 0;
    this.speed += (speed - this.speed) * Math.min(STEADY * dt, 1);
    position.set(motion.bicycleX, motion.bicycleY, motion.bicycleZ);
    this.facing = motion.bicycleFacing;
    // Nobody hops on behind somebody who has just gone quiet.
    this.ridden = motion.bicycle === BICYCLE_RIDDEN && !this.friend.away;
  }
}

/**
 * Everybody else in the room, step by step: where the dogs, the bicycles and the player of this
 * window meet them. What is seen of them is drawn from the same reports, between the steps.
 */
export class Companions {
  #all: Companion[] = [];

  get all(): readonly Companion[] {
    return this.#all;
  }

  /**
   * One step: `ahead` is by how much it is later than what was drawn last. `seat` is the place
   * of the player here, and `behind` that of whoever they sit behind.
   */
  step(
    dt: number,
    ahead: number,
    friends: readonly Friend[],
    seat: number | null,
    behind: number | null,
  ): void {
    if (
      friends.length !== this.#all.length ||
      !this.#all.every(({ friend }) => friends.includes(friend))
    )
      this.#all = friends.map(
        (friend) => this.#all.find((one) => one.friend === friend) ?? new Companion(friend),
      );
    for (const one of this.#all) one.sample(dt, ahead);
    for (const rack of this.#all) {
      // Of two who hop on at the same moment, the one with the lower place in the room stays.
      const rival = this.#all.find((one) => one.known && one.behind === rack.seat);
      rack.free = !rival || (behind === rack.seat && seat !== null && seat < rival.seat);
    }
  }

  at(seat: number): Companion | null {
    return this.#all.find((one) => one.known && one.seat === seat) ?? null;
  }
}
