import { MathUtils, Vector3 } from 'three';
import { FERRY_CONFIG as CONFIG, type PastimeAction } from '../../data/pastimes';
import type { BicyclePlacement } from '../entities/Bicycle/Bicycle';
import type { Point3 } from '../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

export type FerrySide = 'village' | 'islet';

/** Where the boat puts in on one side of the river. */
export interface Mooring {
  /** The middle of the boat. */
  readonly boat: { readonly x: number; readonly z: number };
  /** From within this circle one gets on. */
  readonly board: { readonly x: number; readonly z: number; readonly radius: number };
  /** Where a passenger steps ashore, and where their bicycle is put down. */
  readonly ashore: Point3 & { readonly yaw: number };
  readonly bicycle: BicyclePlacement;
}

export interface FerryPlacement {
  readonly village: Mooring;
  readonly islet: Mooring;
  /** The current: how far the way across swings to the side in its middle. */
  readonly bend: number;
}

/** The bicycle, as the ferry handles it; a `RideSystem` does. */
export interface Cargo {
  readonly riding: boolean;
  readonly bicycle: { readonly position: Point3 } | null;
  /** Takes it on board, from under whoever sits on it. */
  load(): void;
  carry(position: Vector3, yaw: number): void;
  /** Puts it down on land. */
  unload(place: BicyclePlacement): void;
  /** Puts it down and whoever rode here back onto it. */
  lend(place: BicyclePlacement): void;
}

/** A bicycle this close to the landing is taken along, also when its owner walked the last bit. */
const BICYCLE_NEAR = 9;
const STILL = new Vector3();
/** Hands drawn back, and the blades just over the water: where a stroke begins. */
const SHIPPED = -Math.PI / 2;

/**
 * The ferry of ông Lái: takes the player over to the islet and back, with the bicycle if it is at
 * hand. The very first time its seams leak, and whoever sits in it bails with half a coconut.
 * Nobody ever sinks: a boat full of water is only slower, and the ferryman lends a hand.
 */
export class Ferry implements Pastime {
  readonly id = 'ferry';
  readonly position = new Vector3();
  readonly previousPosition = new Vector3();
  readonly total = null;
  readonly count = null;
  readonly #placement: FerryPlacement;
  readonly #cargo: Cargo;
  /** Whether the player has been over before: then the seams have been seen to. */
  readonly #isTight: () => boolean;
  readonly #emit: OnPastime;
  readonly #spot = new Vector3();
  #heading = 0;
  #previousHeading = 0;
  #side: FerrySide = 'village';
  #crossing = false;
  /** Where the oars are in their stroke, in radians; see `strokeAt`. */
  #stroke = SHIPPED;
  #previousStroke = SHIPPED;
  /** Share of the way across that lies behind. */
  #gone = 0;
  #time = 0;
  #leaks = false;
  #water = 0;
  #rest = 0;
  #helping = 0;
  #loaded = false;
  #rode = false;

  constructor(placement: FerryPlacement, cargo: Cargo, isTight: () => boolean, emit: OnPastime) {
    this.#placement = placement;
    this.#cargo = cargo;
    this.#isTight = isTight;
    this.#emit = emit;
    this.reset();
  }

  get active(): boolean {
    return this.#crossing;
  }

  get carries(): 'standing' | null {
    return this.#crossing ? 'standing' : null;
  }

  /** The side it lies at, or has set out from. */
  get side(): FerrySide {
    return this.#side;
  }

  /** How full of water it is, from 0 to 1. */
  get water(): number {
    return this.#water;
  }

