import type { LoosePig } from '../../entities/Livestock/LoosePig';
import type { Spot } from '../../navigation/Spot';
import type { BackyardPlace } from '../HomePlaces';
import { away } from '../Pastime';
import { lies } from './yardDeeds';

/** This close to the gap of its sty it is in; and this near the gate it is in the yard. */
const NEAR = { gap: 0.95, gate: 1.4 } as const;
/** Farther from the player than this nobody minds what becomes of a pig. */
const FAR = 32;

/**
 * A pig that nobody leads goes home by itself: through the gate, into the yard, and in by the gap of
 * its sty. Once the player does not see it any more it is there already.
 */
export class Homing {
  readonly #sees: (x: number, z: number) => boolean;
  /** Where it trots to; written anew, and followed as if somebody stood there. */
  readonly #goal = { x: 0, z: 0, facing: 0 };
  #pig: LoosePig | null = null;
  #place: BackyardPlace | null = null;

  constructor(sees: (x: number, z: number) => boolean) {
    this.#sees = sees;
  }

  /** The one that is on its way; null for none. */
  get pig(): LoosePig | null {
    return this.#pig;
  }

  send(pig: LoosePig, place: BackyardPlace): void {
    [this.#pig, this.#place] = [pig, place];
    this.#aim();
    pig.follow(this.#goal);
  }

  /** Somebody has taken it by the rope again. */
  stop(): void {
    this.#pig = this.#place = null;
  }

  /** At once, whoever looks. */
  finish(): void {
    this.#pig?.home();
    this.stop();
  }

  /** One step. Returns whether it has come home in it. */
  step(player: Spot): boolean {
    const [pig, place] = [this.#pig, this.#place];
    if (!pig || !place) return false;
    const { x, z } = pig.body;
    this.#aim();
    const there = lies(pig.body, place.bounds) && away(pig.body, place.sty.gap) < NEAR.gap;
    if (!there && this.#sees(x, z) && away(player, pig.body) < FAR) return false;
    this.finish();
    return true;
  }

  #aim(): void {
    const [pig, place] = [this.#pig, this.#place];
    if (!pig || !place) return;
    const { gate, sty, bounds } = place;
    const inside = lies(pig.body, bounds) || away(pig.body, gate) < NEAR.gate;
    const { x, z } = inside ? sty.gap : gate;
    [this.#goal.x, this.#goal.z] = [x, z];
  }
}
