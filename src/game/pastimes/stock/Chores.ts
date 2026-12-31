import { STOCK_CONFIG as CONFIG, type FowlId, type YardLook } from '../../../data/livestock';
import type { PastimeAction } from '../../../data/pastimes';
import type { BarnAnimal, BarnHour } from '../../entities/Livestock/Barnyard';
import type { Livestock } from '../../systems/Livestock';
import type { Point3 } from '../../physics/CollisionWorld';
import { away } from '../Pastime';
import { livesIn, type Yard } from './yardDeeds';

/** What there is to be said of a place, before anything is done there. */
export type ChoreLine = 'nest' | 'sty' | 'abed' | 'carried' | 'look';

/** What the player has in their hands, and what goes on around them. */
export interface ChoreState {
  readonly bucket: boolean;
  /** Whether there is bran in it. */
  readonly full: boolean;
  readonly hour: BarnHour;
  /** Whether a pig of this yard is out: then bran is good for something else as well. */
  readonly pigOut: boolean;
  /** Whether somebody is at the market who takes grown ones. */
  readonly market: boolean;
  /** Whether the player has just done that for a friend, who has not said so yet. */
  readonly helped: (chore: 'chicken' | 'duck' | 'pig' | 'clean') => boolean;
}

/** One reaches this far over the wall of the sty, and this far down to a hen that runs about. */
const OVER_WALL = 2.6;
const HEN = 1;
/** Whatever runs about comes after whatever stays where it is. */
const LAST = 10;

/**
 * What there is to do for the animals where somebody stands: the nearest thing that makes sense now.
 * In the yard of a friend that is less: nothing of theirs is taken, opened or sold. It only looks.
 */
export class Chores {
  action: PastimeAction | null = null;
  /** What the other key does here. */
  offers: PastimeAction | null = null;
  line: ChoreLine | null = null;
  distance = Infinity;
  /** Whom it is about: a kind, and its place there. */
  fowl: FowlId = 'chicken';
  slot = 0;
  readonly #livestock: Livestock;

  constructor(livestock: Livestock) {
    this.#livestock = livestock;
  }

  clear(): void {
    this.action = this.offers = this.line = null;
    this.distance = Infinity;
  }

  look(player: Point3, yard: Yard, state: ChoreState): void {
    this.clear();
    const { barn, host } = yard;
    const look = host ? barn.look : this.#livestock.look;
    this.#feeding(player, yard, look, state);
    this.#bran(player, yard, look, state);
    if (!state.hour.home) this.#sty(player, yard, look, state);
    if (host || state.bucket) return;
    this.#nests(player, yard, look);
    if (!state.hour.home) this.#catching(player, yard, state);
    this.#cage();
  }

  #feeding(player: Point3, { barn }: Yard, look: YardLook, state: ChoreState): void {
    const { pan, strew, pond } = barn.place;
    if (state.bucket) return;
    const hens = Math.min(away(player, strew), away(player, pan));
    const ducks = Math.min(away(player, pond.stand), away(player, pond.bank));
    if (this.#hungry(look, 'chicken', state)) this.#strew('strewHens', hens, state);
    if (this.#hungry(look, 'duck', state)) this.#strew('strewDucks', ducks, state);
  }

  #strew(action: 'strewHens' | 'strewDucks', distance: number, { hour }: ChoreState): void {
    if (distance > CONFIG.reach || distance >= this.distance) return;
    // Whoever is in for the night does not come out again for a handful of rice.
    if (hour.home) [this.line, this.distance] = ['abed', distance];
    else this.#offer(action, distance);
  }

