import { FAIR_HOURS } from '../../../data/fair';
import { FAIR_FOLK } from '../../../data/fairFolk';
import type { FairNight } from '../../systems/FairNight';
import type { Walker } from '../group/Walker';
import type { FairGoers } from './FairGoers';

const { lantern: LANTERN } = FAIR_FOLK;

/** The lantern of somebody: whether it is in their hand, and where it stands if it is not. */
export interface Brought {
  held: boolean;
  /** How far they are bent down for it, from 0 to 1. */
  stoops: number;
  x: number;
  z: number;
}

/**
 * The lanterns with which those of bài chòi come through the dark: each is put down before one's
 * place, and picked up again before one goes home.
 */
export class BroughtLanterns {
  readonly #people: readonly Walker<string>[];
  readonly #night: FairNight;
  readonly #loads: readonly Brought[];

  constructor(people: readonly Walker<string>[], night: FairNight) {
    this.#people = people;
    this.#night = night;
    this.#loads = people.map(() => ({ held: true, stoops: 0, x: 0, z: 0 }));
  }

  of(index: number): Readonly<Brought> | null {
    return this.#loads[index] ?? null;
  }

  /** Whether somebody has their hands free for the game. */
  isFree(index: number): boolean {
    const load = this.#loads[index];
    return load?.held === false && load.stoops === 0;
  }

  /** One step, after that of those who come and go. */
  step(dt: number, goers: FairGoers): void {
    this.#people.forEach(({ body, home, mood }, index) => {
      const load = this.#loads[index];
      if (!load) return;
      if (!goers.isHere(index)) {
        [load.held, load.stoops] = [true, 0];
        return;
      }
      if (mood !== 'idle' || this.isFree(index)) return;
      // Nobody has seen them come: it stands there already.
      if (load.held && load.stoops === 0 && goers.cameAtOnce(index)) {
        putDown(load, home.x, home.z, home.yaw);
        return;
      }
      // Picking it up again is up to `pickUp`.
      if (this.#night.time >= FAIR_HOURS.leaves[0]) return;
      load.stoops += dt / LANTERN.stoops;
      if (load.held && load.stoops >= 0.5) putDown(load, body.x, body.z, body.facing);
      if (load.stoops >= 1) load.stoops = 0;
    });
  }

  /** It is time to go: one step of picking it up. Returns whether they can set off. */
  readonly pickUp = (index: number, dt: number): boolean => {
    const load = this.#loads[index];
    if (this.#people[index]?.mood !== 'idle' || !load) return false;
    if (load.held && load.stoops === 0) return true;
    load.stoops += dt / LANTERN.stoops;
    if (load.stoops >= 0.5) load.held = true;
    if (load.stoops < 1) return false;
    load.stoops = 0;
    return true;
  };
}

function putDown(load: Brought, x: number, z: number, yaw: number): void {
  const { ahead, aside } = LANTERN;
  load.held = false;
  load.x = x - Math.sin(yaw) * ahead - Math.cos(yaw) * aside;
  load.z = z - Math.cos(yaw) * ahead + Math.sin(yaw) * aside;
}
