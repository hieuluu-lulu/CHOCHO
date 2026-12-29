import { isFields, isWhole, oneOf, readAll, type Fields } from './reading.ts';

/**
 * Hái trộm rau: the rules, and whoever sees to it that they are kept. Somebody watches over the
 * vegetables of bà Tám with their eyes shut for a moment too long; the others sneak in, pick what
 * they can carry and run out to the basket by the road with it. The window that keeps a room has its
 * game, and the window of somebody alone has their own; neither knows what the garden looks like.
 */

/** From here on a number is one of the village: the children who come along, and bà Tám herself. */
export const FIRST_RAIDER = 64;
export const RAIDER_COUNT = 3;
export const GRANNY = 80;
export const isVillager = (who: number): boolean => who >= FIRST_RAIDER;

/** What there is to be picked, by its order in the garden. */
export const RIPE_COUNT = 28;

/** Times in seconds. */
export const RAID_RULES = {
  /** So long everybody has to come, or to say that they want another round. */
  gather: 25,
  /** For so long whoever watches has nodded off, or keeps their eyes shut. */
  doze: 6,
  raid: 110,
  /** So much one can carry, and so long it takes to get something out of the earth. */
  arms: 3,
  pick: 0.8,
  /** Something else is ripe there after so long. */
  regrow: 20,
  /** What has to be in the basket in the end, for each who picks. A child brings less. */
  share: { person: 6, kid: 2 },
  /** One watches over so many. */
  watched: 5,
  points: { caught: 2, kept: 5 },
} as const;

/** `gather`: who plays the next round? `doze`: they get ready. `raid`: in they go. */
export const RAID_PHASES = ['gather', 'doze', 'raid'] as const;
export type RaidPhase = (typeof RAID_PHASES)[number];

/**
 * `waits`: not in this round. `ready`: in the next one. `guards`, `picks`; `sorry`: was caught,
 * says so with folded arms, and has to go back to the basket first.
 */
export const RAID_ROLES = ['waits', 'ready', 'guards', 'picks', 'sorry'] as const;
export type RaidRole = (typeof RAID_ROLES)[number];

/** How the last round ended: with a full basket, with time running out, or not at all. */
export const RAID_ENDINGS = ['full', 'time-up', 'broken-off'] as const;
export type RaidEnding = (typeof RAID_ENDINGS)[number];

export interface RaidPlayer {
  readonly who: number;
  readonly role: RaidRole;
  readonly points: number;
  /** What they have in their arms, by where it grew. */
  readonly load: readonly number[];
}

/** How the game stands. A new object whenever anything but the time changes. */
export interface RaidState {
  readonly phase: RaidPhase;
  /** Seconds until the phase is over, as of when this was told. */
  readonly left: number;
  readonly round: number;
  readonly players: readonly RaidPlayer[];
  /** Where nothing is ripe just now. */
  readonly bare: readonly number[];
  readonly basket: number;
  readonly goal: number;
  /** Whoever was caught last in this round, and how often somebody was. */
  readonly caught: number | null;
  readonly catches: number;
  readonly ending: RaidEnding | null;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

export interface RaidGameOptions {
  /** How many people could play. With all of them there nobody waits any longer. */
  readonly present: () => number;
}

/** One game: as many rounds as anybody wants to play, with the points of all of them. */
export class RaidGame {
  readonly #options: RaidGameOptions;
  #players: Mutable<RaidPlayer>[] = [];
  #phase: RaidPhase | null = null;
  #left = 0;
  #round = 0;
  #basket = 0;
  #goal = 0;
  #caught: number | null = null;
  #catches = 0;
  #ending: RaidEnding | null = null;
  /** In which round everybody has watched last. */
  readonly #watched = new Map<number, number>();
  /** Seconds until something is ripe there again. */
  readonly #bare = new Map<number, number>();
  /** Seconds until they have their hands free again. */
  readonly #busy = new Map<number, number>();
  #told: RaidState | null = null;

  constructor(options: RaidGameOptions) {
    this.#options = options;
  }

