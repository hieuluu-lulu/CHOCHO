import { FAIR_HOURS } from '../../../data/fair';
import {
  FAIR_FOLK,
  FAIR_GUESTS,
  FAIR_SELLERS,
  type FairGuest,
  type FairTreat,
} from '../../../data/fairFolk';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import type { FairNight } from '../../systems/FairNight';
import type { Hush } from '../../systems/Hush';
import { Kid } from '../football/Kid';
import type { WaysHome } from '../group/Homegoers';
import { Walker } from '../group/Walker';
import { WalkPaths } from '../group/WalkPaths';
import { FairCompanion } from './FairCompanion';
import { FairErrand, type FairMood, type FairWalker } from './FairErrand';
import { FairIdler, type FairAct } from './fairActs';
import { FairGoers } from './FairGoers';
import type { FairPlace } from './FairPlace';

export interface FairCrowdSources {
  readonly place: Pick<FairPlace, 'sellers' | 'watchers' | 'ground'>;
  readonly world: CollisionWorld;
  readonly night: FairNight;
  readonly hush: Pick<Hush, 'sees' | 'blind'>;
  readonly ways: WaysHome | null;
}

/** Whoever carries a lantern: whether it is in their hand, and where it stands if it is not. */
interface Load {
  held: boolean;
  /** How far they are bent down for it, from 0 over 0.5, with the hand on the ground, to 1. */
  stoops: number;
  x: number;
  z: number;
}

interface Treat {
  readonly kind: FairTreat;
  /** For how long they have had it. */
  since: number;
}

/** Somebody of the crowd: who they are, and whom they have come with. */
export interface FairPerson {
  readonly kind: 'seller' | 'watcher' | 'child';
  readonly seed: number;
  readonly old: boolean;
  readonly body: Kid;
  /** The one whose child this is, and the child of this one, by their number; -1 for none. */
  readonly parent: number;
  readonly child: number;
}

const { lantern: LANTERN } = FAIR_FOLK;
const CROWD_SEED = 61;
const SETTLED: readonly FairMood[] = ['minds', 'buys', 'gives'];

/**
 * Those of the village who are at the fair without a part in its games: two sell something, others
 * stand about, look on, laugh, clap and talk, and buy something now and then; children come
 * along by the hand. They walk there and home again with lanterns. Simulation only.
 */
export class FairCrowd {
  /** First those who sell, then those who look on, then the children. */
  readonly people: readonly FairPerson[];
  readonly goers: FairGoers;
  readonly errand: FairErrand;
  readonly #sources: FairCrowdSources;
  readonly #walkers: readonly FairWalker[];
  readonly #companions: readonly FairCompanion[];
  readonly #idlers: readonly FairIdler[];
  readonly #loads: readonly Load[];
  /** What somebody has bought, or been given, and has in their right hand; null for nothing. */
  readonly #treats: (Treat | null)[];
  #paths: WalkPaths | null = null;

