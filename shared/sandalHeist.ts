import { isFields, isWhole, oneOf, readAll, type Fields } from './reading.ts';

/**
 * Lấy lại dép: the rules, and whoever sees to it that they are kept. The three dogs of ông Cửu have
 * carried off the sandals of half the village and lie on them. Somebody dangles dried fish at the gate,
 * somebody keeps an eye on the dogs from the brick pile, and the others crawl through the hedge and
 * bring the sandals back to the basket on the path. Nobody plays against anybody: they all win, or
 * the dogs do. What the dogs do is none of the referee's business; see `PackWatch`.
 */

/** From here on a number is one of the village: the children who help somebody who is alone. */
export const FIRST_HELPER = 64;
export const HELPER_COUNT = 2;
export const isHelper = (who: number): boolean => who >= FIRST_HELPER;

/** The pairs of sandals that lie there, by their order in the heap. */
export const PAIR_COUNT = 12;

/** Times in seconds. */
export const HEIST_RULES = {
  /** So long everybody has to come, or to say that they want another round. */
  gather: 25,
  /** Until the round begins: time to take one's post. */
  ready: 6,
  heist: 180,
  /** So many pairs one can carry, and so long it takes to get one out of the heap. */
  arms: 2,
  take: 0.9,
  /** What has to be in the basket in the end: with one who plays, and more for each other one. */
  goal: { first: 6, each: 1 },
  /** So much more the dogs want the fish with every wave of it, and so quickly they forget. */
  fish: { wave: 0.17, fades: 0.085, rest: 0.32 },
  /** A whistle turns every head for a moment; before the next one one has to get one's breath. */
  whistle: 9,
  /** Whoever has just waved the fish, or stands on the bricks, has helped with what comes back. */
  helped: 9,
  points: { brought: 2, helped: 1 },
} as const;

/** What comes through the net may come a little sooner after the last thing than it was done. */
const LENIENCE = 0.12;

/** `gather`: who plays the next round? `ready`: everybody goes to their post. `heist`: go! */
export const HEIST_PHASES = ['gather', 'ready', 'heist'] as const;
export type HeistPhase = (typeof HEIST_PHASES)[number];

/**
 * `waits`: not in this round. `ready`: in the next one. The others are in it: whoever stands at the
 * gate `lures`, whoever stands on the bricks `watches`, and everybody else `sneaks`.
 */
export const HEIST_ROLES = ['waits', 'ready', 'sneaks', 'lures', 'watches'] as const;
export type HeistRole = (typeof HEIST_ROLES)[number];
/** What somebody in the round can be at, by its order: it goes by where they stand. */
export const HEIST_POSTS = ['sneaks', 'lures', 'watches'] as const;
export type HeistPost = (typeof HEIST_POSTS)[number];

/** How the last round ended: with a full basket, with time running out, or not at all. */
export const HEIST_ENDINGS = ['full', 'time-up', 'broken-off'] as const;
export type HeistEnding = (typeof HEIST_ENDINGS)[number];

export interface HeistPlayer {
  readonly who: number;
  readonly role: HeistRole;
  readonly points: number;
  /** The pairs in their arms. */
  readonly load: readonly number[];
}

/** Something that somebody did just now: `count` goes up with every time in a round. */
export interface HeistDeed {
  readonly count: number;
  /** Null as long as nobody has. */
  readonly by: number | null;
}

/** How the game stands. A new object whenever anything but the time changes. */
export interface HeistState {
  readonly phase: HeistPhase;
  /** Seconds until the phase is over, as of when this was told. */
  readonly left: number;
  readonly round: number;
  readonly players: readonly HeistPlayer[];
  /** The pairs that are back in the basket. */
  readonly basket: readonly number[];
  readonly goal: number;
  /**
   * How much the dogs want the fish, from 0 to 1, as of when this was told: it fades from then on,
   * by `HEIST_RULES.fish.fades` a second.
   */
  readonly appetite: number;
  /** The last wave of the fish, and the last time that it was one too many. */
  readonly waves: HeistDeed;
  readonly bolts: HeistDeed;
  readonly whistles: HeistDeed;
  /** Whom the dogs have caught sight of, and whom they had by the shorts. */
  readonly alarms: HeistDeed;
  readonly bites: HeistDeed;
  readonly ending: HeistEnding | null;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };
type Deed = 'waves' | 'bolts' | 'whistles' | 'alarms' | 'bites';
const nothing = (): Record<Deed, HeistDeed> => {
  const none: HeistDeed = { count: 0, by: null };
  return { waves: none, bolts: none, whistles: none, alarms: none, bites: none };
};

export interface HeistGameOptions {
  /** How many people could play. With all of them there nobody waits any longer. */
  readonly present: () => number;
}

/** One game: as many rounds as anybody wants to play, with the points of all of them. */
export class HeistGame {
  readonly #options: HeistGameOptions;
  #players: Mutable<HeistPlayer>[] = [];
  #phase: HeistPhase | null = null;
  #left = 0;
  #round = 0;
  #goal = 0;
  #basket: number[] = [];
  #appetite = 0;
  #deeds = nothing();
  #ending: HeistEnding | null = null;
  /** Seconds until they have their hands free again, and until they have the breath to whistle. */
  readonly #busy = new Map<number, number>();
  readonly #breathless = new Map<number, number>();
  /** And for how long what they have done still counts as help. */
  readonly #helped = new Map<number, number>();
  #told: HeistState | null = null;

  constructor(options: HeistGameOptions) {
    this.#options = options;
  }

  /** Null while nobody plays. The same object until something changes; the time runs on. */
  get state(): HeistState | null {
    if (this.#phase === null) return null;
    this.#told ??= {
      phase: this.#phase,
      left: this.#left,
      round: this.#round,
      players: this.#players.map((player) => ({ ...player })),
      basket: [...this.#basket],
      goal: this.#goal,
      appetite: this.#appetite,
      ...this.#deeds,
      ending: this.#ending,
    };
    return this.#told;
  }

  /** Seconds until the phase is over, now; and how much the dogs want the fish, now. */
  get left(): number {
    return this.#left;
  }

  get appetite(): number {
    return this.#appetite;
  }

  /** Somebody wants to play: they open the game, or are in the next round of it. */
  call(who: number): void {
    if (isHelper(who)) return;
    if (this.#phase === null) this.#enter('gather', HEIST_RULES.gather);
    const known = this.#find(who);
    const gathers = this.#phase === 'gather';
    if (!known) {
      this.#players.push({ who, role: gathers ? 'ready' : 'waits', points: 0, load: [] });
    } else if (gathers) {
      // Whoever says it twice does not want to wait any longer.
      if (known.role === 'ready') this.#left = Math.min(this.#left, 0.5);
      known.role = 'ready';
    }
    const ready = this.#people.filter(({ role }) => role === 'ready').length;
    if (gathers && ready >= this.#options.present()) this.#left = Math.min(this.#left, 0.5);
    this.#changed();
  }

  /** Somebody goes away, or their window has. */
  quit(who: number): void {
    if (!this.#find(who)) return;
    this.#players = this.#players.filter((player) => player.who !== who);
    this.#changed();
    if (this.#people.length === 0) this.#close();
    else if (this.#phase !== 'gather' && !this.#people.some(isIn)) this.#finish('broken-off');
  }

  /** Somebody in the round has gone to another post. */
  post(who: number, post: HeistPost): void {
    const player = this.#find(who);
    if (this.#phase === 'gather' || !player || !isIn(player) || player.role === post) return;
    player.role = post;
    this.#changed();
  }

  /** The fish is dangled at the gate. Once too often, and a dog has had enough of it. */
  wave(who: number): boolean {
    if (!this.#can(who, 'lures')) return false;
    const { wave, rest } = HEIST_RULES.fish;
    this.#busy.set(who, rest - LENIENCE);
    this.#helped.set(who, HEIST_RULES.helped);
    this.#appetite += wave;
    this.#did('waves', who);
    if (this.#appetite >= 1) {
      this.#appetite = 0;
      this.#did('bolts', who);
    }
    return true;
  }

  whistle(who: number): boolean {
    if (!this.#can(who, 'watches') || this.#breathless.has(who)) return false;
    this.#breathless.set(who, HEIST_RULES.whistle - LENIENCE);
    this.#did('whistles', who);
    return true;
  }

  /** Out of the heap with it, and into their arms. Returns whether they have it. */
  take(who: number, pair: number): boolean {
    const player = this.#find(who);
    if (!player || !this.#can(who, 'sneaks') || !isWhole(pair, PAIR_COUNT)) return false;
    if (player.load.length >= HEIST_RULES.arms || !this.#lies(pair)) return false;
    player.load = [...player.load, pair];
    this.#busy.set(who, HEIST_RULES.take - LENIENCE);
    this.#changed();
    return true;
  }

  /** They are back at the basket: in goes what they have. Whoever has helped them has a share in it. */
  unload(who: number): boolean {
    const player = this.#find(who);
    if (this.#phase !== 'heist' || !player || player.load.length === 0) return false;
    const { brought, helped } = HEIST_RULES.points;
    const pairs = player.load.length;
    this.#basket.push(...player.load);
    player.load = [];
    player.points += brought * pairs;
    for (const other of this.#players) {
      const helps = other.role === 'watches' || this.#helped.has(other.who);
      if (other !== player && isIn(other) && helps) other.points += helped * pairs;
    }
    this.#changed();
    if (this.#basket.length >= this.#goal) this.#finish('full');
    return true;
  }

  /** The dogs have caught sight of somebody. */
  alarm(who: number): void {
    const player = this.#find(who);
    if (this.#phase === 'heist' && player && isIn(player)) this.#did('alarms', who);
  }

  /** A dog has them by the shorts: whatever they had goes back onto the heap. */
  bitten(who: number): void {
    const player = this.#find(who);
    if (this.#phase !== 'heist' || !player || !isIn(player)) return;
    player.load = [];
    this.#did('bites', who);
  }

  update(dt: number): void {
    if (this.#phase === null) return;
    for (const clock of [this.#busy, this.#breathless, this.#helped])
      for (const [who, left] of clock)
        if (left > dt) clock.set(who, left - dt);
        else clock.delete(who);
    this.#appetite = Math.max(this.#appetite - HEIST_RULES.fish.fades * dt, 0);
    this.#left -= dt;
    if (this.#left > 0) return;
    if (this.#phase === 'gather') this.#begin();
    else if (this.#phase === 'ready') this.#enter('heist', HEIST_RULES.heist);
    else this.#finish('time-up');
  }

  get #people(): Mutable<HeistPlayer>[] {
    return this.#players.filter(({ who }) => !isHelper(who));
  }

  #find(who: number): Mutable<HeistPlayer> | undefined {
    return this.#players.find((player) => player.who === who);
  }

  #can(who: number, role: HeistPost): boolean {
    return this.#phase === 'heist' && this.#find(who)?.role === role && !this.#busy.has(who);
  }

  /** Whether a pair is still in the heap. */
  #lies(pair: number): boolean {
    return !this.#basket.includes(pair) && !this.#players.some(({ load }) => load.includes(pair));
  }

  #did(deed: Deed, by: number): void {
    this.#deeds[deed] = { count: this.#deeds[deed].count + 1, by };
    this.#changed();
  }

  #enter(phase: HeistPhase, left: number): void {
    this.#phase = phase;
    this.#left = left;
    this.#changed();
  }

  /** The round begins with whoever is ready; without anybody the game is over. */
  #begin(): void {
    const people = this.#people.filter(({ role }) => role === 'ready');
    if (people.length === 0) {
      this.#close();
      return;
    }
    this.#round += 1;
    const helpers = Array.from({ length: people.length === 1 ? HELPER_COUNT : 0 }, (_, at) => {
      const who = FIRST_HELPER + at;
      return this.#find(who) ?? { who, role: 'waits' as const, points: 0, load: [] };
    });
    this.#players = [...people, ...helpers];
    for (const player of this.#players) [player.role, player.load] = ['sneaks', []];
    const { first, each } = HEIST_RULES.goal;
    this.#goal = Math.min(first + each * (people.length - 1), PAIR_COUNT);
    this.#clear();
    this.#ending = null;
    this.#enter('ready', HEIST_RULES.ready);
  }

  #finish(ending: HeistEnding): void {
    this.#ending = ending;
    for (const player of this.#players) [player.role, player.load] = ['waits', []];
    this.#appetite = 0;
    this.#enter('gather', HEIST_RULES.gather);
  }

  #clear(): void {
    this.#basket = [];
    this.#appetite = 0;
    this.#deeds = nothing();
    this.#busy.clear();
    this.#breathless.clear();
    this.#helped.clear();
  }

  #close(): void {
    this.#phase = null;
    this.#players = [];
    this.#round = 0;
    this.#ending = null;
    this.#clear();
    this.#changed();
  }

  #changed(): void {
    this.#told = null;
  }
}

/** Whether somebody is in the round that goes on. */
const isIn = ({ role }: Pick<HeistPlayer, 'role'>): boolean => role !== 'waits' && role !== 'ready';

/** What a window asks of a game that the room keeps. */
export const HEIST_ACTS = [
  ...(['call', 'quit', 'post', 'wave', 'whistle'] as const),
  ...(['take', 'unload', 'alarm', 'bitten'] as const),
] as const;
export type HeistAct = (typeof HEIST_ACTS)[number];
export interface HeistRequest {
  readonly act: HeistAct;
  /** Who does it: the player, or one of the children for whom their window thinks. */
  readonly by: number;
  /** Which pair is taken, or which of `HEIST_POSTS` it is; 0 for anything else. */
  readonly what: number;
}

/** Does what is asked, by whoever may ask for it. */
export function playHeist(game: HeistGame, { act, by, what }: HeistRequest): void {
  if (act === 'post') game.post(by, HEIST_POSTS[what] ?? 'sneaks');
  else if (act === 'take') game.take(by, what);
  else game[act](by);
}

const isWho = (value: unknown): value is number => isWhole(value, FIRST_HELPER + HELPER_COUNT);
const isPair = (value: unknown): value is number => isWhole(value, PAIR_COUNT);
const isCount = (value: unknown): value is number => isWhole(value, 1e6);

/** Reads what a window has sent; null for anything else. */
export function readHeistRequest(sent: Fields): HeistRequest | null {
  const act = oneOf(HEIST_ACTS, sent.act);
  const { by, what } = sent;
  return act && isWho(by) && isPair(what) ? { act, by, what } : null;
}

function readPlayer(sent: unknown): HeistPlayer | null {
  if (!isFields(sent)) return null;
  const { who, points, load } = sent;
  const role = oneOf(HEIST_ROLES, sent.role);
  if (!isWho(who) || !role || !isCount(points)) return null;
  if (!Array.isArray(load) || load.length > HEIST_RULES.arms || !load.every(isPair)) return null;
  return { who, role, points, load };
}

function readDeed(sent: unknown): HeistDeed | null {
  if (!isFields(sent)) return null;
  const { count, by } = sent;
  return isCount(count) && (by === null || isWho(by)) ? { count, by } : null;
}

/** Reads what the room has sent; null for anything else. */
export function readHeistState(sent: unknown): HeistState | null {
  if (!isFields(sent)) return null;
  const { left, round, basket, goal, appetite } = sent;
  const phase = oneOf(HEIST_PHASES, sent.phase);
  const ending = sent.ending === null ? null : oneOf(HEIST_ENDINGS, sent.ending);
  const players = readAll(sent.players, readPlayer);
  if (!phase || ending === undefined || !players) return null;
  if (typeof left !== 'number' || !(left > -1 && left < 1000)) return null;
  if (typeof appetite !== 'number' || !(appetite >= 0 && appetite <= 1)) return null;
  if (!isCount(round) || !isCount(goal)) return null;
  if (!Array.isArray(basket) || basket.length > PAIR_COUNT || !basket.every(isPair)) return null;
  const [waves, bolts, whistles] = [
    readDeed(sent.waves),
    readDeed(sent.bolts),
    readDeed(sent.whistles),
  ];
  const [alarms, bites] = [readDeed(sent.alarms), readDeed(sent.bites)];
  if (!waves || !bolts || !whistles || !alarms || !bites) return null;
  const deeds = { waves, bolts, whistles, alarms, bites };
  return { phase, left, round, players, basket, goal, appetite, ...deeds, ending };
}
