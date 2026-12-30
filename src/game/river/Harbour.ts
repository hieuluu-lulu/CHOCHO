import { LANDINGS, RIVER_CONFIG as CONFIG, type Landing } from '../../data/river';
import type { Spot } from '../navigation/Spot';
import type { Boat } from './Boat';
import { hull, hullsApart, type Hull } from './hulls';
import { Passage, passagesBetween, type PassageOptions, type Pose, type Turn } from './Passage';
import type { RiverRoute, RiverWay } from './RiverRoute';

/** A place where a boat puts in, alongside a landing. */
export interface Stop extends Pose {
  readonly landing: Landing;
  /** To which side of a boat that lies there the river is. */
  readonly turn: Turn;
}

/** What has to be known of the river to leave a round, and find the way to any landing. */
export interface RiverChart {
  readonly stops: readonly Stop[];
  /** Whether a boat can go there, with the middle of its hull. */
  readonly isWater: (x: number, z: number) => boolean;
}

/** How somebody gets to a stop. */
export interface Voyage {
  readonly way: Passage;
  readonly stop: Stop;
  readonly seconds: number;
}

/** Somebody who lies in the way, and how much room to leave them. */
export interface Obstacle extends Readonly<Hull> {
  readonly room: number;
}

/** What else matters for the way to a landing. */
export interface VoyageOptions {
  /** Where whoever has called stands. */
  readonly caller?: Spot | undefined;
  /** Those that it has to get past. */
  readonly past?: readonly Obstacle[];
  /** Whether it may come round in a loop where there is no other way; only then, and unasked. */
  readonly loops?: boolean;
}

/** How a boat turns, and what it has to get past, on its way to a pose. */
interface Course {
  readonly last?: Turn | undefined;
  readonly past?: readonly Obstacle[] | undefined;
  /** It comes round no farther than that, in radians. */
  readonly winds: number;
}

/** The way of the ferry, for whoever has to get to the other side of it. */
export interface FerryLane {
  /** Places on it where one can go straight across, up or down the river. */
  readonly gates: readonly Pose[];
  /** For how many meters at most a way keeps to it, without a break. */
  stretch(way: RiverWay): number;
  /**
   * Whether a way leads past a landing of the ferry, where it may cast off at any moment; its
   * first and last meters do not count, for they may lead to that landing.
   */
  passesLanding(way: RiverWay): boolean;
}

/** A boat lies at a stop if it is no farther from it than this. */
const AT = 1.5;
/** A way is looked at every so many meters. */
const STEP = 0.5;
/** So many ways over that of the ferry are looked at, from the shortest one on. */
const TRIES = 14;
/** Those who lie within so many meters may be passed on either side, with so much to spare. */
const PASSED = 24;
const TO_SPARE = 0.3;

/** On which side of the river a landing is. */
const isVillage = (landing: Landing): boolean =>
  landing === 'village' || landing === 'ferry-village';

/**
 * Finds the ways between the rounds of the boats and the landings: over to somebody who calls,
 * from there to the other side, and back onto the round. A chart, not a traffic warden: whoever
 * goes a way still has to look out for the others.
 */
export class Harbour {
  readonly #chart: RiverChart;
  readonly #boats: readonly Boat[];
  readonly #lane: FerryLane | null;

  constructor(chart: RiverChart, boats: readonly Boat[], lane: FerryLane | null = null) {
    this.#chart = chart;
    this.#boats = boats;
    this.#lane = lane;
  }

  /** The stop where a boat lies; null on the open river. */
  stopAt({ x, z }: Spot): Stop | null {
    return this.#chart.stops.find((stop) => Math.hypot(stop.x - x, stop.z - z) < AT) ?? null;
  }

