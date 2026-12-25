import { boundsOf, FOLK_CONFIG as CONFIG, type FolkGroup, type FolkTask } from '../../data/folk';
import { createRandom } from '../../utils/createRandom';
import { hashString } from '../../utils/hashString';
import type { Visitor } from '../entities/Fauna/AnimalBody';
import { Folk } from '../entities/Folk/Folk';
import type { Spot } from '../navigation/Spot';
import type { Bounds, CollisionWorld } from '../physics/CollisionWorld';
import { BellClearing } from './BellClearing';
import { Hush } from './Hush';

/** Fixes everything the crowd does at random. */
const FOLK_SEED = 51;
/** What they stand on is looked for from this far above the land: a pavement, a quay. */
const STEP_UP = 0.9;

/** Work and play that nobody is at in the dark, also on a night on which the village stays up. */
const BY_DAY: readonly FolkTask[] = [
  ...(['plant', 'reap', 'bundle', 'pick', 'water', 'rake'] as const),
  ...(['splash', 'swim', 'float', 'volley', 'lounge', 'play'] as const),
];
/** So far under the ground is the body of somebody who is not there. */
const NOWHERE = -500;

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
 */
export class FolkSystem {
  readonly groups: readonly Company[];
  readonly #onKnock: (spot: Spot) => void;
  readonly #clearing: BellClearing;
  readonly #hush: Hush;
  /** Whether it is dark: then the fields and the beach are left alone. */
  night = false;
  /** Nobody has been seen yet: whoever is out goes without waiting to be out of sight. */
  #fresh = true;

  /**
   * `onKnock` is told when a monk knocks on the wooden fish, and where. `hush` knows when
   * everybody goes to bed.
   */
  constructor(
    world: CollisionWorld,
    groups: readonly FolkGroup[],
    onKnock: (spot: Spot) => void = () => undefined,
    hush = new Hush(),
  ) {
    this.#onKnock = onKnock;
    this.#hush = hush;
    this.#clearing = new BellClearing(world);
    // Chance of their own: what one company does has nothing to do with who else there is.
    this.groups = groups.map((group) => {
      const random = createRandom(FOLK_SEED + hashString(group.id));
      const { level } = group;
      const people = group.people.map((placement) => {
        // Whoever lies in a deckchair is in it, not on top of it.
        const up = placement.task === 'lounge' ? 0 : STEP_UP;
        const heightAt = (x: number, z: number): number =>
          level ?? world.groundHeight(x, z, 0.1, world.terrainHeight(x, z) + up);
        return new Folk(placement, random, heightAt);
      });
      return { group, bounds: boundsOf(group), people };
    });
    // Nobody is to stand on somebody else: the ground was looked for before any of them is solid.
    for (const { group, bounds, people } of this.groups) {
      if (group.distant === true) continue;
      // As far as they go when they make way for somebody.
      const { room: reach } = CONFIG.bell;
      const room = {
        minX: bounds.minX - reach,
        maxX: bounds.maxX + reach,
        minZ: bounds.minZ - reach,
        maxZ: bounds.maxZ + reach,
      };
      for (const person of people) world.addMover(person.solid, room);
    }
  }

  get count(): number {
    return this.groups.reduce((sum, { people }) => sum + people.length, 0);
  }

  /** One step, after the player has moved. */
  update(dt: number, visitor: Visitor): void {
    const clearing = this.#clearing.begin(dt);
    for (const { group, bounds, people } of this.groups) {
      const { minX, maxX, minZ, maxZ } = bounds;
      const away = Math.hypot(
        Math.max(minX - visitor.x, 0, visitor.x - maxX),
        Math.max(minZ - visitor.z, 0, visitor.z - maxZ),
      );
      this.#send(people, this.#fresh || away > CONFIG.draw);
      if (away > CONFIG.reach) continue;
      if (clearing && away < CONFIG.bell.hears && group.distant !== true)
        for (const person of people) this.#clearing.ask(person, visitor);
      for (const person of people) {
        if (person.home) continue;
        person.update(dt, visitor);
        if (person.knocked) this.#onKnock(person);
      }
    }
    this.#fresh = false;
  }

  /**
   * Home when it gets dark, or at bedtime, and back to work in the morning. Nobody is seen to
   * vanish, or to appear out of thin air.
   */
  #send(people: readonly Folk[], unseen: boolean): void {
    const { asleep } = this.#hush;
    for (const person of people) {
      const home = asleep || (this.night && BY_DAY.includes(person.placement.task));
      if (home === person.home) continue;
      if (!unseen && this.#hush.sees(person.x, person.z)) continue;
      person.home = home;
      person.solid.minY += home ? NOWHERE : -NOWHERE;
      person.solid.maxY += home ? NOWHERE : -NOWHERE;
    }
  }

  /** The player rings the bell of the bicycle: whoever is in front of it makes way. */
  ring(): void {
    this.#clearing.ring();
  }

  /** The player waves: whoever is near waves back. */
  hail(x: number, z: number): void {
    for (const { people } of this.groups)
      for (const person of people) if (!person.home) person.hail(x, z);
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
    info['folk.home'] = this.groups.reduce(
      (sum, { people }) => sum + people.filter(({ home }) => home).length,
      0,
    );
  }
}
