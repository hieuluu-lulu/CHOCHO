import { FOLK_CONFIG } from '../../../data/folk';
import { createRandom } from '../../../utils/createRandom';
import type { HomeRoads, HomeTrip, HouseDoor } from '../../navigation/HomeRoads';
import type { Spot } from '../../navigation/Spot';
import type { DoorWatch } from '../../systems/DoorWatch';
import type { Hush } from '../../systems/Hush';
import type { Kid } from '../football/Kid';
import type { Walker } from './Walker';

/** How people of the village get home, and through which doors. */
export interface WaysHome {
  readonly roads: Pick<HomeRoads, 'leadHome'>;
  readonly doors: Pick<DoorWatch, 'open'>;
}

/** Somebody who plays out in the open by day, and has a bed somewhere. */
export interface Homegoer {
  readonly body: Kid;
  /** Where they play, and are again in the morning. */
  readonly home: Spot;
  /** Lets go of what they are doing, a step at a time. Returns whether they are ready to leave. */
  getReady(dt: number): boolean;
  /** Off along these corners; whoever plays with them moves them on, step by step. */
  setOut(way: readonly Spot[], pace: number): void;
  readonly arrived: boolean;
  /** Back where they play, all at once: nobody has seen it. */
  comeBack(): void;
  /**
   * Somebody stands and waits where they play. Whoever can sets out from where nobody looks, and
   * comes on their own feet; returns whether they did.
   */
  comeOnFoot?(sees: (spot: Spot) => boolean): boolean;
}

type Whereabouts = 'here' | 'leaving' | 'gone';

/** One after another they are on their feet: within so many seconds. */
const STAGGER = 5;
/** So close to the end of the way the door is opened. */
const AT_DOOR = 2.6;
/** Children do not dawdle on the way, but not one of them is as quick as the next. */
const PACE = { least: FOLK_CONFIG.homeward.child, spread: 0.35 } as const;

/** One of those who play along in a game of the village, who gets home on their own feet. */
export function walkerGoesHome<Mood extends string>(walker: Walker<Mood>): Homegoer {
  return {
    body: walker.body,
    home: walker.home,
    getReady: () => walker.mood === 'idle',
    setOut(way, pace) {
      walker.go(way, { ...(way.at(-1) ?? walker.body), yaw: walker.body.facing }, 'idle', pace);
    },
    get arrived() {
      return walker.mood === 'idle';
    },
    comeBack() {
      walker.put(walker.home, 'idle');
    },
  };
}

/**
 * Sees everybody home who plays out in the open, once it gets dark: each finishes what they are at,
 * and walks to the door of a house, or out along a road, where the player can watch them all the
 * way. In the morning they are back, where nobody looks. Only whoever has no way home, and
 * everybody while the player's own eyes are shut, is gone without a step.
 */
export class Homegoers {
  readonly #people: readonly Homegoer[];
  readonly #hush: Pick<Hush, 'asleep' | 'blind' | 'sees'>;
  readonly #ways: WaysHome | null;
  readonly #seed: number;
  readonly #at: Whereabouts[];
  readonly #trips: (HomeTrip | null)[];
  /** Since when it has been time to go, for each of them. */
  readonly #since: number[];

  /** `seed` tells them apart from those of other games: it says who lives where. */
  constructor(
    people: readonly Homegoer[],
    hush: Pick<Hush, 'asleep' | 'blind' | 'sees'>,
    ways: WaysHome | null,
    seed: number,
  ) {
    this.#people = people;
    this.#hush = hush;
    this.#ways = ways;
    this.#seed = seed;
    this.#at = people.map(() => 'here');
    this.#since = people.map(() => 0);
    this.#trips = people.map(() => null);
  }

  /** Whether anybody has left, or is about to: then there is no game to be had. */
  get left(): boolean {
    return this.#at.some((at) => at !== 'here');
  }

  /** Whether somebody is behind their door, and nowhere to be seen. */
  isGone(index: number): boolean {
    return this.#at[index] === 'gone';
  }

  /** Whether somebody is on their way home just now. */
  isLeaving(index: number): boolean {
    return this.#at[index] === 'leaving';
  }

  /** One step; `late` while it is no time to be out and play, for all or for one of them. */
  step(dt: number, late: boolean | ((index: number) => boolean)): void {
    // No more than one looks for their way in a step.
    let looked = false;
    this.#people.forEach((person, index) => {
      const at = this.#at[index];
      const goes = typeof late === 'boolean' ? late : late(index);
      const since = goes ? (this.#since[index] ?? 0) + dt : 0;
      this.#since[index] = since;
      if (!goes) {
        if (at !== 'here') this.#callBack(person, index);
      } else if (at === 'leaving') this.#seeHome(person, index);
      else if (at === 'here') {
        if (this.#hush.blind) this.#at[index] = 'gone';
        else if (!looked && since >= this.#patience(index) && person.getReady(dt)) {
          looked = true;
          this.#sendOff(person, index);
        }
      }
    });
  }

  /** Everybody is back at their place, whatever the hour. */
  reset(): void {
    this.#people.forEach((person, index) => {
      this.#since[index] = 0;
      if (this.#at[index] === 'here') return;
      this.#at[index] = 'here';
      this.#trips[index] = null;
      person.comeBack();
    });
  }

  #patience(index: number): number {
    return (STAGGER * index) / Math.max(this.#people.length, 1);
  }

  #sendOff(person: Homegoer, index: number): void {
    const random = createRandom(this.#seed + index * 31);
    const { x, z } = person.body;
    const trip = this.#ways?.roads.leadHome({ x, z }, random, this.#takenOf) ?? null;
    if (!trip) {
      // Nobody has built a way from here: they wait until nobody looks.
      if (!this.#hush.sees(x, z)) this.#at[index] = 'gone';
      return;
    }
    this.#trips[index] = trip;
    this.#at[index] = 'leaving';
    person.setOut(trip.way.corners, PACE.least + PACE.spread * random());
  }

  /** How many of them live behind a door already. */
  readonly #takenOf = ({ id }: HouseDoor): number =>
    this.#trips.filter((trip) => trip?.door?.id === id).length;

  #seeHome({ body, arrived }: Homegoer, index: number): void {
    const trip = this.#trips[index];
    const { blind, asleep } = this.#hush;
    const unseen = !this.#hush.sees(body.x, body.z);
    const end = trip?.way.corners.at(-1);
    if (trip?.door && end && body.awayFrom(end.x, end.z) < AT_DOOR)
      this.#ways?.doors.open(trip.door);
    // Whoever lives beyond the last house walks on once nobody looks.
    if (blind || (unseen && asleep) || (arrived && (trip?.door != null || unseen)))
      this.#at[index] = 'gone';
  }

  #callBack(person: Homegoer, index: number): void {
    const { home, body } = person;
    const seen = (spot: Spot): boolean => this.#hush.sees(spot.x, spot.z);
    const leaving = this.#at[index] === 'leaving';
    if (leaving && seen(body)) return;
    if (seen(home)) {
      if (leaving || person.comeOnFoot?.(seen) !== true) return;
    } else person.comeBack();
    this.#at[index] = 'here';
    this.#trips[index] = null;
  }
}
