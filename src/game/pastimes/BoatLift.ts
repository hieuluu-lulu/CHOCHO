import { Vector3 } from 'three';
import type { PastimeAction } from '../../data/pastimes';
import { RIVER_CONFIG, type Landing } from '../../data/river';
import type { BicyclePlacement } from '../entities/Bicycle/Bicycle';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Boat } from '../river/Boat';
import type { Pose, Turn } from '../river/Passage';
import type { Cargo } from './Cargo';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

const { call: CALL, lift: CONFIG, rack: RACK, seats: SEATS, hull: HULL } = RIVER_CONFIG;

/** Where boats put in, and where whoever comes with one steps ashore there. */
export interface RiverBerth {
  readonly id: Landing;
  /** The middle of the boat, and the way it points; the river is to that side of it. */
  readonly boat: Pose;
  readonly turn: Turn;
  /** On the boards beside it, and where the bicycle is put down. */
  readonly ashore: Point3 & { readonly yaw: number };
  readonly bicycle: BicyclePlacement;
  /** The way along the boards in which friends stand further on. */
  readonly row: Spot;
}

/** The boats as whoever wants to get into one has to know them; the traffic on the river is it. */
export interface Boats {
  readonly boats: readonly Boat[];
  /** The boat that lies at a landing long enough for one to get in; null for none. */
  lyingAt(landing: Landing): Boat | null;
  /** In how many seconds one could be there. */
  arrivalAt(landing: Landing): number;
  /** Whether they are tied up for the night, and nobody rows any more; they never are if left out. */
  readonly closed?: boolean;
  /** Whether that is because of a storm. */
  readonly stormy?: boolean;
}

/** Height of the water that the boats float on. */
const WATER = 0.05;
/** Slower than this, in meters per second, a boat stands still; so long that it needs a word. */
const HALT = 0.2;
const HALTED = 1;
const STILL = new Vector3();

/** Where somebody sits in a boat: by their place among friends, or first of all alone. */
export function seatIn(boat: Boat, seat: number, out: Vector3, alpha = 1): Vector3 {
  const { free, roof } = SEATS;
  // Next to somebody there is room for one only: the others climb onto the roof.
  const all = boat.plan.guest ? [free[0], ...roof] : [...free, ...roof];
  return inBoat(boat, all[seat % all.length] ?? free[0], out, alpha);
}

/** Where their bicycle stands: on the boards under the roof, the second one beside the first. */
export function rackIn(boat: Boat, seat: number, out: Vector3, alpha = 1): Vector3 {
  const { y, z, aside } = RACK;
  return inBoat(boat, { x: seat % 2 === 0 ? -aside : aside, y, z }, out, alpha);
}

function inBoat(boat: Boat, { x, y, z }: Point3, out: Vector3, alpha: number): Vector3 {
  const yaw = boat.previousYaw + (boat.yaw - boat.previousYaw) * alpha;
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  return out.set(
    boat.previousX + (boat.x - boat.previousX) * alpha + sin * z + cos * x,
    WATER + y,
    boat.previousZ + (boat.z - boat.previousZ) * alpha + cos * z - sin * x,
  );
}

/**
 * Quá giang: whoever stands on a wharf when a boat of the market lies there gets in, and goes
 * along over the river, to wherever it puts in on the other side. Where none lies they call,
 * and the nearest comes to fetch them, also to a landing of the ferry while that is away. They are
 * handed a paddle to row along with, their bicycle goes under the roof, and the boat runs. Nobody
 * gets off before it lies at a landing again.
 */
export class BoatLift implements Pastime {
  readonly id = 'lift';
  readonly total = null;
  /** The place of the player among friends, on whom it depends where they sit. */
  seat = 0;
  /** How often they have pulled their paddle through the water: friends' windows row by it. */
  strokes = 0;
  readonly #river: Boats;
  readonly #berths: readonly RiverBerth[];
  readonly #cargo: Cargo;
  readonly #emit: OnPastime;
  readonly #spot = new Vector3();
  #boat: Boat | null = null;
  /** A boat that would take them, and the landing on which they stand. */
  #near: Boat | null = null;
  #wharf: Landing | null = null;
  /** From which landing they have called for one, until it lies there. */
  #called: Landing | null = null;
  /** Whether their bicycle is on board, and whether they came riding on it. */
  #loaded = false;
  #rode = false;
  /** Whether the boat has left the landing since they got in, and how far it has gone. */
  #under = false;
  #gone = 0;
  /** For how many seconds the boat has been letting somebody else past. */
  #halted = 0;
  #rest = 0;

