import { HideGame, type HideRequest, type HideState } from '../../../../shared/hideAndSeek';

/** Whoever keeps the game: this window for somebody alone, the server for a room. */
export interface HideTable {
  /** Null while nobody plays; another object whenever anything but the time has changed. */
  readonly state: HideState | null;
  /** Seconds until its phase is over. */
  readonly left: number;
  /** The player asks for something, by their own number or for a child of the village. */
  ask(request: HideRequest): void;
  step(dt: number): void;
}

/** What the room knows of the game. */
export interface HideRoom {
  readonly hide: HideState | null;
  askHide(request: HideRequest): void;
}

/** The game of a player who is alone with the children of the village. */
export class OwnTable implements HideTable {
  readonly #game: HideGame;

  constructor(random: () => number) {
    this.#game = new HideGame({ random, present: () => 1 });
  }

  get state(): HideState | null {
    return this.#game.state;
  }

  get left(): number {
    return this.#game.left;
  }

  ask({ act, by, whom }: HideRequest): void {
    if (act === 'call') this.#game.call(by);
    else if (act === 'quit') this.#game.quit(by);
    else if (act === 'toot') this.#game.toot(by);
    else this.#game.find(by, whom);
  }

  step(dt: number): void {
    this.#game.update(dt);
  }
}

/** The game of a room, as the server tells of it; between two of its messages the time runs on. */
export class RoomTable implements HideTable {
  readonly #room: HideRoom;
  #known: HideState | null = null;
  #left = 0;

  constructor(room: HideRoom) {
    this.#room = room;
  }

  get state(): HideState | null {
    return this.#room.hide;
  }

  get left(): number {
    return this.#left;
  }

  ask(request: HideRequest): void {
    this.#room.askHide(request);
  }

  step(dt: number): void {
    const { hide } = this.#room;
    this.#left = hide === this.#known ? Math.max(this.#left - dt, 0) : (hide?.left ?? 0);
    this.#known = hide;
  }
}
