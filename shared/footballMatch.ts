import { isFields, isWhole, oneOf, readAll, type Fields } from './reading.ts';

/**
 * Đá banh with everybody in the room: the rules, and whoever sees to it that they are kept. The
 * reds shoot at the northern goal, which Bờm keeps, and the blues at the southern one, which Nô
 * keeps; Tèo plays for whichever side has fewer people. What the ball does is worked out by the
 * window of one of those who play, see `shared/pitch`; the room only hears of the goals. Who plays,
 * for whom, what the score is and how long it goes on is decided here.
 */

/** From here on a number is one of the children of the field. */
export const TEO = 64;
export const BOM = 65;
export const NO = 66;
export const isFieldKid = (who: number): boolean => who >= TEO;

/** 0 for the reds, 1 for the blues. */
export const MATCH_SIDES = [0, 1] as const;
export type MatchSide = (typeof MATCH_SIDES)[number];
export const otherSide = (side: MatchSide): MatchSide => (side === 0 ? 1 : 0);

/** Times in seconds. */
export const MATCH_RULES = {
  gather: 25,
  /** Everybody to their places, and the whistle. */
  ready: 3,
  cheer: 2.8,
  over: 5,
  /** So long the ball is in play altogether; whoever scores so often has won before that. */
  time: 180,
  goals: 3,
  /** The field is small: so many people a side, and so many more who wait until there is room. */
  side: 4,
  queue: 8,
  points: 3,
  draw: 1,
} as const;

/**
 * `gather`: who plays next? `ready`: to the kick-off. `play`: the ball rolls. `cheer`: somebody has
 * scored. `over`: one side jumps for joy, and the other one has its hands on its head.
 */
export const MATCH_PHASES = ['gather', 'ready', 'play', 'cheer', 'over'] as const;
export type MatchPhase = (typeof MATCH_PHASES)[number];

/**
 * `rests`: has played, and has not said whether they do again. `waits`: until there is room.
 * `ready`: is in the next match. `plays` and `keeps`: on the field, and in a goal.
 */
export const MATCH_ROLES = ['rests', 'waits', 'ready', 'plays', 'keeps'] as const;
export type MatchRole = (typeof MATCH_ROLES)[number];

export interface MatchPlayer {
  readonly who: number;
  readonly role: MatchRole;
  readonly side: MatchSide;
  readonly points: number;
}

/** How the match stands. A new object whenever anything but the time changes. */
export interface MatchState {
  readonly phase: MatchPhase;
  /** Seconds until the phase is over, as of when this was told. */
  readonly left: number;
  /** Seconds that are left to play; they only pass while the ball rolls. */
  readonly clock: number;
  readonly round: number;
  readonly players: readonly MatchPlayer[];
  /** Goals of the reds, and of the blues. */
  readonly score: readonly [number, number];
  /** Which side has scored last, and who it was; null for an own goal, or before the first one. */
  readonly scored: MatchSide | null;
  readonly scorer: number | null;
  /** Which side has won the last match; null for neither. */
  readonly won: MatchSide | null;
  /** The place of whoever's window works out what the ball does; null while it does nothing. */
  readonly runs: number | null;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };
type Player = Mutable<MatchPlayer>;

export interface MatchGameOptions {
  /** How many people are in the room and play just now, whatever it is. */
  readonly present: () => number;
  /** Whether somebody is one of them, and not in a menu: then their window can work. */
  readonly isHere: (who: number) => boolean;
}

export class MatchGame {
  readonly #options: MatchGameOptions;
  #players: Player[] = [];
  #phase: MatchPhase | null = null;
  #left = 0;
  #clock: number = MATCH_RULES.time;
  #round = 0;
  #score: [number, number] = [0, 0];
  #scored: MatchSide | null = null;
  #scorer: number | null = null;
  #won: MatchSide | null = null;
  #runs: number | null = null;
  #told: MatchState | null = null;

  constructor(options: MatchGameOptions) {
    this.#options = options;
  }

