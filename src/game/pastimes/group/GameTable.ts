/** Whoever keeps a game: this window for somebody alone, the one that keeps the room for the others. */
export interface GameTable<State, Request> {
  /** Null while nobody plays; another object whenever anything but the time has changed. */
  readonly state: State | null;
  /** Seconds until its phase is over. */
  readonly left: number;
  /** The player asks for something, for themselves or for somebody of the village. */
  ask(request: Request): void;
  step(dt: number): void;
}

/** A game with a referee of its own, as the rules in `shared/` have them. */
export interface Refereed<State> {
  readonly state: State | null;
  readonly left: number;
  update(dt: number): void;
}

/** The game of a player who is alone with those of the village. */
export class OwnTable<State, Request> implements GameTable<State, Request> {
  readonly #game: Refereed<State>;
  readonly #play: (request: Request) => void;

  constructor(game: Refereed<State>, play: (request: Request) => void) {
    this.#game = game;
    this.#play = play;
  }

  get state(): State | null {
    return this.#game.state;
  }

  get left(): number {
    return this.#game.left;
  }

  ask(request: Request): void {
    this.#play(request);
  }

  step(dt: number): void {
    this.#game.update(dt);
  }
}

/** The game of a room, as the room tells of it; between two of its messages the time runs on. */
export class RoomTable<State extends { readonly left: number }, Request> implements GameTable<
  State,
  Request
> {
  readonly #read: () => State | null;
  readonly #ask: (request: Request) => void;
  #known: State | null = null;
  #left = 0;

  constructor(read: () => State | null, ask: (request: Request) => void) {
    this.#read = read;
    this.#ask = ask;
  }

  get state(): State | null {
    return this.#read();
  }

  get left(): number {
    return this.#left;
  }

  ask(request: Request): void {
    this.#ask(request);
  }

  step(dt: number): void {
    const state = this.#read();
    this.#left = state === this.#known ? Math.max(this.#left - dt, 0) : (state?.left ?? 0);
    this.#known = state;
  }
}
