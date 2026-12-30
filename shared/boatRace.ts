import { isFields, isWhole, oneOf, readAll, type Fields } from './reading.ts';

/**
 * Đua ghe: the rules, and whoever sees to it that they are kept. Two boats of eight go out round a
 * post and home again, to a drum that quickens. Whoever dips the paddle right on the beat drives
 * the boat on, and a boat goes as well as its people do on average, so that three friends can win
 * against five. Whatever seat nobody has taken one of the village sits in. How far both boats are
 * is told once a beat; everything else follows from that. The window that keeps a room has its
 * race, and the window of somebody alone has their own.
 */

/** The two boats: the one along the bank, and the one farther out. */
export const RACE_SIDES = [0, 1] as const;
export type RaceSide = (typeof RACE_SIDES)[number];

/** Seats in a boat: two on a bench, the even ones on the right, counted from the bow. */
export const BOAT_SEATS = 8;
const CREWS = RACE_SIDES.length * BOAT_SEATS;

/** From here on a number is somebody of the village, each of whom has a seat of their own. */
export const FIRST_ROWER = 64;
export const isRower = (who: number): boolean => who >= FIRST_ROWER;
export const rowerAt = (side: RaceSide, seat: number): number =>
  FIRST_ROWER + side * BOAT_SEATS + seat;

/** Seats as they are given away: side by side in the middle first, where one sees the others. */
const SEAT_ORDER = [2, 4, 3, 5, 0, 6, 1, 7] as const;

/** Times in seconds, lengths in meters, efforts of 100. */
export const RACE_RULES = {
  gather: 25,
  /** Along the pier and into a boat; and however fast they want to be off, nobody is left there. */
  board: 4,
  /** Both boats go home after a race before there is another one. */
  rest: 12,
  /** Up to the line, paddles up, and wait for the drum. */
  ready: 7,
  /** From the start round the post to the finish, as far as a bow goes. */
  distance: 210,
  /** Every boat goes so far with a beat, and so much farther with all of its strength. */
  drift: 1.9,
  drive: 2.1,
  /** Who is this good is right on the beat; and so far it goes once more if all of a boat are. */
  right: 75,
  bonus: 0.12,
  /** What its people count for in a boat; the rest of it are those of the village. */
  people: 2 / 3,
  /** How good a crew of the village is on the day, and how much that goes up and down. */
  form: [64, 92],
  swing: 9,
  /** By themselves they take it easy so far ahead, and pull themselves together so far behind. */
  apart: 4,
  /** For every meter beyond that they go so much easier or harder, and no more than this. */
  minds: { ease: 1.8, least: -12, most: 18 },
  points: 3,
} as const;

/** The drum: so many beats at this pace, and the last one goes on to the finish. */
const PACES = [
  { beats: 22, length: 1.2 },
  { beats: 20, length: 1.04 },
  { beats: Infinity, length: 0.9 },
] as const;

/** How long the beat with this number takes, from 0: long ones out, short ones home. */
export function beatLength(beat: number): number {
  let first = 0;
  for (const { beats, length } of PACES) {
    first += beats;
    if (beat < first) return length;
  }
  return PACES[PACES.length - 1]?.length ?? 1;
}

/** From this beat on they give all they have. */
export const SPRINT_FROM = PACES[0].beats + PACES[1].beats;

/** `gather`: who rows next? `ready`: paddles up. `race`: to the drum. */
export const RACE_PHASES = ['gather', 'ready', 'race'] as const;
export type RacePhase = (typeof RACE_PHASES)[number];

/** Who waits may have a seat all the same: the one that they have rowed in. */
export const RACE_ROLES = ['waits', 'ready', 'rows'] as const;
export type RaceRole = (typeof RACE_ROLES)[number];

export interface RacePlayer {
  readonly who: number;
  readonly role: RaceRole;
  readonly side: RaceSide;
  /** From 0 at the bow on the right; null for whoever stands on the bank. */
  readonly seat: number | null;
  readonly points: number;
}

type Both<T> = readonly [T, T];

