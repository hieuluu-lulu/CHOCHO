import { FAIR_CONFIG, FAIR_HOURS, type LanternLine } from '../../../data/fair';
import type { Spot } from '../../navigation/Spot';
import type { FairNight } from '../../systems/FairNight';
import type { OnPastime, Pastime, Performer } from '../Pastime';
import type { FairPlace } from './FairPlace';
import { createWalkSpot, headAt, isBeside, LanternWay } from './lanternWalk';

const { pace, counts } = FAIR_CONFIG.parade;
/** Whoever carries a lantern hears of the procession so many seconds before it sets off. */
const AHEAD = 45;
/** For so long each of the lines is told; and somebody without a lantern goes along so long first. */
const TOLD = 7;
const STRAY = 2.5;
/** Nobody gets there sooner by running round and round beside them. */
const FASTEST = pace * 1.5;

export interface WalkingSources {
  readonly place: Pick<FairPlace, 'parade'>;
  readonly night: Pick<FairNight, 'tonight' | 'time' | 'out' | 'parade'>;
  /** Whether the player has a lantern with them. */
  readonly held: () => boolean;
  readonly emit: OnPastime;
}

/**
 * Rước đèn: the player walks along with the procession, for as long as they like. Nobody has to be
 * asked, and they are free to do anything else meanwhile; so it is only told how it stands.
 */
export class LanternWalking implements Pastime {
  readonly id = 'lantern';
  readonly target = 'lantern';
  readonly active = false;
  readonly carries = null;
  readonly action = null;
  readonly count = null;
  readonly total = null;
  readonly #sources: WalkingSources;
  readonly #way: LanternWay;
  readonly #front = createWalkSpot();
  #line: LanternLine = 'soon';
  #telling = 0;
  /** What has been told tonight already. */
  readonly #told = new Set<LanternLine>();
  #beside = false;
  /** How far they have gone along with it tonight, and for how long without a lantern. */
  #meters = 0;
  #without = 0;
  #walked = false;

  constructor(sources: WalkingSources) {
    this.#sources = sources;
    this.#way = new LanternWay(sources.place.parade.corners);
  }

  get attended(): boolean {
    return this.#telling > 0 || this.#along;
  }

  get line(): LanternLine {
    return this.#along ? 'walking' : this.#line;
  }

  get gauge(): number | null {
    return this.#along ? this.#meters / counts : null;
  }

  /** Whether they go along with the others just now, with a lantern or without one. */
  get beside(): boolean {
    return this.#beside;
  }

  /** Whether they have been round with the others tonight. */
  get walked(): boolean {
    return this.#walked;
  }

  /** Where the front of the procession is, or will set off soon; null while there is none. */
  get front(): Spot | null {
    const { night } = this.#sources;
    if (night.parade === null && !this.#gathers) return null;
    return this.#way.at(headAt(night.parade ?? 0), this.#front);
  }

  distanceFrom(): number {
    return Infinity;
  }

  interact(): void {
    // One only has to walk.
  }

  update(dt: number, player: Performer): void {
    this.#telling = Math.max(this.#telling - dt, 0);
    const { night, held, emit } = this.#sources;
    if (!night.out) {
      this.reset();
      this.#forget();
      return;
    }
    const { parade } = night;
    const before = this.#beside;
    this.#beside = parade !== null && isBeside(this.#way, parade, player.position);
    if (!held()) {
      this.#without = this.#beside && !this.#walked ? this.#without + dt : 0;
      if (this.#without > STRAY) this.#tell('without');
      return;
    }
    if (this.#walked) return;
    if (this.#gathers) this.#tell('soon');
    if (parade === null) return;
    if (!this.#beside) {
      // They are called once more if they have fallen behind.
      if (before) this.#told.delete('join');
      this.#tell('join');
      return;
    }
    this.#meters += Math.min(player.horizontalSpeed, FASTEST) * dt;
    if (this.#meters < counts) return;
    this.#walked = true;
    this.#telling = 0;
    this.#tell('walked');
    emit('done', this.id);
  }

  leave(): void {
    // Nobody is in it.
  }

  /** The player is put elsewhere: nothing more is told, but it is remembered. */
  reset(): void {
    this.#telling = 0;
    this.#beside = false;
  }

  /** They are beside it with their lantern, and have not gone far enough yet. */
  get #along(): boolean {
    return this.#beside && !this.#walked && this.#sources.held();
  }

  get #gathers(): boolean {
    const { night } = this.#sources;
    const [from] = FAIR_HOURS.parade;
    return night.tonight && night.time >= from - AHEAD && night.time < from;
  }

  /** Each line is told once in an evening. */
  #tell(line: LanternLine): void {
    if (this.#told.has(line)) return;
    this.#told.add(line);
    [this.#line, this.#telling] = [line, TOLD];
  }

  #forget(): void {
    this.#told.clear();
    [this.#meters, this.#without, this.#walked] = [0, 0, false];
  }
}
