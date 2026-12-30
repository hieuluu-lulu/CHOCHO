import { isFields, isWhole, oneOf, readAll, type Fields } from './reading.ts';

/**
 * Bài chòi: the rules, and whoever sees to it that they are kept. Eight huts stand in two rows,
 * with three bamboo cards in each. Anh Hiệu draws a card, sings a verse that hints at it, and then
 * says its name; whoever has it strikes the mõ, and is brought a little flag. Three flags are
 * "tới". Whoever recognises the card before its name is said gets more for it; whoever strikes for
 * a card that is not theirs is laughed at, and may not strike for a while. Those of the village
 * chat, and nod off, so that whoever listens well is ahead of them. The window that keeps a room
 * has its game, and the window of somebody alone has their own.
 */

export const HUT_COUNT = 8;
export const CARD_COUNT = 27;
/** So many cards everybody has. */
export const HAND_SIZE = 3;
/** From here on a number is somebody of the village, who sits in the hut of that order. */
export const FIRST_SITTER = 64;
export const isSitter = (who: number): boolean => who >= FIRST_SITTER;

/** Times in seconds. */
export const CHOI_RULES = {
  gather: 25,
  /** Up into the huts, and a look at one's cards. */
  ready: 6,
  /** From one card to the next; and so far into it anh Hiệu says what it is called. */
  call: 7.3,
  named: 4.7,
  /** Somebody of the village strikes so long after that; and this share of their cards they miss. */
  sitters: [0.45, 1.4],
  dozes: 0.2,
  /** Whoever strikes just before the name is heard doing so a moment later, over a slow line. */
  grace: 0.25,
  /** Once somebody has struck rightly the flag is brought, and it goes on. */
  flag: 2.3,
  /** Whoever strikes wrongly may not do it again for this card, and not for the next two. */
  barred: 3,
  /** For a flag, for one before the name was said, and for all three. */
  points: { flag: 1, early: 1, won: 3 },
  /** It is over after so many cards, if everybody sleeps through theirs. */
  longest: 40,
} as const;

/** `gather`: who plays the next round? `ready`: cards are dealt. `call`: one after the other. */
export const CHOI_PHASES = ['gather', 'ready', 'call'] as const;
export type ChoiPhase = (typeof CHOI_PHASES)[number];

export const CHOI_ROLES = ['waits', 'ready', 'plays'] as const;
export type ChoiRole = (typeof CHOI_ROLES)[number];

export interface ChoiPlayer {
  readonly who: number;
  readonly role: ChoiRole;
  /** Which hut is theirs, by its order. */
  readonly hut: number;
  /** The three cards of the round, by their order in `CHOI_CARDS`; none before the first one. */
  readonly cards: readonly number[];
  /** Which of them have a flag: a bit for each. */
  readonly flags: number;
  /** For how many cards they may not strike, this one included. */
  readonly barred: number;
  readonly points: number;
}

/** How the game stands. A new object whenever anything but the time changes. */
export interface ChoiState {
  readonly phase: ChoiPhase;
  /** Seconds until the phase is over, as of when this was told; for `call`, until the next card. */
  readonly left: number;
  readonly round: number;
  readonly players: readonly ChoiPlayer[];
  /** The card that is called; null before the first one. How many there were, this one included. */
  readonly card: number | null;
  readonly calls: number;
  /** Who has struck for it, and whether that was before its name was said. */
  readonly struck: number | null;
  readonly early: boolean;
  /** Who has won the last round; null for nobody, or before the first one. */
  readonly won: number | null;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

export interface ChoiGameOptions {
  /** A number from 0 to 1, for the cards, and for how quick the people of the village are. */
  readonly random: () => number;
  readonly present: () => number;
}

const ALL_FLAGS = 2 ** HAND_SIZE - 1;

/** How many flags somebody has. */
export const flagsOf = ({ flags }: Pick<ChoiPlayer, 'flags'>): number =>
  (flags & 1) + ((flags >> 1) & 1) + ((flags >> 2) & 1);

export class ChoiGame {
  readonly #options: ChoiGameOptions;
  #players: Mutable<ChoiPlayer>[] = [];
  #phase: ChoiPhase | null = null;
  #left = 0;
  #round = 0;
  /** The cards that are still in the tube; what is called comes from its front. */
  #tube: number[] = [];
  #card: number | null = null;
  #calls = 0;
  /** Since the card was drawn; and when somebody of the village strikes, if it is theirs. */
  #since = 0;
  #strikes = Infinity;
  #struck: number | null = null;
  #early = false;
  #won: number | null = null;
  /** Who has come in the middle of a round, and is in the next one without asking again. */
  readonly #next = new Set<number>();
  #told: ChoiState | null = null;

  constructor(options: ChoiGameOptions) {
    this.#options = options;
  }

  /** Null while nobody plays. The same object until something changes; `left` runs on. */
  get state(): ChoiState | null {
    if (this.#phase === null) return null;
    this.#told ??= {
      phase: this.#phase,
      left: this.#left,
      round: this.#round,
      players: this.#players.map((player) => ({ ...player })),
      card: this.#card,
      calls: this.#calls,
      struck: this.#struck,
      early: this.#early,
      won: this.#won,
    };
    return this.#told;
  }

