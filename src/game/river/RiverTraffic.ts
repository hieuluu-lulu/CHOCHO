import type { BoatRow } from '../../../shared/village';
import { LANDINGS, RIVER_CONFIG as CONFIG, type Landing, type RiverBoat } from '../../data/river';
import { createRandom } from '../../utils/createRandom';
import type { Spot } from '../navigation/Spot';
import { Boat, type RoundStop } from './Boat';
import { laneOf, type Liner } from './ferryLane';
import { Harbour, type Obstacle, type RiverChart, type Stop } from './Harbour';
import { Lookout, STILL } from './Lookout';
import { NightRest } from './NightRest';
import { Passage } from './Passage';
import { RiverRoute, type RiverRoutePlan } from './RiverRoute';

/** Where the boats go, and which there are. */
export interface RiverPlacement {
  readonly routes: readonly RiverRoutePlan[];
  readonly boats: readonly RiverBoat[];
  readonly chart: RiverChart;
}

/**
 * The boats of the river: they go their rounds between the landings and off into the haze, put
 * in, lie there for a while and go on. Each looks where it goes, and waits for whoever has the
 * right of way. The ferry has it before all others: a boat only sets out across its way if it is
 * over before the ferry comes, and once it is on it, it does not stop. Whoever calls from an
 * empty landing is fetched by the boat that gets there first, whatever its round is, and whoever
 * gets in is taken over to the other side, before all others but the ferry. At night they rest.
 */
export class RiverTraffic {
  readonly boats: readonly Boat[];
  readonly #random: () => number;
  readonly #lookout: Lookout;
  readonly #harbour: Harbour;
  readonly night: NightRest;
  /** Whether it rains: then nobody rows on out there either. Whoever knows sets it. */
  pours = false;
  /** From where somebody calls for a boat just now, and where on that landing they stand. */
  readonly #calls = new Map<Landing, Spot>();
  #sinceLook = 0;

  constructor(
    { routes, boats, chart: { stops, isWater } }: RiverPlacement,
    seed: number,
    ferry: Liner | null = null,
  ) {
    const random = createRandom(seed);
    this.#random = random;
    const ways = new Map(
      routes.map(({ id, nodes }) => {
        const round = new RiverRoute(nodes);
        return [id, { round, stops: stopsOf(round, stops) }];
      }),
    );
    this.boats = boats.map((plan) => {
      const way = ways.get(plan.route);
      if (!way) throw new Error(`No such way over the river: ${plan.route}`);
      return new Boat(plan, way.round, way.stops, random);
    });
    const rounds = [...ways.values()].map(({ round }) => round);
    const chart = { stops: stops.map((stop) => settle(stop, rounds)), isWater };
    this.#harbour = new Harbour(chart, this.boats, ferry && laneOf(ferry));
    this.#lookout = new Lookout(this.boats, ferry);
    this.night = new NightRest(this.boats, random);
    for (const round of rounds) this.#lookout.survey(round);
    for (const boat of this.boats) {
      const [only, ...others] = boat.stops;
      if (only && others.length === 0) boat.over = this.#harbour.opposite(boat, only.landing);
    }
  }

  /** Whether somebody lies right in the way of the ferry: then even the ferryman has to wait. */
  get blocksFerry(): boolean {
    return this.#lookout.blocksFerry;
  }

  /** Whether nobody is taken over the river now, since it is night or a storm is about. */
  get closed(): boolean {
    return this.night.shut;
  }

  get stormy(): boolean {
    return this.night.stormy;
  }

  /** In how many seconds a boat could fetch somebody from there; Infinity if none can now. */
  arrivalAt(landing: Landing): number {
    if (this.closed) return Infinity;
    return this.#harbour.nearestTo(landing)?.voyage.seconds ?? Infinity;
  }

  /** The boat that lies at a landing, and for long enough that one can get in; null for none. */
  lyingAt(landing: Landing): Boat | null {
    return this.#harbour.lyingAt(landing);
  }

  /** Where a boat lies, if that is at a landing. */
  landingOf(spot: Spot): Landing | null {
    return this.#harbour.stopAt(spot)?.landing ?? null;
  }

