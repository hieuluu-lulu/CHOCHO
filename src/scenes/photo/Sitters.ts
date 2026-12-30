import { Vector3 } from 'three';
import type { CameraPose } from '../../../shared/photo';
import type { ExpressionId } from '../../data/expressions';
import { PHOTO_CONFIG as CONFIG, PHOTO_POSES } from '../../data/photo';
import type { Visitor } from '../../game/entities/Fauna/AnimalBody';
import type { Folk } from '../../game/entities/Folk/Folk';
import type { PlayerAnimator } from '../../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../../game/entities/Player/PlayerController';
import type { Villager } from '../../game/entities/Villager/Villager';
import type { Spot } from '../../game/navigation/Spot';
import type { CollisionWorld, Point3 } from '../../game/physics/CollisionWorld';
import { isFramed } from '../../game/photo/frame';
import type { Passerby } from '../../game/systems/Passerby';
import { moveTowardsAngle } from '../../utils/moveTowardsAngle';

/** The puppy of the player, as far as a picture is concerned. */
export interface Pet {
  /** Where it is, if it is about; else null. */
  spot(): Point3 | null;
  /** Has it sit down there and look at something, for so long. */
  sit(spot: Spot, look: Spot, seconds: number): void;
}

export interface SitterSources {
  readonly world: CollisionWorld;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly folk: readonly Folk[];
  readonly villagers: readonly Villager[];
  /** Asks people to get out of the way that somebody looks. */
  readonly clear: (people: Iterable<Passerby>, way: Visitor) => void;
  /** Everybody on their feet, the folk of the fields and streets apart. */
  readonly others: () => readonly Passerby[];
  /** The other players. */
  readonly friends: () => readonly { readonly feet: Point3 }[];
  readonly dogs: {
    lookAt(spot: { readonly x: number; readonly z: number; readonly reach: number } | null): void;
  };
  /** Null where there are no puppies. */
  readonly pet: Pet | null;
  /** Whether the player has nothing else to do than to smile. */
  readonly free: () => boolean;
}

/** Heads are at these heights over the feet: of a child, and of everybody else. */
export const HEAD = { child: 1.02, grown: 1.32 } as const;
const CHEST = 0.62;
/** Whoever is a little beside the picture smiles as well: who knows how much of them is on it. */
const BESIDE = 1.35;
/** People are asked again so often while it counts: somebody may only just have come. */
const ASKING = 0.6;
/** And those in the way more often than that: some come along the road just then. */
const CLEARING = 0.15;
/** Whoever stands still turns to the lens so fast, in radians per second. */
const TURN_RATE = 5.5;
const STILL = 0.25;
/** With no more than this left of the countdown nobody begins to pose. */
const POSING_ENDS = 0.3;
/** After the flash they hold it for so long before they burst out laughing. */
const HOLD = 0.4;
/** The puppy sits at the player's side, a little nearer to the lens. */
const PET = { aside: 0.55, ahead: 0.3 } as const;
/** With a friend as close as this on that side, whose own puppy sits there, it takes the other. */
const PAIR = 2;
/** Of whoever stands behind somebody nothing is seen with their heads as close as this. */
const FACE = 0.3;
/** So far a dog looks round for what is going on there. */
const CURIOUS = 10;
/** Whoever is not farther to the side of the middle than this, and nearer than that, is in the way. */
const WAY = 1.3;
const SUBJECT = 1.8;
/** So much farther out they stop, which takes no more than a shift from foot to foot. */
const SOON = 0.9;
const WAITS = 0.02;
/** Somebody is so deep. */
const BODY = 0.45;
/** Nothing thicker than this is overlooked between a face and the lens. */
const THIN = 0.05;

/**
 * Everybody who is before a camera while it counts down: people leave their work and look at the
 * lens, dogs prick up their ears, the puppy sits down beside the player, and whoever plays and
 * does nothing by themselves strikes a pose. And once it is taken, they laugh.
 */
export class Sitters {
  readonly #sources: SitterSources;
  readonly #lens = { x: 0, z: 0, reach: CURIOUS };
  readonly #from = new Vector3();
  readonly #way = new Vector3();
  #untilAsked = 0;
  #untilCleared = 0;
  /** Whoever is in the way just now, and those who have stepped out of it until it is taken. */
  readonly #asked: Passerby[] = [];
  readonly #cleared: Passerby[] = [];
  /** Those on the picture when they were counted last: where on it their head is, and how far. */
  readonly #heads: { aside: number; up: number; depth: number }[] = [];
  /** Which of the poses comes next. */
  #next = 0;
  /** Whether the pose of the player is one that they were given. */
  #given = false;
  /** Seconds since the last flash that they were before. */
  #since = Infinity;
  #mood: ExpressionId | null = null;
  #looking = false;

  constructor(sources: SitterSources) {
    this.#sources = sources;
  }

