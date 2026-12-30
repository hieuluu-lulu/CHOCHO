import { FAIR_HOURS, FAIR_WALK } from '../../../data/fair';
import { createRandom } from '../../../utils/createRandom';
import { Footway, type Footing } from '../../navigation/Footway';
import type { HomeTrip, HouseDoor } from '../../navigation/HomeRoads';
import type { Spot } from '../../navigation/Spot';
import type { FairNight } from '../../systems/FairNight';
import type { Hush } from '../../systems/Hush';
import type { WaysHome } from '../group/Homegoers';
import type { Walker } from '../group/Walker';

export interface FairGoersSources {
  readonly night: FairNight;
  readonly hush: Pick<Hush, 'sees' | 'blind'>;
  /** How they get there and home again; null where no way is laid out. */
  readonly ways: WaysHome | null;
  /** Tells them apart from those of other games: it says who lives where, and who comes first. */
  readonly seed: number;
  /** When somebody has to be there, in seconds since sunrise; for bài chòi if left out. */
  readonly by?: (index: number) => number;
  /**
   * Lets go of what somebody is doing, a step at a time, once it is time for them to go home.
   * Returns whether they are ready to; if left out they are as soon as they are `idle`.
   */
  readonly ready?: (index: number, dt: number) => boolean;
}

type Whereabouts = 'home' | 'coming' | 'here' | 'leaving';

/** The way between their place and where they live. */
interface Trip {
  /** From behind their door, or the end of a road, to their place; and back. */
  readonly out: Footway;
  readonly home: Footway;
  /** Null for whoever lives beyond the last house. */
  readonly door: HouseDoor | null;
}

/** One of them, and where they have got to. */
interface Goer {
  at: Whereabouts;
  /** Undefined until it has been looked for, and null if there is no way on foot. */
  trip: Trip | null | undefined;
  /** When they set out, and when they go home, in seconds since sunrise; and how fast. */
  comes: number;
  leaves: number;
  pace: number;
  back: number;
  /** For how long they still stand behind their door, until it is open. */
  waits: number;
  /** For how long they have been on their way, and how long that ought to take. */
  since: number;
  takes: number;
  /** From where they are there is no way home: they stay until nobody looks. */
  stuck: boolean;
  /** Whether they have come to their place on their own feet. */
  walked: boolean;
}

/** To look for a way takes a moment: the next one does so only so many steps later. */
const TURNS = 5;
/** The ways to all the houses are worked out one by one; before that nobody asks for theirs. */
const PATIENCE = 2;
/** Whoever is farther than this from their place looks for a way home from where they are. */
const STRAYED = 0.3;

/**
 * Those of the village who go to the fair: in the evening each of them comes out of a house and
 * walks to their place, and when it is over they walk home. Whoever plays along with them may pose
 * them, and take them elsewhere, for as long as they are here, and has them `idle` again when it is
 * time to go. Nobody is seen to come out of nowhere, or to vanish: whoever is there without a step
 * has got there while the player's eyes were shut, or while neither place was in the picture.
 */
export class FairGoers {
  readonly #people: readonly Walker<string>[];
  readonly #sources: FairGoersSources;
  readonly #goers: readonly Goer[];
  readonly #footing: Footing = { x: 0, z: 0, yaw: 0 };
  /** Until the first step nobody has been seen anywhere. */
  #fresh = true;
  #hour = 0;
  #time = 0;
  #steps = 0;
  /** Whether somebody has looked for their way in this step already. */
  #looked = false;