  /** Somebody stands on that landing and calls, in this step. */
  call(landing: Landing, { x, z }: Spot): void {
    if (!this.closed && !this.#calls.has(landing)) this.#calls.set(landing, { x, z });
  }

  /** One step. Where another window keeps the boats, it has `told` where each of them is. */
  update(dt: number, told: readonly Readonly<BoatRow>[] | null = null): void {
    if (told) {
      this.boats.forEach((boat, index) => {
        const row = told[index];
        boat.remember();
        boat.greeting = Math.max(boat.greeting - dt, 0);
        if (row) boat.follow(dt, row);
      });
      this.night.follow();
      this.#calls.clear();
      return;
    }
    for (const boat of this.boats) if (boat.isTold) this.#takeOver(boat);
    this.night.update(dt);
    this.#sinceLook += dt;
    const looks = this.#sinceLook >= CONFIG.lookout.every;
    if (looks) {
      this.#sinceLook = 0;
      this.#answer();
    }
    for (const boat of this.boats) {
      boat.remember();
      boat.greeting = Math.max(boat.greeting - dt, 0);
      if (boat.away) continue;
      if (looks) {
        boat.crosses = this.#lookout.isCrossing(boat);
        boat.yields = this.#lookout.hasToWait(boat);
        const waits = boat.yields && (!boat.moored || (boat.ready && boat.strays));
        boat.wait(waits, CONFIG.lookout.every);
        boat.backs = this.#lookout.hasToBack(boat);
        if (waits && boat.waitsFor) this.#goRound(boat);
        const blocker = boat.waitsFor;
        // Whoever lies there for somebody who has called does not run away from them.
        // In a storm that goes only for those who bring somebody ashore.
        const gives = !this.stormy || boat.laden;
        if (blocker?.moored && !blocker.errand && gives) {
          blocker.stay = Math.min(blocker.stay, CONFIG.stay.crowded);
          this.night.rouse(blocker);
        }
        // Nobody dawdles in front of whoever takes somebody over.
        if (blocker && boat.laden) blocker.hurry(CONFIG.lift.brisk);
      }
      this.#go(dt, boat);
    }
    this.#calls.clear();
  }

  /** Somebody on land, or in the ferry, waves: whoever is near enough waves back. */
  hail(x: number, z: number): void {
    for (const boat of this.boats) {
      if (!boat.manned || Math.hypot(boat.x - x, boat.z - z) > CONFIG.hail.reach) continue;
      boat.greet({ x, z });
    }
  }

  #go(dt: number, boat: Boat): void {
    const { approach, slowest, gather, brake, stay, stroke, lift } = CONFIG;
    boat.dips = false;
    boat.haste = Math.max(boat.haste - lift.wears * dt, 0);
    if (boat.moored) {
      if (boat.laden) boat.stay = Math.min(boat.stay, lift.settle);
      boat.stay -= dt;
      boat.pace = 0;
      if (boat.stay <= 0 && !boat.ready) this.#setOut(boat);
      // Not before there is room to go.
      if (boat.stay <= 0 && boat.yields) boat.stay = dt;
      if (boat.stay > 0) return;
      boat.ready = false;
      boat.ship();
      // Off it goes: this landing lies behind it now.
      boat.advance(0.02);
    }
    if (boat.backs) {
      boat.pace = 0;
      const back = CONFIG.lookout.back.speed * dt;
      if (!this.#lookout.touches(boat, -back)) boat.advance(-back);
      return;
    }
    // Somebody waits for it, or sits in it: whoever rows it puts their back into it.
    if (boat.errand?.fetches) boat.hurry(CONFIG.call.haste);
    if (boat.laden) boat.hurry(lift.brisk);
    if (this.stormy) boat.hurry(CONFIG.storm.haste);
    const left = boat.toBerth;
    const wanted =
      boat.yields || this.#heavesTo(boat) ? 0 : Math.min(Math.max(left / approach, slowest), 1);
    const change = (wanted > boat.pace ? gather : brake) * dt;
    boat.pace += Math.min(Math.max(wanted - boat.pace, -change), change);
    boat.row(dt);
    const surge = boat.plan.craft === 'market' ? 1 + Math.cos(boat.stroke) * stroke.surge : 1;
    const meters = boat.speed * boat.pace * surge * dt;
    if (this.#lookout.touches(boat, meters)) {
      boat.pace = 0;
      return;
    }
    if (meters >= left) {
      boat.advance(left);
      boat.moor(stay.least + this.#random() * stay.spread);
      this.#putIn(boat);
      boat.rests = this.night.keeps(boat);
    } else boat.advance(meters);
  }

  /**
   * Whether a boat waits for the rain to stop right where it is, its pole in the mud: none does
   * that with somebody aboard, just before a landing, on the way of the ferry, or where it is in
   * the way of somebody who has a passenger.
   */
  #heavesTo(boat: Boat): boolean {
    if (!this.pours || boat.laden || boat.crosses || boat.toBerth < CONFIG.storm.near) return false;
    return !this.boats.some(({ laden, waitsFor }) => laden && waitsFor === boat);
  }

  /** Sends the nearest boat to whoever calls, unless one lies there or is on its way already. */
  #answer(): void {
    for (const landing of LANDINGS) {
      const caller = this.#calls.get(landing);
      if (!caller) {
        this.#giveUp(landing);
        continue;
      }
      // Whoever does not get through leaves it to somebody else.
      for (const boat of this.boats)
        if (boat.errand?.fetches === landing && !boat.crosses && boat.waited > CONFIG.call.stuck)
          this.#sendHome(boat);
      if (this.#harbour.isServed(landing) || this.#harbour.lyingAt(landing)) continue;
      const found = this.#harbour.nearestTo(landing, caller);
      if (!found) continue;
      const { boat, voyage } = found;
      boat.errand = { fetches: landing, to: this.#harbour.opposite(boat, landing) };
      boat.waited = 0;
      boat.greet(voyage.stop);
      this.#take(boat, voyage.way);
      if (boat.moored) boat.stay = CONFIG.lookout.every;
      boat.ready = boat.moored;
    }
  }

  /** Nobody calls from there any longer: a boat that is still far off goes home again. */
  #giveUp(landing: Landing): void {
    for (const boat of this.boats) {
      if (boat.errand?.fetches !== landing || boat.crosses) continue;
      const { up, near } = CONFIG.call;
      if (!boat.moored && boat.waited < up && boat.toBerth < near) continue;
      boat.waited = 0;
      this.#sendHome(boat);
    }
  }

  #sendHome(boat: Boat): void {
    boat.errand = null;
    if (boat.moored) boat.ready = false;
    else this.#take(boat, this.#harbour.wayHome(boat));
  }

