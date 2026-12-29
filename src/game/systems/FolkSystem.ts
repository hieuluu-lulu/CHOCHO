import type { VillageHour } from '../../data/evening';
import { boundsOf, FOLK_CONFIG as CONFIG, type FolkGroup, type FolkTask } from '../../data/folk';
import { WAKING } from '../../data/waking';
import { createRandom } from '../../utils/createRandom';
import { hashString } from '../../utils/hashString';
import type { Visitor } from '../entities/Fauna/AnimalBody';
import { Folk } from '../entities/Folk/Folk';
import type { HomeRoads } from '../navigation/HomeRoads';
import type { Shelters } from '../navigation/Shelters';
import type { Spot } from '../navigation/Spot';
import type { Bounds, CollisionWorld } from '../physics/CollisionWorld';
import { BellClearing } from './BellClearing';
import type { DoorWatch } from './DoorWatch';
import { Homecoming } from './Homecoming';
import { Hush } from './Hush';
import type { Passerby } from './Passerby';
import { Residents } from './Residents';
import { Sheltering } from './Sheltering';

/** Fixes everything the crowd does at random. */
const FOLK_SEED = 51;
/** What they stand on is looked for from this far above the land: a pavement, a quay. */
const STEP_UP = 0.9;

interface Company {
  readonly group: FolkGroup;
  /** Everywhere their ways take them. */
  readonly bounds: Bounds;
  readonly people: readonly Folk[];
}

/**
 * The people of fields and streets. They go about their work in fixed steps, with chance from a
 * seed, wherever the player is near enough to see them. Nothing hangs on them; they only are
 * there, wait when somebody stands in their way, make way for a bicycle that rings, and wave back.
 * In the evening they go home, see `Homecoming`.
 */
export class FolkSystem {
  readonly groups: readonly Company[];
  readonly #onKnock: (spot: Spot) => void;
  readonly #clearing: BellClearing;
  readonly #homecoming: Homecoming;
  readonly #residents: Residents;
  /** Null where there is no roof to run to. */
  readonly #sheltering: Sheltering | null;
  /** Whether it is dark: then the fields and the beach are left alone. */
  night = false;
  /** Nobody has been seen yet: whoever is out goes without waiting to be out of sight. */
  #fresh = true;

  /**
   * `onKnock` is told when a monk knocks on the wooden fish, and where. `hush` knows when
   * everybody goes to bed, and when it storms; `roads` how they get home, `doors` which of them are
   * open, and `shelters` where it stays dry.
   */
  constructor(
    world: CollisionWorld,
    groups: readonly FolkGroup[],
    onKnock: (spot: Spot) => void = () => undefined,
    hush = new Hush(),
    roads: HomeRoads | null = null,
    doors: DoorWatch | null = null,
    shelters: Shelters | null = null,
  ) {
    this.#onKnock = onKnock;
    this.#homecoming = new Homecoming(world, hush, roads, doors);
    this.#residents = new Residents(hush);
    this.#sheltering = shelters && new Sheltering(world, hush, shelters, doors);
    this.#clearing = new BellClearing(world);
    // Chance of their own: what one company does has nothing to do with who else there is.
    this.groups = groups.map((group) => {
      const random = createRandom(FOLK_SEED + hashString(group.id));
      const { level } = group;
      const people = group.people.map((placement) => {
        // Whoever lies in a deckchair is in it, not on top of it; in bed it is the other way round.
        const up = placement.task === 'lounge' ? 0 : STEP_UP;
        const bed = placement.task === 'sleep' ? (placement.seat ?? 0) : 0;
        const floor = level === undefined ? undefined : level + bed;
        const heightAt = (x: number, z: number, from?: number): number => {
          // On their way somewhere they step down from wherever that is.
          if (from !== undefined) return world.groundHeight(x, z, 0.1, from + CONFIG.step);
          return floor ?? world.groundHeight(x, z, 0.1, world.terrainHeight(x, z) + up);
        };
        return new Folk(placement, random, heightAt);
      });
      return { group, bounds: boundsOf(group), people };
    });
    // Nobody is to stand on somebody else: the ground was looked for before any of them is solid.
    for (const { group, bounds, people } of this.groups) {
      // As far as they go when they make way for somebody.
      const { room: reach } = CONFIG.bell;
      const room = {
        minX: bounds.minX - reach,
        maxX: bounds.maxX + reach,
        minZ: bounds.minZ - reach,
        maxZ: bounds.maxZ + reach,
      };
      for (const person of people) {
        if (group.distant !== true) world.addMover(person.solid, room);
        if (group.household === true) continue;
        const afloat = group.distant === true || group.level !== undefined;
        this.#homecoming.add(person, room, group.late === true, afloat);
        if (group.distant !== true) this.#sheltering?.add(person, room);
      }
      if (group.household === true) this.#residents.add(people);
    }
  }