  constructor(people: readonly Walker<string>[], sources: FairGoersSources) {
    this.#people = people;
    this.#sources = sources;
    this.#goers = people.map((_, index): Goer => {
      const random = createRandom(sources.seed * 7 + index * 31);
      const pace = FAIR_WALK.pace.least + FAIR_WALK.pace.spread * random();
      return {
        ...{ at: 'home', trip: undefined, pace, back: pace, waits: 0, since: 0, takes: 0 },
        comes: between(FAIR_HOURS.comes, random()),
        leaves: between(FAIR_HOURS.leaves, random()),
        ...{ stuck: false, walked: false },
      };
    });
  }

  get count(): number {
    return this.#people.length;
  }

  /** Whether somebody is at the fair, until the very moment in which they set off home. */
  isHere(index: number): boolean {
    return this.#goers[index]?.at === 'here';
  }

  /** Whether they are on their way, there or home: then they carry a lantern. */
  isOnTheWay(index: number): boolean {
    const at = this.#goers[index]?.at;
    return at === 'coming' || at === 'leaving';
  }

  /** Whether they are at home, and nowhere to be seen. */
  isGone(index: number): boolean {
    return !this.isHere(index) && !this.isOnTheWay(index);
  }

  /** Whether somebody was at their place all at once: nobody has seen them come on foot. */
  cameAtOnce(index: number): boolean {
    return this.#goers[index]?.at === 'here' && !this.#goers[index].walked;
  }

  /** Whether anybody is out of doors. */
  get anybody(): boolean {
    return this.#goers.some(({ at }) => at !== 'home');
  }

  /** The door of the house in which somebody lives; null while it is not known. */
  doorOf(index: number): HouseDoor | null {
    return this.#goers[index]?.trip?.door ?? null;
  }

  /** One step, before that of the walkers themselves. */
  step(dt: number): void {
    const { night, hush } = this.#sources;
    const { time, tonight } = night;
    this.#steps += 1;
    this.#time += dt;
    this.#looked = false;
    const unseen = this.#fresh || hush.blind || Math.abs(time - this.#hour) > FAIR_WALK.leap;
    this.#goers.forEach((goer, index) => {
      const walker = this.#people[index];
      if (!walker) return;
      const wanted = tonight && time >= goer.comes && time < goer.leaves;
      if (unseen) this.#settle(goer, walker, tonight, time);
      this.#go(dt, index, goer, walker, wanted);
    });
    [this.#fresh, this.#hour] = [false, time];
    if (tonight) this.#plan();
  }

  /** One step of somebody on their own feet. */
  #go(dt: number, index: number, goer: Goer, walker: Walker<string>, wanted: boolean): void {
    const { trip } = goer;
    const { body } = walker;
    goer.since += dt;
    switch (goer.at) {
      case 'home':
        if (wanted) this.#comeOut(goer, walker);
        return;
      case 'coming':
        this.#mindDoor(goer, body);
        if (goer.waits > 0) {
          goer.waits -= dt;
          if (goer.waits <= 0) walker.go(trip?.out.corners ?? [], walker.home, 'idle', goer.pace);
        } else if (!wanted)
          // It has been called off: home again from here.
          this.#sendHome(index, goer, walker);
        else if (walker.mood === 'idle') [goer.at, goer.walked] = ['here', true];
        else if (this.#isOverdue(goer) && !this.#sees(body) && !this.#sees(walker.home)) {
          this.#putThere(goer, walker);
        }
        return;
      case 'here': {
        if (wanted) return;
        const { ready } = this.#sources;
        if (ready ? ready(index, dt) : walker.mood === 'idle') this.#sendHome(index, goer, walker);
        return;
      }
      case 'leaving': {
        this.#mindDoor(goer, body);
        const there = walker.mood === 'idle';
        // Whoever lives beyond the last house walks on once nobody looks.
        if (there && trip?.door) goer.at = 'home';
        else if ((there || this.#isOverdue(goer)) && !this.#sees(body)) goer.at = 'home';
      }
    }
  }

  /** Out of their door; or, without a way to go on foot, to their place while nobody looks. */
  #comeOut(goer: Goer, walker: Walker<string>): void {
    const { trip } = goer;
    // It is not known yet where they live: that takes a moment.
    if (trip === undefined) return;
    if (trip === null) {
      if (!this.#sees(walker.home)) this.#putThere(goer, walker);
      return;
    }
    const footing = this.#footing;
    trip.out.at(0, footing);
    if (!trip.door && this.#sees(footing)) return;
    walker.put({ x: footing.x, z: footing.z, yaw: footing.yaw }, 'idle');
    [goer.at, goer.since, goer.waits] = ['coming', 0, FAIR_WALK.door.wait];
    goer.takes = goer.waits + trip.out.length / goer.pace;
  }

  /** Off home, from wherever they are by now. */
  #sendHome(index: number, goer: Goer, walker: Walker<string>): void {
    const { trip } = goer;
    const { body, home } = walker;
    let way = trip && body.awayFrom(home.x, home.z) <= STRAYED ? trip.home : null;
    if (!way && !goer.stuck) {
      if (this.#looked) return;
      way = this.#lead(index, body, trip?.door)?.way ?? null;
      goer.stuck = way === null;
    }
    if (!way) {
      if (!this.#sees(body)) goer.at = 'home';
      return;
    }
    walker.go(way.corners, { ...endOf(way), yaw: body.facing }, 'idle', goer.back);
    [goer.at, goer.since, goer.takes] = ['leaving', 0, way.length / goer.back];
  }

  /** Somebody is where the hour has them, all at once: nobody has seen how. */
  #settle(goer: Goer, walker: Walker<string>, tonight: boolean, time: number): void {
    const { trip, comes, leaves, pace, back } = goer;
    const [coming, going] = [time - comes - FAIR_WALK.door.wait, time - leaves];
    if (!tonight || coming < 0) goer.at = 'home';
    else if (trip && going < 0 && coming * pace < trip.out.length) {
      this.#putOnWay(walker, trip.out, coming * pace, walker.home, pace);
      Object.assign(goer, { at: 'coming', waits: 0, since: coming });
      goer.takes = trip.out.length / pace;
    } else if (going < 0) {
      if (goer.at !== 'here') this.#putThere(goer, walker);
    } else if (trip && going * back < trip.home.length) {
      this.#putOnWay(walker, trip.home, going * back, { ...endOf(trip.home), yaw: 0 }, back);
      Object.assign(goer, { at: 'leaving', since: going, takes: trip.home.length / back });
    } else goer.at = 'home';
  }

  #putThere(goer: Goer, walker: Walker<string>): void {
    walker.put(walker.home, 'idle');
    [goer.at, goer.walked] = ['here', false];
  }

  /** So many meters along a way, and on from there. */
  #putOnWay(
    walker: Walker<string>,
    way: Footway,
    meters: number,
    goal: Spot & { readonly yaw: number },
    pace: number,
  ): void {
    const footing = this.#footing;
    way.at(meters, footing);
    walker.put({ x: footing.x, z: footing.z, yaw: footing.yaw }, 'idle');
    walker.go(way.after(meters), goal, 'idle', pace);
  }

  /** One of them finds out where they live, long before they set out. */
  #plan(): void {
    const { ways, seed, by } = this.#sources;
    if (this.#looked || this.#time < PATIENCE || (this.#steps + seed) % TURNS !== 0) return;
    const index = this.#goers.findIndex(({ trip }) => trip === undefined);
    const goer = this.#goers[index];
    const walker = this.#people[index];
    if (!goer || !walker) return;
    const found = ways && this.#lead(index, walker.home, undefined);
    if (!found) {
      goer.trip = null;
      return;
    }
    const home = found.way;
    goer.trip = { home, out: new Footway([...home.corners].reverse()), door: found.door };
    const { earliest, spare, door, pace } = FAIR_WALK;
    const hurry = (seconds: number): number =>
      Math.min(Math.max(home.length / seconds, goer.pace), pace.most);
    const there = (by?.(index) ?? FAIR_HOURS.choi[0]) - spare - door.wait;
    const indoors = FAIR_HOURS.over - spare;
    goer.back = hurry(indoors - FAIR_HOURS.leaves[0]);
    goer.pace = hurry(there - earliest);
    goer.comes = Math.max(Math.min(goer.comes, there - home.length / goer.pace), earliest);
    goer.leaves = Math.max(
      Math.min(goer.leaves, indoors - home.length / goer.back),
      FAIR_HOURS.leaves[0],
    );
  }

  /** The way home from a spot: to that `door`, to wherever they live beyond it, or to any house. */
  #lead(index: number, from: Spot, door: HouseDoor | null | undefined): HomeTrip | null {
    this.#looked = true;
    const { ways, seed } = this.#sources;
    const within = ({ id }: HouseDoor): number =>
      this.#goers.filter(({ trip }) => trip?.door?.id === id).length;
    const taken = (each: HouseDoor): number =>
      door === undefined ? within(each) : each.id === door?.id ? 0 : Infinity;
    return ways?.roads.leadHome(from, createRandom(seed + index * 31), taken) ?? null;
  }

  #isOverdue({ since, takes }: Goer): boolean {
    return since > takes + FAIR_WALK.late;
  }

  /** Whoever is at their door has it open. */
  #mindDoor({ trip }: Goer, body: { awayFrom(x: number, z: number): number }): void {
    if (!trip?.door) return;
    const { x, z } = endOf(trip.home);
    if (body.awayFrom(x, z) < FAIR_WALK.door.near) this.#sources.ways?.doors.open(trip.door);
  }

  #sees({ x, z }: Spot): boolean {
    return this.#sources.hush.sees(x, z);
  }
}

const between = ([from, to]: readonly [number, number], share: number): number =>
  from + (to - from) * share;

function endOf({ corners }: Footway): Spot {
  const { x, z } = corners.at(-1) ?? { x: 0, z: 0 };
  return { x, z };
}
