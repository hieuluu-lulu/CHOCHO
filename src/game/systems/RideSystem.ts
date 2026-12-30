import { Vector3 } from 'three';
import { BICYCLE_CONFIG as CONFIG } from '../../data/bicycle';
import { Bicycle, type BicyclePlacement } from '../entities/Bicycle/Bicycle';
import type { PlayerController } from '../entities/Player/PlayerController';
import type { PlayerActions } from '../input/PlayerActions';
import type { Cargo } from '../pastimes/Cargo';
import type { Saddle } from '../pastimes/Exchange';
import type { CollisionWorld, Point3 } from '../physics/CollisionWorld';
import type { Ride } from './InteractionSystem';

/** The player cannot get onto a bicycle from a ledge above it, or from below it. */
const MOUNT_HEIGHT = 0.5;
/** A bicycle this close to the player is at hand, wherever they last got off another one. */
const AT_HAND = 9;

const apart = ({ x, z }: Point3, bicycle: Bicycle): number =>
  Math.hypot(x - bicycle.position.x, z - bicycle.position.z);

/**
 * The player and the bicycles they can ride: their own, and one that they have borrowed. It knows
 * who is on them, and what riding does to the player: while they ride, the bicycle moves and takes
 * them along, and everything else still asks the player where they are. Simulation only.
 */
export class RideSystem {
  /** The player's own, whoever rides it. Null in an area without a bicycle. */
  readonly bicycle: Bicycle | null;
  /** What is in reach to get onto, for whoever offers that. */
  readonly inReach: Ride;
  /** The one that they came on, as boats and whoever trades with them handle it. */
  readonly atHand: Cargo & Saddle;
  readonly #player: PlayerController;
  /** Somebody else's: one is enough, since nobody lends a second one. */
  readonly #other: Bicycle | null;
  readonly #spot = new Vector3();
  #borrowed = false;
  /** Whether somebody else rides the player's own bicycle just now. */
  #away = false;
  /** The one that the player got onto last. */
  #latest: Bicycle | null;
  /** The one on board a boat. */
  #loaded: Bicycle | null = null;
  #time = 0;
  #rangAt = -Infinity;
  #distance = 0;

  constructor(world: CollisionWorld, placement: BicyclePlacement | null, player: PlayerController) {
    this.bicycle = placement ? new Bicycle(world, placement) : null;
    this.#other = placement ? new Bicycle(world, placement) : null;
    this.#latest = this.bicycle;
    this.#player = player;
    // Read by functions, since what they say changes from one step to the next.
    const riding = (): boolean => this.riding;
    const mountable = (): Bicycle | null => this.#mountable(player.position);
    const nearest = (): Bicycle | null => this.#nearest;
    this.inReach = {
      get riding() {
        return riding();
      },
      get bicycle() {
        return mountable();
      },
      canMount: (spot) => this.canMount(spot),
    };
    this.atHand = {
      get riding() {
        return riding();
      },
      get bicycle() {
        return nearest();
      },
      load: () => {
        this.load();
      },
      carry: (position, yaw) => {
        this.#loaded?.carry(position, yaw);
      },
      unload: (place) => {
        this.#loaded?.standAt(place);
        this.#loaded = null;
      },
      lend: (place) => {
        this.lend(place);
      },
      dismount: () => {
        this.dismount();
      },
      mount: () => this.mount(),
    };
  }

  /** The one that the player sits on; null on foot. */
  get ridden(): Bicycle | null {
    if (this.bicycle?.ridden === true) return this.bicycle;
    return this.#other?.ridden === true ? this.#other : null;
  }

  get riding(): boolean {
    return this.ridden !== null;
  }

  /** The one that they sit on, or have sat on last. */
  get latest(): Bicycle | null {
    return this.#latest;
  }

  /** The one that they have borrowed, wherever it is; null for none. */
  get borrowed(): Bicycle | null {
    return this.#borrowed ? this.#other : null;
  }

  /** Where one that they borrow is shown; the same object, whether they have one or not. */
  get spare(): Bicycle | null {
    return this.#other;
  }

  /** Meters ridden since the player last got on. */
  get distance(): number {
    return this.#distance;
  }

  /** Seconds since the bell was last rung; a long time if it never was. */
  get sinceBell(): number {
    return this.#time - this.#rangAt;
  }

  /** Whether the player, on foot, stands close enough to a bicycle of theirs to get on. */
  canMount(player: Point3): boolean {
    return this.#mountable(player) !== null;
  }

  /** The player gets on. Returns whether they did. */
  mount(): boolean {
    const bicycle = this.#mountable(this.#player.position);
    if (!bicycle) return false;
    this.#getOn(bicycle);
    return true;
  }

  /**
   * A bicycle is brought to where it is needed, and the player gets on there: the one they came
   * on, or else their own.
   */
  lend(place: BicyclePlacement): void {
    const bicycle = this.#loaded ?? this.#nearest;
    this.#loaded = null;
    if (!bicycle) return;
    if (bicycle === this.bicycle) this.#away = false;
    bicycle.standAt(place);
    this.#getOn(bicycle);
  }

