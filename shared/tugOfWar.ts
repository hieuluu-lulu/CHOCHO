import { isFields, isWhole, oneOf, readAll, type Fields } from './reading.ts';

/**
 * Kéo co: the rules, and whoever sees to it that they are kept. Two sides pull on a rope to one
 * beat, hò dô ta. Whoever pulls right on the beat pulls hard, and what a side is worth is what its
 * people pull on average, so that three can win against five. The rope goes a jerk to one side
 * with every beat: that is all that has to be told. The window that keeps a room has its game, and
 * the window of somebody alone has their own.
 */

/** From here on a number is a child of the village: there are enough to fill up both sides. */
export const FIRST_PULLER = 64;
export const PULLER_COUNT = 6;
export const isPuller = (who: number): boolean => who >= FIRST_PULLER;

/** The two sides: the one towards the west, and the one towards the east. */
export const TUG_SIDES = [0, 1] as const;
export type TugSide = (typeof TUG_SIDES)[number];

/** Times in seconds, lengths in meters. */
export const TUG_RULES = {
  gather: 25,
  /** Up with the rope, and wait for it. */
  ready: 4,
  /** From one beat to the next; and with this one it is over, whoever is ahead. */
  beat: 1.1,
  beats: 40,
  /** Children fill up a side to so many. */
  side: 3,
  /** With so much more pulled on average, of 100, the rope goes a meter with a beat. */
  meter: 70,
  /** Whoever has it so far on their side has won. */
  win: 2.1,
  /** How well the children pull: from here to there, of 100. */
  kids: [38, 78],
  points: 3,
} as const;

/** `gather`: who pulls next? `ready`: the rope is taken up. `pull`: hò dô ta! */
export const TUG_PHASES = ['gather', 'ready', 'pull'] as const;
export type TugPhase = (typeof TUG_PHASES)[number];

export const TUG_ROLES = ['waits', 'ready', 'pulls'] as const;
export type TugRole = (typeof TUG_ROLES)[number];

export interface TugPlayer {
  readonly who: number;
  readonly role: TugRole;
  readonly side: TugSide;
  readonly points: number;
}

/** How the game stands. A new object whenever anything but the time changes: with every beat. */
export interface TugState {
  readonly phase: TugPhase;
  /** Seconds until the phase is over, as of when this was told. */
  readonly left: number;
  readonly round: number;
  readonly players: readonly TugPlayer[];
  /** Beats that are over. */
  readonly beat: number;
  /** Where the middle of the rope is, to the east for positive; and where it was a beat ago. */
  readonly rope: number;
  readonly before: number;
  /** Which side won the last round; null for neither, or before the first one. */
  readonly won: TugSide | null;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

export interface TugGameOptions {
  /** A number from 0 to 1, for how well the children pull. */
  readonly random: () => number;
  readonly present: () => number;
}

export class TugGame {
  readonly #options: TugGameOptions;
  #players: Mutable<TugPlayer>[] = [];
  #phase: TugPhase | null = null;
  #left = 0;
  #round = 0;
  #beat = 0;
  #rope = 0;
  #before = 0;
  #won: TugSide | null = null;
  /** What everybody has pulled in this beat, of 100. */
  readonly #efforts = new Map<number, number>();
  #told: TugState | null = null;

  constructor(options: TugGameOptions) {
    this.#options = options;
  }

  /** Null while nobody plays. The same object until something changes; `left` runs on. */
  get state(): TugState | null {
    if (this.#phase === null) return null;
    this.#told ??= {
      phase: this.#phase,
      left: this.#left,
      round: this.#round,
      players: this.#players.map((player) => ({ ...player })),
      beat: this.#beat,
      rope: this.#rope,
      before: this.#before,
      won: this.#won,
    };
    return this.#told;
  }

  get left(): number {
    return this.#left;
  }

