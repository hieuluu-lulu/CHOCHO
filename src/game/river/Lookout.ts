import { RIVER_CONFIG as CONFIG } from '../../data/river';
import type { Boat } from './Boat';
import { BEGUN, BESIDE, findCrossings, type Crossing, type Liner } from './ferryLane';
import { hull, hullsApart, type Hull } from './hulls';
import type { RiverWay } from './RiverRoute';
import type { Spot } from '../navigation/Spot';

/** Behind the way of the ferry there is room for a boat if so many meters are free. */
const CLEAR = 5;
/** Slower than this a boat lies still, as far as the others are concerned. */
export const STILL = 0.12;

/** For how many seconds one waits before one does something about it: not long with passengers. */
const patienceOf = ({ laden }: Boat): number =>
  laden ? CONFIG.lift.patience : CONFIG.lookout.patience;

/**
 * What whoever rows a boat keeps an eye on: the others, where they will be in a few seconds, and
 * the ferry, before which everybody makes way. It only looks; the traffic heeds it.
 */
export class Lookout {
  readonly #boats: readonly Boat[];
  readonly #ferry: Liner | null;
  readonly #crossings = new WeakMap<RiverWay, readonly Crossing[]>();
  readonly #mine = hull(CONFIG.hull.boat);
  readonly #theirs = hull(CONFIG.hull.boat);
  readonly #here = hull(CONFIG.hull.boat);
  readonly #liner = hull(CONFIG.hull.ferry);
  readonly #goal: Spot = { x: 0, z: 0 };

  constructor(boats: readonly Boat[], ferry: Liner | null) {
    this.#boats = boats;
    this.#ferry = ferry;
  }

  /**
   * Whether somebody lies right in the way of the ferry. All of them get out of it, but whoever is
   * held up there themselves: then even the ferryman rests on his oars for a moment.
   */
  get blocksFerry(): boolean {
    return this.#blockFerry(this.#boats);
  }