  constructor(sources: FairCrowdSources) {
    this.#sources = sources;
    const { place, world, night, hush, ways } = sources;
    const { sellers, watchers } = place;
    this.#walkers = [...sellers, ...watchers].map(
      (stand, who) => new Walker<FairMood>(who, stand, SETTLED),
    );
    const guests = watchers.map((_, index) => guestAt(index));
    const count = this.#walkers.length;
    const parents = guests.flatMap(({ child }, index) =>
      child === undefined ? [] : [{ seed: child, parent: sellers.length + index }],
    );
    const grown = this.#walkers.map(({ body }, index): FairPerson => {
      const guest = guests[index - sellers.length];
      const child = parents.findIndex(({ parent }) => parent === index);
      return {
        ...{ kind: guest ? 'watcher' : 'seller', body, parent: -1, old: guest?.old ?? false },
        seed: guest?.seed ?? FAIR_SELLERS[index % FAIR_SELLERS.length]?.seed ?? 0,
        child: child < 0 ? -1 : count + child,
      };
    });
    const children = parents.map(({ seed, parent }): FairPerson => {
      const { x, z, yaw } = this.#walkers[parent]?.home ?? { x: 0, z: 0, yaw: 0 };
      return { kind: 'child', seed, old: false, body: new Kid(x, z, yaw), parent, child: -1 };
    });
    this.people = [...grown, ...children];
    this.#loads = this.#walkers.map(() => ({ held: true, stoops: 0, x: 0, z: 0 }));
    this.#idlers = this.people.map(({ kind, seed }) => new FairIdler(kind, seed));
    this.#treats = this.people.map(() => null);
    this.goers = new FairGoers(this.#walkers, {
      ...{ night, hush, ways, seed: CROWD_SEED },
      by: (index) => (index < sellers.length ? FAIR_HOURS.open[0] : FAIR_HOURS.choi[0]),
      ready: (index, dt) => this.#packUp(index, dt),
    });
    this.#companions = children.map(({ body, parent }) => {
      const walker = this.#walkers[parent];
      if (!walker) throw new Error('A child without anybody');
      return new FairCompanion(body, walker, {
        world,
        doorOf: () => this.goers.doorOf(parent),
        isGone: () => this.goers.isGone(parent),
      });
    });
    const buyers = this.#walkers.filter(
      (_, index) => index >= sellers.length && this.people[index]?.old === false,
    );
    this.errand = new FairErrand({
      ...{ world, buyers, sellers: this.#walkers.slice(0, sellers.length) },
      isFree: (walker) => this.#isFree(walker),
      hasChild: ({ who }) => this.#childOf(who) >= 0,
      lead: (from, to) => (this.#paths ??= new WalkPaths(world, place.ground, from)).lead(from, to),
      onHanded: ({ who }, kind, to) => {
        this.#treats[to === 'child' ? this.#childOf(who) : who] = { kind, since: 0 };
        if (to === 'child') this.#treats[who] = null;
      },
    });
  }

  /** One step of all of them, once it is known how far the fair has got. */
  step(dt: number): void {
    const { night } = this.#sources;
    this.errand.step(night.time, night.on);
    this.goers.step(dt);
    this.#walkers.forEach((walker, index) => {
      walker.step(dt);
      this.#mindLantern(dt, index, walker);
    });
    for (const companion of this.#companions) companion.step(dt);
    this.#idlers.forEach((idler, index) => {
      const treat = this.#treats[index];
      if (treat) treat.since += dt;
      const eaten = treat?.kind === 'cracker' && treat.since > FAIR_FOLK.eats;
      if (eaten || this.isGone(index)) this.#treats[index] = null;
      idler.step(dt);
    });
    const { buyer } = this.errand;
    if (buyer && !this.goers.isHere(buyer.who)) this.errand.cancel();
  }

  /** Everybody claps: somebody has won, or anh Hiệu has sung something funny. */
  applaud(): void {
    for (const idler of this.#idlers) idler.applaud();
  }

  isGone(index: number): boolean {
    return this.goers.isGone(this.#leaderOf(index));
  }

  /** Whether they stand at their place, and are in the way there. */
  stands(index: number): boolean {
    const leader = this.#leaderOf(index);
    return this.goers.isHere(leader) && this.#walkers[leader]?.mood === 'idle';
  }

  /** What they do just now, and for how long they have been doing it. */
  actOf(index: number): FairAct {
    const leader = this.#leaderOf(index);
    const walker = this.#walkers[leader];
    if (!walker || !this.goers.isHere(leader)) return 'walks';
    const load = this.#loads[index];
    if (load && load.stoops > 0) return 'stoops';
    const busy = this.errand.actOf(walker);
    if (leader !== index) return busy === 'gives' ? 'begs' : this.#idles(index, walker);
    return busy ?? this.#idles(index, walker);
  }

  sinceOf(index: number): number {
    const walker = this.#walkers[this.#leaderOf(index)];
    if (walker && this.errand.actOf(walker) !== null) return this.errand.sinceOf(walker);
    return this.#idlers[index]?.since ?? 0;
  }

  /** The lantern of whoever has one, and how far they are bent down for it; null for a child. */
  lanternOf(index: number): Readonly<Load> | null {
    return this.#loads[index] ?? null;
  }

  /** What somebody has in their right hand, and for how long; null for nothing. */
  treatOf(index: number): Readonly<Treat> | null {
    return this.#treats[index] ?? null;
  }

  /** Whether somebody has their child by the hand: on their feet, and with nothing else in it. */
  leads(index: number): boolean {
    const companion = this.#companions.find((_, at) => this.people[index]?.child === this.#at(at));
    return companion?.beside === true && !this.#treats[index];
  }

  describe(info: Record<string, number | string | boolean>): void {
    const count = (what: (index: number) => boolean): number =>
      this.#walkers.filter((_, index) => what(index)).length;
    info['fair.here'] = count((index) => this.goers.isHere(index));
    info['fair.way'] = count((index) => this.goers.isOnTheWay(index));
    info['fair.home'] = count((index) => this.goers.isGone(index));
    info['fair.acts'] = this.people.map((_, index) => this.actOf(index)).join(' ');
    info['fair.treats'] = this.#treats.map((treat) => treat?.kind ?? '-').join(' ');
  }

  #at(companion: number): number {
    return this.#walkers.length + companion;
  }

  #leaderOf(index: number): number {
    const parent = this.people[index]?.parent ?? -1;
    return parent < 0 ? index : parent;
  }

  #childOf(index: number): number {
    return this.people[index]?.child ?? -1;
  }

  #idles(index: number, { mood }: FairWalker): FairAct {
    if (mood === 'running') return 'walks';
    if (mood !== 'idle') return 'watches';
    const treat = this.treatOf(index);
    const act = this.#idlers[index]?.act ?? 'watches';
    if (!treat) return act;
    // With something in one hand nobody claps; and most of the time they are busy with that.
    if (act === 'laughs' || act === 'chats') return act;
    return treat.kind === 'cracker' ? 'eats' : 'plays';
  }

  #isFree({ who, mood }: FairWalker): boolean {
    const load = this.#loads[who];
    const child = this.#childOf(who);
    const treat = this.#treats[child < 0 ? who : child] ?? null;
    return this.goers.isHere(who) && mood === 'idle' && load?.held === false && treat === null;
  }

  /** Whoever has come puts their lantern down; if nobody has seen them come it stands there. */
  #mindLantern(dt: number, index: number, { body, home, mood }: FairWalker): void {
    const load = this.#loads[index];
    if (!load) return;
    if (!this.goers.isHere(index)) {
      [load.held, load.stoops] = [true, 0];
      return;
    }
    if (!load.held && load.stoops === 0) return;
    if (mood !== 'idle') return;
    if (load.held && this.goers.cameAtOnce(index)) {
      this.#putDown(load, home.x, home.z, home.yaw);
      return;
    }
    // Picking it up again is up to `#packUp`.
    if (this.#sources.night.time >= FAIR_HOURS.leaves[0]) return;
    load.stoops += dt / LANTERN.stoops;
    if (load.held && load.stoops >= 0.5) this.#putDown(load, body.x, body.z, body.facing);
    if (load.stoops >= 1) load.stoops = 0;
  }

  #putDown(load: Load, x: number, z: number, yaw: number): void {
    const { ahead, aside } = LANTERN;
    load.held = false;
    load.x = x - Math.sin(yaw) * ahead - Math.cos(yaw) * aside;
    load.z = z - Math.cos(yaw) * ahead + Math.sin(yaw) * aside;
  }

  /** It is time to go: they finish what they are at, and pick their lantern up. */
  #packUp(index: number, dt: number): boolean {
    const [walker, load] = [this.#walkers[index], this.#loads[index]];
    if (!walker || !load) return true;
    if (this.errand.actOf(walker) !== null || walker.mood !== 'idle') return false;
    if (load.held && load.stoops === 0) return true;
    load.stoops += dt / LANTERN.stoops;
    if (load.stoops >= 0.5) load.held = true;
    if (load.stoops < 1) return false;
    load.stoops = 0;
    return true;
  }
}

function guestAt(index: number): FairGuest {
  const guest = FAIR_GUESTS[index % FAIR_GUESTS.length];
  if (!guest) throw new Error('Nobody comes to the fair');
  // If there are more places than people, the others look unlike all who are there already.
  const round = Math.floor(index / FAIR_GUESTS.length);
  return round === 0 ? guest : { seed: guest.seed + round * 40 };
}