  /** Null while nobody plays. The same object until something changes; `left` runs on. */
  get state(): MatchState | null {
    if (this.#phase === null) return null;
    this.#told ??= {
      phase: this.#phase,
      left: this.#left,
      clock: this.#clock,
      round: this.#round,
      players: this.#players.map((player) => ({ ...player })),
      score: [...this.#score],
      scored: this.#scored,
      scorer: this.#scorer,
      won: this.#won,
      runs: this.#runs,
    };
    return this.#told;
  }

  get left(): number {
    return this.#left;
  }

  get clock(): number {
    return this.#clock;
  }

  /** Whose window has the ball just now; null while it does not roll. */
  get runs(): number | null {
    return this.#phase === 'play' ? this.#runs : null;
  }

  plays(who: number): boolean {
    return this.#find(who)?.role === 'plays';
  }

  /** Somebody wants to play: they open the match, are in the next one, or run onto the field. */
  call(who: number): void {
    if (isFieldKid(who)) return;
    if (this.#phase === null) this.#enter('gather', MATCH_RULES.gather);
    const known = this.#find(who);
    if (this.#phase !== 'gather') {
      if (!known) this.#add(who, 'plays');
    } else {
      // Whoever says it twice does not want to wait any longer.
      if (known?.role === 'ready') this.#left = Math.min(this.#left, 0.5);
      else if (known) this.#place(known, 'ready');
      else this.#add(who, 'ready');
      const ready = this.#people.filter(({ role }) => role === 'ready').length;
      // With friends there one may still want to change sides.
      if (ready >= this.#options.present()) this.#left = Math.min(this.#left, ready > 1 ? 6 : 0.5);
    }
    this.#balance();
    this.#changed();
  }

  /** Over to the other side, while there is still time for it, and room. */
  change(who: number): void {
    const player = this.#find(who);
    if (this.#phase !== 'gather' || player?.role !== 'ready') return;
    const other = otherSide(player.side);
    if (this.#on(other).length >= MATCH_RULES.side) return;
    player.side = other;
    this.#changed();
  }

  /** Whoever has waited longest takes the place of whoever goes. */
  quit(who: number): void {
    const player = this.#find(who);
    if (!player || isFieldKid(who)) return;
    this.#players = this.#players.filter((one) => one !== player);
    this.#changed();
    if (this.#people.length === 0) {
      this.#close();
      return;
    }
    if (player.role === 'ready' || player.role === 'plays') {
      const next = this.#people.find(({ role }) => role === 'waits');
      if (next) this.#place(next, player.role);
    }
    this.#balance();
    this.#choose();
  }

  /** The window that has the ball says that it is in a goal, and who has sent it there. */
  goal(who: number, side: MatchSide, scorer: number | null): void {
    if (this.#phase !== 'play' || who !== this.#runs) return;
    const player = scorer === null ? undefined : this.#find(scorer);
    this.#score[side] += 1;
    this.#scored = side;
    this.#scorer = player?.side === side ? player.who : null;
    if (this.#score[side] >= MATCH_RULES.goals) this.#finish();
    else this.#enter('cheer', MATCH_RULES.cheer);
  }

  update(dt: number): void {
    if (this.#phase === null) return;
    this.#choose();
    // With nobody there who could work it out the ball lies still, and so does the clock.
    if (this.#phase === 'play' && this.#runs === null) return;
    this.#left -= dt;
    if (this.#phase === 'play') this.#clock = Math.max(this.#left, 0);
    if (this.#left > 0) return;
    if (this.#phase === 'gather') this.#begin();
    else if (this.#phase === 'ready') this.#enter('play', this.#clock);
    else if (this.#phase === 'cheer') this.#enter('ready', MATCH_RULES.ready);
    else if (this.#phase === 'play') this.#finish();
    else this.#gatherAgain();
  }

  get #people(): Player[] {
    return this.#players.filter(({ who }) => !isFieldKid(who));
  }

  #find(who: number): Player | undefined {
    return this.#players.find((player) => player.who === who);
  }

  /** The people of a side, in the match that goes on or in the next one. */
  #on(side: MatchSide): Player[] {
    return this.#people.filter(
      (player) => player.side === side && (player.role === 'ready' || player.role === 'plays'),
    );
  }

  /** To the smaller side; or, with both of them full, they wait. */
  #place(player: Player, role: 'ready' | 'plays'): void {
    player.role = 'waits';
    const [reds, blues] = [this.#on(0).length, this.#on(1).length];
    if (Math.min(reds, blues) >= MATCH_RULES.side) return;
    player.role = role;
    player.side = reds <= blues ? 0 : 1;
  }

  #add(who: number, role: 'ready' | 'plays'): void {
    const player: Player = { who, role: 'waits', side: 0, points: 0 };
    this.#place(player, role);
    const waiting = this.#people.filter((one) => one.role === 'waits').length;
    if (player.role === 'waits' && waiting >= MATCH_RULES.queue) return;
    // The children come last on the list.
    this.#players = [...this.#people, player, ...this.#players.filter((o) => isFieldKid(o.who))];
  }

  #enter(phase: MatchPhase, left: number): void {
    this.#phase = phase;
    this.#left = left;
    this.#choose();
    this.#changed();
  }

  #begin(): void {
    const people = this.#people.filter(({ role }) => role === 'ready' || role === 'waits');
    if (!people.some(({ role }) => role === 'ready')) {
      this.#close();
      return;
    }
    for (const player of people) if (player.role === 'ready') player.role = 'plays';
    this.#players = people;
    this.#round += 1;
    this.#score = [0, 0];
    [this.#scored, this.#scorer, this.#won] = [null, null, null];
    this.#clock = MATCH_RULES.time;
    this.#enter('ready', MATCH_RULES.ready);
    this.#balance();
  }

  /** The keepers are there in every match; Tèo is where there are fewer, or looks on. */
  #balance(): void {
    if (this.#phase === null || this.#phase === 'gather') return;
    const [reds, blues] = [this.#on(0).length, this.#on(1).length];
    const kids: Player[] = [
      { who: BOM, role: 'keeps', side: 1, points: 0 },
      { who: NO, role: 'keeps', side: 0, points: 0 },
    ];
    if (reds !== blues)
      kids.unshift({ who: TEO, role: 'plays', side: reds < blues ? 0 : 1, points: 0 });
    this.#players = [...this.#people, ...kids];
    this.#changed();
  }

  /** Whoever has the ball keeps it for as long as they can; then it is the first one's. */
  #choose(): void {
    const fits = (who: number): boolean => this.plays(who) && this.#options.isHere(who);
    if (this.#runs !== null && fits(this.#runs)) return;
    const first = this.#people
      .map(({ who }) => who)
      .filter(fits)
      .sort((one, two) => one - two)[0];
    const runs = first ?? null;
    if (runs === this.#runs) return;
    this.#runs = runs;
    this.#changed();
  }

  #finish(): void {
    const [reds, blues] = this.#score;
    this.#won = reds === blues ? null : reds > blues ? 0 : 1;
    for (const player of this.#people) {
      if (player.role !== 'plays') continue;
      if (this.#won === null) player.points += MATCH_RULES.draw;
      else if (player.side === this.#won) player.points += MATCH_RULES.points;
    }
    this.#enter('over', MATCH_RULES.over);
  }

  /** Whoever has waited is in the next match; whoever has played says so if they want another. */
  #gatherAgain(): void {
    const people = this.#people;
    const waiting = people.filter(({ role }) => role === 'waits');
    for (const player of people) if (player.role === 'plays') player.role = 'rests';
    this.#players = people;
    for (const player of waiting) this.#place(player, 'ready');
    this.#enter('gather', MATCH_RULES.gather);
  }

  #close(): void {
    this.#phase = null;
    this.#players = [];
    this.#round = 0;
    this.#score = [0, 0];
    [this.#scored, this.#scorer, this.#won, this.#runs] = [null, null, null, null];
    this.#clock = MATCH_RULES.time;
    this.#changed();
  }

  #changed(): void {
    this.#told = null;
  }
}

/** What a window asks of a match that the room keeps. */
export const MATCH_ACTS = ['call', 'quit', 'change', 'goal'] as const;
export type MatchAct = (typeof MATCH_ACTS)[number];
export interface MatchRequest {
  readonly act: MatchAct;
  /** For `goal`: who has scored, and for which side. 0 and null for anything else. */
  readonly side: MatchSide;
  readonly scorer: number | null;
}

export function playMatch(game: MatchGame, who: number, request: MatchRequest): void {
  const { act, side, scorer } = request;
  if (act === 'call') game.call(who);
  else if (act === 'quit') game.quit(who);
  else if (act === 'change') game.change(who);
  else game.goal(who, side, scorer);
}

const isSide = (value: unknown): value is MatchSide => value === 0 || value === 1;
const isCount = (value: unknown): value is number => isWhole(value, 1e6);
const isPlayer = (value: unknown): value is number => isWhole(value, NO + 1);
const isTime = (value: unknown): value is number =>
  typeof value === 'number' && value > -1 && value < 1000;

/** Reads what a window has sent; null for anything else. */
export function readMatchRequest(sent: Fields): MatchRequest | null {
  const { side, scorer } = sent;
  const act = oneOf(MATCH_ACTS, sent.act);
  if (!act || !isSide(side) || !(scorer === null || isPlayer(scorer))) return null;
  return { act, side, scorer };
}

function readPlayer(sent: unknown): MatchPlayer | null {
  if (!isFields(sent)) return null;
  const { who, side, points } = sent;
  const role = oneOf(MATCH_ROLES, sent.role);
  if (!isPlayer(who) || !role || !isSide(side) || !isCount(points)) return null;
  return { who, role, side, points };
}

/** Reads what the room has sent; null for anything else. */
export function readMatchState(sent: unknown): MatchState | null {
  if (!isFields(sent)) return null;
  const { left, clock, round, scored, scorer, won, runs } = sent;
  const phase = oneOf(MATCH_PHASES, sent.phase);
  const players = readAll(sent.players, readPlayer);
  const goals: readonly unknown[] = Array.isArray(sent.score) ? sent.score : [];
  const [reds, blues] = goals;
  if (!phase || !players || !isCount(round) || !isTime(left) || !isTime(clock)) return null;
  if (goals.length !== 2 || !isCount(reds) || !isCount(blues)) return null;
  if (!(scored === null || isSide(scored)) || !(won === null || isSide(won))) return null;
  if (!(scorer === null || isPlayer(scorer)) || !(runs === null || isPlayer(runs))) return null;
  const score = [reds, blues] as const;
  return { phase, left, clock, round, players, score, scored, scorer, won, runs };
}
