import {
  SECRET_CONFIG as CONFIG,
  SECRETS,
  takesTwo,
  type SecretDeed,
  type SecretDefinition,
  type SecretId,
  type SecretSpot,
} from '../../data/secrets';
import type { Spot } from '../navigation/Spot';
import type { ProgressSystem } from './ProgressSystem';

/** Where in an area hidden missions are done. */
export type SecretPlaces = Readonly<
  Partial<Record<SecretSpot, Spot & { readonly radius: number }>>
>;

/** What somebody is seen doing in this step. */
export interface Doings {
  x: number;
  z: number;
  /** How often they have waved, rung the bell and jumped so far: one more is one now. */
  waves: number;
  bells: number;
  hops: number;
  /** On their own feet, on the ground or a floor. */
  afoot: boolean;
  /** Speed on a bicycle that they steer; 0 off it. */
  riding: number;
  barefoot: boolean;
  swimming: boolean;
  floating: boolean;
  basket: boolean;
  flowers: boolean;
  /** Two on one bicycle. */
  double: boolean;
  /** In which boat of the river they sit, or on the ferry; 0 for none. */
  boat: number;
}

export const createDoings = (): Doings => ({
  x: 0,
  z: 0,
  waves: 0,
  bells: 0,
  hops: 0,
  afoot: false,
  riding: 0,
  barefoot: false,
  swimming: false,
  floating: false,
  basket: false,
  flowers: false,
  double: false,
  boat: 0,
});

type Moment = 'wave' | 'bell' | 'hop';
const COUNTERS = { wave: 'waves', bell: 'bells', hop: 'hops' } as const satisfies Record<
  Moment,
  keyof Doings
>;
const MOMENTS: readonly Moment[] = ['wave', 'bell', 'hop'];
const isMoment = (deed: SecretDeed): deed is Moment => MOMENTS.some((each) => each === deed);
const LONG_AGO = 1000;

/**
 * Watches somebody and remembers just enough to say what they have been up to lately. A friend is
 * watched from the first report on: what they did before they came is not done now.
 */
class Watch {
  /** Seconds since each of the things that are over at once. */
  readonly since: Record<Moment, number> = { wave: LONG_AGO, bell: LONG_AGO, hop: LONG_AGO };
  /** Whether it has happened in this very step. */
  readonly now: Record<Moment, boolean> = { wave: false, bell: false, hop: false };
  /** Seconds for which they have been standing still. */
  still = 0;
  readonly #counts: Record<Moment, number>;
  #anchorX: number;
  #anchorZ: number;