  /** One is taken on board a boat; whoever rode it stands beside it from now on. */
  load(): void {
    this.#loaded = this.#nearest;
    this.#loaded?.load();
  }

  /** Somebody lets the player have theirs, which stands here: they get on. */
  borrow(place: BicyclePlacement): void {
    if (!this.#other || this.riding) return;
    this.#other.standAt(place);
    this.#borrowed = true;
    this.#getOn(this.#other);
  }

  /** And has it back. Whoever sat on it stands there on their own feet. */
  giveBack(): void {
    if (!this.#borrowed) return;
    if (this.#other?.ridden === true) this.dismount();
    this.#forget();
  }

  /** Somebody else has the player's own: it is here now, and `rides` with them, or stands. */
  follow(position: Readonly<Vector3>, facing: number, rides: boolean): void {
    const { bicycle } = this;
    if (!bicycle || bicycle.ridden || bicycle.loaded) return;
    bicycle.follow(position, facing);
    this.#away = rides;
  }

  /** The player has their own again: here, or wherever it is if that is left out. */
  regain(place?: BicyclePlacement): void {
    this.#away = false;
    if (place) this.bicycle?.standAt(place);
  }

  /** The player gets off and stands beside the bicycle, which stays where it is. */
  dismount(): void {
    const { ridden } = this;
    if (!ridden) return;
    ridden.dismount(this.#spot);
    this.#player.placeAt(this.#spot, ridden.facing);
  }

  /** Over the handlebar: the bicycle falls over and stays there, and the rider is on their own. */
  spill(place: Point3, yaw: number, side: 1 | -1): void {
    this.ridden?.tip(place, yaw, side);
  }

  /** One step. While riding, `actions` steer the bicycle. Returns whether it crashed. */
  update(dt: number, actions: PlayerActions, cameraYaw: number): boolean {
    this.#time += dt;
    const { bicycle, ridden } = this;
    if (bicycle !== ridden) bicycle?.rest(dt);
    if (this.#other !== ridden) this.#other?.rest(dt);
    if (!ridden) return false;
    ridden.step(dt, actions, cameraYaw);
    this.#distance += ridden.speed * dt;
    this.#player.wait(dt);
    this.#player.carry(ridden.position, ridden.velocity, ridden.facing);
    return ridden.crashed;
  }

  /** Rings the bell. Returns false if it has only just been rung. */
  ring(): boolean {
    if (!this.riding || this.sinceBell < CONFIG.bellCooldown) return false;
    this.#rangAt = this.#time;
    return true;
  }

  /** The rider is stopped where they are, e.g. by a dog that caught them. */
  halt(): void {
    this.ridden?.halt();
  }

  /**
   * The player's bicycle is back where it belongs, or so far to the left of that, with nobody on
   * it; and whatever they had borrowed is no longer theirs to ride.
   */
  reset(aside = 0): void {
    this.bicycle?.reset(aside);
    // Off it without a step to the side: the player is somewhere else already.
    this.#other?.reset();
    this.#forget();
    this.#loaded = null;
    this.#away = false;
    this.#rangAt = -Infinity;
    this.#distance = 0;
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { bicycle } = this;
    info.riding = this.riding;
    if (!bicycle) return;
    info['bicycle.x'] = bicycle.position.x;
    info['bicycle.z'] = bicycle.position.z;
    info['bicycle.speed'] = this.ridden?.speed ?? 0;
  }

  /** The one that the player can get onto from here: of two their own comes first. */
  #mountable(player: Point3): Bicycle | null {
    if (this.riding) return null;
    const { bicycle, borrowed } = this;
    if (bicycle && !this.#away && isInReach(bicycle, player)) return bicycle;
    return borrowed && isInReach(borrowed, player) ? borrowed : null;
  }

  /** The one they ride, or came here on; else their own. */
  get #nearest(): Bicycle | null {
    const { ridden, bicycle } = this;
    const latest = this.#latest;
    if (ridden || !latest || latest === bicycle) return ridden ?? bicycle;
    return apart(this.#player.position, latest) <= AT_HAND ? latest : bicycle;
  }

  /** The borrowed one is nobody's business here any more. */
  #forget(): void {
    if (this.#loaded === this.#other) this.#loaded = null;
    this.#borrowed = false;
    this.#latest = this.bicycle;
  }

  #getOn(bicycle: Bicycle): void {
    bicycle.mount();
    this.#latest = bicycle;
    this.#distance = 0;
    this.#player.placeAt(bicycle.position, bicycle.facing);
  }
}

function isInReach({ ridden, loaded, falling, position }: Bicycle, player: Point3): boolean {
  if (ridden || loaded || falling || Math.abs(player.y - position.y) > MOUNT_HEIGHT) return false;
  return Math.hypot(player.x - position.x, player.z - position.z) <= CONFIG.mountRange;
}