/** How the race stands. A new object whenever anything but the time changes: with every beat. */
export interface RaceState {
  readonly phase: RacePhase;
  /**
   * Seconds until the phase is over, as of when this was told; in a race, until the beat is.
   */
  readonly left: number;
  readonly round: number;
  /** The people alone: every other seat is taken by whoever of the village it belongs to. */
  readonly players: readonly RacePlayer[];
  /** Beats that are over. */
  readonly beat: number;
  /** How far each boat is, and how far it was a beat ago. */
  readonly gone: Both<number>;
  readonly before: Both<number>;
  /** Whether all people of a boat were right on the last beat. */
  readonly together: Both<boolean>;
  /** Which boat won the last race; null for neither, or before the first one. */
  readonly won: RaceSide | null;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };
/** Whoever had no seat when the last race began is the first to get one for the next. */
type Player = Mutable<RacePlayer> & { missed: boolean };

export interface RaceGameOptions {
  /** A number from 0 to 1, for how well those of the village row. */
  readonly random: () => number;
  readonly present: () => number;
}

export class RaceGame {
  readonly #options: RaceGameOptions;
  #players: Player[] = [];
  #phase: RacePhase | null = null;
  #left = 0;
  #round = 0;
  #beat = 0;
  #rest = 0;
  #gone: [number, number] = [0, 0];
  #before: [number, number] = [0, 0];
  #together: [boolean, boolean] = [false, false];
  #form: [number, number] = [0, 0];
  #won: RaceSide | null = null;
  /** What everybody has given in this beat, of 100. */
  readonly #efforts = new Map<number, number>();
  #told: RaceState | null = null;

  constructor(options: RaceGameOptions) {
    this.#options = options;
  }

