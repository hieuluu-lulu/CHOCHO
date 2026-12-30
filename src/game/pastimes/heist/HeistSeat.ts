import {
  HEIST_POSTS,
  isHelper,
  type HeistAct,
  type HeistPlayer,
  type HeistPost,
  type HeistRequest,
  type HeistState,
} from '../../../../shared/sandalHeist';
import { helperName } from '../../../data/heist';
import type { Spot } from '../../navigation/Spot';
import type { Fellow } from '../group/Fellow';
import { createOwnHeist, createRoomHeist, type HeistRoom, type HeistTable } from './HeistTable';

export interface SeatSources {
  /** The player's place in the room; null outside of one. */
  readonly seat: () => number | null;
  readonly name: () => string;
  readonly room: HeistRoom | null;
  readonly fellows: () => readonly Fellow[];
}

/** How the game stood until a moment ago, and the player in it. */
export interface Turn {
  readonly before: HeistState | null;
  readonly was: HeistPlayer | null;
}

/** Whether somebody is in the round that goes on, and does not wait for the next one. */
const isInRound = (player: HeistPlayer | null): boolean =>
  player !== null && player.role !== 'waits' && player.role !== 'ready';

/** The player's part in the game: whose game it is, who else is in it, and what they are in it. */
export class HeistSeat {
  readonly #sources: SeatSources;
  readonly #own: HeistTable = createOwnHeist();
  readonly #shared: HeistTable | null;
  #table: HeistTable = this.#own;
  #state: HeistState | null = null;
  #me: HeistPlayer | null = null;

  constructor(sources: SeatSources) {
    this.#sources = sources;
    this.#shared = sources.room ? createRoomHeist(sources.room) : null;
  }

  /** How the game stands, as of the last look; null while nobody plays. */
  get state(): HeistState | null {
    return this.#state;
  }

  get me(): HeistPlayer | null {
    return this.#me;
  }

  /** How many pairs are in the player's arms. */
  get load(): number {
    return this.#me?.load.length ?? 0;
  }

  /** The player's own number. */
  get self(): number {
    return this.#sources.seat() ?? 0;
  }

  /** Seconds until the phase is over. */
  get left(): number {
    return this.#table.left;
  }

  /** Whether it is the game of a room. */
  get isShared(): boolean {
    return this.#table === this.#shared;
  }

  /** Whether the player is in a round that goes on, or is about to; and whether it has begun. */
  get plays(): boolean {
    return isInRound(this.#me) && this.#state?.phase !== 'gather';
  }

  get isOn(): boolean {
    return isInRound(this.#me) && this.#state?.phase === 'heist';
  }

  /** Whether nobody but the player is in this round: then this window thinks for the village. */
  get isAlone(): boolean {
    return this.onlyPerson?.who === this.self;
  }

  /** The only one of this round who is not of the village; null without one, or with several. */
  get onlyPerson(): HeistPlayer | null {
    let only: HeistPlayer | null = null;
    for (const player of this.#state?.players ?? []) {
      if (isHelper(player.who) || player.role === 'waits') continue;
      if (only) return null;
      only = player;
    }
    return only;
  }

  /** What that one is at, as far as the game knows. */
  get personAt(): HeistPost | null {
    return HEIST_POSTS.find((post) => post === this.onlyPerson?.role) ?? null;
  }

  /** The player asks for something. */
  ask(act: HeistAct, what = 0): void {
    this.#table.ask({ act, by: this.self, what });
  }

  /** So does one of the children, if their window is this one. */
  askFor(request: HeistRequest): void {
    if (this.isAlone) this.#table.ask(request);
  }

  nameOf(who: number): string {
    if (isHelper(who)) return helperName(who);
    if (who === this.self) return this.#sources.name();
    return this.#fellow(who)?.name ?? '';
  }

  feetOf(who: number): Spot | null {
    return this.#fellow(who)?.feet ?? null;
  }

  /** Whether another game counts than a moment ago: in a room its own does, outside of one ours. */
  get moves(): boolean {
    return this.#chosen !== this.#table;
  }

  /** Over to that one; whatever was known is of no use there. */
  move(): void {
    this.#table = this.#chosen;
    this.#state = null;
    this.forget();
  }

  /** The player has left it. */
  forget(): void {
    this.#me = null;
  }

  step(dt: number): void {
    this.#table.step(dt);
  }

  /** Looks how the game stands. Returns how it stood before, or null if nothing has changed. */
  look(): Turn | null {
    const { state } = this.#table;
    if (state === this.#state) return null;
    const turn = { before: this.#state, was: this.#me };
    this.#state = state;
    this.#me = state?.players.find(({ who }) => who === this.self) ?? null;
    return turn;
  }

  get #chosen(): HeistTable {
    return this.#shared && this.#sources.seat() !== null ? this.#shared : this.#own;
  }

  #fellow(who: number): Fellow | undefined {
    return this.#sources.fellows().find(({ seat }) => seat === who);
  }
}
