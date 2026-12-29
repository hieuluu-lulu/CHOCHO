import { FOLK_CONFIG } from '../../../data/folk';
import { SHELTER_CONFIG } from '../../../data/storm';
import { createRandom } from '../../../utils/createRandom';
import type { HomeRoads, HomeTrip, HouseDoor } from '../../navigation/HomeRoads';
import type { Shelters, ShelterTrip } from '../../navigation/Shelters';
import type { Spot } from '../../navigation/Spot';
import type { DoorWatch } from '../../systems/DoorWatch';
import type { Hush } from '../../systems/Hush';
import type { Kid } from '../football/Kid';
import type { Walker } from './Walker';

/** How people of the village get home, and through which doors. */
export interface WaysHome {
  readonly roads: Pick<HomeRoads, 'leadHome'>;
  readonly doors: Pick<DoorWatch, 'open'>;
  /** Where it stays dry; left out where nobody plays out in the rain. */
  readonly shelters?: Pick<Shelters, 'lead'> | null;
}

/** What people who play in the open go by: whether it is night, or storms, and who looks. */
export type Heavens = Pick<Hush, 'asleep' | 'blind' | 'sees' | 'storm' | 'clap'>;

/** Somebody who plays out in the open by day, and has a bed somewhere. */
export interface Homegoer {
  readonly body: Kid;
  /** Where they play, and are again in the morning. */
  readonly home: Spot;
  /** Lets go of what they are doing, a step at a time. Returns whether they are ready to leave. */
  getReady(dt: number): boolean;
  /**
   * Off along these corners; whoever plays with them moves them on, step by step. Once there they
   * turn to face `yaw`, if there is anything to look at.
   */
  setOut(way: readonly Spot[], pace: number, yaw?: number): void;
  readonly arrived: boolean;
  /** Back where they play, all at once: nobody has seen it. */
  comeBack(): void;
  /**
   * Somebody stands and waits where they play. Whoever can sets out from where nobody looks, and
   * comes on their own feet; returns whether they did.
   */
  comeOnFoot?(sees: (spot: Spot) => boolean): boolean;
  /** They have walked back to where they play, and go on with it; as if nobody had seen it if not. */
  settle?(): void;
}

/** What the rain has somebody do: run for a roof, wait under it, and walk back. */
export type Cover = 'runs' | 'under' | 'returns';

/** People whom a storm drives under a roof, for whoever shows them. */
export interface Drenchable {
  /** What the rain has one of them do; null while they do what they always do. */
  coverOf(index: number): Cover | null;
  /** How much they still start at the last clap, from 1 to 0. */
  readonly clap: number;
}

type Whereabouts = 'here' | 'leaving' | 'gone' | 'under' | 'returning';

/** One of them, and where they have got to. */
interface Outing {
  at: Whereabouts;
  /** Whether it is time to be off, and since when it is, or is not any more. */
  goes: boolean;
  since: number;
  trip: HomeTrip | null;
  /** The roof they have run to; theirs until they are back. */
  refuge: ShelterTrip | null;
  /** There is no way to anywhere dry: they stay, and hold their hands over their head. */
  stuck: boolean;
}

/** One after another they are on their feet: within so many seconds, and sooner in a storm. */
const STAGGER = { evening: 5, storm: 1.8, after: 4 } as const;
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
    setOut(way, pace, yaw = walker.body.facing) {
      walker.go(way, { ...(way.at(-1) ?? walker.body), yaw }, 'idle', pace);
    },
    get arrived() {
      return walker.mood === 'idle';
    },
    comeBack() {
      walker.put(walker.home, 'idle');
    },
    settle() {
      const { home, body } = walker;
      // The last step, and round to the others.
      walker.go([home], home, 'idle', Math.max(body.awayFrom(home.x, home.z), PACE.least));
    },
  };
}

