import { MathUtils } from 'three';
import { WAY_PASSAGE, WAY_ROUND, type BoatRow } from '../../../shared/village';
import { LANDINGS, RIVER_CONFIG as CONFIG, type Landing, type RiverBoat } from '../../data/river';
import type { Spot } from '../navigation/Spot';
import { Passage } from './Passage';
import type { RiverRoute, RiverWay } from './RiverRoute';

/** Hands drawn back, and the blades just over the water: where a stroke begins. */
const SHIPPED = -Math.PI / 2;
/** No way is longer than this, as far as a row goes. */
const ENDLESS = 5000;

/** Somebody has called for a boat: from which landing it fetches them, and where it takes them. */
export interface Errand {
  /** Null once it has been there: then it lies somewhere, or is on its way over. */
  fetches: Landing | null;
  readonly to: Landing;
}

/** Where a round has a landing: how far along it, and which one it is. */
export interface RoundStop {
  readonly along: number;
  readonly landing: Landing;
}

/** A boat on its round, or on its way to somebody who has called for it. */
export class Boat implements Spot {
  readonly plan: RiverBoat;
  readonly round: RiverRoute;
  readonly #speed: number;
  /** The landings of its round. */
  readonly stops: readonly RoundStop[];
  /** Where it takes whoever gets in at the only landing of its round: over to the other side. */
  over: Landing | null = null;
  /** The way that it goes now. */
  route: RiverWay;
  x = 0;
  z = 0;
  yaw = 0;
  previousX = 0;
  previousZ = 0;
  previousYaw = 0;
  /** Meters along its way. */
  along: number;
  /** The share of its speed that it has. */
  pace = 0;
  /** Seconds for which it still lies at a landing. */
  stay = 0;
  /** How often it has put in, and how far it has gone. */
  calls = 0;
  gone = 0;
  /** For whom it has left its round, or lies where it otherwise never does. */
  errand: Errand | null = null;
  /** Whether it knows its way from the landing where it lies, and has only to look and go. */
  ready = false;
  /** Whether it waits for somebody else to get out of its way. */
  yields = false;
  /** For how many seconds it has waited by now, all in all since it last got on, and for whom. */
  waited = 0;
  #heldAt = 0;
  waitsFor: Boat | null = null;
  /** Whether it goes astern, to let somebody past who would wait forever. */
  backs = false;
  /**
   * Whether it is tied up for the night, or far out in the haze and not to be seen; and whether
   * there is anybody in it.
   */
  rests = false;
  away = false;
  manned = true;
  /** Whether it is on its way over that of the ferry, and had better get on. */
  crosses = false;
  /** Where the oars are in their stroke. */
  stroke = SHIPPED;
  previousStroke = SHIPPED;
  /** Whether the blades go in in this very step. */
  dips = false;
  /** How many friends in other windows sit in it, and whether the player does. */
  guests = 0;
  boarded = false;
  /** By which share of its speed it goes faster, since a passenger lends a hand. */
  haste = 0;
  /** Seconds for which whoever rows it still waves, and at whom. */
  greeting = 0;
  readonly greeter: Spot = { x: 0, z: 0 };
  /** What the window that keeps it says of where it goes; null if that is this one. */
  #told: { next: Landing | null; left: number } | null = null;

  constructor(
    plan: RiverBoat,
    round: RiverRoute,
    stops: readonly RoundStop[],
    random: () => number,
  ) {
    this.plan = plan;
    this.route = round;
    this.round = round;
    this.stops = stops;
    this.#speed = CONFIG.speed[plan.craft] + (random() - 0.5) * CONFIG.speed.spread;
    this.along = plan.from * round.length;
    this.#moveTo(this.along);
    this.remember();
  }

  get moored(): boolean {
    return this.stay > 0;
  }

  /** How fast it goes with all the way on that it can have, in meters per second. */
  get speed(): number {
    return this.#speed * (1 + this.haste);
  }

  /** Whether it can go a little back: not from a landing, nor where there is no room behind it. */
  get canBack(): boolean {
    const { route } = this;
    return !this.moored && (!(route instanceof Passage) || this.along > route.start + 1);
  }

  /** Whether it takes anybody along. */
  get laden(): boolean {
    return this.boarded || this.guests > 0;
  }

  /** Whether another window has it, and this one only knows what it is told. */
  get isTold(): boolean {
    return this.#told !== null;
  }

  /** Whether it goes a way of its own, to somebody who has called or back from there. */
  get strays(): boolean {
    return this.route instanceof Passage;
  }