  /** Null while nobody plays. The same object until something changes; `left` runs on. */
  get state(): RaidState | null {
    if (this.#phase === null) return null;
    this.#told ??= {
      phase: this.#phase,
      left: this.#left,
      round: this.#round,
      players: this.#players.map((player) => ({ ...player })),
      bare: [...this.#bare.keys()],
      basket: this.#basket,
      goal: this.#goal,
      caught: this.#caught,
      catches: this.#catches,
      ending: this.#ending,
    };
    return this.#told;
  }

  /** Seconds until the phase is over, now. */
  get left(): number {
    return this.#left;
  }

  /** Somebody wants to play: they open the game, or are in the next round of it. */
  call(who: number): void {
    if (isVillager(who)) return;
    if (this.#phase === null) this.#enter('gather', RAID_RULES.gather);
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
    this.#watched.delete(who);
    this.#changed();
    if (this.#people.length === 0) this.#close();
    else if (this.#phase !== 'gather') this.#judge();
  }

  /** Out of the earth with it, and into their arms. Returns whether they have it. */
  pick(who: number, spot: number): boolean {
    const player = this.#find(who);
    if (this.#phase !== 'raid' || player?.role !== 'picks') return false;
    if (!isWhole(spot, RIPE_COUNT) || this.#bare.has(spot)) return false;
    if (player.load.length >= RAID_RULES.arms || (this.#busy.get(who) ?? 0) > 0) return false;
    player.load = [...player.load, spot];
    this.#bare.set(spot, RAID_RULES.regrow);
    this.#busy.set(who, RAID_RULES.pick);
    this.#changed();
    return true;
  }

  /** They are back at the basket: in goes what they have, and whoever was caught may go again. */
  unload(who: number): boolean {
    const player = this.#find(who);
    if (this.#phase !== 'raid' || !player) return false;
    if (player.role === 'sorry') {
      player.role = 'picks';
      this.#changed();
      return true;
    }
    if (player.role !== 'picks' || player.load.length === 0) return false;
    this.#basket += player.load.length;
    player.points += player.load.length;
    player.load = [];
    this.#changed();
    if (this.#basket >= this.#goal) this.#finish('full');
    return true;
  }

  /** Whoever watches has got hold of somebody. What they have in their arms goes back. */
  catch(by: number, whom: number): boolean {
    const guard = this.#find(by);
    const player = this.#find(whom);
    if (this.#phase !== 'raid' || guard?.role !== 'guards' || player?.role !== 'picks')
      return false;
    player.role = 'sorry';
    player.load = [];
    guard.points += RAID_RULES.points.caught;
    this.#caught = whom;
    this.#catches += 1;
    this.#changed();
    return true;
  }

  update(dt: number): void {
    if (this.#phase === null) return;
    for (const [who, left] of this.#busy)
      if (left > dt) this.#busy.set(who, left - dt);
      else this.#busy.delete(who);
    for (const [spot, left] of this.#bare) {
      if (left > dt) this.#bare.set(spot, left - dt);
      else {
        this.#bare.delete(spot);
        this.#changed();
      }
    }
    this.#left -= dt;
    if (this.#left > 0) return;
    if (this.#phase === 'gather') this.#begin();
    else if (this.#phase === 'doze') this.#enter('raid', RAID_RULES.raid);
    else this.#finish('time-up');
  }

  get #people(): Mutable<RaidPlayer>[] {
    return this.#players.filter(({ who }) => !isVillager(who));
  }

  #find(who: number): Mutable<RaidPlayer> | undefined {
    return this.#players.find((player) => player.who === who);
  }

  #enter(phase: RaidPhase, left: number): void {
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
    const alone = people.length === 1;
    const guards = alone ? [GRANNY] : this.#chooseGuards(people.map(({ who }) => who));
    const kids = Array.from({ length: alone ? RAIDER_COUNT : 0 }, (_, at) => FIRST_RAIDER + at);
    const villagers = [...kids, ...guards.filter(isVillager)].map(
      (who) => this.#find(who) ?? { who, role: 'waits' as const, points: 0, load: [] },
    );
    this.#players = [...people, ...villagers];
    for (const player of this.#players) {
      player.role = guards.includes(player.who) ? 'guards' : 'picks';
      player.load = [];
    }
    for (const who of guards) this.#watched.set(who, this.#round);
    const { person, kid } = RAID_RULES.share;
    this.#goal = this.#players.reduce(
      (sum, { who, role }) => sum + (role === 'picks' ? (isVillager(who) ? kid : person) : 0),
      0,
    );
    this.#basket = 0;
    this.#caught = null;
    this.#catches = 0;
    this.#ending = null;
    this.#bare.clear();
    this.#busy.clear();
    this.#enter('doze', RAID_RULES.doze);
  }

  /** Whoever has not watched for the longest time does, one for every few who pick. */
  #chooseGuards(people: readonly number[]): readonly number[] {
    const last = (who: number): number => this.#watched.get(who) ?? 0;
    const count = Math.ceil((people.length - 1) / RAID_RULES.watched);
    return [...people].sort((one, two) => last(one) - last(two)).slice(0, count);
  }

  /** Is there still somebody who picks, and somebody who watches? */
  #judge(): void {
    const watched = this.#players.some(({ role }) => role === 'guards');
    const picks = this.#players.some(({ role }) => role === 'picks' || role === 'sorry');
    if (!watched || !picks) this.#finish('broken-off');
  }

  #finish(ending: RaidEnding): void {
    this.#ending = ending;
    for (const player of this.#players) {
      if (ending === 'time-up' && player.role === 'guards') player.points += RAID_RULES.points.kept;
      player.role = 'waits';
      player.load = [];
    }
    this.#bare.clear();
    this.#enter('gather', RAID_RULES.gather);
  }

  #close(): void {
    this.#phase = null;
    this.#players = [];
    this.#round = 0;
    this.#ending = null;
    this.#watched.clear();
    this.#bare.clear();
    this.#busy.clear();
    this.#changed();
  }

  #changed(): void {
    this.#told = null;
  }
}

/** What a window asks of a game that the room keeps. */
export const RAID_ACTS = ['call', 'quit', 'pick', 'unload', 'catch'] as const;
export type RaidAct = (typeof RAID_ACTS)[number];
export interface RaidRequest {
  readonly act: RaidAct;
  /** Who does it: the player, or somebody of the village for whom their window thinks. */
  readonly by: number;
  /** What is picked, or who is caught; 0 for anything else. */
  readonly what: number;
}

/** Does what is asked, by whoever may ask for it. */
export function playRaid(game: RaidGame, { act, by, what }: RaidRequest): void {
  if (act === 'call') game.call(by);
  else if (act === 'quit') game.quit(by);
  else if (act === 'pick') game.pick(by, what);
  else if (act === 'unload') game.unload(by);
  else game.catch(by, what);
}

const isWho = (value: unknown): value is number => isWhole(value, GRANNY + 1);
const isSpot = (value: unknown): value is number => isWhole(value, RIPE_COUNT);
const isCount = (value: unknown): value is number => isWhole(value, 1e6);

/** Reads what a window has sent; null for anything else. */
export function readRaidRequest(sent: Fields): RaidRequest | null {
  const act = oneOf(RAID_ACTS, sent.act);
  const { by, what } = sent;
  return act && isWho(by) && isWho(what) ? { act, by, what } : null;
}

function readPlayer(sent: unknown): RaidPlayer | null {
  if (!isFields(sent)) return null;
  const { who, points, load } = sent;
  const role = oneOf(RAID_ROLES, sent.role);
  if (!isWho(who) || !role || !isCount(points)) return null;
  if (!Array.isArray(load) || load.length > RAID_RULES.arms || !load.every(isSpot)) return null;
  return { who, role, points, load };
}

/** Reads what the room has sent; null for anything else. */
export function readRaidState(sent: unknown): RaidState | null {
  if (!isFields(sent)) return null;
  const { left, round, bare, basket, goal, caught, catches } = sent;
  const phase = oneOf(RAID_PHASES, sent.phase);
  const ending = sent.ending === null ? null : oneOf(RAID_ENDINGS, sent.ending);
  const players = readAll(sent.players, readPlayer);
  if (!phase || ending === undefined || !players) return null;
  if (typeof left !== 'number' || !(left > -1 && left < 1000)) return null;
  if (!isCount(round) || !isCount(basket) || !isCount(goal) || !isCount(catches)) return null;
  if (!(caught === null || isWho(caught)) || !Array.isArray(bare) || !bare.every(isSpot))
    return null;
  return { phase, left, round, players, bare, basket, goal, caught, catches, ending };
}