  /** The boat that lies at a landing, and for long enough that one can get in; null for none. */
  lyingAt(landing: Landing): Boat | null {
    return (
      this.#boats.find(
        (boat) =>
          boat.moored &&
          !boat.rests &&
          boat.stay >= CONFIG.lift.least &&
          this.stopAt(boat)?.landing === landing,
      ) ?? null
    );
  }

  /** Whether a boat is on its way to fetch somebody from there, or about to put in there anyway. */
  isServed(landing: Landing): boolean {
    return this.#boats.some(
      (boat) =>
        boat.errand?.fetches === landing ||
        (!boat.moored &&
          !boat.laden &&
          !boat.yields &&
          boat.next === landing &&
          boat.toBerth < CONFIG.call.due),
    );
  }

  /** Whichever boat could be at that landing first, and how; null if none can come now. */
  nearestTo(
    landing: Landing,
    caller?: Spot,
  ): { readonly boat: Boat; readonly voyage: Voyage } | null {
    let nearest: { readonly boat: Boat; readonly voyage: Voyage } | null = null;
    for (const boat of this.#boats) {
      // One that is still tied up from the night has nobody to row it.
      if (boat.plan.craft !== 'market' || boat.laden || boat.backs || boat.rests) continue;
      if (boat.waited > CONFIG.call.stuck) continue;
      if ((boat.crosses && !boat.moored) || boat.errand?.fetches) continue;
      const voyage = this.voyageTo(boat, landing, { caller });
      if (voyage && voyage.seconds < (nearest?.voyage.seconds ?? Infinity))
        nearest = { boat, voyage };
    }
    return nearest;
  }

  /**
   * The best way for a boat to a landing, at whichever of its stops there is room; rather at the
   * one where whoever has called stands.
   */
  voyageTo(boat: Boat, landing: Landing, options: VoyageOptions = {}): Voyage | null {
    const straight = this.#voyageTo(boat, landing, CONFIG.call.winds, options);
    if (straight || options.loops === false) return straight;
    return this.#voyageTo(boat, landing, Infinity, options);
  }

  #voyageTo(
    boat: Boat,
    landing: Landing,
    winds: number,
    { caller, past }: VoyageOptions,
  ): Voyage | null {
    let best: Voyage | null = null;
    const stops = this.#chart.stops.filter((stop) => stop.landing === landing);
    const far = ({ x, z }: Stop): number => (caller ? Math.hypot(x - caller.x, z - caller.z) : 0);
    const closest = Math.min(...stops.map(far));
    for (const stop of stops) {
      const way = this.#wayFor(boat, stop, { last: stop.turn, past, winds });
      if (!way) continue;
      const { haste, spare, walk } = CONFIG.call;
      const speed = (boat.speed / (1 + boat.haste)) * (1 + haste);
      const seconds =
        way.length / speed +
        (this.#isTaken(stop, boat) ? spare : 0) +
        (far(stop) > closest + AT ? walk : 0);
      if (seconds < (best?.seconds ?? Infinity)) best = { way, stop, seconds };
    }
    return best;
  }

  /**
   * The best way to a landing, or if there is none for now to another on that side of the river;
   * nobody who sits in it is rowed round in a circle, unless there is no other way at all.
   */
  voyageOver(boat: Boat, landing: Landing): Voyage | null {
    const direct = this.voyageTo(boat, landing);
    if (direct) return direct;
    let best: Voyage | null = null;
    for (const other of LANDINGS) {
      if (other === landing || isVillage(other) !== isVillage(landing)) continue;
      const voyage = this.voyageTo(boat, other);
      if (voyage && voyage.seconds < (best?.seconds ?? Infinity)) best = voyage;
    }
    return best;
  }

  /** Where a boat takes whoever gets in at a landing: over the river, to where it is at home. */
  opposite(boat: Boat, landing: Landing): Landing {
    const here = isVillage(landing);
    const own = boat.stops.find((stop) => isVillage(stop.landing) !== here);
    return own?.landing ?? (here ? 'north' : 'village');
  }

  /**
   * The way back onto its round, from wherever it is. If it has to get past somebody, there may
   * be none for now.
   */
  wayHome(boat: Boat): Passage;
  wayHome(boat: Boat, past: readonly Obstacle[]): Passage | null;
  wayHome(boat: Boat, past?: readonly Obstacle[]): Passage | null {
    const { winds } = CONFIG.call;
    return (
      this.#wayHome(boat, winds, past) ??
      this.#wayHome(boat, Infinity, past) ??
      (past ? null : this.#straightHome(boat, boat.round))
    );
  }

  #wayHome(boat: Boat, winds: number, past?: readonly Obstacle[]): Passage | null {
    const { round } = boat;
    const { join, clear } = CONFIG.call;
    let best: Passage | null = null;
    const spot: Spot = { x: 0, z: 0 };
    const places = Math.floor(round.length / join);
    const joins = Array.from({ length: places }, (_, index) => {
      const along = index * join;
      round.at(along, spot);
      const { x, z } = spot;
      return { x, z, along, far: Math.hypot(x - boat.x, z - boat.z) };
    }).sort((one, other) => one.far - other.far);
    for (const { x, z, along, far } of joins) {
      // No way is shorter than the bee-line.
      if (best && far > best.length) break;
      if (round.berths.some((berth) => round.ahead(along, berth) < clear)) continue;
      const way = this.#wayFor(boat, { x, z, yaw: round.headingAt(along) }, { past, winds });
      if (way && way.length < (best?.length ?? Infinity)) best = way.onto(round, along);
    }
    return best;
  }

  /** How much water there is right behind a boat, for so far as it might want to go back. */
  roomBehind({ x, z, yaw, moored }: Boat): number {
    if (moored) return 0;
    const { room } = CONFIG.lookout.back;
    for (let back = STEP; back <= room; back += STEP)
      if (!this.#chart.isWater(x + Math.sin(yaw) * back, z + Math.cos(yaw) * back))
        return back - STEP;
    return room;
  }

  /** Whether somebody else lies at a stop, or goes there. */
  #isTaken(stop: Stop, boat: Boat): boolean {
    const goal: Spot = { x: 0, z: 0 };
    return this.#boats.some((other) => {
      if (other === boat) return false;
      if (Math.hypot(other.x - stop.x, other.z - stop.z) < AT * 3) return true;
      if (!other.strays || other.route.berths.length === 0) return false;
      other.route.at(other.route.length, goal);
      return Math.hypot(goal.x - stop.x, goal.z - stop.z) < AT;
    });
  }

  /** The shortest way that stays on the water, turning as gently as there is room for. */
  #wayFor(boat: Boat, to: Pose, { last, past = [], winds }: Course): Passage | null {
    const first = boat.moored ? this.stopAt(boat)?.turn : undefined;
    const abreast = abreastOf(boat, to, past);
    const gates = this.#lane?.gates ?? [];
    const suits = (way: Passage): boolean =>
      way.winds <= winds &&
      this.#isClear(way) &&
      this.#keepsOff(way) &&
      this.#leadsPast(way, boat, past);
    for (const radius of CONFIG.call.radii) {
      const options = { radius, first, last };
      const way =
        passagesBetween(boat, to, options).find(suits) ??
        // Past somebody on one side or the other; or straight across the way of the ferry.
        passagesBy(boat, to, abreast, options).find(suits) ??
        passagesBy(boat, to, gates, options).slice(0, TRIES).find(suits);
      if (way) return way;
    }
    return null;
  }

  /** Whether a way does not run along with that of the ferry. */
  #keepsOff(way: Passage): boolean {
    const lane = this.#lane;
    return !lane || (lane.stretch(way) <= CONFIG.call.beside && !lane.passesLanding(way));
  }

  #isClear(way: Passage): boolean {
    const spot: Spot = { x: 0, z: 0 };
    // Most of those that lead over land are found out with a few looks.
    for (const step of [STEP * 8, STEP])
      for (let along = 0; along < way.length; along += step) {
        way.at(along, spot);
        if (!this.#chart.isWater(spot.x, spot.z)) return false;
      }
    return true;
  }

  /** Whether a way keeps clear of those who lie still, or at least gets no closer to them. */
  #leadsPast(way: Passage, boat: Boat, others: readonly Obstacle[]): boolean {
    if (others.length === 0) return true;
    const mine = hull(CONFIG.hull.boat);
    // Whoever lies farther on may be gone by then.
    const most = Math.min(way.length, CONFIG.lookout.within);
    return others.every((other) => {
      [mine.x, mine.z, mine.yaw] = [boat.x, boat.z, boat.yaw];
      const least = Math.min(other.room, hullsApart(mine, other) - 0.1);
      for (let along = STEP; along < most; along += STEP) {
        way.at(along, mine);
        mine.yaw = way.headingAt(along);
        if (hullsApart(mine, other) < least) return false;
      }
      return true;
    });
  }

  /** Whoever is stuck in a corner of the river gets out of it somehow. */
  #straightHome(boat: Boat, round: RiverRoute): Passage {
    const [radius] = CONFIG.call.radii;
    const spot: Spot = { x: 0, z: 0 };
    round.at(0, spot);
    const [way] = passagesBetween(boat, { ...spot, yaw: round.headingAt(0) }, { radius });
    return (way ?? Passage.at(boat)).onto(round, 0);
  }
}