  /**
   * The landing where it puts in next, or takes whoever gets in here; null for one that puts in
   * nowhere, or is on its way back to its round.
   */
  get next(): Landing | null {
    if (this.#told) return this.#told.next;
    const { errand } = this;
    if (errand) return this.moored ? errand.to : (errand.fetches ?? errand.to);
    if (this.strays) return null;
    if (this.moored && this.stops.length === 1) return this.over;
    let [next, nearest]: [Landing | null, number] = [null, Infinity];
    for (const { along, landing } of this.stops) {
      const left = this.round.ahead(this.along, along);
      // Where it lies now, it gets to again after all the others.
      const lies = left > this.round.length - 1 || (this.moored && left < 1);
      const far = lies ? this.round.length : left;
      if (far < nearest) [next, nearest] = [landing, far];
    }
    return next;
  }

  /** How far it still is to the next landing; a boat without one never gets there. */
  get toBerth(): number {
    if (this.#told) return this.#told.left;
    let nearest = Infinity;
    for (const berth of this.route.berths)
      nearest = Math.min(nearest, this.route.ahead(this.along, berth));
    return nearest;
  }

  /** Where it puts in next, written into `out`; false for one that goes to no landing. */
  goalAt(out: Spot): boolean {
    const { route } = this;
    let [nearest, goal] = [Infinity, 0];
    for (const berth of route.berths) {
      const left = route.ahead(this.along, berth);
      if (left < nearest) [nearest, goal] = [left, berth];
    }
    if (nearest === Infinity) return false;
    route.at(goal, out);
    return true;
  }

  /** Whoever takes somebody along puts their back into it, and does not dawdle. */
  hurry(share: number): void {
    this.haste = Math.max(this.haste, share);
  }

  /** Somebody in it has a paddle, and rows along. */
  rush(): void {
    const { push, most } = CONFIG.lift;
    this.haste = Math.min(this.haste + push, most);
  }

  remember(): void {
    this.previousX = this.x;
    this.previousZ = this.z;
    this.previousYaw = this.yaw;
    this.previousStroke = this.stroke;
  }

  /** Goes so many meters on; at the end of a way back it is on its round again. */
  advance(meters: number): void {
    const { route } = this;
    this.gone += meters;
    this.along += meters;
    if (route instanceof Passage) {
      const { leadsTo } = route;
      if (leadsTo && this.along >= route.length) {
        this.turnInto(leadsTo.round, leadsTo.along + this.along - route.length);
        return;
      }
      this.along = MathUtils.clamp(this.along, route.start, route.length);
    } else this.along = MathUtils.euclideanModulo(this.along, route.length);
    this.#moveTo(this.along);
  }

  /** From here on it goes another way, that begins where it is. */
  turnInto(route: RiverWay, along = 0): void {
    this.route = route;
    this.along = along;
    this.#moveTo(along);
  }

  /** It has put in, and stays for so long. */
  moor(stay: number): void {
    this.stay = stay;
    this.calls += 1;
    this.pace = 0;
    this.haste = 0;
    this.ready = false;
  }

  /** Home for the night, to where its round is lost in the haze. */
  leaveFor(along: number): void {
    this.away = true;
    this.stay = this.pace = this.haste = this.waited = 0;
    this.turnInto(this.round, along);
    this.remember();
  }

  /**
   * It has looked, and has to wait, or not. Two who let each other go first in turn get nowhere:
   * only whoever has come a good bit further has done with waiting.
   */
  wait(waits: boolean, seconds: number): void {
    if (waits) {
      if (this.waited === 0) this.#heldAt = this.gone;
      this.waited += seconds;
    } else if (Math.abs(this.gone - this.#heldAt) > CONFIG.lookout.progress) this.waited = 0;
  }

  /** The landing that it comes to on its round before long, if it is on its round. */
  get ahead(): Landing | null {
    if (this.strays) return null;
    const { near } = CONFIG.lookout;
    const stop = this.stops.find(({ along }) => this.round.ahead(this.along, along) < near);
    return stop?.landing ?? null;
  }

  /** Whoever rows it waves at somebody there. */
  greet({ x, z }: Readonly<Spot>): void {
    this.greeting = CONFIG.hail.time;
    this.greeter.x = x;
    this.greeter.z = z;
  }

  /** The oars are drawn in: it lies still, or only just sets off. */
  ship(): void {
    this.stroke = this.previousStroke = SHIPPED;
  }

  /** Writes down for the other windows where it is. */
  describeTo(row: BoatRow): void {
    const { next } = this;
    row.x = this.x;
    row.z = this.z;
    row.yaw = this.yaw;
    row.way = this.strays ? WAY_PASSAGE : WAY_ROUND;
    row.along = this.along;
    row.pace = this.pace * (1 + this.haste);
    // However short it still is, it is told: a row has no more than milliseconds.
    row.stay = this.moored ? Math.max(this.stay, 0.001) : 0;
    row.left = Math.min(this.toBerth, ENDLESS);
    row.next = next === null ? 0 : LANDINGS.indexOf(next) + 1;
  }

  /** Is where another window has it. The oars are seen to here. */
  follow(dt: number, row: Readonly<BoatRow>): void {
    const lay = this.moored;
    this.pace = Math.min(row.pace, 1);
    this.haste = Math.max(row.pace - 1, 0);
    this.stay = row.stay;
    this.#told = { next: LANDINGS[row.next - 1] ?? null, left: row.left };
    // Its round is known here as well; any other way only to whoever keeps it.
    if (row.way !== WAY_PASSAGE) this.route = this.round;
    else if (!this.strays) this.route = Passage.at(this);
    this.along = row.along;
    this.x = row.x;
    this.z = row.z;
    this.#face(row.yaw);
    if (this.moored && !lay) this.calls += 1;
    if (this.moored) this.ship();
    else this.row(dt);
  }

  /**
   * From here on this window has it. Returns where it was going, for one that is not on its
   * round: the way there is still to be found.
   */
  takeOver(): Landing | null {
    const next = this.#told?.next ?? null;
    this.#told = null;
    this.errand = null;
    this.ready = false;
    return next;
  }

  /** The next bit of a stroke; whoever rows harder rows faster. */
  row(dt: number): void {
    this.dips = false;
    const pace = this.pace * (1 + this.haste);
    if (this.plan.craft !== 'market' || pace <= 0.02) return;
    this.stroke += CONFIG.stroke.rate * (0.55 + pace * 0.45) * dt;
    if (this.stroke < SHIPPED + Math.PI * 2) return;
    this.stroke -= Math.PI * 2;
    this.previousStroke -= Math.PI * 2;
    this.dips = true;
  }

  #moveTo(along: number): void {
    this.route.at(along, this);
    this.#face(this.route.headingAt(along));
  }

  #face(heading: number): void {
    // The same way as before, not one a whole turn away: what is drawn lies in between.
    const turned = heading - this.yaw;
    this.yaw += turned - Math.PI * 2 * Math.round(turned / (Math.PI * 2));
  }
}
