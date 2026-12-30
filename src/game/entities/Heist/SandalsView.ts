import { Euler, Quaternion, Vector3, type DataTexture, type Object3D } from 'three';
import { PAIR_COUNT, type HeistState } from '../../../../shared/sandalHeist';
import { createRandom } from '../../../utils/createRandom';
import type { HeistPlace } from '../../pastimes/heist/HeistPlace';
import type { BoneOf } from './BoneOf';
import { Flight, type Course } from './Flight';
import { BASKET_SLOTS } from './heistBasketShape';
import { LooseThings } from './LooseThings';
import { fist, hook, hug, inBasket, inHand, onFoot } from './sandalGrips';
import { createSandal, VICTIM_PAIRS } from './sandalPairs';
import type { Side } from './sandalParts';

/** Fixes how the sandals lie about. */
const LIE_SEED = 29;
const LINE = 0.011;
/** Out of the heap, once a hand is there; into the basket, one after the other; and back again. */
const TAKEN: Course = { time: 0.16, wait: 0, arc: 0.04, turns: 0 };
const TOSSED: Course = { time: 0.5, wait: 0, arc: 0.55, turns: 1 };
const PASSED: Course = { time: 0.22, wait: 0, arc: 0.05, turns: 0 };
/** To its owner: out of the basket, or, once ông Cửu is home, from wherever it still was. */
const HANDED: Course = { time: 0.3, wait: 0, arc: 0.35, turns: 0 };
const BROUGHT: Course = { time: 0.5, wait: 0, arc: 0, turns: 0, unseen: true };
const CLEARED: Course = { time: 0.9, wait: 0, arc: 0, turns: 0, unseen: true };
/** One of a pair after the other, in seconds. */
const AFTER = 0.09;
/** What is taken lies there until a hand has got to it, but no longer than this. */
const UNTIL = { near: 0.34, late: 0.45 } as const;

/** Where a sandal is: in the heap, in somebody's hands, in the basket, or on its owner's foot. */
type Whereabouts = 'heap' | 'held' | 'basket' | 'fitted' | 'foot';

/** Who has what, for one picture. */
export interface SandalHolders {
  /** The bones of whoever plays, by their number; null for nobody who is seen. */
  readonly bonesOf: (who: number) => BoneOf | null;
  /** Whether they carry it over their fingers, one in each hand, instead of in their arms. */
  readonly hooks: (who: number) => boolean;
  /** What somebody has just got hold of who bends down for it, though it is not theirs yet. */
  readonly grabbed: (who: number) => number | null;
  /** Those with one bare foot, by their order; and how far they have got with their sandal. */
  readonly victimOf: (index: number) => BoneOf | null;
  readonly fitting: (index: number) => 'bare' | 'fitting' | 'shod';
}

/** Who has a pair, and the how manieth it is of how many. */
interface Holder {
  readonly who: number;
  readonly slot: number;
  readonly count: number;
  /** Whether the game says so too; else it is only a hand that has got hold of it. */
  readonly sure: boolean;
}

interface Sandal {
  readonly pair: number;
  readonly side: Side;
  readonly flight: Flight;
  /** How it lies in the heap. */
  readonly lies: { readonly spot: Vector3; readonly turn: Quaternion };
  where: Whereabouts;
  who: number;
  /** For how long it has been somebody's without having left the ground; null once it has. */
  waits: number | null;
  /** Whether it has really been theirs who have it, or had it last. */
  sure: boolean;
  /** The how manieth it is in the basket. */
  order: number;
}

const at = new Vector3();

/**
 * The sandals of half the village, each wherever it is just now: two of a kind on the old mat, as
 * they were dropped, in somebody's arms, in the basket, or in the air between them; and three on the
 * feet of those who have been waiting for them.
 */
export class SandalsView {
  readonly #things: LooseThings;
  readonly #sandals: readonly Sandal[];
  readonly #basket: Vector3;
  /** Who had what in the last picture, and what was in the basket when a round was over. */
  readonly #holders = new Map<number, Holder>();
  #started = false;