  /**
   * A boat has put in. If it was called, it waits for whoever called; wherever it is not at home
   * it takes along whoever gets in, and otherwise goes back to its round.
   */
  #putIn(boat: Boat): void {
    const stop = this.#harbour.stopAt(boat);
    if (!stop) return;
    // Whoever happens to put in where somebody calls is as good as any other.
    const fetched = boat.errand?.fetches != null || (!boat.laden && this.#calls.has(stop.landing));
    const home = boat.stops.find(({ landing }) => landing === stop.landing);
    if (fetched) boat.stay = CONFIG.call.stay;
    boat.errand =
      fetched || (boat.strays && !this.#isOwn(boat, home))
        ? { fetches: null, to: this.#harbour.opposite(boat, stop.landing) }
        : null;
    if (boat.strays && home && this.#isOwn(boat, home)) boat.turnInto(boat.round, home.along);
  }

  /** Whether a boat lies where its round puts in, and not at the other end of that landing. */
  #isOwn(boat: Boat, home: RoundStop | undefined): boolean {
    if (!home) return false;
    const spot: Spot = { x: 0, z: 0 };
    boat.round.at(home.along, spot);
    return Math.hypot(spot.x - boat.x, spot.z - boat.z) < 0.5;
  }

  /** It is time to leave: over with whoever has got in, on with the round, or back to it. */
  #setOut(boat: Boat): void {
    const to = boat.errand?.to ?? (boat.stops.length === 1 ? boat.over : null);
    if (boat.laden && to) {
      const voyage = this.#harbour.voyageOver(boat, to);
      if (voyage) {
        boat.errand = { fetches: null, to: voyage.stop.landing };
        this.#take(boat, voyage.way);
      }
      // Nobody sets out without knowing the way: they look for it again in a moment.
      boat.ready = voyage !== null;
    } else {
      boat.ready = true;
      boat.errand = null;
      // On its round it goes straight on.
      if (!boat.strays) return;
      this.#take(boat, this.#harbour.wayHome(boat));
    }
    // It has not looked that way yet.
    boat.stay = CONFIG.lookout.every * 1.5;
  }

  /**
   * Whoever has waited for a while looks for a way past those who lie still, and leaves its round
   * for it if it has to: or else three who wait for each other would wait forever. The longer it
   * takes, the closer it slips past them. Whoever has somebody aboard does so sooner, and always
   * for the way to where they want to go. Only whoever has waited very long comes round in a loop.
   */
  #goRound(boat: Boat): void {
    const { every, past, tight } = CONFIG.lookout;
    const { patience, impatience } = boat.laden ? CONFIG.lift : CONFIG.lookout;
    // On the way of the ferry one stays on course for as long as there is any hope.
    const least = boat.crosses ? impatience * 2 : impatience;
    if (boat.waited % impatience >= every || boat.waited < least) return;
    const room = boat.waited < patience * 1.5 ? past : tight;
    const still: Obstacle[] = this.boats
      .filter((other) => other !== boat && (other.moored || other.pace < STILL))
      .map(({ x, z, yaw }) => ({ x, z, yaw, half: CONFIG.hull.boat, room }));
    const ferry = this.#lookout.stoppedFerry;
    if (ferry) still.push({ ...ferry, room: past });
    // Nobody is rowed round in circles only because somebody else is in the way for a moment.
    const loops = boat.waited >= CONFIG.lookout.loops;
    const { errand } = boat;
    const goal = errand ? (errand.fetches ?? errand.to) : boat.laden ? boat.next : boat.ahead;
    const way =
      goal === null
        ? this.#harbour.wayHome(boat, still)
        : this.#harbour.voyageTo(boat, goal, { past: still, loops })?.way;
    if (!way) return;
    if (goal && boat.laden) boat.errand = { fetches: null, to: goal };
    this.#take(boat, way);
  }

