import { MANDARIN_CONFIG } from '../../../data/mandarin';
import type { Ease, Passerby } from '../../systems/Passerby';
import { Kid } from '../football/Kid';
import { BodyHome } from '../group/BodyHome';
import { Homegoers, type Drenchable, type Heavens, type WaysHome } from '../group/Homegoers';
import { PassingBody } from '../group/PassingBody';
import { stoolOf, type BoardPlace, type Stool } from './boardPlan';
import type { Side } from './rules';

const { think, whim } = MANDARIN_CONFIG;
/** Tells whoever keeps the board from the children of other games: it says where they live. */
const HOMES = 8707;
/** The last to see why somebody rings: they were thinking of something else. */
const SEED = 4;
/** Seconds to get up from the stool, and how far beside it they stand then. */
const RISE = 0.6;
/** Seconds in which they jump up when a bicycle comes. */
const JUMP = 0.15;
const ASIDE = 0.46;

export interface BoardKeeperSources {
  readonly place: BoardPlace;
  readonly hush: Heavens;
  /** How they get home; null where no way is laid out. */
  readonly ways: WaysHome | null;
  /** Whether it is light enough to sit out here. */
  readonly open: () => boolean;
  readonly random: () => number;
}

/**
 * Whoever sits by the board all day: they play with whoever has nobody else to play with, and look
 * on while two others do. When it gets dark they stand up from their stool and walk home.
 */
export class BoardKeeper {
  /** Where they are in the village: on their stool, beside it, or on the way home. */
  readonly body: Kid;
  readonly #sources: BoardKeeperSources;
  readonly #home: BodyHome;
  readonly #homegoers: Homegoers;
  /** How far they have got up from the stool, 0 to 1. */
  #up = 0;
  /** The same for whoever makes way for a bicycle, and sits down again behind it. */
  #startled = 0;
  #side: Side | null = 1;
  /** Seconds until they have made up their mind; null while they have nothing to think about. */
  #thinking: number | null = null;
  #whim: number = whim.first;

  constructor(sources: BoardKeeperSources) {
    this.#sources = sources;
    this.body = new Kid(0, 0, 0);
    this.#home = new BodyHome(this.body, {
      home: () => {
        const { x, z } = this.stool;
        return { x: sources.place.x + x, z: sources.place.z + z };
      },
      prepare: (dt) => {
        this.#up = Math.min(this.#up + dt / RISE, 1);
        return this.#up >= 1;
      },
      back: () => {
        this.#up = 0;
      },
      // They stand beside their stool, and sit down.
      settle: () => undefined,
    });
    this.#homegoers = new Homegoers([this.#home], sources.hush, sources.ways, HOMES);
    this.#sit();
  }

  /** Whether they are by the board, and whether they would begin a game: not at bedtime. */
  get here(): boolean {
    return !this.#homegoers.left;
  }

  get willing(): boolean {
    return this.here && this.#sources.open();
  }

  /** Whether they are walking home. */
  get leaving(): boolean {
    return this.#homegoers.isLeaving(0);
  }

  /** What a storm has them do. */
  get drenched(): Drenchable {
    return this.#homegoers;
  }

  /** Whether they are on their way somewhere: home, or out of the way of a bicycle. */
  get walks(): boolean {
    return this.leaving || this.body.aside.out;
  }

  /** How far they have got up from the stool, 0 to 1. */
  get up(): number {
    return Math.max(this.#up, this.#startled);
  }

  /** For a bicycle that rings: they leave the stool to it, but only if it would hit them. */
  passer(floorAt: (x: number, z: number) => number): Passerby {
    const ease = (): Ease | null => (this.here ? 'settled' : this.leaving ? 'nimble' : null);
    return new PassingBody(this.body, { seed: SEED, floorAt, ease });
  }

  /** On which side of the board they sit; null while they only look on. */
  get side(): Side | null {
    return this.#side;
  }

  get stool(): Stool {
    return stoolOf(this.#side);
  }

  /** How far off they may be about a move, in stones. */
  get whim(): number {
    return this.#whim;
  }

  /** One step: sits down where there is room; `wanted` while a game goes on that needs them. */
  attend(dt: number, side: Side | null, wanted: boolean): void {
    this.body.remember();
    const { active } = this.body.aside;
    const startled = this.#startled + (active ? dt / JUMP : -dt / RISE);
    this.#startled = Math.min(Math.max(startled, 0), 1);
    const { hush, open } = this.#sources;
    // A game is played to its end in the dusk, but not in the rain.
    const stays = !hush.storm && (wanted || open());
    if (this.here) {
      this.#side = side;
      if (stays) this.#up = Math.max(this.#up - dt / RISE, 0);
      this.#sit();
    }
    this.#homegoers.step(dt, !stays);
    if (this.leaving) this.#home.step(dt);
  }

  /** On the stool, or as far beside it as they have got up. */
  #sit(): void {
    const { body, stool } = this;
    if (body.aside.active) return;
    const { place } = this.#sources;
    const up = this.#up;
    body.x = place.x + stool.x + Math.cos(stool.yaw) * ASIDE * up;
    body.z = place.z + stool.z - Math.sin(stool.yaw) * ASIDE * up;
    body.facing = stool.yaw;
    body.speed = 0;
  }

  /** One step of thinking about a move. Returns whether they have thought of one. */
  ponder(dt: number): boolean {
    this.#thinking ??= think.least + this.#sources.random() * think.spread;
    this.#thinking -= dt;
    if (this.#thinking > 0) return false;
    this.#thinking = null;
    return true;
  }

  /** There is nothing to think about, or somebody else does it. */
  rest(): void {
    this.#thinking = null;
  }

  /** A game with them is over: they have won it, or lost it. */
  learn(won: boolean): void {
    const next = this.#whim + (won ? whim.easier : -whim.harder);
    this.#whim = Math.min(Math.max(next, whim.least), whim.most);
  }
}