  constructor(place: HeistPlace, floorAt: (x: number, z: number) => number, tones: DataTexture) {
    const random = createRandom(LIE_SEED);
    const sandals: Sandal[] = [];
    for (let pair = 0; pair < PAIR_COUNT; pair += 1)
      for (const side of [-1, 1] as const) {
        const lies = lieOf(place, pair, side, floorAt, random);
        // The other one is still on its owner's foot.
        if (side < 0 && VICTIM_PAIRS.some((one) => one === pair)) continue;
        const flight = new Flight();
        sandals.push({
          pair,
          side,
          flight,
          lies,
          where: 'heap',
          who: -1,
          waits: null,
          sure: false,
          order: 0,
        });
      }
    this.#sandals = sandals;
    this.#things = new LooseThings(
      'heist-sandals',
      sandals.map(({ pair, side }) => ({ geometry: createSandal(pair, side), line: LINE })),
      tones,
    );
    const { x, z } = place.basket;
    this.#basket = new Vector3(x, floorAt(x, z), z);
  }

  get object(): Object3D {
    return this.#things.object;
  }

  setDetail(outline: boolean, shadow: boolean): void {
    this.#things.setDetail(outline, shadow);
  }

  /** Where a sandal is drawn, for whoever wants to know: the left one of a pair for -1. */
  spotOf(pair: number, side: Side): Vector3 | null {
    const index = this.#sandals.findIndex((one) => one.pair === pair && one.side === side);
    return index < 0 ? null : this.#things.at(index).position;
  }

  /** One picture, `dt` seconds after the last one, once everybody has been posed for it. */
  update(dt: number, state: HeistState | null, holders: SandalHolders): void {
    this.#look(state, holders);
    this.#sandals.forEach((sandal, index) => {
      this.#follow(sandal, state, holders);
      const seen = this.#aim(sandal, dt, holders);
      sandal.flight.place(dt, this.#things.at(index), seen ? 1 : 0);
    });
    this.#started = true;
  }

  dispose(): void {
    this.#things.dispose();
  }

  /** Who has what by now: whoever bends down for something has it as soon as they touch it. */
  #look(state: HeistState | null, { grabbed }: SandalHolders): void {
    this.#holders.clear();
    const { players = [], basket = [] } = state ?? {};
    for (const { who, load } of players) {
      const pair = grabbed(who);
      const more =
        pair !== null && !this.#holders.has(pair) && !load.includes(pair) && !basket.includes(pair);
      const count = load.length + (more ? 1 : 0);
      load.forEach((one, slot) => this.#holders.set(one, { who, slot, count, sure: true }));
      if (more) this.#holders.set(pair, { who, slot: load.length, count, sure: false });
    }
  }

  /** Whether it belongs somewhere else than in the last picture, and how it gets there. */
  #follow(sandal: Sandal, state: HeistState | null, holders: SandalHolders): void {
    const { pair, side, flight } = sandal;
    const holder = this.#holders.get(pair);
    const victim = VICTIM_PAIRS.findIndex((one) => one === pair);
    const fits = victim < 0 ? 'bare' : holders.fitting(victim);
    const where: Whereabouts =
      fits !== 'bare'
        ? fits === 'shod'
          ? 'foot'
          : 'fitted'
        : holder
          ? 'held'
          : state?.basket.includes(pair) === true
            ? 'basket'
            : 'heap';
    const who = where === 'held' ? (holder?.who ?? -1) : victim;
    const before = sandal.where;
    const wasSure = sandal.sure;
    sandal.sure = holder?.sure === true;
    if (where === before && (where !== 'held' || who === sandal.who)) return;
    [sandal.where, sandal.who, sandal.waits] = [where, who, null];
    sandal.order = Math.max(state?.basket.indexOf(pair) ?? 0, 0);
    if (!this.#started) return;
    const wait = side > 0 ? AFTER : 0;
    if (where === 'held' && before === 'heap') sandal.waits = 0;
    else if (where === 'held') flight.setOut(PASSED);
    else if (where === 'basket') flight.setOut({ ...TOSSED, wait });
    else if (where === 'foot' || where === 'fitted')
      flight.setOut(before === 'fitted' ? PASSED : before === 'basket' ? HANDED : BROUGHT);
    else if (before === 'held' && !wasSure) flight.setOut(PASSED);
    else if (before === 'held') {
      // Dropped in a fright: high up, and back to where the dogs want to have it.
      const far = this.#things
        .at(this.#sandals.indexOf(sandal))
        .position.distanceTo(sandal.lies.spot);
      const [time, arc] = [0.75 + far * 0.045, 1.3 + far * 0.14];
      flight.setOut({ time, wait: wait * 1.6, arc, turns: 1 + (pair % 2) });
    } else flight.setOut({ ...CLEARED, wait: pair * 0.04 });
  }

  /** Where it belongs right now; false if whoever has it is out of sight, and it with them. */
  #aim(sandal: Sandal, dt: number, holders: SandalHolders): boolean {
    const { pair, side, flight, lies, where, who } = sandal;
    const { spot, turn } = flight;
    if (where === 'held') {
      const bones = holders.bonesOf(who);
      const { slot = 0, count = 1 } = this.#holders.get(pair) ?? {};
      const held =
        bones !== null &&
        (holders.hooks(who)
          ? hook(bones, side, slot, spot, turn)
          : hug(bones, side, slot, count, spot, turn));
      if (sandal.waits !== null) {
        sandal.waits += dt;
        const near = held && this.#isNear(bones, lies.spot);
        if (!near && sandal.waits < UNTIL.late) {
          spot.copy(lies.spot);
          turn.copy(lies.turn);
          return true;
        }
        sandal.waits = null;
        flight.setOut({ ...TAKEN, wait: side > 0 ? 0.03 : 0 });
      }
      return held;
    } else if (where === 'basket') {
      inBasket(BASKET_SLOTS[sandal.order], side, spot, turn);
      spot.add(this.#basket);
      return true;
    } else if (where === 'foot' || where === 'fitted') {
      const bones = holders.victimOf(who);
      return bones !== null && (where === 'foot' ? onFoot : inHand)(bones, spot, turn);
    }
    spot.copy(lies.spot);
    turn.copy(lies.turn);
    return true;
  }

  #isNear(bones: BoneOf, spot: Vector3): boolean {
    return fist(bones, 1, at) && at.distanceTo(spot) < UNTIL.near;
  }
}