  #bran(player: Point3, { barn, host }: Yard, look: YardLook, state: ChoreState): void {
    const { bran, sty } = barn.place;
    const wanted = !state.hour.asleep && this.#hungry(look, 'pig', state);
    const jar = away(player, bran);
    if (jar <= CONFIG.reach) {
      if (state.bucket) this.#offer('putBran', jar);
      else if (wanted || (state.pigOut && !host)) this.#offer('takeBran', jar);
    }
    const trough = away(player, sty.stand);
    if (state.full && wanted && trough <= CONFIG.reach) this.#offer('pourBran', trough);
  }

  #sty(player: Point3, yard: Yard, look: YardLook, state: ChoreState): void {
    const { barn, host } = yard;
    const { stand, trough, gap } = barn.place.sty;
    const distance = away(player, stand);
    const pig = distance <= CONFIG.reach ? barn.nearest('pig', trough, OVER_WALL) : null;
    if (pig && distance < this.distance) {
      const clean = look.clean || state.helped('clean');
      this.#offer(clean ? 'scratchPig' : 'washPig', distance);
      if (!clean) [this.offers, this.line] = ['scratchPig', 'sty'];
      this.slot = pig.slot;
    }
    if (host || state.bucket || state.pigOut || !state.market) return;
    const way = away(player, gap);
    if (way > CONFIG.reach || way >= this.distance) return;
    const grown = this.#grownPig(yard);
    if (!grown) return;
    this.#offer('leadPig', way);
    this.slot = grown.slot;
  }

  #nests(player: Point3, { barn }: Yard, look: YardLook): void {
    const { coop, hut } = barn.place;
    const hens = away(player, coop.stand);
    if (look.pens.chicken.eggs > 0 && hens <= CONFIG.reach && hens < this.distance) {
      this.#offer('gatherEggs', hens);
      this.fowl = 'chicken';
      if (this.#livestock.broodable > 0) [this.offers, this.line] = ['leaveEggs', 'nest'];
    }
    const ducks = away(player, hut.stand);
    if (look.pens.duck.eggs > 0 && ducks <= CONFIG.reach && ducks < this.distance) {
      this.#offer('gatherEggs', ducks);
      this.fowl = 'duck';
    }
  }

  /** The grown fowl next to them, but not one that sits on eggs. */
  #catching(player: Point3, { barn }: Yard, { market }: ChoreState): void {
    if (!market) return;
    let nearest: number = HEN;
    for (const { id, slot, look, body } of barn.animals) {
      if (id === 'pig' || look.growth !== 'grown') continue;
      const distance = body.distanceTo(player.x, player.z);
      if (distance >= nearest || LAST + distance >= this.distance) continue;
      if (this.#livestock.cageRoom(id, true) <= 0) continue;
      if (id === 'chicken' && slot === this.#livestock.brooder) continue;
      this.#offer('cageFowl', LAST + distance);
      [nearest, this.fowl, this.slot] = [distance, id, slot];
    }
  }

  /** Whoever has just been carried home is let out first; grown ones only if one thinks better of it. */
  #cage(): void {
    const { cage } = this.#livestock;
    if (!cage) return;
    if (!cage.grown) this.#offer('openCage', 0);
    else if (this.offers === null) {
      this.offers = 'openCage';
      this.line ??= 'carried';
      this.distance = Math.min(this.distance, LAST * 2);
    }
  }

  #grownPig({ barn }: Yard): BarnAnimal | null {
    let found: BarnAnimal | null = null;
    let nearest = Infinity;
    const { gap } = barn.place.sty;
    for (const animal of barn.animals) {
      if (animal.id !== 'pig' || animal.look.growth !== 'grown') continue;
      const distance = animal.body.distanceTo(gap.x, gap.z);
      if (animal.slot !== barn.pig.slot && distance < nearest)
        [found, nearest] = [animal, distance];
    }
    return found;
  }

  #hungry(look: YardLook, id: 'chicken' | 'duck' | 'pig', state: ChoreState): boolean {
    return !look.pens[id].fed && !state.helped(id) && livesIn(look, id);
  }

  #offer(action: PastimeAction, distance: number): void {
    if (distance >= this.distance) return;
    [this.action, this.distance] = [action, distance];
    this.offers = this.line = null;
  }
}
