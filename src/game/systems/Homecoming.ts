import {
  BY_DAY,
  GOING_HOME,
  leavesAt,
  LINGERING,
  patienceOf,
  type VillageHour,
} from '../../data/evening';
import { DAY_BEGINS } from '../../data/day';
import { FOLK_CONFIG as CONFIG, type FolkTask } from '../../data/folk';
import { createRandom } from '../../utils/createRandom';
import type { Visitor } from '../entities/Fauna/AnimalBody';
import type { Folk } from '../entities/Folk/Folk';
import type { HomeRoads, HouseDoor } from '../navigation/HomeRoads';
import type { Bounds, CollisionWorld } from '../physics/CollisionWorld';
import type { DoorWatch } from './DoorWatch';
import type { Hush } from './Hush';

/** Somebody of the crowd, and what is known of when and how they go home. */
interface Commuter {
  readonly person: Folk;
  readonly byDay: boolean;
  /** At this time of the day they set off. */
  readonly leaves: number;
  /** Where they are bumped into while they work. */
  readonly room: Bounds;
  /** There is no way home for them on foot: they go once nobody looks. */
  stuck: boolean;
  /** Where their body was put last while they walk; null while nobody is near. */
  body: { readonly x: number; readonly z: number } | null;
}

/** They swim, or pray in the hall over the steps: they go once nobody looks. */
const STAYING: readonly FolkTask[] = ['swim', 'float', 'kneel', 'chant'];
/** Whoever walks is bumped into by a player who is so near; their body keeps so close to them. */
const BUMP = { near: 9, room: 2 } as const;
/** So close to the end of the way the door is opened. */
const AT_DOOR = 2.6;
/** Late at night, once everybody sleeps, whoever is still out is only looked for from so near. */
const STRAGGLER = 26;
/** Nobody has to see where all of them were later than so long after the last has set off. */
const SETTLED = GOING_HOME.late[1] + 100;
/** Ways home that are looked for in one step. */
const PLANS = 2;

/**
 * Sees everybody of the crowd home in the evening. Each of them sets off at a time of their own and
 * walks, wherever that can be seen, to the door of their house or out along a road; far from the
 * player they are as far on their way as the hour says. In the morning they are back, where nobody
 * looks. Without roads, or for whoever cannot get to one, home is where nobody looks as well.
 */
export class Homecoming {
  readonly #world: CollisionWorld;
  readonly #roads: HomeRoads | null;
  readonly #hush: Hush;
  readonly #doors: DoorWatch | null;
  readonly #commuters: Commuter[] = [];
  /** How many have gone in by each door. */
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
    this.#commuters.push({ person, byDay, leaves, room, stuck, body: null });
  }

  /**
   * One step, before anybody moves. `fresh` is the very first, in which nobody has been seen yet.
   * Without an `hour` they go when it is `dark`, or when everybody sleeps.
   */
  update(dt: number, visitor: Visitor, hour: VillageHour | null, dark: boolean, fresh: boolean) {
    this.#plans = PLANS;
    // Long before the first of them sets off.
    this.#roads?.prepare();
    if (hour) {
      if (hour.time < GOING_HOME.outdoors[0]) this.#kept = 0;
      else if (hour.wakeful) this.#kept = hour.time;
    }
    for (const commuter of this.#commuters) {
      const { person } = commuter;
      const due = this.#isDue(commuter, hour, dark);
      if (due && person.atWork) this.#sendHome(commuter, hour, fresh);
      else if (!due && !person.atWork) this.#callBack(commuter, fresh);
      if (person.trip && !person.home) this.#seeHome(dt, commuter, visitor, fresh);
    }
  }

  /** Whether it is time to go, or to be, home. */
  #isDue(commuter: Commuter, hour: VillageHour | null, dark: boolean): boolean {
    const { byDay } = commuter;
    if (!hour) return this.#hush.asleep || (dark && byDay);
    const { time, wakeful } = hour;
    if (byDay) return time >= commuter.leaves && (time < DAY_BEGINS.dawn || dark);
    return !wakeful && time >= this.#timeOf(commuter) && time < DAY_BEGINS.dawn;
  }

  #timeOf({ byDay, leaves, person }: Commuter): number {
    if (byDay || this.#kept === 0) return leaves;
    return Math.max(leaves, this.#kept + LINGERING * patienceOf(person.placement.seed + 1));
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
      if (this.#plans <= 0 && !fresh) return;
      this.#plans -= 1;
      const random = createRandom(person.placement.seed);
      const trip = this.#roads.leadHome(person, random, (door) => this.#within.get(door) ?? 0);
      if (trip) {
        if (trip.door) this.#within.set(trip.door, (this.#within.get(trip.door) ?? 0) + 1);
        const far = this.#hush.isFar(person.x, person.z);
        const since = fresh || far ? hour.time - this.#timeOf(commuter) : 0;
        person.setOff(trip);
        person.hurry(since);
        this.#sink(commuter);
        return;
      }
      commuter.stuck = true;
    }
    if (fresh || !this.#hush.sees(person.x, person.z)) this.#vanish(commuter);
  }

  /** On the way: near the player they walk by themselves, and elsewhere time passes for them. */
  #seeHome(dt: number, commuter: Commuter, visitor: Visitor, fresh: boolean): void {
    const { person } = commuter;
    const { trip } = person;
    if (!trip) return;
    const away = Math.hypot(person.x - visitor.x, person.z - visitor.z);
    if (away > CONFIG.reach) person.hurry(dt);
    this.#embody(commuter, away < BUMP.near);
    const { blind, asleep } = this.#hush;
    const unseen = !this.#hush.sees(person.x, person.z);
    const arrived = person.left <= 0;
    if (trip.door && person.left < AT_DOOR && !fresh) this.#doors?.open(trip.door);
    // Through the door they are gone; whoever lives beyond walks on once nobody looks.
    const gone = arrived && (trip.door !== null || unseen);
    if (blind || gone || (asleep && unseen && away > STRAGGLER)) this.#vanish(commuter);
  }

  #callBack(commuter: Commuter, fresh: boolean): void {
    const { person, room } = commuter;
    const { x, z } = person.placement;
    const seen = this.#hush.sees(x, z) || (!person.home && this.#hush.sees(person.x, person.z));
    if (seen && !fresh) return;
    const door = person.trip?.door;
    if (door) this.#within.set(door, (this.#within.get(door) ?? 1) - 1);
    person.comeBack();
    commuter.body = null;
    this.#world.moveMover(person.solid, room);
    person.rise();
  }

  /** Indoors, or out of the picture. */
  #vanish(commuter: Commuter): void {
    commuter.person.home = true;
    this.#sink(commuter);
  }

  #sink(commuter: Commuter): void {
    commuter.body = null;
    commuter.person.sink();
  }

  /** Nobody walks through somebody who is on their way home: near the player they are solid. */
  #embody(commuter: Commuter, near: boolean): void {
    const { person, body } = commuter;
    if (!near) {
      this.#sink(commuter);
      return;
    }
    const { x, z } = person;
    if (body && Math.hypot(x - body.x, z - body.z) < BUMP.room / 2) return;
    commuter.body = { x, z };
    const { room } = BUMP;
    this.#world.moveMover(person.solid, {
      minX: x - room,
      maxX: x + room,
      minZ: z - room,
      maxZ: z + room,
    });
    person.rise();
  }
}