  /** What is to be read in the player's face for it; null for nothing. */
  get mood(): ExpressionId | null {
    return this.#mood;
  }

  /** What the player looks at; null for nothing. The same object every time. */
  get lens(): Spot | null {
    return this.#looking ? this.#lens : null;
  }

  /** Whether somebody whose head is there would be on the picture, with nothing before them. */
  isOn(pose: CameraPose, feet: Point3, head: number, margin = 1): boolean {
    const { x, y, z } = feet;
    if (!isFramed(pose, { x, y: y + head, z }, margin)) return false;
    if (margin === 1 && !isFramed(pose, { x, y: y + CHEST, z }, 1.2)) return false;
    this.#from.set(pose.x, pose.y + CONFIG.lens, pose.z);
    this.#way.set(x, y + head, z).sub(this.#from);
    const length = this.#way.length();
    this.#way.divideScalar(length);
    return this.#sources.world.castSphere(this.#from, this.#way, length, THIN) >= length - 0.25;
  }

  /** How many faces of the village would be seen on it, and of `players`, whose feet are there. */
  count(pose: CameraPose, players: readonly Point3[] = []): number {
    const { folk, villagers } = this.#sources;
    const heads = this.#heads;
    heads.length = 0;
    for (const feet of players) this.#note(pose, feet, HEAD.child);
    for (const { home, x, y, z, placement } of folk)
      if (!home) this.#note(pose, { x, y, z }, placement.child ? HEAD.child : HEAD.grown);
    for (const { behindDoor, placement } of villagers) {
      const { x, y = 0, z } = placement;
      if (!behindDoor) this.#note(pose, { x, y, z }, HEAD.grown);
    }
    heads.sort((one, two) => one.depth - two.depth);
    let count = 0;
    heads.forEach((head, index) => {
      const hides = ({ aside, up, depth }: typeof head, place: number): boolean =>
        place < index && Math.hypot(head.aside - aside, head.up - up) * depth < FACE;
      if (!heads.some(hides)) count += 1;
    });
    return count;
  }