  /** How many there are in fields and streets; the families in their houses are not among them. */
  get count(): number {
    return this.#crowd.length;
  }

  get #crowd(): Folk[] {
    return this.groups.flatMap(({ group, people }) => (group.household === true ? [] : people));
  }

  /** One step, after the player has moved. Without an `hour` they go home when it is dark. */
  update(dt: number, visitor: Visitor, hour: VillageHour | null = null): void {
    this.#homecoming.update(dt, visitor, hour, this.night, this.#fresh);
    this.#residents.update(hour, this.#fresh);
    this.#sheltering?.update(dt, visitor);
    this.#fresh = false;
    const clearing = this.#clearing.begin(dt);
    for (const { group, bounds, people } of this.groups) {
      const { minX, maxX, minZ, maxZ } = bounds;
      const away = Math.hypot(
        Math.max(minX - visitor.x, 0, visitor.x - maxX),
        Math.max(minZ - visitor.z, 0, visitor.z - maxZ),
      );
      const near = away <= CONFIG.reach;
      for (const person of people) {
        if (person.home) continue;
        // Whoever is on the way home may be anywhere by now.
        const own = person.trip !== null;
        const here = own ? Math.hypot(person.x - visitor.x, person.z - visitor.z) : away;
        // Nobody is left standing beside their work because whoever rang is gone in a flash.
        const far = own ? here > CONFIG.reach : !near;
        if (far && !person.aside.active) continue;
        if (clearing && here < CONFIG.bell.hears && group.distant !== true)
          this.#clearing.ask(person, visitor);
        person.update(dt, visitor);
        if (person.knocked) this.#onKnock(person);
      }
    }
    this.#clearing.attend(dt, visitor);
  }

  /** Others with their feet on the ground, who are moved elsewhere: they hear the bell as well. */
  join(people: Iterable<Passerby>): void {
    this.#clearing.join(people);
  }

  /** Asks some of them to step out of the way that somebody looks, or goes. */
  clear(people: Iterable<Passerby>, way: Visitor): void {
    this.#clearing.askAll(people, way);
  }

  /** Those who have joined. */
  get others(): readonly Passerby[] {
    return this.#clearing.others;
  }

  /** The player rings the bell of the bicycle: whoever is in front of it makes way. */
  ring(): void {
    this.#clearing.ring();
  }

  /** Shakes whoever sleeps close to a spot. Returns where they lie; null if nobody does. */
  rouse(x: number, z: number): Folk | null {
    let nearest: Folk | null = null;
    let least: number = WAKING.reach;
    for (const { people } of this.groups)
      for (const person of people) {
        if (person.home || !person.waking) continue;
        const away = Math.hypot(person.x - x, person.z - z);
        if (away < least) [nearest, least] = [person, away];
      }
    nearest?.waking?.rouse();
    return nearest;
  }

  /** The player waves: whoever is near waves back. */
  hail(x: number, z: number): void {
    for (const { people } of this.groups)
      for (const person of people) if (!person.home) person.hail(x, z);
  }

  /** A clap of thunder, right overhead: whoever is so near to a spot jumps. */
  startle(x: number, z: number, reach: number): void {
    for (const { people } of this.groups)
      for (const person of people)
        if (Math.hypot(person.x - x, person.z - z) < reach) person.flinch();
  }

  /** Everybody who does something, wherever they are. */
  doing(task: FolkTask): Folk[] {
    return this.groups.flatMap(({ people }) =>
      people.filter(({ placement }) => placement.task === task),
    );
  }

  /** For the debug panel. */
  describe(info: Record<string, number | string | boolean>): void {
    info['folk.count'] = this.count;
    const crowd = this.#crowd;
    info['folk.home'] = crowd.filter(({ home }) => home).length;
    info['folk.homeward'] = crowd.filter(({ home, trip }) => !home && trip).length;
    info['folk.sheltering'] = this.#sheltering?.away ?? 0;
    info['folk.exposed'] = this.#sheltering?.exposed ?? 0;
    info['folk.others'] = this.others.length;
    info['folk.aside'] = [...crowd, ...this.others].filter(({ aside }) => aside.active).length;
    info['folk.asleep'] = this.doing('sleep').filter(({ home }) => !home).length;
  }
}
