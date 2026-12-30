import {
  BY_DAY,
  goesBy,
  INDOORS,
  leavesAt,
  LINGERING,
  patienceOf,
  PLANNING,
  type VillageHour,
} from '../../data/evening';
import { DAY_BEGINS } from '../../data/day';
import { FOLK_CONFIG as CONFIG, type FolkTask } from '../../data/folk';
import { createRandom } from '../../utils/createRandom';
import type { Visitor } from '../entities/Fauna/AnimalBody';
import type { Folk } from '../entities/Folk/Folk';
import type { HomeRoads, HomeTrip, HouseDoor } from '../navigation/HomeRoads';
import type { Bounds, CollisionWorld } from '../physics/CollisionWorld';
import type { DoorWatch } from './DoorWatch';
import type { Hush } from './Hush';
import { LooseBody } from './LooseBody';

/** Somebody of the crowd, and what is known of when and how they go home. */
interface Commuter {
  readonly person: Folk;
  readonly byDay: boolean;
  /** At this time of the day they set off, unless they have far to go. */
  readonly leaves: number;
  /** So many seconds they leave themselves for the way. */
  readonly spare: number;
  /** Which side of the road they keep to, from -1 to 1. */
  readonly side: number;
  /** What one bumps into. */
  readonly body: LooseBody;
  /** There is no way home for them on foot: they go once nobody looks. */
  stuck: boolean;
  /** Where they live tonight, and when they have to go to be there in time; null until known. */
  plan: { readonly trip: HomeTrip; readonly leaves: number } | null;
  /** The end of the road that they go to, or past; null for whoever has a door. */
  end: string | null;
  /** They are past that end, and walk on until they are out of sight. */
  goesOn: boolean;
}

const REST = { plan: null, end: null, goesOn: false } as const;
/** They swim, or pray in the hall over the steps: they go once nobody looks. */
const STAYING: readonly FolkTask[] = ['swim', 'float', 'kneel', 'chant'];
/** So close to the end of the way the door is opened. */
const AT_DOOR = 2.6;
/** Later than this all of them are at home already, for whoever only comes to the village then. */
const SETTLED = INDOORS.door;
/** Ways home that are looked for in one step. */
const PLANS = 2;
/** They leave so many seconds for whatever is in the way, and do not all arrive at once. */
const SPARE = { least: 6, spread: 38, guests: 12 } as const;
/** Whoever walks on past the end of a road is lost sight of so far from the player. */
const PARTING = 40;
/** Whoever has moved farther than this from where their way home begins looks for another. */
const STRAYED = 0.3;

/**
 * Sees everybody of the crowd home in the evening. In the afternoon it is settled who lives where;
 * each of them sets off at a time of their own, early enough to be there before it is dark, and
 * walks all the way to the door of their house, or out along a road, on and on for as long as
 * somebody looks after them; far
 * from the player they are as far on their way as the hour says. In the morning they are back,
 * where nobody looks. Without roads, or for whoever cannot get to one, home is where nobody looks
 * as well.
 */
export class Homecoming {
  readonly #world: CollisionWorld;
  readonly #roads: HomeRoads | null;
  readonly #hush: Hush;
  readonly #doors: DoorWatch | null;
  readonly #commuters: Commuter[] = [];
  /** How many live behind each door tonight. */
  readonly #within = new Map<HouseDoor, number>();
  /** Until when the village has stayed up tonight; 0 if nothing keeps it. */
  #kept = 0;
  #plans = 0;

  constructor(world: CollisionWorld, hush: Hush, roads: HomeRoads | null, doors: DoorWatch | null) {
    this.#world = world;
    this.#hush = hush;
    this.#roads = roads;
    this.#doors = doors;
  }

  /** `late`: they have guests; `afloat`: they are where no road leads to. */
  add(person: Folk, room: Bounds, late: boolean, afloat: boolean): void {
    const { task, seed, robe } = person.placement;
    const leaves = leavesAt(task, seed, late);
    const byDay = BY_DAY.includes(task);
    // Monks live where they are, and nobody walks away from where there is only water.
    const stuck = robe === 'monk' || afloat || STAYING.includes(task);
    const body = new LooseBody(this.#world, person, room);
    const spare = SPARE.least + (late ? SPARE.guests : SPARE.spread) * patienceOf(seed + 2);
    const side = createRandom(seed)() * 2 - 1;
    this.#commuters.push({ person, byDay, leaves, spare, side, body, stuck, ...REST });
  }

  /**
   * One step, before anybody moves. `fresh` is the very first, in which nobody has been seen yet.
   * Without an `hour` they go when it is `dark`, or when everybody sleeps.
   */
  update(dt: number, visitor: Visitor, hour: VillageHour | null, dark: boolean, fresh: boolean) {
    this.#plans = PLANS;
    // Long before the first of them sets off.
    this.#roads?.prepare();
    const evening = hour !== null && hour.time >= PLANNING && hour.time < DAY_BEGINS.dawn;
    if (!evening) this.#forget();
    else if (hour.wakeful) this.#kept = hour.time;
    for (const commuter of this.#commuters) {
      const { person } = commuter;
      // Whoever has run from the rain is seen to elsewhere until they are back.
      if (person.shelter !== null) continue;
      if (evening && person.atWork && (!fresh || hour.time <= SETTLED))
        this.#settle(commuter, fresh);
      const due = this.#isDue(commuter, hour, dark);
      if (due && person.atWork) this.#sendHome(commuter, hour, fresh);
      else if (!due && !person.atWork) this.#callBack(commuter, fresh);
      if (person.trip && !person.home) this.#seeHome(dt, commuter, visitor, fresh);
    }
  }

  /** Whether it is time to go, or to be, home. */
  #isDue(commuter: Commuter, hour: VillageHour | null, dark: boolean): boolean {
    const { byDay } = commuter;
    const leaves = this.#timeOf(commuter);
    if (!hour) return this.#hush.asleep || (dark && byDay);
    const { time, wakeful } = hour;
    if (byDay) return time >= leaves && (time < DAY_BEGINS.dawn || dark);
    return !wakeful && time >= leaves && time < DAY_BEGINS.dawn;
  }