  get left(): number {
    return this.#left;
  }

  /**
   * Somebody would like to play, in this hut if it is free: they open the game, or are in the next
   * round of it. There is a hut for each of eight; for more there is none.
   */
  call(who: number, hut: number): void {
    if (isSitter(who)) return;
    const known = this.#find(who);
    if (!known && this.#people.length >= HUT_COUNT) return;
    if (this.#phase === null) this.#enter('gather', CHOI_RULES.gather);
    const gathers = this.#phase === 'gather';
    if (!known) {
      const role = gathers ? 'ready' : 'waits';
      const at = { who, role, hut: this.#freeHut(hut) } as const;
      this.#players.push({ ...at, cards: [], flags: 0, barred: 0, points: 0 });
      if (!gathers) this.#next.add(who);
    } else {
      if (!gathers) return;
      // Whoever says it twice does not want to wait any longer.
      if (known.role === 'ready') this.#left = Math.min(this.#left, 0.5);
      known.role = 'ready';
    }
    this.#hurry();
    this.#changed();
  }

  /** Whoever leaves in the middle of a round leaves the cards to somebody of the village. */
  quit(who: number): void {
    const player = this.#find(who);
    if (!player || isSitter(who)) return;
    this.#players = this.#players.filter((other) => other !== player);
    this.#next.delete(who);
    this.#changed();
    if (this.#people.length === 0) this.#close();
    else if (this.#phase === 'gather') this.#hurry();
    else if (!this.#people.some(({ role }) => role === 'plays')) this.#finish(null);
    else if (player.role === 'plays') {
      const heir = FIRST_SITTER + player.hut;
      this.#players.push({ ...player, who: heir, points: 0, barred: 0 });
      if (this.#struck === who) this.#struck = heir;
      if (this.#won === who) this.#won = heir;
    }
  }

  /**
   * Somebody strikes the mõ: that this card is theirs. If another one is called by now, or somebody
   * else has struck, it was too late, and nobody holds it against them.
   */
  knock(who: number, card: number): void {
    const player = this.#find(who);
    if (this.#phase !== 'call' || player?.role !== 'plays' || card !== this.#card) return;
    if (this.#struck !== null || player.barred > 0) return;
    this.#changed();
    const at = player.cards.indexOf(card);
    if (at < 0) {
      player.barred = CHOI_RULES.barred;
      return;
    }
    const { points, named, grace, flag } = CHOI_RULES;
    this.#struck = who;
    this.#early = this.#since < named + grace && !isSitter(who);
    player.flags |= 1 << at;
    player.points += points.flag + (this.#early ? points.early : 0);
    if (player.flags === ALL_FLAGS) {
      this.#won = who;
      player.points += points.won;
    }
    this.#left = flag;
  }

  update(dt: number): void {
    if (this.#phase === null) return;
    this.#left -= dt;
    this.#since += dt;
    if (this.#phase === 'call' && this.#struck === null && this.#since >= this.#strikes)
      this.#strikeFor(this.#card);
    if (this.#left > 0) return;
    if (this.#phase === 'gather') this.#begin();
    else if (this.#phase === 'ready') this.#draw();
    else if (this.#won !== null || this.#calls >= CHOI_RULES.longest) this.#finish(this.#won);
    else this.#draw();
  }

  get #people(): Mutable<ChoiPlayer>[] {
    return this.#players.filter(({ who }) => !isSitter(who));
  }

  #find(who: number): Mutable<ChoiPlayer> | undefined {
    return this.#players.find((player) => player.who === who);
  }

  /** That hut, or the next one after it in which none of the players sits. */
  #freeHut(wanted: number): number {
    const taken = new Set(this.#people.map(({ hut }) => hut));
    for (let step = 0; step < HUT_COUNT; step += 1) {
      const hut = (wanted + step) % HUT_COUNT;
      if (!taken.has(hut)) return hut;
    }
    return wanted;
  }

  /** The one of the village to whom a card belongs strikes for it. */
  #strikeFor(card: number | null): void {
    this.#strikes = Infinity;
    const owner = this.#players.find(({ cards }) => card !== null && cards.includes(card));
    if (card !== null && owner && isSitter(owner.who)) this.knock(owner.who, card);
  }

  /** Once all who are there want to play, nobody has to wait for long. */
  #hurry(): void {
    if (this.#phase !== 'gather') return;
    const ready = this.#people.filter(({ role }) => role === 'ready').length;
    if (ready > 0 && ready >= this.#options.present())
      this.#left = Math.min(this.#left, ready > 1 ? 4 : 0.5);
  }

  #enter(phase: ChoiPhase, left: number): void {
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
    // Whoever has had enough gives up their hut: somebody of the village goes up instead.
    const taken = new Set(people.map(({ hut }) => hut));
    this.#players = people;
    for (let hut = 0; hut < HUT_COUNT; hut += 1) {
      if (taken.has(hut)) continue;
      const who = FIRST_SITTER + hut;
      this.#players.push({ who, role: 'plays', hut, cards: [], flags: 0, barred: 0, points: 0 });
    }
    const deck = this.#shuffled();
    for (const player of this.#players) {
      [player.role, player.flags, player.barred] = ['plays', 0, 0];
      player.cards = deck.splice(0, HAND_SIZE);
    }
    this.#tube = this.#shuffled();
    [this.#card, this.#calls, this.#struck, this.#early, this.#won] = [null, 0, null, false, null];
    this.#enter('ready', CHOI_RULES.ready);
  }

  /** The next card. One that its owner has slept through goes back into the tube. */
  #draw(): void {
    const last = this.#card;
    const missed =
      this.#struck === null && this.#players.some(({ cards }) => cards.includes(last ?? -1));
    if (last !== null && missed) this.#tube.push(last);
    for (const player of this.#players) player.barred = Math.max(player.barred - 1, 0);
    const card = this.#tube.shift();
    if (card === undefined) {
      this.#finish(null);
      return;
    }
    const [soonest, latest] = CHOI_RULES.sitters;
    [this.#card, this.#struck, this.#early, this.#since] = [card, null, false, 0];
    const quick = this.#options.random();
    const sleeps = this.#options.random() < CHOI_RULES.dozes;
    this.#strikes = sleeps ? Infinity : CHOI_RULES.named + soonest + quick * (latest - soonest);
    this.#calls += 1;
    this.#enter('call', CHOI_RULES.call);
  }

  /** Whoever has come in the meantime is ready for the next round; the others may have had enough. */
  #finish(won: number | null): void {
    this.#won = won;
    this.#players = this.#people;
    for (const player of this.#players)
      player.role = this.#next.has(player.who) ? 'ready' : 'waits';
    this.#next.clear();
    this.#enter('gather', CHOI_RULES.gather);
    this.#hurry();
  }

  #close(): void {
    this.#phase = null;
    this.#players = [];
    this.#next.clear();
    this.#round = 0;
    [this.#card, this.#calls, this.#struck, this.#early, this.#won] = [null, 0, null, false, null];
    this.#changed();
  }

  #shuffled(): number[] {
    const cards = Array.from({ length: CARD_COUNT }, (_, card) => card);
    for (let last = cards.length - 1; last > 0; last -= 1) {
      const other = Math.min(Math.floor(this.#options.random() * (last + 1)), last);
      const [one = 0, two = 0] = [cards[last], cards[other]];
      [cards[last], cards[other]] = [two, one];
    }
    return cards;
  }

  #changed(): void {
    this.#told = null;
  }
}

/** What a window asks of a game that the room keeps. */
export const CHOI_ACTS = ['call', 'quit', 'knock'] as const;
export type ChoiAct = (typeof CHOI_ACTS)[number];
export interface ChoiRequest {
  readonly act: ChoiAct;
  /** For `call`: which hut they stand at; for `knock`: which card they mean; 0 for anything else. */
  readonly what: number;
}

export function playChoi(game: ChoiGame, who: number, { act, what }: ChoiRequest): void {
  if (act === 'call') game.call(who, what);
  else if (act === 'quit') game.quit(who);
  else game.knock(who, what);
}

/** Reads what a window has sent; null for anything else. */
export function readChoiRequest(sent: Fields): ChoiRequest | null {
  const act = oneOf(CHOI_ACTS, sent.act);
  const { what } = sent;
  return act && isWhole(what, act === 'call' ? HUT_COUNT : CARD_COUNT) ? { act, what } : null;
}

const isCount = (value: unknown): value is number => isWhole(value, 1e6);
const isWho = (value: unknown): value is number => isWhole(value, FIRST_SITTER + HUT_COUNT);
const isCard = (value: unknown): value is number => isWhole(value, CARD_COUNT);

function readPlayer(sent: unknown): ChoiPlayer | null {
  if (!isFields(sent)) return null;
  const { who, hut, cards, flags, barred, points } = sent;
  const role = oneOf(CHOI_ROLES, sent.role);
  if (!isWho(who) || !role || !isWhole(hut, HUT_COUNT) || !isCount(points)) return null;
  if (!Array.isArray(cards) || !(cards.length === 0 || cards.length === HAND_SIZE)) return null;
  if (!cards.every(isCard) || !isWhole(flags, ALL_FLAGS + 1)) return null;
  if (!isWhole(barred, CHOI_RULES.barred + 1)) return null;
  return { who, role, hut, cards, flags, barred, points };
}

/** Reads what the room has sent; null for anything else. */
export function readChoiState(sent: unknown): ChoiState | null {
  if (!isFields(sent)) return null;
  const { left, round, card, calls, struck, early, won } = sent;
  const phase = oneOf(CHOI_PHASES, sent.phase);
  const players = readAll(sent.players, readPlayer);
  if (!phase || !players || !isCount(round) || !isCount(calls)) return null;
  if (typeof left !== 'number' || !(left > -1 && left < 1000)) return null;
  if (!(card === null || isCard(card)) || typeof early !== 'boolean') return null;
  if (!(struck === null || isWho(struck)) || !(won === null || isWho(won))) return null;
  return { phase, left, round, players, card, calls, struck, early, won };
}