/**
 * Sees everybody home who plays out in the open, once it gets dark: each finishes what they are at,
 * and walks to the door of a house, or out along a road, where the player can watch them all the
 * way. In the morning they are back, where nobody looks. Only whoever has no way home, and
 * everybody while the player's own eyes are shut, is gone without a step.
 *
 * In a thunderstorm they run to the nearest roof instead, wait there until it is over, and walk
 * back to their game.
 */
export class Homegoers implements Drenchable {
  readonly #people: readonly Homegoer[];
  readonly #hush: Heavens;
  readonly #ways: WaysHome | null;
  readonly #seed: number;
  readonly #outings: readonly Outing[];

  /** `seed` tells them apart from those of other games: it says who lives where. */
  constructor(people: readonly Homegoer[], hush: Heavens, ways: WaysHome | null, seed: number) {
    this.#people = people;
    this.#hush = hush;
    this.#ways = ways;
    this.#seed = seed;
    this.#outings = people.map(() => ({
      ...{ at: 'here', goes: false, since: 0, trip: null, refuge: null, stuck: false },
    }));
  }

  /** Whether anybody has left, or is about to: then there is no game to be had. */
  get left(): boolean {
    return this.#outings.some(({ at }) => at !== 'here');
  }

  /** Whether somebody is behind their door, and nowhere to be seen. */
  isGone(index: number): boolean {
    return this.#outings[index]?.at === 'gone';
  }

  /** Whether somebody is out and about on their own feet: on their way home, or from the rain. */
  isLeaving(index: number): boolean {
    const at = this.#outings[index]?.at;
    return at === 'leaving' || at === 'under' || at === 'returning';
  }

  get clap(): number {
    return this.#hush.clap;
  }

  coverOf(index: number): Cover | null {
    const { at, refuge, stuck } = this.#outings[index] ?? {};
    if (at === 'under') return 'under';
    if (at === 'returning') return 'returns';
    if (at === 'leaving') return refuge || this.#hush.storm ? 'runs' : null;
    return stuck === true && this.#hush.storm ? 'runs' : null;
  }

  /** One step; `late` while it is no time to be out and play, for all or for one of them. */
  step(dt: number, late: boolean | ((index: number) => boolean)): void {
    // No more than one looks for their way in a step.
    let looked = false;
    this.#people.forEach((person, index) => {
      const outing = this.#outings[index];
      if (!outing) return;
      const goes = typeof late === 'boolean' ? late : late(index);
      if (goes !== outing.goes) [outing.goes, outing.since, outing.stuck] = [goes, 0, false];
      outing.since += dt;
      if (outing.refuge) {
        this.#keepDry(person, outing, outing.refuge, index);
        return;
      }
      if (!goes) {
        if (outing.at !== 'here') this.#callBack(person, outing);
      } else if (outing.at === 'leaving') this.#seeHome(person, outing);
      else if (outing.at === 'here') {
        if (this.#hush.blind) outing.at = 'gone';
        else if (!looked && outing.since >= this.#patience(index) && person.getReady(dt)) {
          looked = true;
          this.#sendOff(person, outing, index);
        }
      }
    });
  }

  /** Everybody is back at their place, whatever the hour. */
  reset(): void {
    this.#people.forEach((person, index) => {
      const outing = this.#outings[index];
      if (!outing) return;
      outing.since = 0;
      if (outing.at !== 'here') this.#comeBack(person, outing);
    });
  }

  #patience(index: number): number {
    const all = this.#hush.storm ? STAGGER.storm : STAGGER.evening;
    return (all * index) / Math.max(this.#people.length, 1);
  }

  #sendOff(person: Homegoer, outing: Outing, index: number): void {
    const random = createRandom(this.#seed + index * 31);
    const { x, z } = person.body;
    const { storm } = this.#hush;
    const { run } = SHELTER_CONFIG;
    const pace = PACE.spread * random() + (storm ? run.child : PACE.least);
    if (storm && this.#ways?.shelters) {
      if (outing.stuck) return;
      outing.refuge = this.#ways.shelters.lead({ x, z }, this.#seed + index);
      outing.stuck = !outing.refuge;
      if (!outing.refuge) return;
      outing.at = 'leaving';
      person.setOut(outing.refuge.way.corners, pace, outing.refuge.yaw);
      return;
    }
    const trip = this.#ways?.roads.leadHome({ x, z }, random, this.#takenOf) ?? null;
    if (!trip) {
      // Nobody has built a way from here: they wait until nobody looks.
      if (!this.#hush.sees(x, z)) outing.at = 'gone';
      return;
    }
    outing.trip = trip;
    outing.at = 'leaving';
    person.setOut(trip.way.corners, pace);
  }

  /** How many of them live behind a door already. */
  readonly #takenOf = ({ id }: HouseDoor): number =>
    this.#outings.filter(({ trip }) => trip?.door?.id === id).length;

  /** To the roof, under it for as long as it storms, and back to where they were. */
  #keepDry(person: Homegoer, outing: Outing, refuge: ShelterTrip, index: number): void {
    const { storm, blind } = this.#hush;
    const { body, home } = person;
    if (blind && !storm) {
      this.#comeBack(person, outing);
      return;
    }
    const { door } = refuge;
    switch (outing.at) {
      case 'leaving':
        if (door && body.awayFrom(door.x, door.z) < AT_DOOR) this.#ways?.doors.open(door);
        if (!person.arrived) return;
        [outing.at, outing.since] = [door ? 'gone' : 'under', 0];
        return;
      case 'under':
      case 'gone': {
        if (storm) outing.since = 0;
        const pause = (STAGGER.after * (index + 1)) / this.#people.length;
        if (storm || outing.since < pause) return;
        if (outing.goes) {
          // Meanwhile it has got dark: home from here.
          this.#leaveRoof(outing);
          if (outing.at === 'under') outing.at = 'here';
          return;
        }
        if (!this.#hush.sees(body.x, body.z) && !this.#hush.sees(home.x, home.z)) {
          this.#comeBack(person, outing);
          return;
        }
        const { least, spread } = SHELTER_CONFIG.back;
        const random = createRandom(this.#seed + index * 53);
        refuge.leave();
        outing.at = 'returning';
        person.setOut([...refuge.way.corners].reverse(), least + spread * random());
        return;
      }
      case 'returning':
        if (door && body.awayFrom(door.x, door.z) < AT_DOOR) this.#ways?.doors.open(door);
        if (!person.arrived) return;
        [outing.at, outing.refuge] = ['here', null];
        if (person.settle) person.settle();
        else person.comeBack();
        return;
      case 'here':
        outing.refuge = null;
    }
  }

  #seeHome({ body, arrived }: Homegoer, outing: Outing): void {
    const { trip } = outing;
    const { blind, asleep } = this.#hush;
    const unseen = !this.#hush.sees(body.x, body.z);
    const end = trip?.way.corners.at(-1);
    if (trip?.door && end && body.awayFrom(end.x, end.z) < AT_DOOR)
      this.#ways?.doors.open(trip.door);
    // Whoever lives beyond the last house walks on once nobody looks.
    if (blind || (unseen && asleep) || (arrived && (trip?.door != null || unseen)))
      outing.at = 'gone';
  }

  #callBack(person: Homegoer, outing: Outing): void {
    const { home, body } = person;
    const seen = (spot: Spot): boolean => this.#hush.sees(spot.x, spot.z);
    const leaving = outing.at === 'leaving';
    if (leaving && seen(body)) return;
    if (!seen(home)) {
      this.#comeBack(person, outing);
      return;
    }
    if (leaving || person.comeOnFoot?.(seen) !== true) return;
    [outing.at, outing.trip] = ['here', null];
  }

  #comeBack(person: Homegoer, outing: Outing): void {
    this.#leaveRoof(outing);
    [outing.at, outing.trip] = ['here', null];
    person.comeBack();
  }

  #leaveRoof(outing: Outing): void {
    outing.refuge?.leave();
    outing.refuge = null;
  }
}