  #timeOf({ byDay, leaves, person, plan }: Commuter): number {
    const least = Math.min(leaves, plan?.leaves ?? Infinity);
    if (byDay || this.#kept === 0) return least;
    return Math.max(least, this.#kept + LINGERING * patienceOf(person.placement.seed + 1));
  }

  /** Finds out where somebody lives, a few of them in a step. */
  #settle(commuter: Commuter, fresh: boolean): void {
    if (!this.#roads || commuter.plan || commuter.stuck) return;
    if (this.#plans <= 0 && !fresh) return;
    this.#plans -= 1;
    const { person } = commuter;
    const { seed, task } = person.placement;
    const taken = (door: HouseDoor): number => this.#within.get(door) ?? 0;
    // Whoever keeps a stall lives near it, and keeps it open for as long as there is any light.
    const trip = this.#roads.leadHome(person, createRandom(seed), taken, task !== 'sell');
    if (!trip) {
      commuter.stuck = true;
      return;
    }
    if (trip.door) this.#within.set(trip.door, taken(trip.door) + 1);
    const seconds = trip.way.length / person.homeward + commuter.spare;
    const leaves = goesBy(seconds, trip.door === null);
    commuter.plan = { trip, leaves };
  }

  /** It is a new day: in the evening they look for their ways home from wherever they are then. */
  #forget(): void {
    this.#kept = 0;
    if (this.#within.size === 0) return;
    this.#within.clear();
    for (const commuter of this.#commuters) commuter.plan = null;
  }

  #sendHome(commuter: Commuter, hour: VillageHour | null, fresh: boolean): void {
    const { person } = commuter;
    const { blind } = this.#hush;
    const late = hour === null || hour.time > SETTLED;
    if ((fresh && late) || blind) {
      this.#vanish(commuter);
      return;
    }
    if (this.#roads && hour && !commuter.stuck) {
      // It is not known yet where they live: that takes a moment.
      if (!commuter.plan) return;
      const trip = this.#wayOf(commuter, commuter.plan.trip);
      if (trip) {
        const far = this.#hush.isFar(person.x, person.z);
        const since = fresh || far ? hour.time - this.#timeOf(commuter) : 0;
        [commuter.end, commuter.goesOn] = [trip.door ? null : trip.to, false];
        person.setOff(trip);
        person.hurry(since);
        commuter.body.sink();
        return;
      }
      commuter.stuck = true;
    }
    if (fresh || !this.#hush.sees(person.x, person.z)) this.#vanish(commuter);
  }

  /** The way home that was found, from where they are by now. */
  #wayOf({ person, side }: Commuter, trip: HomeTrip): HomeTrip | null {
    const [from] = trip.way.corners;
    const strayed = !from || Math.hypot(person.x - from.x, person.z - from.z) > STRAYED;
    return strayed ? (this.#roads?.leadTo(trip.to, person, side) ?? null) : trip;
  }

  /** On the way: near the player they walk by themselves, and elsewhere time passes for them. */
  #seeHome(dt: number, commuter: Commuter, visitor: Visitor, fresh: boolean): void {
    const { person } = commuter;
    const { trip } = person;
    if (!trip) return;
    const away = Math.hypot(person.x - visitor.x, person.z - visitor.z);
    if (away > CONFIG.reach) person.hurry(dt);
    commuter.body.follow(away);
    const { blind } = this.#hush;
    const unseen = !this.#hush.sees(person.x, person.z);
    const arrived = person.left <= 0;
    if (trip.door && person.left < AT_DOOR && !fresh) this.#doors?.open(trip.door);
    // Through the door they are gone. On the way nobody is lost sight of, wherever the player looks
    // meanwhile; only past the end of the road, and there not from close by.
    const parted = unseen && (arrived || (commuter.goesOn && away > PARTING));
    if (blind || (trip.door ? arrived : parted)) this.#vanish(commuter);
    else if (arrived) this.#walkOn(commuter);
  }

  /** Somebody still looks after them: then they do not stand there, but follow the road. */
  #walkOn(commuter: Commuter): void {
    const { person, side, end } = commuter;
    const on = end === null ? null : this.#roads?.leadOn(end, person, person.yaw, side);
    if (!on) return;
    [commuter.end, commuter.goesOn] = [on.to, true];
    person.setOff(on);
  }

  #callBack(commuter: Commuter, fresh: boolean): void {
    const { person, body } = commuter;
    const { x, z } = person.placement;
    const seen = this.#hush.sees(x, z) || (!person.home && this.#hush.sees(person.x, person.z));
    if (seen && !fresh) return;
    person.comeBack();
    body.settle();
  }

  /** Indoors, or out of the picture. */
  #vanish(commuter: Commuter): void {
    commuter.person.home = true;
    commuter.body.sink();
  }
}