  constructor(doings: Readonly<Doings>) {
    const { waves, bells, hops, x, z } = doings;
    this.#counts = { wave: waves, bell: bells, hop: hops };
    [this.#anchorX, this.#anchorZ] = [x, z];
  }

  step(dt: number, doings: Readonly<Doings>): void {
    for (const moment of MOMENTS) {
      const count = doings[COUNTERS[moment]];
      this.now[moment] = count !== this.#counts[moment];
      this.since[moment] = this.now[moment] ? 0 : this.since[moment] + dt;
      this.#counts[moment] = count;
    }
    const moved = Math.hypot(doings.x - this.#anchorX, doings.z - this.#anchorZ);
    if (!doings.afoot || moved > CONFIG.stillness) {
      this.still = 0;
      [this.#anchorX, this.#anchorZ] = [doings.x, doings.z];
    } else this.still += dt;
  }
}

export interface SecretSources {
  readonly progress: Pick<ProgressSystem, 'hasSecret' | 'uncover'>;
  readonly places: SecretPlaces;
  /** Everybody one can talk to, wherever they stand now. */
  readonly people: readonly {
    readonly placement: Spot & { readonly id: string };
    /** Whoever sleeps greets nobody. */
    readonly asleep?: boolean;
    readonly indoors?: boolean;
  }[];
}

const DEFINITIONS: readonly (SecretDefinition & { readonly id: SecretId })[] = SECRETS;

/**
 * Finds out hidden missions. Every step it is told what the player does, and what their friends
 * do; whatever of that is one of the old games is noted, once. The same thing is seen in the window
 * of every friend who takes part, so all of them have found it. It never asks anybody to do
 * something to a dog. Simulation only.
 */
export class SecretSystem {
  readonly #sources: SecretSources;
  /** Seconds for which each has been going on. */
  readonly #held = new Map<SecretId, number>();
  /** How often each has been done in one go. */
  readonly #times = new Map<SecretId, number>();
  /** Whom the player has greeted on this visit. */
  readonly #greeted = new Set<string>();
  #me: Watch | null = null;
  readonly #friends = new Map<number, Watch>();

  constructor(sources: SecretSources) {
    this.#sources = sources;
  }

  /** One step. `friends` are the others by their place in the room; without a room there are none. */
  update(dt: number, me: Readonly<Doings>, friends: ReadonlyMap<number, Readonly<Doings>>): void {
    this.#me ??= new Watch(me);
    this.#me.step(dt, me);
    for (const seat of this.#friends.keys()) if (!friends.has(seat)) this.#friends.delete(seat);
    for (const [seat, doings] of friends) {
      let watch = this.#friends.get(seat);
      if (!watch) this.#friends.set(seat, (watch = new Watch(doings)));
      watch.step(dt, doings);
    }
    if (this.#me.now.wave) this.#greet(me);
    for (const secret of DEFINITIONS)
      if (!this.#sources.progress.hasSecret(secret.id) && this.#isDone(secret, dt, me, friends))
        this.#sources.progress.uncover(secret.id);
  }

  /** Starts over, after the progress was erased. */
  restart(): void {
    this.#held.clear();
    this.#times.clear();
    this.#greeted.clear();
  }

  #isDone(
    secret: SecretDefinition & { readonly id: SecretId },
    dt: number,
    me: Readonly<Doings>,
    friends: ReadonlyMap<number, Readonly<Doings>>,
  ): boolean {
    const { id, deed, hold = 0, times = 1, everybody } = secret;
    const watch = this.#me;
    if (!watch) return false;
    if (everybody)
      return this.#greeted.size > 0 && this.#greeted.size === this.#sources.people.length;
    const here = this.#isThere(secret, me);
    if (isMoment(deed)) {
      if (secret.together !== undefined) {
        // Either of the two may have been first.
        const lately = watch.since[deed] <= CONFIG.atOnce;
        return here && lately && this.#hasCompany(secret, me, friends);
      }
      if (!here || watch.since[deed] > CONFIG.inOneGo) this.#times.delete(id);
      if (!here || !watch.now[deed]) return false;
      const done = (this.#times.get(id) ?? 0) + 1;
      this.#times.set(id, done);
      return done >= times;
    }
    const goesOn =
      here &&
      isDoing(deed, me, watch) &&
      (secret.together === undefined || this.#hasCompany(secret, me, friends));
    // Whoever stands still does so for as long as they have been standing, wherever that began.
    const held = goesOn ? (this.#held.get(id) ?? 0) + dt : 0;
    this.#held.set(id, held);
    return goesOn && held >= hold;
  }

  /** Whether a friend does the same, close by and in the same place. */
  #hasCompany(
    secret: SecretDefinition,
    me: Readonly<Doings>,
    friends: ReadonlyMap<number, Readonly<Doings>>,
  ): boolean {
    const { deed, together = Infinity } = secret;
    for (const [seat, friend] of friends) {
      const watch = this.#friends.get(seat);
      if (!watch || !this.#isThere(secret, friend)) continue;
      if (Math.hypot(friend.x - me.x, friend.z - me.z) > together) continue;
      if (deed === 'boat' && friend.boat !== me.boat) continue;
      if (isMoment(deed) ? watch.since[deed] <= CONFIG.atOnce : isDoing(deed, friend, watch))
        return true;
    }
    return false;
  }

  #isThere({ at }: SecretDefinition, { x, z }: Readonly<Doings>): boolean {
    if (at === undefined) return true;
    const place = this.#sources.places[at];
    return place !== undefined && Math.hypot(x - place.x, z - place.z) <= place.radius;
  }

  #greet({ x, z }: Readonly<Doings>): void {
    for (const { placement, asleep, indoors } of this.#sources.people)
      if (
        asleep !== true &&
        indoors !== true &&
        Math.hypot(placement.x - x, placement.z - z) <= CONFIG.greeting
      )
        this.#greeted.add(placement.id);
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['secrets.greeted'] = [...this.#greeted].join(',');
    info['secrets.still'] = this.#me?.still ?? 0;
  }
}

/** Those that nobody can do alone, and those that anybody can. */
export const SOLO_SECRETS = DEFINITIONS.filter((secret) => !takesTwo(secret)).map(({ id }) => id);

function isDoing(
  deed: Exclude<SecretDeed, Moment>,
  doings: Readonly<Doings>,
  watch: Watch,
): boolean {
  switch (deed) {
    case 'still':
      return watch.still > 0;
    case 'ride':
      return doings.riding >= CONFIG.riding;
    case 'rush':
      return doings.riding >= CONFIG.rushing;
    case 'barefoot':
      return doings.barefoot && doings.afoot;
    case 'swim':
      return doings.swimming;
    case 'float':
      return doings.floating;
    case 'basket':
      return doings.basket;
    case 'flowers':
      return doings.flowers;
    case 'double':
      return doings.double;
    case 'boat':
      return doings.boat > 0;
  }
}
