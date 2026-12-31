import { Vector3 } from 'three';
import type { Sitting } from '../../shared/boardGame';
import { LOAN_NONE, LOAN_RIDDEN } from '../../shared/loans';
import { BICYCLE_LEFT, isRiding, type Motion } from '../../shared/motion';
import { cageFrom, type Cage } from '../data/livestock';
import type { ToldPig } from '../game/entities/Livestock/LoosePig';
import { DEFAULT_OUTFIT, OUTFITS, type OutfitId } from '../data/outfits';
import type { Spot } from '../game/navigation/Spot';
import type { FerryGuest } from '../game/pastimes/Ferry';
import type { RiverGuest } from './RiverStage';
import type { Rider } from '../game/systems/Loans';
import type { Rack } from '../game/systems/PillionSystem';
import type { Friend } from '../net/Company';
import { createMoment } from '../net/Moment';

/** Farther than this in one step they did not ride: they are somewhere else now. */
const LEAP = 4;
/** How quickly the speed of a bicycle is made out from where it has been, per second. */
const STEADY = 10;

/** Somebody else, as this window's own play has to do with them in the present step. */
export class Companion implements Rack, FerryGuest, RiverGuest, Rider {
  readonly friend: Friend;
  /** Everything that their window tells, for the time of this step. */
  readonly moment = createMoment();
  /** Where they stand, and where the bicycle is that they ride, or else their own. */
  readonly feet = new Vector3();
  readonly position = new Vector3();
  /** Their own, wherever it is, and one that they have borrowed. */
  readonly ownAt = new Vector3();
  readonly loanAt = new Vector3();
  facing = 0;
  speed = 0;
  ridden = false;
  free = true;
  /** How fast their feet carry them, in meters per second. */
  pace = 0;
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

  /** Whether they play right now, and can be heard of. */
  get present(): boolean {
    return this.known && !this.friend.away && !this.friend.track.silent;
  }

  /** Whose bicycle they have borrowed, and how that stands; see `shared/loans`. */
  get loan(): number {
    return this.known ? this.moment.motion.loan : LOAN_NONE;
  }

  get loanState(): number {
    return this.moment.motion.loanState;
  }

  get loanFacing(): number {
    return this.moment.motion.loanFacing;
  }

  /** Whether their own stands somewhere, and not in a boat with them. */
  get parked(): boolean {
    const { bicycle, afloat, lift } = this.moment.motion;
    return bicycle === BICYCLE_LEFT && afloat === 0 && lift === 0;
  }

  get ownFacing(): number {
    return this.moment.motion.bicycleFacing;
  }

  /** To whom they have lent it: that place in the room, and one more; 0: to nobody. */
  get lent(): number {
    return this.moment.motion.lent;
  }

  /** Whether they sit in a ditch, how wet and muddy that has made them, and whom they pull out. */
  get sunk(): boolean {
    return this.moment.motion.sunk === 1;
  }

  /** Whether their bicycle lies on its side. */
  get spilled(): boolean {
    return Math.abs(this.moment.motion.fallen) > 0.02;
  }

  get soak(): number {
    return this.moment.motion.soak;
  }

  get pulls(): number | null {
    const { pulls } = this.moment.motion;
    return pulls === 0 ? null : pulls - 1;
  }

  /** Whether their own feet are on the ground. */
  get afoot(): boolean {
    return this.moment.motion.grounded === 1 && !this.ridden && this.behind === null;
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

  /** Whether they sit somewhere, or do something else for which one stays in one place. */
  get settled(): boolean {
    return this.moment.motion.settled === 1;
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

  /** And the animals behind their house, as one number; see `yardCode`. */
  get yard(): number {
    return this.moment.motion.yard;
  }

  /** A pig of theirs that is out of its sty. */
  get pig(): Readonly<ToldPig> {
    const { pig, pigX, pigY, pigZ, pigFacing, pigDoing } = this.moment.motion;
    return { pig, x: pigX, y: pigY, z: pigZ, facing: pigFacing, doing: pigDoing };
  }

  /** Who sits in the cage that they carry; null without one. */
  get cage(): Cage | null {
    return cageFrom(this.moment.motion.cage);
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

  /** Where they are by the last that was heard of them, which is not shown yet. */
  get latest(): Readonly<Motion> | null {
    return this.friend.track.latest;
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
    const stepped = Math.hypot(motion.x - this.feet.x, motion.z - this.feet.z);
    const pace = before && stepped < LEAP ? stepped / dt : 0;
    this.pace += (pace - this.pace) * Math.min(STEADY * dt, 1);
    this.feet.set(motion.x, motion.y, motion.z);
    this.ownAt.set(motion.bicycleX, motion.bicycleY, motion.bicycleZ);
    this.loanAt.set(motion.loanX, motion.loanY, motion.loanZ);
    const borrowed = motion.loan !== LOAN_NONE && motion.loanState === LOAN_RIDDEN;
    const at = borrowed ? this.loanAt : this.ownAt;
    const moved = Math.hypot(at.x - position.x, at.z - position.z);
    const speed = before && moved < LEAP ? moved / dt : 0;
    this.speed += (speed - this.speed) * Math.min(STEADY * dt, 1);
    position.copy(at);
    this.facing = borrowed ? motion.loanFacing : motion.bicycleFacing;
    // Nobody hops on behind somebody who has just gone quiet.
    this.ridden = isRiding(motion) && !this.friend.away;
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