/** How one of a pair lies on the mat: beside the other one, more or less, and now and then upset. */
function lieOf(
  { heap }: HeistPlace,
  pair: number,
  side: Side,
  floorAt: (x: number, z: number) => number,
  random: () => number,
): Sandal['lies'] {
  const stand = heap[pair] ?? { x: 0, y: 0, z: 0, yaw: 0 };
  const [apart, ahead] = [0.095 + random() * 0.035, (random() - 0.5) * 0.12];
  const yaw = stand.yaw + (random() - 0.5) * 1.1;
  const [sin, cos] = [Math.sin(stand.yaw), Math.cos(stand.yaw)];
  const luck = random();
  const lean = random();
  const spot = new Vector3(
    stand.x + side * apart * cos + ahead * sin,
    floorAt(stand.x, stand.z) + stand.y,
    stand.z - side * apart * sin + ahead * cos,
  );
  let roll = 0;
  if (luck > 0.8) {
    // Upside down, on its straps.
    roll = Math.PI;
    spot.y += 0.088;
  } else if (luck > 0.62) {
    // With one edge on the other one, or on whatever lies there.
    roll = side * (0.25 + lean * 0.3);
    spot.y += 0.02;
  }
  return { spot, turn: new Quaternion().setFromEuler(new Euler(0, yaw, roll, 'YXZ')) };
}