  /** Null while nobody plays. The same object until something changes; `left` runs on. */
  get state(): RaceState | null {
    if (this.#phase === null) return null;
    this.#told ??= {
      phase: this.#phase,
      left: this.#left,
      round: this.#round,
      players: this.#players.map(({ who, role, side, seat, points }) => ({
        ...{ who, role, side, seat, points },
      })),
      beat: this.#beat,
      gone: [...this.#gone],
      before: [...this.#before],
      together: [...this.#together],
      won: this.#won,
    };
    return this.#told;
  }

  get left(): number {
    return this.#left;
  }

  /** Somebody wants to row: they open the game, or are in the next race of it. */
  call(who: number): void {
    if (isRower(who)) return;
    if (this.#phase === null) this.#enter('gather', RACE_RULES.gather);
    const gathers = this.#phase === 'gather';
    const known = this.#find(who);
    if (!known) {
      const player: Player = {
        ...{ who, role: gathers ? 'ready' : 'waits', points: 0, missed: !gathers },
        ...{ side: this.#smaller(), seat: null },
      };
      this.#players.push(player);
      if (gathers) this.#seat(player);
    } else if (gathers) {
      // Whoever says it twice does not want to wait any longer.
      if (known.role === 'ready') this.#hurry(0);
      known.role = 'ready';
      if (known.seat === null) this.#seat(known);
    }
    const ready = this.#players.filter(({ role }) => role === 'ready').length;
    // With friends there one may still want to change boats.
    if (gathers && ready >= this.#options.present()) this.#hurry(ready > 1 ? 6 : 0);
    this.#changed();
  }

  /** Over into the other boat, while there is still time for it and a seat. */
  change(who: number): void {
    const player = this.#find(who);
    if (this.#phase !== 'gather' || !player) return;
    const other: RaceSide = player.side === 0 ? 1 : 0;
    const seat = this.#freeSeat(other);
    if (seat === null) return;
    [player.side, player.seat] = [other, seat];
    this.#changed();
  }

  /** Their seat goes back to whoever of the village it belongs to, and the boat goes on. */
  quit(who: number): void {
    if (!this.#find(who)) return;
    this.#players = this.#players.filter((player) => player.who !== who);
    this.#efforts.delete(who);
    this.#changed();
    const rows = this.#players.some(({ role }) => role === 'rows');
    if (this.#players.length === 0) this.#close();
    // Those of the village do not race for whoever only looks on.
    else if (this.#phase !== 'gather' && !rows) this.#finish(null);
  }

  /** Somebody has dipped their paddle, so well of 100. Only the first time in a beat counts. */
  row(who: number, effort: number): void {
    const player = this.#find(who);
    if (this.#phase !== 'race' || player?.role !== 'rows' || this.#efforts.has(who)) return;
    this.#efforts.set(who, Math.min(Math.max(effort, 0), 100));
  }

  update(dt: number): void {
    if (this.#phase === null) return;
    this.#left -= dt;
    this.#rest = Math.max(this.#rest - dt, 0);
    if (this.#phase === 'race') {
      for (let goes = true; goes && this.#left <= 1e-9;) goes = this.#surge();
      return;
    }
    if (this.#left > 0) return;
    if (this.#phase === 'gather') this.#begin();
    // What is over the time already belongs to the first beat.
    else this.#enter('race', this.#left + beatLength(0));
  }

  #find(who: number): Player | undefined {
    return this.#players.find((player) => player.who === who);
  }

  /** The boat with fewer people in it; the one along the bank first. */
  #smaller(): RaceSide {
    const near = this.#players.filter(({ side }) => side === 0).length;
    return near * 2 <= this.#players.length ? 0 : 1;
  }

  #freeSeat(side: RaceSide): number | null {
    const taken = this.#players.filter((player) => player.side === side);
    return SEAT_ORDER.find((seat) => taken.every((player) => player.seat !== seat)) ?? null;
  }

  /** In the boat that they belong to if there is a seat, or else in the other one. */
  #seat(player: Player): void {
    this.#rest = Math.max(this.#rest, RACE_RULES.board);
    const other: RaceSide = player.side === 0 ? 1 : 0;
    for (const side of [player.side, other]) {
      const seat = this.#freeSeat(side);
      if (seat === null) continue;
      [player.side, player.seat] = [side, seat];
      return;
    }
  }

  #hurry(left: number): void {
    this.#left = Math.min(this.#left, Math.max(left, this.#rest));
  }

  #enter(phase: RacePhase, left: number): void {
    this.#phase = phase;
    this.#left = left;
    this.#changed();
  }

  #begin(): void {
    const ready = this.#players.filter(({ role }) => role === 'ready');
    if (ready.length === 0) {
      this.#close();
      return;
    }
    const waited = ready.filter(({ missed }) => missed);
    const rest = ready.filter(({ missed }) => !missed);
    const rowing = new Set([...waited, ...rest].slice(0, CREWS));
    for (const player of this.#players) {
      const rows = rowing.has(player);
      // Whoever has not asked for another race steps ashore, and so does whoever is too many.
      if (!rows) player.seat = null;
      player.missed = !rows && player.role === 'ready';
      player.role = rows ? 'rows' : 'waits';
    }
    for (const player of rowing) if (player.seat === null) this.#seat(player);
    this.#round += 1;
    this.#beat = 0;
    this.#won = null;
    this.#gone = [0, 0];
    this.#before = [0, 0];
    this.#together = [false, false];
    const [least, most] = RACE_RULES.form;
    const form = (): number => least + this.#options.random() * (most - least);
    this.#form = [form(), form()];
    this.#efforts.clear();
    this.#enter('ready', RACE_RULES.ready);
  }

  /** How well a boat goes in this beat, of 100, and whether all people in it were right. */
  #worth(side: RaceSide): readonly [worth: number, together: boolean] {
    const { random } = this.#options;
    const { swing, apart, people: share, right } = RACE_RULES;
    const people = this.#players.filter((one) => one.side === side && one.role === 'rows');
    const village = this.#form[side] + (random() * 2 - 1) * swing;
    if (people.length === 0) {
      const ahead = this.#gone[side] - this.#gone[side === 0 ? 1 : 0];
      const { ease, least, most } = RACE_RULES.minds;
      const harder = -Math.sign(ahead) * Math.max(Math.abs(ahead) - apart, 0) * ease;
      const worth = village + Math.min(Math.max(harder, least), most);
      return [Math.min(Math.max(worth, 0), 100), false];
    }
    const efforts = people.map(({ who }) => this.#efforts.get(who) ?? 0);
    const mean = efforts.reduce((sum, effort) => sum + effort, 0) / efforts.length;
    return [mean * share + village * (1 - share), efforts.every((effort) => effort >= right)];
  }

  /** A beat is over: both boats go as far as they were driven. Returns whether it goes on. */
  #surge(): boolean {
    const { distance, drift, drive, bonus } = RACE_RULES;
    // The beat in which a bow crosses the line has been rowed to its end: now it is over.
    if (this.#gone.some((gone) => gone >= distance)) {
      this.#finish(this.#first());
      return false;
    }
    const worths = [this.#worth(0), this.#worth(1)] as const;
    this.#before = [...this.#gone];
    for (const side of RACE_SIDES) {
      const [worth, together] = worths[side];
      this.#gone[side] += drift + (worth / 100) * drive + (together ? bonus : 0);
      this.#together[side] = together;
    }
    this.#efforts.clear();
    this.#beat += 1;
    this.#left += beatLength(this.#beat);
    this.#changed();
    return true;
  }

  /** Whose bow was over the line first in the last beat; null if nobody can tell. */
  #first(): RaceSide | null {
    const [near, far] = RACE_SIDES.map((side) => {
      const [from, to] = [this.#before[side], this.#gone[side]];
      return to < RACE_RULES.distance ? Infinity : (RACE_RULES.distance - from) / (to - from);
    });
    if (near === undefined || far === undefined || Math.abs(near - far) < 1e-3) return null;
    return near < far ? 0 : 1;
  }

  /** Everybody keeps the seat that they have rowed in: the boats take them home. */
  #finish(won: RaceSide | null): void {
    this.#won = won;
    for (const player of this.#players) {
      if (player.role === 'rows' && player.side === won) player.points += RACE_RULES.points;
      player.role = 'waits';
    }
    this.#rest = RACE_RULES.rest;
    this.#enter('gather', RACE_RULES.gather);
  }

  #close(): void {
    this.#phase = null;
    this.#players = [];
    this.#round = 0;
    this.#beat = 0;
    this.#rest = 0;
    this.#won = null;
    this.#efforts.clear();
    this.#changed();
  }

  #changed(): void {
    this.#told = null;
  }
}

/** What a window asks of a race that the room keeps. */
export const RACE_ACTS = ['call', 'quit', 'change', 'row'] as const;
export type RaceAct = (typeof RACE_ACTS)[number];
export interface RaceRequest {
  readonly act: RaceAct;
  /** For `row`: how well, of 100; 0 for anything else. */
  readonly effort: number;
}

export function playRace(game: RaceGame, who: number, { act, effort }: RaceRequest): void {
  if (act === 'call') game.call(who);
  else if (act === 'quit') game.quit(who);
  else if (act === 'change') game.change(who);
  else game.row(who, effort);
}

/** Reads what a window has sent; null for anything else. */
export function readRaceRequest(sent: Fields): RaceRequest | null {
  const act = oneOf(RACE_ACTS, sent.act);
  return act && isWhole(sent.effort, 101) ? { act, effort: sent.effort } : null;
}

const isSide = (value: unknown): value is RaceSide => value === 0 || value === 1;
const isCount = (value: unknown): value is number => isWhole(value, 1e6);
const isPlace = (value: unknown): value is number =>
  typeof value === 'number' && value >= 0 && value < RACE_RULES.distance * 2;

function readBoth<T>(sent: unknown, is: (value: unknown) => value is T): Both<T> | null {
  if (!Array.isArray(sent) || sent.length !== RACE_SIDES.length) return null;
  const [near, far] = sent as readonly unknown[];
  return is(near) && is(far) ? [near, far] : null;
}

function readPlayer(sent: unknown): RacePlayer | null {
  if (!isFields(sent)) return null;
  const { who, side, seat, points } = sent;
  const role = oneOf(RACE_ROLES, sent.role);
  if (!isWhole(who, FIRST_ROWER) || !role || !isSide(side) || !isCount(points)) return null;
  if (seat !== null && !isWhole(seat, BOAT_SEATS)) return null;
  return { who, role, side, seat, points };
}

/** Reads what the room has sent; null for anything else. */
export function readRaceState(sent: unknown): RaceState | null {
  if (!isFields(sent)) return null;
  const { left, round, beat, won } = sent;
  const phase = oneOf(RACE_PHASES, sent.phase);
  const players = readAll(sent.players, readPlayer);
  if (!phase || !players || !isCount(round) || !isCount(beat)) return null;
  if (typeof left !== 'number' || !(left > -1 && left < 1000)) return null;
  const [gone, before] = [readBoth(sent.gone, isPlace), readBoth(sent.before, isPlace)];
  const together = readBoth(sent.together, (value) => typeof value === 'boolean');
  if (!gone || !before || !together || !(won === null || isSide(won))) return null;
  return { phase, left, round, players, beat, gone, before, together, won };
}