  /** The ferry, once it has stopped for somebody: then it is in the way like anybody else. */
  get stoppedFerry(): Hull | null {
    if (!this.#ferry || !this.blocksFerry) return null;
    const there = hull(CONFIG.hull.ferry);
    this.#ferry.foresee(0, there);
    return there;
  }

  #blockFerry(boats: readonly Boat[]): boolean {
    const [liner, now] = [this.#liner, this.#here];
    const { bow, step, ahead } = CONFIG.lookout.right;
    if (!this.#ferry) return false;
    this.#ferry.foresee(0, liner);
    [now.x, now.z, now.yaw, now.half] = [liner.x, liner.z, liner.yaw, liner.half];
    const near = boats.filter(({ x, z }) => Math.hypot(x - now.x, z - now.z) < ahead * 8);
    let blocked = false;
    for (let time: number = step; near.length > 0 && !blocked && time <= ahead; time += step) {
      this.#ferry.foresee(time, liner, true);
      blocked = near.some(({ x, z, yaw }) => {
        const there = this.#sees(CONFIG.hull.boat, x, z, yaw);
        const apart = hullsApart(liner, there);
        return apart < bow && apart < hullsApart(now, there);
      });
    }
    now.half = CONFIG.hull.boat;
    return blocked;
  }

  /** Notes where a way crosses that of the ferry; whether it begins on it, or only close by. */
  survey(route: RiverWay, begun = false): void {
    if (!this.#ferry) return;
    const crossings = findCrossings(route, this.#ferry).map(({ from, to }) => ({
      from: from === BEGUN && !begun ? BESIDE : from,
      to,
    }));
    this.#crossings.set(route, crossings);
  }

  /**
   * Whether a boat would run into somebody within the next few seconds, and does better to wait
   * where it is. Whoever `#goesBefore` it has the right of way; whoever lies still or goes in front
   * of it, always.
   */
  hasToWait(boat: Boat): boolean {
    const { ahead, close, gap, squeeze } = CONFIG.lookout;
    const patience = patienceOf(boat);
    // Two who wait for each other would wait forever: they squeeze past in the end.
    const room = gap - Math.min(boat.waited / patience, 1) * squeeze;
    boat.waitsFor = null;
    // If the ferry has long stopped for this one, it is let past after all by whoever can go back.
    const lets = boat.canBack && boat.waited >= patience;
    if (lets && this.#blockFerry([boat])) return true;
    if (
      this.#ferry &&
      (this.#runsIntoFerry(boat, this.#ferry, lets) || this.#ferryComes(boat, this.#ferry, room))
    )
      return true;
    const blocker = this.#boats.find((other) => {
      if (other === boat || Math.hypot(other.x - boat.x, other.z - boat.z) > 45) return false;
      /** Whoever has to make way does so by themselves, as long as they are not in front already. */
      let trusted = false;
      const first = this.#goesBefore(boat, other);
      if (other.route === boat.route) {
        // On the same way whoever is behind minds whoever is in front.
        const { route } = boat;
        if (route.ahead(boat.along, other.along) > route.length / 2) return false;
      } else trusted = first && other.pace > STILL;
      if (trusted)
        return this.#meets(boat, room, close, () =>
          this.#sees(CONFIG.hull.boat, other.x, other.z, other.yaw),
        );
      // On the way of the ferry one stops for nothing but what is right in front; and so does the
      // first of two who have been letting each other go first for all too long.
      const mutual =
        other.waitsFor === boat && first && boat.waited > patience * 2 && other.pace < STILL;
      return this.#meets(boat, room, boat.crosses || mutual ? close : ahead, (time) =>
        this.#foresee(other, time),
      );
    });
    boat.waitsFor = blocker ?? null;
    return blocker !== undefined;
  }

  /**
   * Whether it is up to this one to go back a little: whoever waits for the ferry, which has
   * stopped for them; of two who lie in each other's way the one without the right of way, of more
   * than two whoever has waited longest. Never into somebody behind.
   */
  hasToBack(boat: Boat): boolean {
    const { back } = CONFIG.lookout;
    const blocker = boat.waitsFor;
    const patience = Math.min(patienceOf(boat), blocker ? patienceOf(blocker) : Infinity);
    if (!boat.yields || !boat.canBack || boat.waited < patience) return false;
    if (!blocker) return this.#blockFerry([boat]) && this.#isFreeBehind(boat);
    if (boat.crosses) return false;
    const mutual = blocker.waitsFor === boat;
    // Whoever is on the way of the ferry stays on course, and leaves that to the other.
    const first = this.#goesBefore(boat, blocker) && blocker.canBack && !blocker.crosses;
    if (mutual ? first : boat.waited < patience * 2) return false;
    return (boat.waited - patience) % back.every <= back.time && this.#isFreeBehind(boat);
  }

  /**
   * Which of two has the right of way: whoever is on that of the ferry and had better get off it,
   * then whoever comes from the very landing that the other one wants to get to, then whoever takes
   * somebody over, then whoever comes first in the list.
   */
  #goesBefore(boat: Boat, other: Boat): boolean {
    if (boat.crosses !== other.crosses) return boat.crosses;
    const [leaves, comes] = [this.#makesRoom(boat, other), this.#makesRoom(other, boat)];
    if (leaves !== comes) return leaves;
    if (boat.laden !== other.laden) return boat.laden;
    return this.#boats.indexOf(boat) < this.#boats.indexOf(other);
  }

  /** Whether a boat is just leaving the place where the other one is about to put in. */
  #makesRoom(boat: Boat, other: Boat): boolean {
    const goal = this.#goal;
    if (boat.moored || other.moored || !other.goalAt(goal)) return false;
    const lies = Math.hypot(boat.x - goal.x, boat.z - goal.z);
    return lies < CONFIG.lookout.leaves && lies < Math.hypot(other.x - goal.x, other.z - goal.z);
  }

  #isFreeBehind(boat: Boat): boolean {
    const { gap } = CONFIG.lookout;
    const [mine, here] = [this.#mine, this.#here];
    [here.x, here.z, here.yaw] = [boat.x, boat.z, boat.yaw];
    boat.route.at(boat.along - 1, mine);
    mine.yaw = boat.route.headingAt(boat.along - 1);
    return this.#boats.every((other) => {
      if (other === boat) return true;
      const there = this.#sees(CONFIG.hull.boat, other.x, other.z, other.yaw);
      const apart = hullsApart(mine, there);
      return apart > gap || apart >= hullsApart(here, there);
    });
  }

  /**
   * Whether so many meters on, or back, a boat would touch somebody: whatever the others and the
   * right of way say, nobody goes there.
   */
  touches(boat: Boat, meters: number): boolean {
    const [mine, here] = [this.#mine, this.#here];
    const along = boat.along + meters;
    boat.route.at(along, mine);
    mine.yaw = boat.route.headingAt(along);
    [here.x, here.z, here.yaw] = [boat.x, boat.z, boat.yaw];
    return this.#boats.some((other) => {
      if (other === boat || Math.hypot(other.x - mine.x, other.z - mine.z) > 8) return false;
      const there = this.#sees(CONFIG.hull.boat, other.x, other.z, other.yaw);
      const apart = hullsApart(mine, there);
      return apart < CONFIG.lookout.touch && apart < hullsApart(here, there);
    });
  }

  /** Where another boat will be if it goes on as it does now, up to its next landing. */
  #foresee(other: Boat, time: number): Hull {
    const meters = Math.min(other.speed * other.pace * time, other.toBerth);
    const along = other.along + (other.moored ? 0 : meters);
    other.route.at(along, this.#theirs);
    return this.#sees(
      CONFIG.hull.boat,
      this.#theirs.x,
      this.#theirs.z,
      other.route.headingAt(along),
    );
  }

  isCrossing({ along, route }: Boat): boolean {
    return (this.#crossings.get(route) ?? []).some(
      ({ from, to }) => route.ahead(from, along) < to - from,
    );
  }

  /**
   * Whether a boat on the ferry's way is about to run into it, and does better to stop. Whoever
   * `lets` it past stays away until it has gone by.
   */
  #runsIntoFerry(boat: Boat, ferry: Liner, lets: boolean): boolean {
    if (!boat.crosses || boat.moored) return false;
    const { bow, step, ahead } = CONFIG.lookout.right;
    const [mine, here, liner] = [this.#mine, this.#here, this.#liner];
    [here.x, here.z, here.yaw] = [boat.x, boat.z, boat.yaw];
    for (let time = step; time <= ahead * (lets ? 3 : 1); time += step) {
      ferry.foresee(time, liner, lets);
      const along = boat.along + boat.speed * Math.max(boat.pace, 0.5) * time;
      boat.route.at(along, mine);
      mine.yaw = boat.route.headingAt(along);
      const apart = hullsApart(mine, liner);
      if (apart < bow && apart < hullsApart(here, liner)) return true;
    }
    return false;
  }

  /**
   * Whether the ferry gets to where their ways cross before the boat is out of there again, or
   * somebody lies in its way over there, closer than the `room` it needs, so that it might have to
   * stop on it.
   */
  #ferryComes(boat: Boat, ferry: Liner, room: number): boolean {
    const { route } = boat;
    const { ahead, step, ferry: berth, spare } = CONFIG.lookout;
    for (const { from, to } of this.#crossings.get(route) ?? []) {
      // From a landing beside that of the ferry one is on its way at once.
      const left = from === BEGUN && boat.moored ? 0 : route.ahead(boat.along, from);
      // Either it is far from there, or on it already: then it had better get on.
      if (left > CONFIG.approach) continue;
      const out = left + to - Math.max(from, 0);
      /** On the other side there has to be room for the whole boat, now and by then. */
      const over = out + CLEAR;
      const [mine, here, liner] = [this.#mine, this.#here, this.#liner];
      [here.x, here.z, here.yaw] = [boat.x, boat.z, boat.yaw];
      const others = this.#boats.filter(
        (other) => other !== boat && Math.hypot(other.x - boat.x, other.z - boat.z) < 45,
      );
      let [gone, pace] = [0, boat.pace];
      for (let time = step; gone < over && time < ahead * 3; time += step) {
        pace = Math.min(pace + CONFIG.gather * step, 1);
        gone += boat.speed * pace * step;
        route.at(boat.along + gone, mine);
        mine.yaw = route.headingAt(boat.along + gone);
        for (const late of [-spare, 0, spare]) {
          ferry.foresee(Math.max(time + late, 0), liner);
          const apart = hullsApart(mine, liner);
          if (apart < berth && (from !== BEGUN || apart < hullsApart(here, liner))) return true;
        }
        const blocker = others.find((other) => {
          const there = this.#foresee(other, gone > out - CLEAR ? 0 : time);
          const apart = hullsApart(mine, there);
          return apart < room && apart < hullsApart(here, there);
        });
        if (blocker) {
          boat.waitsFor = blocker;
          return true;
        }
      }
    }
    return false;
  }

  #sees(half: number, x: number, z: number, yaw: number): Hull {
    const seen = this.#theirs;
    [seen.half, seen.x, seen.z, seen.yaw] = [half, x, z, yaw];
    return seen;
  }

  /** Whether they get too close if the boat goes on, and it is no worse off where it is. */
  #meets(boat: Boat, gap: number, ahead: number, whereAt: (time: number) => Hull): boolean {
    const { step } = CONFIG.lookout;
    const [mine, here] = [this.#mine, this.#here];
    [here.x, here.z, here.yaw] = [boat.x, boat.z, boat.yaw];
    let [going, staying] = [Infinity, Infinity];
    // It goes no farther than to where it puts in.
    const left = boat.toBerth;
    let [gone, pace] = [0, boat.pace];
    for (let time = step; time <= ahead; time += step) {
      const other = whereAt(time);
      staying = Math.min(staying, hullsApart(here, other));
      pace = Math.min(pace + CONFIG.gather * step, 1);
      gone = Math.min(gone + boat.speed * pace * step, left);
      boat.route.at(boat.along + gone, mine);
      mine.yaw = boat.route.headingAt(boat.along + gone);
      going = Math.min(going, hullsApart(mine, other));
    }
    return going < gap && staying >= going;
  }
}