  #note(pose: CameraPose, feet: Point3, head: number): void {
    if (!this.isOn(pose, feet, head)) return;
    const [dx, dz] = [feet.x - pose.x, feet.z - pose.z];
    const depth = -dx * Math.sin(pose.yaw) - dz * Math.cos(pose.yaw);
    const up = feet.y + head - pose.y - CONFIG.lens;
    this.#heads.push({ aside: this.#asideOf(pose, feet) / depth, up: up / depth, depth });
  }

  /** Whether the puppy is on it. */
  hasPet(pose: CameraPose): boolean {
    const spot = this.#sources.pet?.spot() ?? null;
    return spot !== null && isFramed(pose, { x: spot.x, y: spot.y + 0.2, z: spot.z });
  }

  /**
   * One step before a camera; null while there is none about. `left` is how long it still takes,
   * null while nobody counts; `amused` whether it has just gone off. `own`: it is the player's
   * own, and they have come to be photographed.
   */
  step(
    dt: number,
    pose: CameraPose | null,
    left: number | null,
    amused: boolean,
    own: boolean,
  ): void {
    const { dogs, player } = this.#sources;
    this.#since += dt;
    const on = pose !== null && this.#isBefore(pose);
    const goes = pose !== null && (left !== null || amused);
    this.#looking = on && (own || goes);
    if (pose) [this.#lens.x, this.#lens.z] = [pose.x, pose.z];
    dogs.lookAt(goes ? this.#lens : null);
    this.#mood = null;
    if (pose && left !== null) this.#ask(dt, pose, left);
    else this.#untilAsked = 0;
    // Nobody walks through the picture just before it is taken.
    if (goes) for (const { aside } of this.#cleared) aside.keep();
    else this.#cleared.length = 0;
    if (!on || !this.#sources.free()) {
      this.#given = false;
      return;
    }
    if (goes) this.#mood = amused ? 'laughing' : 'beaming';
    const still = player.grounded && player.horizontalSpeed < STILL;
    if (still && (own || goes)) {
      const { x, z } = player.position;
      const towards = Math.atan2(x - pose.x, z - pose.z);
      player.face(moveTowardsAngle(player.facing, towards, TURN_RATE * dt));
    }
    this.#strike(left, still);
  }

  /** It went off: those who were before it have a laugh. */
  flash(): void {
    const { folk, villagers } = this.#sources;
    this.#since = 0;
    for (const person of folk) person.rejoice(CONFIG.laugh);
    for (const villager of villagers) villager.rejoice(CONFIG.laugh);
  }

  /** Whether the player is before it, or nearly. */
  #isBefore(pose: CameraPose): boolean {
    const { x, y, z } = this.#sources.player.position;
    return isFramed(pose, { x, y: y + HEAD.child, z }, BESIDE);
  }

  /** Two fingers up, for whoever has not thought of anything; and then a laugh. */
  #strike(left: number | null, still: boolean): void {
    const { animator } = this.#sources;
    const next = PHOTO_POSES[this.#next % PHOTO_POSES.length];
    if (next && left !== null && still && left < next.lead && left > POSING_ENDS) {
      if (animator.emoting || animator.waving) return;
      animator.startEmote(next.pose);
      this.#next += 1;
      this.#given = true;
      return;
    }
    if (!this.#given || left !== null || this.#since < HOLD) return;
    this.#given = false;
    if (still && this.#since < CONFIG.laugh) animator.startEmote('laugh');
  }

  /** Everybody about looks over, and the puppy sits down. */
  #ask(dt: number, pose: CameraPose, left: number): void {
    const first = this.#untilAsked === 0;
    this.#untilAsked -= dt;
    this.#untilCleared -= dt;
    if (first || this.#untilCleared <= 0) {
      this.#untilCleared = CLEARING;
      this.#makeRoom(pose);
    }
    if (!first && this.#untilAsked > 0) return;
    this.#untilAsked = ASKING;
    const { folk, villagers } = this.#sources;
    const seconds = left + CONFIG.laugh;
    for (const person of folk) {
      const { x, y, z } = person;
      if (isFramed(pose, { x, y: y + HEAD.child, z }, BESIDE)) person.smile(pose, seconds);
    }
    for (const villager of villagers) {
      const { x, y = 0, z } = villager.placement;
      if (isFramed(pose, { x, y: y + HEAD.grown, z }, BESIDE)) villager.smile(pose, seconds);
    }
    if (first) this.#callPet(pose, seconds);
  }

  /**
   * Whoever stands between the lens and those who are photographed goes to the side, and whoever
   * would be there in a moment waits until it is over, as one does.
   */
  #makeRoom(pose: CameraPose): void {
    const { folk, others, clear, player } = this.#sources;
    const { x, z } = player.position;
    const before = this.#isBefore(pose);
    const deep = before ? Math.hypot(x - pose.x, z - pose.z) - BODY : SUBJECT;
    const asked = this.#asked;
    asked.length = 0;
    const [sin, cos] = [Math.sin(pose.yaw), Math.cos(pose.yaw)];
    const look = (person: Passerby): void => {
      if (person.aside.asked) return;
      const [dx, dz] = [person.x - pose.x, person.z - pose.z];
      const depth = -dx * sin - dz * cos;
      if (depth < -BODY || depth > deep) return;
      const off = dx * cos - dz * sin;
      if (Math.abs(off) < WAY) asked.push(person);
      else if (Math.abs(off) < WAY + SOON && person.ease === 'nimble') {
        const out = Math.sign(off) * WAITS;
        person.aside.leave(person, person.x + cos * out, person.z - sin * out, person.seed);
        this.#cleared.push(person);
      }
    };
    for (const person of folk) if (!person.home) look(person);
    for (const person of others()) look(person);
    if (asked.length === 0) return;
    clear(asked, { x: pose.x, z: pose.z, facing: pose.yaw, speed: 0, riding: false });
    for (const person of asked) if (person.aside.asked) this.#cleared.push(person);
  }

  #callPet(pose: CameraPose, seconds: number): void {
    const { pet, player } = this.#sources;
    if (!pet?.spot() || !this.#isBefore(pose)) return;
    const { x, y, z } = player.position;
    const [toX, toZ] = [pose.x - x, pose.z - z];
    const away = Math.max(Math.hypot(toX, toZ), 0.1);
    const [aheadX, aheadZ] = [(toX / away) * PET.ahead, (toZ / away) * PET.ahead];
    // On whichever side there is more of the picture.
    const inwards = Math.sign(this.#asideOf(pose, player.position)) || 1;
    const side = this.#hasFriend(pose, inwards) ? -inwards : inwards;
    const spot = {
      x: x + aheadX - (toZ / away) * PET.aside * side,
      z: z + aheadZ + (toX / away) * PET.aside * side,
    };
    const { world } = this.#sources;
    if (world.isCircleFree(spot.x, spot.z, 0.16, y + 0.25, y + 0.6)) pet.sit(spot, pose, seconds);
  }

  /** Whether a friend stands right beside the player, on that side as the lens sees it. */
  #hasFriend(pose: CameraPose, inwards: number): boolean {
    const { player, friends } = this.#sources;
    const own = this.#asideOf(pose, player.position);
    return friends().some(({ feet }) => {
      const off = (own - this.#asideOf(pose, feet)) * inwards;
      const { x, z } = player.position;
      return off > 0 && Math.hypot(feet.x - x, feet.z - z) < PAIR;
    });
  }

  /** How far somebody is off the middle of the picture, to the right for positive. */
  #asideOf(pose: CameraPose, { x, z }: Spot): number {
    return (x - pose.x) * Math.cos(pose.yaw) - (z - pose.z) * Math.sin(pose.yaw);
  }
}
