import { isWhole, oneOf, type Fields } from './reading.ts';

/**
 * Trốn tìm at the market: the rules, and whoever sees to it that they are kept. One counts at the
 * tree with their eyes shut, the others mix with the people of the market. Whoever is found helps
 * to look for the rest. The window that keeps a room has its game, and the window of somebody alone
 * has their own; neither knows what the market looks like.
 */

/**
 * The children of the village play along where there are not enough people to. Whoever takes part
 * goes by a number: their place in the room, or, from here on, which of the children they are.
 */
export const FIRST_KID = 64;
export const KID_COUNT = 4;
export const isKid = (who: number): boolean => who >= FIRST_KID;

/** Times in seconds. */
export const HIDE_RULES = {
  /** So long everybody has to come to the tree, or to say that they want another round. */
  gather: 30,
  /** For so long whoever seeks keeps their eyes shut: for the children alone, or for people. */
  count: { kids: 9, people: 20 },
  /** And so long they have to find everybody. A child of the village needs less. */
  seek: { person: 120, kid: 85 },
  /** What it costs to take somebody of the market for one of the players. */
  miss: 6,
  /** Between two toots of the same whistle. */
  whistle: 5,
  /** With this many people, children included, the market is full enough. */
  enough: 6,
  points: { found: 2, safe: 5, whistle: 1 },
} as const;

/** `gather`: who plays the next round? `count`: they hide. `seek`: they are looked for. */
export const HIDE_PHASES = ['gather', 'count', 'seek'] as const;
export type HidePhase = (typeof HIDE_PHASES)[number];

/**
 * `waits`: not in this round. `ready`: in the next one. `seeks`, `hides`; `found`: was found, and
 * helps to look for the others.
 */
export const HIDE_ROLES = ['waits', 'ready', 'seeks', 'hides', 'found'] as const;
export type HideRole = (typeof HIDE_ROLES)[number];

/** How the last round ended: with nobody left to find, with time running out, or not at all. */
export const HIDE_ENDINGS = ['all-found', 'time-up', 'broken-off'] as const;
export type HideEnding = (typeof HIDE_ENDINGS)[number];

export interface HidePlayer {
  readonly who: number;
  readonly role: HideRole;
  readonly points: number;
  /** How often they have blown their whistle in this round: one more is another toot. */
  readonly toots: number;
}

/** How the game stands. A new object whenever anything but the time changes. */
export interface HideState {
  readonly phase: HidePhase;
  /** Seconds until the phase is over, as of when this was told. */
  readonly left: number;
  /** From 1; and what fixes where the children hide in this round. */
  readonly round: number;
  readonly seed: number;
  readonly players: readonly HidePlayer[];
  /** Whoever was found last in this round, or in the one that is over; null for nobody. */
  readonly caught: number | null;
  /** How the last round ended, and who had not been found by then; null before the first one. */
  readonly ending: HideEnding | null;
  readonly safe: readonly number[];
}

export const seeks = (role: HideRole | undefined): boolean => role === 'seeks' || role === 'found';

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

export interface HideGameOptions {
  /** A number from 0 to 1, for where the children hide. */
  readonly random: () => number;
  /** How many people could play. With all of them at the tree nobody waits any longer. */
  readonly present: () => number;
}

/** One game: as many rounds as anybody wants to play, with the points of all of them. */
export class HideGame {
  readonly #options: HideGameOptions;
  #players: Mutable<HidePlayer>[] = [];
  #phase: HidePhase | null = null;
  #left = 0;
  #round = 0;
  #seed = 0;
  #caught: number | null = null;
  /** Who was found first: the next to seek. */
  #first: number | null = null;
  #ending: HideEnding | null = null;
  #safe: readonly number[] = [];
  /** In which round everybody has sought last. */
  readonly #sought = new Map<number, number>();
  /** How long everybody still has to wait until their whistle counts again. */
  readonly #breath = new Map<number, number>();
  #told: HideState | null = null;

  constructor(options: HideGameOptions) {
    this.#options = options;
  }

  /** Null while nobody plays. The same object until something changes; `left` runs on. */
  get state(): HideState | null {
    if (this.#phase === null) return null;
    this.#told ??= {
      phase: this.#phase,
      left: this.#left,
      round: this.#round,
      seed: this.#seed,
      players: this.#players.map((player) => ({ ...player })),
      caught: this.#caught,
      ending: this.#ending,
      safe: this.#safe,
    };
    return this.#told;
  }