  #take(boat: Boat, way: Passage): void {
    this.#lookout.survey(way, boat.crosses || boat.moored);
    boat.turnInto(way.after(this.#harbour.roomBehind(boat)));
  }

  /** Another window had this boat, and has gone: it goes on from where it is. */
  #takeOver(boat: Boat): void {
    const next = boat.takeOver();
    if (!boat.strays) return;
    if (boat.moored) {
      boat.turnInto(Passage.at(boat));
      this.#putIn(boat);
      return;
    }
    const voyage =
      next &&
      (boat.laden ? this.#harbour.voyageOver(boat, next) : this.#harbour.voyageTo(boat, next));
    if (!voyage) {
      this.#take(boat, this.#harbour.wayHome(boat));
      return;
    }
    boat.errand = boat.laden
      ? { fetches: null, to: voyage.stop.landing }
      : { fetches: next, to: this.#harbour.opposite(boat, next) };
    this.#take(boat, voyage.way);
  }
}

/** Whoever comes from elsewhere lies at a stop just as those do whose round leads there. */
function settle(stop: Stop, rounds: readonly RiverRoute[]): Stop {
  const spot: Spot = { x: 0, z: 0 };
  for (const round of rounds)
    for (const along of round.berths) {
      round.at(along, spot);
      if (Math.hypot(stop.x - spot.x, stop.z - spot.z) < 1)
        return { ...stop, ...spot, yaw: round.headingAt(along) };
    }
  return stop;
}

/** The landings of a round, and how far along it they are. */
function stopsOf(round: RiverRoute, stops: readonly Stop[]): RoundStop[] {
  const spot: Spot = { x: 0, z: 0 };
  return round.berths.map((along) => {
    round.at(along, spot);
    const stop = stops.find(({ x, z }) => Math.hypot(x - spot.x, z - spot.z) < 1);
    if (!stop) throw new Error('A boat puts in where there is no landing');
    return { along, landing: stop.landing };
  });
}