  get action(): PastimeAction | null {
    if (!this.#crossing) return 'ferry';
    return this.#leaks && this.#water > CONFIG.leak.visible ? 'bail' : null;
  }

  get target(): string {
    return this.#side === 'village' ? 'islet' : 'village';
  }

  get line(): string {
    if (this.#helping > 0) return 'help';
    if (this.#gone > CONFIG.leak.to) return 'arrive';
    if (this.#leaks && this.#water > 0.6) return 'flood';
    if (this.#leaks && this.#water > CONFIG.leak.visible) return 'leak';
    return this.#gone < 0.2 ? 'leave' : 'sail';
  }

  get gauge(): number | null {
    return this.#leaks ? this.#water : null;
  }

  headingAt(alpha: number): number {
    return MathUtils.lerp(this.#previousHeading, this.#heading, alpha);
  }

  /** Where the oars are in their stroke: the blades are in the water while its cosine is positive. */
  strokeAt(alpha: number): number {
    return MathUtils.lerp(this.#previousStroke, this.#stroke, alpha);
  }

  distanceFrom(player: Point3): number {
    const { board } = this.#placement[this.#side];
    const distance = away(player, board);
    return distance <= board.radius ? distance : Infinity;
  }

  interact(player: Performer): void {
    if (!this.#crossing) this.#castOff(player);
    else if (this.action === 'bail' && this.#rest <= 0) {
      this.#water = Math.max(this.#water - CONFIG.leak.ladle, 0);
      this.#rest = CONFIG.leak.rest;
      this.#emit('bail', this.id);
    }
  }

  update(dt: number, player: Performer): void {
    this.#time += dt;
    this.previousPosition.copy(this.position);
    this.#previousHeading = this.#heading;
    this.#previousStroke = this.#stroke;
    this.#rest = Math.max(this.#rest - dt, 0);
    this.#helping = Math.max(this.#helping - dt, 0);
    if (!this.#crossing) {
      this.#water = Math.max(this.#water - CONFIG.drain * dt, 0);
      this.#place();
      return;
    }
    const { village, islet } = this.#placement;
    const length = away(village.boat, islet.boat);
    const { ramp, slowest, drag, speed, stroke } = CONFIG;
    const way = MathUtils.clamp(Math.min(this.#gone, 1 - this.#gone) / ramp, slowest, 1);
    this.#row(dt);
    const surge = 1 + Math.cos(this.#stroke) * stroke.surge;
    const pace = speed * way * surge * (1 - drag * this.#water);
    this.#gone = Math.min(this.#gone + (pace * dt) / length, 1);
    this.#leak(dt);
    this.#place();
    if (this.#gone >= 1) {
      this.#moor(player);
      return;
    }
    this.#seat(CONFIG.passenger);
    player.carry(this.#spot, STILL, this.#heading);
    if (this.#loaded) {
      this.#seat(CONFIG.bicycle);
      this.#cargo.carry(this.#spot, this.#heading);
    }
  }

  /** Nobody gets off in the middle of the river. */
  leave(): void {
    return;
  }

  reset(): void {
    this.#side = 'village';
    this.#crossing = false;
    this.#gone = 0;
    this.#water = 0;
    this.#leaks = false;
    this.#helping = 0;
    this.#loaded = false;
    this.#place();
    this.previousPosition.copy(this.position);
    this.#previousHeading = this.#heading;
  }

  /** Where in the boat something is, so far behind its middle. The same vector every time. */
  seatAt(along: number, out: Vector3, alpha = 1): Vector3 {
    const heading = this.headingAt(alpha);
    out.lerpVectors(this.previousPosition, this.position, alpha);
    out.x += Math.sin(heading) * along;
    out.y += CONFIG.deck;
    out.z += Math.cos(heading) * along;
    return out;
  }

  #seat(along: number): void {
    this.seatAt(along, this.#spot);
  }

  #castOff(player: Performer): void {
    const cargo = this.#cargo;
    const { board } = this.#placement[this.#side];
    this.#rode = cargo.riding;
    const { bicycle } = cargo;
    this.#loaded = cargo.riding || (!!bicycle && away(bicycle.position, board) <= BICYCLE_NEAR);
    if (this.#loaded) cargo.load();
    this.#crossing = true;
    this.#gone = 0;
    this.#stroke = SHIPPED;
    this.#previousStroke = SHIPPED;
    this.#water = 0;
    this.#leaks = this.#side === 'village' && !this.#isTight();
    this.#place();
    // It turns round for whoever gets on; nobody sees it turn.
    this.previousPosition.copy(this.position);
    this.#previousHeading = this.#heading;
    this.#seat(CONFIG.passenger);
    player.placeAt(this.#spot, this.#heading);
    this.#emit('cast-off', this.id);
  }

  #moor(player: Performer): void {
    this.#side = this.#side === 'village' ? 'islet' : 'village';
    this.#crossing = false;
    this.#stroke = SHIPPED;
    this.#previousStroke = SHIPPED;
    this.#gone = 0;
    const { ashore, bicycle } = this.#placement[this.#side];
    this.#spot.set(ashore.x, ashore.y, ashore.z);
    player.placeAt(this.#spot, ashore.yaw);
    if (this.#loaded && this.#rode) this.#cargo.lend(bicycle);
    else if (this.#loaded) this.#cargo.unload(bicycle);
    this.#loaded = false;
    this.#emit('moored', this.id);
    if (this.#side === 'islet') this.#emit('done', this.id);
  }

  /** One stroke after another; each is heard, and seen, as the blades go in. */
  #row(dt: number): void {
    this.#stroke += CONFIG.stroke.rate * dt;
    if (this.#stroke < SHIPPED + Math.PI * 2) return;
    this.#stroke -= Math.PI * 2;
    this.#previousStroke -= Math.PI * 2;
    this.#emit('stroke', this.id);
  }

  #leak(dt: number): void {
    const { from, to, rate } = CONFIG.leak;
    if (!this.#leaks) return;
    if (this.#gone > to) this.#water = Math.max(this.#water - CONFIG.drain * dt, 0);
    else if (this.#gone > from) this.#water += rate * dt;
    if (this.#water < 1) return;
    this.#water -= CONFIG.help;
    this.#helping = CONFIG.helpTime;
    this.#emit('bail', this.id);
  }

  /** Works out where the boat is on its way, and the way it points. */
  #place(): void {
    const { village, islet, bend } = this.#placement;
    // Share of the way from the village, whichever way it goes.
    const out = this.#side === 'village';
    const share = out ? this.#gone : 1 - this.#gone;
    const [dx, dz] = [islet.boat.x - village.boat.x, islet.boat.z - village.boat.z];
    const aside = Math.sin(share * Math.PI) ** 2 * bend;
    const { height, rate } = CONFIG.bob;
    this.position.set(
      village.boat.x + dx * share,
      CONFIG.level + Math.sin(this.#time * rate) * height,
      village.boat.z + dz * share + aside,
    );
    if (!this.#crossing) {
      // It lies the way it came.
      this.#heading = Math.atan2(out ? dx : -dx, out ? dz : -dz);
      return;
    }
    const drift = Math.sin(share * Math.PI * 2) * Math.PI * bend;
    const sign = out ? 1 : -1;
    this.#heading = Math.atan2(-dx * sign, -(dz + drift) * sign);
  }
}