  /** Somebody wants to play: they open the game, or are in the next round of it. */
  call(who: number): void {
    if (isPuller(who)) return;
    if (this.#phase === null) this.#enter('gather', TUG_RULES.gather);
    const gathers = this.#phase === 'gather';
    const known = this.#find(who);
    if (!known) {
      const side = this.#smaller();
      this.#players.push({ who, role: gathers ? 'ready' : 'waits', side, points: 0 });
    } else if (gathers) {
      // Whoever says it twice does not want to wait any longer.
      if (known.role === 'ready') this.#left = Math.min(this.#left, 0.5);
      known.role = 'ready';
    }
    const ready = this.#people.filter(({ role }) => role === 'ready').length;
    // With friends there one may still want to change sides.
    if (gathers && ready >= this.#options.present())
      this.#left = Math.min(this.#left, ready > 1 ? 6 : 0.5);
    this.#changed();
  }

  /** Over to the other side, while there is still time for it. */
  change(who: number): void {
    const player = this.#find(who);
    if (this.#phase !== 'gather' || !player || isPuller(who)) return;
    player.side = player.side === 0 ? 1 : 0;
    this.#changed();
  }

  quit(who: number): void {
    if (!this.#find(who)) return;
    this.#players = this.#players.filter((player) => player.who !== who);
    this.#efforts.delete(who);
    this.#changed();
    if (this.#people.length === 0) this.#close();
    else if (this.#phase !== 'gather' && TUG_SIDES.some((side) => this.#on(side).length === 0))
      this.#finish(null);
  }

  /** Somebody has pulled, so hard of 100. Only the first time in a beat counts. */
  pull(who: number, effort: number): void {
    const player = this.#find(who);
    if (this.#phase !== 'pull' || player?.role !== 'pulls' || this.#efforts.has(who)) return;
    this.#efforts.set(who, Math.min(Math.max(effort, 0), 100));
  }

  update(dt: number): void {
    if (this.#phase === null) return;
    this.#left -= dt;
    if (this.#phase === 'pull') {
      const { beat, beats } = TUG_RULES;
      const due = Math.floor((beats * beat - this.#left) / beat);
      for (let goes = true; goes && this.#beat < due;) goes = this.#jerk();
      return;
    }
    if (this.#left > 0) return;
    if (this.#phase === 'gather') this.#begin();
    else this.#enter('pull', TUG_RULES.beats * TUG_RULES.beat);
  }

  get #people(): Mutable<TugPlayer>[] {
    return this.#players.filter(({ who }) => !isPuller(who));
  }

  #find(who: number): Mutable<TugPlayer> | undefined {
    return this.#players.find((player) => player.who === who);
  }

  #on(side: TugSide): Mutable<TugPlayer>[] {
    return this.#players.filter((player) => player.side === side && player.role === 'pulls');
  }

  /** The side with fewer people on it. */
  #smaller(): TugSide {
    const west = this.#people.filter(({ side }) => side === 0).length;
    return west * 2 <= this.#people.length ? 0 : 1;
  }

  #enter(phase: TugPhase, left: number): void {
    this.#phase = phase;
    this.#left = left;
    this.#changed();
  }

  #begin(): void {
    const people = this.#people.filter(({ role }) => role === 'ready');
    if (people.length === 0) {
      this.#close();
      return;
    }
    this.#round += 1;
    const kids: Mutable<TugPlayer>[] = [];
    for (const side of TUG_SIDES) {
      const missing = TUG_RULES.side - people.filter((player) => player.side === side).length;
      for (let at = 0; at < missing; at += 1) {
        // The first half of them belongs to the west.
        const who = FIRST_PULLER + side * (PULLER_COUNT / 2) + at;
        const points = this.#find(who)?.points ?? 0;
        kids.push({ who, role: 'pulls', side, points });
      }
    }
    for (const player of people) player.role = 'pulls';
    this.#players = [...people, ...kids];
    this.#beat = 0;
    this.#rope = 0;
    this.#before = 0;
    this.#won = null;
    this.#efforts.clear();
    this.#enter('ready', TUG_RULES.ready);
  }

  /** A beat is over: the rope goes to whoever has pulled harder. Returns whether it goes on. */
  #jerk(): boolean {
    const [least, most] = TUG_RULES.kids;
    const worth = (side: TugSide): number => {
      const all = this.#on(side);
      const sum = all.reduce((total, { who }) => {
        const kid = isPuller(who) ? least + this.#options.random() * (most - least) : 0;
        return total + (this.#efforts.get(who) ?? kid);
      }, 0);
      return sum / Math.max(all.length, 1);
    };
    this.#before = this.#rope;
    this.#rope += (worth(1) - worth(0)) / TUG_RULES.meter;
    this.#efforts.clear();
    this.#beat += 1;
    this.#changed();
    const ahead: TugSide = this.#rope > 0 ? 1 : 0;
    if (Math.abs(this.#rope) >= TUG_RULES.win) this.#finish(ahead);
    else if (this.#beat >= TUG_RULES.beats) this.#finish(Math.abs(this.#rope) < 0.1 ? null : ahead);
    else return true;
    return false;
  }

  #finish(won: TugSide | null): void {
    this.#won = won;
    for (const player of this.#players) {
      if (won !== null && player.side === won && player.role === 'pulls')
        player.points += TUG_RULES.points;
      player.role = 'waits';
    }
    this.#enter('gather', TUG_RULES.gather);
  }

  #close(): void {
    this.#phase = null;
    this.#players = [];
    this.#round = 0;
    this.#won = null;
    this.#efforts.clear();
    this.#changed();
  }

  #changed(): void {
    this.#told = null;
  }
}

/** What a window asks of a game that the room keeps. */
export const TUG_ACTS = ['call', 'quit', 'change', 'pull'] as const;
export type TugAct = (typeof TUG_ACTS)[number];
export interface TugRequest {
  readonly act: TugAct;
  /** For `pull`: how hard, of 100; 0 for anything else. */
  readonly effort: number;
}

export function playTug(game: TugGame, who: number, { act, effort }: TugRequest): void {
  if (act === 'call') game.call(who);
  else if (act === 'quit') game.quit(who);
  else if (act === 'change') game.change(who);
  else game.pull(who, effort);
}

/** Reads what a window has sent; null for anything else. */
export function readTugRequest(sent: Fields): TugRequest | null {
  const act = oneOf(TUG_ACTS, sent.act);
  return act && isWhole(sent.effort, 101) ? { act, effort: sent.effort } : null;
}

const isSide = (value: unknown): value is TugSide => value === 0 || value === 1;
const isCount = (value: unknown): value is number => isWhole(value, 1e6);
const isPlace = (value: unknown): value is number =>
  typeof value === 'number' && Math.abs(value) < 10;

function readPlayer(sent: unknown): TugPlayer | null {
  if (!isFields(sent)) return null;
  const { who, side, points } = sent;
  const role = oneOf(TUG_ROLES, sent.role);
  if (!isWhole(who, FIRST_PULLER + PULLER_COUNT) || !role || !isSide(side) || !isCount(points))
    return null;
  return { who, role, side, points };
}

/** Reads what the room has sent; null for anything else. */
export function readTugState(sent: unknown): TugState | null {
  if (!isFields(sent)) return null;
  const { left, round, beat, rope, before, won } = sent;
  const phase = oneOf(TUG_PHASES, sent.phase);
  const players = readAll(sent.players, readPlayer);
  if (!phase || !players || !isCount(round) || !isCount(beat)) return null;
  if (typeof left !== 'number' || !(left > -1 && left < 1000)) return null;
  if (!isPlace(rope) || !isPlace(before) || !(won === null || isSide(won))) return null;
  return { phase, left, round, players, beat, rope, before, won };
}