  constructor(river: Boats, berths: readonly RiverBerth[], cargo: Cargo, emit: OnPastime) {
    this.#river = river;
    this.#berths = berths;
    this.#cargo = cargo;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#boat !== null;
  }

  /** In which boat they sit, by its order on the river; null in none. */
  get index(): number | null {
    return this.#boat ? this.#river.boats.indexOf(this.#boat) : null;
  }

  get carries(): 'paddling' | null {
    return this.#boat ? 'paddling' : null;
  }

  /** The way the boat points, for the camera. */
  get course(): number {
    return this.#boat?.yaw ?? 0;
  }

  /** From where the player calls for a boat; null while they do not. */
  get called(): Landing | null {
    return this.#called;
  }

  get action(): PastimeAction | null {
    if (this.#boat) return this.#boat.moored ? null : 'paddle';
    return this.#near ? 'lift' : 'hail';
  }

  /** Where the boat goes from here. */
  get target(): string {
    return (this.#boat ?? this.#near)?.next ?? 'over';
  }

  /** Whoever waits on a wharf is told whether a boat comes, and so is whoever has called. */
  get attended(): boolean {
    if (this.#boat || this.#near || this.#wharf === null) return false;
    if (this.#river.closed === true) return !isFerry(this.#wharf);
    const mine = this.#called === this.#wharf || this.#river.lyingAt(this.#wharf) !== null;
    return mine || !isFerry(this.#wharf);
  }

  get line(): string {
    const boat = this.#boat;
    if (!boat) return this.#outlook;
    if (this.#halted > (boat.moored ? CONFIG.settle : 0) + HALTED) return 'yield';
    if (boat.moored) return 'board';
    if (this.#gone > CONFIG.near && boat.toBerth < CONFIG.near) return 'arrive';
    if ((this.gauge ?? 0) > 0.6) return 'swift';
    return this.#gone < CONFIG.near ? 'leave' : 'sail';
  }

  /** How far it still is over the river, or to the boat that comes for them, by five meters. */
  get count(): number | null {
    const boat = this.#boat;
    if (boat ? boat.moored : this.#called === null) return null;
    const left = boat?.toBerth ?? (this.#called ? this.#comingTo(this.#called) : Infinity);
    return left < Infinity ? Math.max(Math.ceil(left / 5) * 5, 5) : null;
  }

  /** How hard they row along. */
  get gauge(): number | null {
    const boat = this.#boat;
    if (!boat || boat.moored) return null;
    const { brisk, most } = CONFIG;
    return Math.max((boat.haste - brisk) / (most - brisk), 0);
  }

  distanceFrom(player: Point3): number {
    this.#near = null;
    this.#wharf = null;
    const berth = this.#berths.reduce((best, one) =>
      away(player, one.ashore) < away(player, best.ashore) ? one : best,
    );
    const distance = away(player, berth.ashore);
    if (distance > CONFIG.wharf) return Infinity;
    this.#wharf = berth.id;
    // A landing of the ferry has only one end: there one gets in from anywhere on it.
    let nearest: number = isFerry(berth.id) ? CONFIG.wharf : CONFIG.reach;
    for (const boat of this.#river.boats) {
      if (!boat.moored || boat.rests || boat.stay < CONFIG.least) continue;
      const beside = besideOf(boat, player);
      if (beside > nearest) continue;
      nearest = beside;
      this.#near = boat;
    }
    if (this.#near) return nearest;
    if (this.#river.closed === true) return Infinity;
    // The ferryman hears whoever calls at his landing, and passes it on: see `hailFrom`.
    const waits = isFerry(berth.id) || this.#called === berth.id;
    if (waits || this.#river.lyingAt(berth.id)) return Infinity;
    // Whatever else is at hand comes first, like one's own bicycle.
    return Math.max(distance, CONFIG.reach);
  }

  interact(player: Performer): void {
    const boat = this.#boat;
    if (!boat) {
      if (this.#near) this.#embark(player, this.#near);
      else if (this.#wharf) this.hailFrom(this.#wharf);
      return;
    }
    if (boat.moored || this.#rest > 0) return;
    this.#rest = CONFIG.rest;
    this.strokes = (this.strokes + 1) % 65_536;
    boat.rush();
    this.#emit('paddle', this.id);
  }

  /** Calls for a boat from there: whichever is nearest comes. */
  hailFrom(landing: Landing): void {
    this.#called = landing;
    this.#emit('hail', this.id);
  }

  /** Something else has come for whoever called from there. */
  dismiss(landing: Landing): void {
    if (this.#called === landing) this.#called = null;
  }

  update(dt: number, player: Performer): void {
    this.#rest = Math.max(this.#rest - dt, 0);
    const boat = this.#boat;
    if (!boat) {
      this.#heed(player);
      return;
    }
    if (!boat.moored) this.#under = true;
    // Under dark clouds it does not even set out: they climb out again.
    else if (this.#under || this.#river.stormy === true) {
      this.#goAshore(boat, player);
      return;
    }
    const went = Math.hypot(boat.x - boat.previousX, boat.z - boat.previousZ);
    this.#gone += went;
    this.#halted = went > HALT * dt ? 0 : this.#halted + dt;
    player.carry(seatIn(boat, this.seat, this.#spot), STILL, boat.yaw);
    if (this.#loaded) this.#cargo.carry(rackIn(boat, this.seat, this.#spot), boat.yaw);
  }

  /** Nobody gets off in the middle of the river. */
  leave(): void {
    return;
  }

  reset(): void {
    if (this.#boat) this.#boat.boarded = false;
    this.#boat = null;
    this.#near = null;
    this.#wharf = null;
    this.#called = null;
    this.#loaded = false;
  }

  /** What is told of the boats on this wharf, while none is at hand. */
  get #outlook(): string {
    const wharf = this.#wharf;
    if (wharf === null) return 'wait';
    if (this.#river.closed === true) return this.#river.stormy === true ? 'storm' : 'night';
    if (this.#river.lyingAt(wharf)) return 'there';
    const left = this.#comingTo(wharf);
    if (this.#called === wharf) return left < CONFIG.comes ? 'near' : 'called';
    return left < CONFIG.comes ? 'comes' : 'wait';
  }

  /** How far the nearest of the boats that go to a landing still has to go. */
  #comingTo(landing: Landing): number {
    return this.#river.boats.reduce(
      (least, boat) =>
        boat.moored || boat.laden || boat.next !== landing ? least : Math.min(least, boat.toBerth),
      Infinity,
    );
  }

  /** A call is over once a boat lies there, or whoever called has gone elsewhere. */
  #heed(player: Performer): void {
    const called = this.#called;
    if (called === null) return;
    const { closed = false } = this.#river;
    const gone = this.#berths.every(
      ({ id, ashore }) => id !== called || away(player.position, ashore) > CALL.far,
    );
    if (closed || gone || this.#river.lyingAt(called)) this.#called = null;
  }

  #embark(player: Performer, boat: Boat): void {
    const { bicycle, riding } = this.#cargo;
    this.#rode = riding;
    this.#loaded = riding || (!!bicycle && away(bicycle.position, boat) <= CONFIG.bicycle);
    if (this.#loaded) this.#cargo.load();
    this.#boat = boat;
    this.#near = null;
    this.#called = null;
    this.#under = false;
    this.#gone = this.#halted = 0;
    boat.boarded = true;
    player.placeAt(seatIn(boat, this.seat, this.#spot), boat.yaw);
    this.#emit('cast-off', this.id);
  }

  #goAshore(boat: Boat, player: Performer): void {
    const { ashore, bicycle, row } = this.#berths.reduce((best, berth) =>
      away(boat, berth.boat) < away(boat, best.boat) ? berth : best,
    );
    boat.boarded = false;
    this.#boat = null;
    const further = this.seat * CONFIG.ashore;
    this.#spot.set(ashore.x + row.x * further, ashore.y, ashore.z + row.z * further);
    player.placeAt(this.#spot, ashore.yaw);
    const place = {
      ...bicycle,
      x: bicycle.x + row.x * further * 2,
      z: bicycle.z + row.z * further * 2,
    };
    if (this.#loaded && this.#rode) this.#cargo.lend(place);
    else if (this.#loaded) this.#cargo.unload(place);
    this.#loaded = false;
    this.#emit('moored', this.id);
  }
}

/** At these landings the ferryman has the say. */
function isFerry(landing: Landing): boolean {
  return landing === 'ferry-village' || landing === 'ferry-islet';
}

/** How far somebody stands from the middle line of a hull. */
function besideOf({ x, z, yaw }: Boat, player: Point3): number {
  const [dx, dz] = [player.x - x, player.z - z];
  const along = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const aside = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  return Math.hypot(aside, Math.max(Math.abs(along) - HULL.boat, 0));
}