/** The ways from one pose to another by way of a third one, the shortest first. */
function passagesBy(
  from: Pose,
  to: Pose,
  between: readonly Pose[],
  { radius, first, last }: PassageOptions,
): Passage[] {
  return between
    .flatMap((by) => {
      const on = passagesBetween(by, to, { radius, last }).slice(0, 2);
      return passagesBetween(from, by, { radius, first })
        .slice(0, 2)
        .flatMap((there) => on.map((next) => there.then(next)));
    })
    .sort((one, other) => one.length - other.length);
}

/** To the left and to the right of whoever lies near a boat, on the way it wants to go. */
function abreastOf(boat: Boat, to: Spot, others: readonly Obstacle[]): Pose[] {
  const yaw = Math.atan2(boat.x - to.x, boat.z - to.z);
  const [asideX, asideZ] = [Math.cos(yaw), -Math.sin(yaw)];
  return others
    .filter(({ x, z }) => Math.hypot(x - boat.x, z - boat.z) < PASSED)
    .flatMap(({ x, z, yaw: lies, half, room }) => {
      const out = room + TO_SPARE + half * Math.abs(Math.sin(lies - yaw));
      return [out, -out].map((aside) => ({ x: x + asideX * aside, z: z + asideZ * aside, yaw }));
    });
}