  /** Seconds until the phase is over, now. */
  get left(): number {
    return this.#left;
  }

  /** Somebody wants to play: they open the game, or are in the next round of it. */
  call(who: number): void {
    if (isKid(who)) return;
    if (this.#phase === null) this.#gather();
    const known = this.#find(who);
    const role = this.#phase === 'gather' ? 'ready' : 'waits';
    if (!known) this.#players.push({ who, role, points: 0, toots: 0 });
    else if (this.#phase === 'gather') {
      // Whoever says it twice does not want to wait any longer.
      if (known.role === 'ready') this.#left = Math.min(this.#left, 0.5);
      known.role = 'ready';
    }
    const ready = this.#people.filter((player) => player.role === 'ready').length;
    if (this.#phase === 'gather' && ready >= this.#options.present())
      this.#left = Math.min(this.#left, 0.5);
    this.#changed();
  }

  /** Somebody goes away, or their window has. */
  quit(who: number): void {
    if (!this.#find(who)) return;
    this.#players = this.#players.filter((player) => player.who !== who);
    this.#sought.delete(who);
    this.#changed();
    if (this.#people.length === 0) this.#close();
    else if (this.#phase === 'count' || this.#phase === 'seek') this.#judge();
  }

  /**
   * Whoever seeks says: that is one of them. `whom` is who it is, or null for somebody who only
   * does their shopping. Returns whether it was one of them, and still hidden.
   */
  find(by: number, whom: number | null): boolean {
    const finder = this.#find(by);
    if (this.#phase !== 'seek' || !finder || !seeks(finder.role)) return false;
    if (whom === null) {
      this.#left = Math.max(this.#left - HIDE_RULES.miss, 0.5);
      this.#changed();
      return false;
    }
    const hidden = this.#find(whom);
    if (hidden?.role !== 'hides') return false;
    hidden.role = 'found';
    finder.points += HIDE_RULES.points.found;
    this.#caught = whom;
    this.#first ??= whom;
    this.#changed();
    this.#judge();
    return true;
  }

  /** A toot from somebody who hides: everybody hears it, and for that there is a point. */
  toot(who: number): boolean {
    const player = this.#find(who);
    if (this.#phase !== 'seek' || player?.role !== 'hides') return false;
    if ((this.#breath.get(who) ?? 0) > 0) return false;
    this.#breath.set(who, HIDE_RULES.whistle);
    player.toots += 1;
    player.points += HIDE_RULES.points.whistle;
    this.#changed();
    return true;
  }

  update(dt: number): void {
    if (this.#phase === null) return;
    for (const [who, left] of this.#breath) this.#breath.set(who, Math.max(left - dt, 0));
    this.#left -= dt;
    if (this.#left > 0) return;
    if (this.#phase === 'gather') this.#begin();
    else if (this.#phase === 'count') this.#enter('seek', this.#seekingTime);
    else this.#finish('time-up');
  }

  get #people(): Mutable<HidePlayer>[] {
    return this.#players.filter(({ who }) => !isKid(who));
  }

  get #seekingTime(): number {
    const { kid, person } = HIDE_RULES.seek;
    return this.#players.some(({ who, role }) => role === 'seeks' && isKid(who)) ? kid : person;
  }

  #find(who: number): Mutable<HidePlayer> | undefined {
    return this.#players.find((player) => player.who === who);
  }

  #gather(): void {
    this.#enter('gather', HIDE_RULES.gather);
  }

  #enter(phase: HidePhase, left: number): void {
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
    const seeker = this.#nextSeeker(people.map(({ who }) => who));
    const kids = Math.min(Math.max(HIDE_RULES.enough - people.length, 0), KID_COUNT);
    const children = Array.from({ length: kids }, (_, index) => {
      const who = FIRST_KID + index;
      return this.#find(who) ?? { who, role: 'waits' as const, points: 0, toots: 0 };
    });
    this.#players = [...people, ...children];
    for (const player of this.#players) {
      player.role = player.who === seeker ? 'seeks' : 'hides';
      player.toots = 0;
    }
    this.#sought.set(seeker, this.#round);
    this.#breath.clear();
    this.#seed = Math.floor(this.#options.random() * 1e6);
    this.#caught = null;
    this.#first = null;
    this.#ending = null;
    this.#safe = [];
    const { count } = HIDE_RULES;
    const forPeople = this.#people.some(({ role }) => role === 'hides');
    this.#enter('count', forPeople ? count.people : count.kids);
  }

  /**
   * Whoever was found first seeks next; else whoever has not done it for the longest time. With
   * only one person they take turns with a child of the village.
   */
  #nextSeeker(people: readonly number[]): number {
    const [first = 0] = people;
    const last = (who: number): number => this.#sought.get(who) ?? 0;
    if (people.length === 1) {
      const justDid = this.#round > 1 && last(first) === this.#round - 1;
      return justDid ? FIRST_KID + (this.#round % KID_COUNT) : first;
    }
    if (this.#first !== null && people.includes(this.#first)) return this.#first;
    return people.reduce((next, who) => (last(who) < last(next) ? who : next), first);
  }

  /** Is there anybody left to look for, and anybody to look for them? */
  #judge(): void {
    const seeker = this.#players.find(({ role }) => role === 'seeks');
    if (!this.#players.some(({ role }) => seeks(role))) this.#finish('broken-off');
    else if (!this.#players.some(({ role }) => role === 'hides')) this.#finish('all-found');
    // A child of the village was after the player, and not after its friends.
    else if (seeker && isKid(seeker.who) && !this.#people.some(({ role }) => role === 'hides'))
      this.#finish('all-found');
  }

  #finish(ending: HideEnding): void {
    const safe = this.#players.filter(({ role }) => role === 'hides');
    this.#ending = ending;
    this.#safe = safe.map(({ who }) => who);
    if (ending === 'time-up') for (const player of safe) player.points += HIDE_RULES.points.safe;
    for (const player of this.#players) player.role = 'waits';
    this.#gather();
  }

  #close(): void {
    this.#phase = null;
    this.#players = [];
    this.#round = 0;
    this.#first = null;
    this.#caught = null;
    this.#ending = null;
    this.#safe = [];
    this.#sought.clear();
    this.#breath.clear();
    this.#changed();
  }

  #changed(): void {
    this.#told = null;
  }
}

/** What a window asks of a game that the room keeps. */
export const HIDE_ACTS = ['call', 'quit', 'toot', 'find'] as const;
export type HideAct = (typeof HIDE_ACTS)[number];
export interface HideRequest {
  readonly act: HideAct;
  /** For `find`: who says so, the player or a child of the village; and whom they point at. */
  readonly by: number;
  readonly whom: number | null;
}

/** Does what is asked, by whoever may ask for it. */
export function playHide(game: HideGame, { act, by, whom }: HideRequest): void {
  if (act === 'call') game.call(by);
  else if (act === 'quit') game.quit(by);
  else if (act === 'toot') game.toot(by);
  else game.find(by, whom);
}

const isWho = (value: unknown): value is number => isWhole(value, FIRST_KID + KID_COUNT);

/** Reads what a window has sent; null for anything else. */
export function readHideRequest(sent: Fields): HideRequest | null {
  const act = oneOf(HIDE_ACTS, sent.act);
  const { by, whom } = sent;
  if (!act || !isWho(by) || !(whom === null || isWho(whom))) return null;
  return { act, by, whom };
}

function readPlayer(sent: unknown): HidePlayer | null {
  if (typeof sent !== 'object' || sent === null) return null;
  const { who, role: told, points, toots } = sent as Fields;
  const role = oneOf(HIDE_ROLES, told);
  if (!isWho(who) || !role || !isWhole(points, 1e6) || !isWhole(toots, 1e6)) return null;
  return { who, role, points, toots };
}

/** Reads what the room has sent; null for anything else. */
export function readHideState(sent: unknown): HideState | null {
  if (typeof sent !== 'object' || sent === null) return null;
  const { left, round, seed, players, caught, safe, ...rest } = sent as Fields;
  const phase = oneOf(HIDE_PHASES, rest.phase);
  const ending = rest.ending === null ? null : oneOf(HIDE_ENDINGS, rest.ending);
  if (!phase || ending === undefined || !Array.isArray(players) || !Array.isArray(safe))
    return null;
  if (typeof left !== 'number' || !(left > -1 && left < 1000)) return null;
  if (!isWhole(round, 1e6) || !isWhole(seed, 1e6) || !(caught === null || isWho(caught)))
    return null;
  const known = players.map(readPlayer).filter((player) => player !== null);
  if (known.length !== players.length || !safe.every(isWho)) return null;
  return { phase, left, round, seed, players: known, caught, ending, safe };
}
