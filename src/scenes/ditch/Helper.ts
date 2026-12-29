import { MathUtils } from 'three';
import { ONLOOKERS, TUMBLE_TIMES } from '../../data/ditch';
import type { Ditches, Haul } from '../../game/ditch/Ditches';
import type { Folk } from '../../game/entities/Folk/Folk';
import type { Spot } from '../../game/navigation/Spot';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';

/** Whoever sits in the ditch, as far as somebody who holds out a hand has to do with them. */
export interface Sitter {
  readonly seat: Spot;
  /** Whether they are still down there. */
  readonly sunk: () => boolean;
  /** Hand in hand: up with them. Returns whether they come. */
  readonly take: (haul: Haul) => boolean;
}

const CONFIG = ONLOOKERS.help;
/** As wide as this they walk, over whatever is no higher than a kerb. */
const BODY = { radius: 0.28, step: 0.4, height: 1.5 } as const;
/** This close to where they want to stand is there. */
const THERE = 0.08;
/** They hold out their hands from here on, and step back over this share of the pull. */
const NEAR = 1.1;
const STEPS_BACK = 0.3;
/** And then they stand there for so long, look at what they have pulled out, and laugh. */
const LAUGHS = 2.2;

const { smoothstep } = MathUtils;

/**
 * A grown-up who has seen somebody fall into a ditch, and has not far to go: up to the edge, down
 * with both hands, and back with all their weight. If that takes too long they let it be.
 */
export class Helper {
  readonly person: Folk;
  readonly #sitter: Sitter;
  readonly #haul: Haul;
  #time = 0;
  /** Seconds since their hands met; null before. */
  #pulled: number | null = null;
  #backs = false;
  #laughs = false;
  #over = false;

  private constructor(person: Folk, sitter: Sitter, haul: Haul) {
    [this.person, this.#sitter, this.#haul] = [person, sitter, haul];
  }

  /** The nearest of them who can get there on dry feet, on their way already; null for nobody. */
  static find(
    folk: readonly Folk[],
    sitter: Sitter,
    ditches: Ditches,
    world: CollisionWorld,
  ): Helper | null {
    const { seat } = sitter;
    const far = (person: Folk): number => Math.hypot(person.x - seat.x, person.z - seat.z);
    const near = folk.filter((person) => canHelp(person) && far(person) < CONFIG.far + 1);
    for (const person of near.sort((one, other) => far(one) - far(other))) {
      const haul = ditches.haul(seat, person);
      if (!haul || !isFree(person, haul, ditches, world)) continue;
      const { x, z } = haul.stand;
      if (person.comeTo(x, z, CONFIG.far)) return new Helper(person, sitter, haul);
    }
    return null;
  }

  get over(): boolean {
    return this.#over;
  }

  /** Whether they stand there and hold out their hands. */
  get offers(): boolean {
    const { x, z } = this.#haul.stand;
    return Math.hypot(this.person.x - x, this.person.z - z) < THERE;
  }

  step(dt: number): void {
    const { person } = this;
    const { stand, back, out } = this.#haul;
    const { seat, sunk, take } = this.#sitter;
    this.#time += dt;
    if (this.#pulled === null) {
      const left = Math.hypot(person.x - stand.x, person.z - stand.z);
      person.lend(seat, 1 - smoothstep(left, THERE, NEAR), 0);
      if (this.offers && take(this.#haul)) this.#pulled = 0;
      // They are out by themselves already, or do not want to come.
      else if (!sunk() || this.#time > CONFIG.patience) this.#over = true;
      return;
    }
    this.#pulled += dt;
    const share = this.#pulled / TUMBLE_TIMES.hauled;
    person.lend(seat, 1 - smoothstep(share, 0.8, 1), smoothstep(share, 0.12, 0.5));
    if (!this.#backs && share > STEPS_BACK) {
      this.#backs = true;
      person.comeTo(back.x, back.z, CONFIG.far + 1);
    }
    if (share < 1) return;
    if (!this.#laughs) {
      this.#laughs = true;
      person.laugh(LAUGHS, out);
    }
    person.lend(out, 0, 0);
    this.#over = this.#pulled > TUMBLE_TIMES.hauled + LAUGHS;
  }
}

/** Not children, nor whoever sits, sells or bathes. */
function canHelp(person: Folk): boolean {
  const { ease, seated, sells, shelter, placement } = person;
  if (placement.child === true || seated || sells || shelter === 'runs') return false;
  return ease === 'nimble' || ease === 'settled';
}

function isFree(person: Folk, { stand }: Haul, ditches: Ditches, world: CollisionWorld): boolean {
  if (!ditches.isDryWay(person, stand)) return false;
  // They are not in their own way.
  const { solid, x, y, z } = person;
  const top = solid.maxY;
  solid.maxY = -Infinity;
  const [low, high] = [y + BODY.step, y + BODY.height];
  const free = world.isSegmentClear(x, z, stand.x, stand.z, BODY.radius, low, high);
  solid.maxY = top;
  return free;
}
