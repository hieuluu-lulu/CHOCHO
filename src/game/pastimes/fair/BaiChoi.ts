import {
  CHOI_RULES,
  flagsOf,
  HAND_SIZE,
  HUT_COUNT,
  isSitter,
  type ChoiAct,
  type ChoiPlayer,
  type ChoiState,
} from '../../../../shared/baiChoi';
import { cardAt, CHOI_CONFIG as CONFIG, sitterName, type ChoiLine } from '../../../data/choi';
import type { PastimeAction } from '../../../data/pastimes';
import type { ChoiView, GameBoard } from '../../GameplayHud';
import type { CollisionWorld, Point3 } from '../../physics/CollisionWorld';
import type { FairNight } from '../../systems/FairNight';
import { BoardKeeper } from '../group/BoardKeeper';
import type { Fellow } from '../group/Fellow';
import { away, type OnPastime, type Pastime, type Performer } from '../Pastime';
import { isNamed } from './choiBeat';
import type { HutActing } from './choiActing';
import { createOwnChoi, createRoomChoi, type ChoiRoom, type ChoiTable } from './ChoiTable';
import type { FairPlace } from './FairPlace';
import { HutVisit, type VisitSources } from './HutVisit';
import type { ChoiShow } from './ChoiShow';

export interface BaiChoiSources extends VisitSources {
  readonly place: FairPlace;
  readonly world: CollisionWorld;
  readonly random: () => number;
  /** The player's place in the room; null outside of one. */
  readonly seat: () => number | null;
  readonly name: () => string;
  readonly room: ChoiRoom | null;
  readonly fellows: () => readonly Fellow[];
  readonly night: FairNight;
  /** What everybody sees of the game, whoever plays it. */
  readonly show: ChoiShow;
  readonly emit: OnPastime;
}

/** So long into the next card the player is told that they have slept through theirs. */
const REGRETS = 2.4;
/** So long after the name it is plain that nobody has that card. */
const SILENCE = 1.9;
/** The one who keeps the game of a room knows after so long that somebody has left it. */
const OUTDATED = 1.5;

/**
 * Bài chòi, at the fair: up into a hut, with three cards. Anh Hiệu sings a verse for each card that
 * he draws; whoever has it strikes the mõ. The rules are the referee's: see `shared/baiChoi`.
 */
export class BaiChoi implements Pastime {
  readonly id = 'choi';
  readonly target = 'choi';
  readonly total = null;
  readonly count = null;
  readonly gauge = null;
  /** Where the player is of the way up, and what they do there. */
  readonly visit: HutVisit;
  readonly #sources: BaiChoiSources;
  readonly #own: ChoiTable;
  readonly #shared: ChoiTable | null;
  readonly #boards = new BoardKeeper();
  /** What everybody was called last: whoever has just gone is still named. */
  readonly #names = new Map<number, string>();
  #table: ChoiTable;
  #state: ChoiState | null = null;
  #me: ChoiPlayer | null = null;
  /** The hut before whose ladder the player stands. */
  #foot: number | null = null;
  /** For which card they have struck last, by how many there were; and the one they have missed. */
  #struckFor = -1;
  #missed = -1;
  #said: ChoiLine = 'waiting';
  /** Counts down while others may still tell of the player as if they were in it. */
  #stale = 0;

  constructor(sources: BaiChoiSources) {
    this.#sources = sources;
    this.#own = createOwnChoi(sources.random);
    this.#shared = sources.room && createRoomChoi(sources.room);
    this.#table = this.#own;
    this.visit = new HutVisit(sources);
  }

  get active(): boolean {
    return this.#me !== null || this.visit.aloft;
  }

  /** Whether the player stands before a hut, and is told why they cannot go up. */
  get attended(): boolean {
    if (this.active) return false;
    if (this.#calls) return true;
    return this.#foot !== null && this.#sources.night.plays && (this.#isLate || this.#isFull);
  }

  get carries(): Pastime['carries'] {
    const { visit } = this;
    if (visit.aloft) return 'hutted';
    return visit.walks ? 'standing' : null;
  }

  get action(): PastimeAction | null {
    const [state, me] = [this.#state, this.#me];
    if (!me) return this.visit.aloft ? null : state ? 'joinChoi' : 'callChoi';
    if (state?.phase === 'gather') {
      if (me.role !== 'ready') return this.#isLate ? null : 'againChoi';
      return this.#isShared && this.visit.seated ? 'startChoi' : null;
    }
    const may = state?.phase === 'call' && state.struck === null && me.role === 'plays';
    return may && me.barred === 0 && this.#struckFor !== state.calls ? 'strikeMo' : null;
  }

  get other(): PastimeAction | null {
    return this.#me ? 'leaveChoi' : null;
  }

  get line(): ChoiLine {
    if (this.#me) return this.#told(this.#me);
    if (this.visit.aloft) return this.#said;
    if (this.#calls) return 'called';
    return this.#isLate ? 'late' : 'full';
  }

  get subject(): string | null {
    const state = this.#state;
    if (!state) return null;
    if (!this.#me) {
      const caller = state.players.find(({ role }) => role === 'ready');
      return caller ? this.#nameOf(caller.who) : null;
    }
    const about = state.phase === 'gather' ? state.won : state.struck;
    return about === null || about === this.#self ? null : this.#nameOf(about);
  }

  get board(): GameBoard | null {
    const [state, me] = [this.#state, this.#me];
    if (!me || !state) return this.#boards.show(null);
    return this.#boards.show({
      ...{ game: 'choi', phase: state.phase, left: this.#table.left, self: this.#self },
      blind: null,
      players: state.players.map((player) => ({ ...player, flags: flagsOf(player) })),
      choi: this.#view(state, me),
      nameOf: (who) => this.#nameOf(who),
    });
  }

  get state(): ChoiState | null {
    return this.#state;
  }

  /** Seconds until the phase is over. */
  get left(): number {
    return this.#table.left;
  }

  /** Which way the camera looks from up there; null while the player is not in a hut. */
  get outlook(): number | null {
    return this.visit.outlook;
  }

  /** What the player does with their body in a hut; null anywhere else. */
  get acting(): Readonly<HutActing> | null {
    return this.visit.aloft ? this.visit.acting : null;
  }

  /** Whether bài chòi is to be had now. */
  get deserted(): boolean {
    return !this.#sources.night.plays || this.#isLate;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    this.#foot = null;
    if (riding || this.active || !this.#sources.night.plays) return Infinity;
    let nearest = Infinity;
    let free = false;
    for (const [index, { foot }] of this.#sources.place.huts.entries()) {
      const distance = away(player, foot);
      if (distance > CONFIG.join || distance >= nearest) continue;
      [nearest, free, this.#foot] = [distance, !this.#isTaken(index), index];
    }
    return free && !this.#isLate ? nearest : Infinity;
  }

  interact(): void {
    const { action } = this;
    if (action === 'strikeMo') {
      this.#strike();
      return;
    }
    if (action === null) return;
    if (!this.#me && this.#foot === null) return;
    // To call the others, to join them, for another round, or to begin before the time is up.
    this.#stale = 0;
    this.#ask('call', this.#me?.hut ?? this.#foot ?? 0);
    this.#sources.emit('ask', this.id);
    this.#look();
  }

  interactOther(): void {
    this.leave();
  }

  update(dt: number, player: Performer): void {
    this.#chooseTable();
    this.#stale = Math.max(this.#stale - dt, 0);
    this.#table.step(dt);
    this.#look();
    this.#closeUp();
    const me = this.#me;
    // Whoever has come in the middle of a round looks on from the ground until it is over.
    const goesUp = me !== null && (me.role !== 'waits' || this.#state?.phase === 'gather');
    this.visit.step(dt, player, goesUp ? me.hut : null);
    if (me && !goesUp && away(player.position, this.#sources.place.hieu) > CONFIG.far) this.leave();
  }

  leave(): void {
    if (!this.#me) return;
    this.#said = this.line;
    this.#ask('quit', 0);
    this.#me = null;
    this.#stale = OUTDATED;
  }

  /** The player is elsewhere all of a sudden. */
  reset(): void {
    this.leave();
    this.visit.stop();
  }

  get #self(): number {
    return this.#sources.seat() ?? 0;
  }

  get #isShared(): boolean {
    return this.#table === this.#shared;
  }

  /** Whether others are about to begin. */
  get #calls(): boolean {
    const state = this.#state;
    return state?.phase === 'gather' && state.round === 0 && !this.#isFull;
  }

  get #isLate(): boolean {
    return this.#sources.night.time >= CONFIG.last;
  }

  get #isFull(): boolean {
    const people = this.#state?.players.filter(({ who }) => !isSitter(who)) ?? [];
    return people.length >= HUT_COUNT;
  }

  #isTaken(hut: number): boolean {
    return this.#state?.players.some((one) => one.hut === hut && !isSitter(one.who)) ?? false;
  }

  /** What is told while the player is in the game. */
  #told(me: ChoiPlayer): ChoiLine {
    const state = this.#state;
    if (!state) return 'waiting';
    if (state.phase === 'gather') {
      if (me.role === 'ready') return 'waiting';
      if (this.#isLate && state.won === null) return 'late';
      if (state.won === null) return 'brokenOff';
      return state.won === me.who ? 'won' : 'lost';
    }
    if (me.role !== 'plays') return 'nextRound';
    if (state.phase === 'ready') return 'ready';
    if (state.struck === me.who) return state.early ? 'early' : 'flag';
    if (me.barred === CHOI_RULES.barred) return 'wrong';
    if (state.struck !== null) return 'theirs';
    const { since } = this.#sources.show;
    if (isNamed(since)) {
      const mine = me.barred === 0 && state.card !== null && me.cards.includes(state.card);
      if (mine) return 'mine';
      return since > CHOI_RULES.named + SILENCE ? 'nobody' : 'listen';
    }
    if (this.#missed === state.calls - 1 && since < REGRETS) return 'missed';
    return flagsOf(me) === HAND_SIZE - 1 ? 'last' : 'listen';
  }

  #view(state: ChoiState, me: ChoiPlayer): ChoiView {
    const { show } = this.#sources;
    const { card, struck, early } = state;
    const plays = me.role === 'plays';
    return {
      card: cardAt(card),
      sung: show.sung,
      named: show.named,
      struck:
        struck === null || state.phase !== 'call'
          ? null
          : { name: this.#nameOf(struck), me: struck === me.who, early },
      hand: plays
        ? me.cards.flatMap((own, at) => {
            const name = cardAt(own);
            return name ? [{ card: name, flag: (me.flags & (1 << at)) !== 0 }] : [];
          })
        : [],
      barred: me.barred > 0,
    };
  }

  #ask(act: ChoiAct, what: number): void {
    this.#table.ask({ act, what });
  }

  #nameOf(who: number): string {
    if (isSitter(who)) return sitterName(who);
    if (who === this.#self) return this.#sources.name();
    const name = this.#sources.fellows().find(({ seat }) => seat === who)?.name;
    if (name !== undefined) this.#names.set(who, name);
    return name ?? this.#names.get(who) ?? '';
  }

  #chooseTable(): void {
    const table = this.#shared && this.#sources.seat() !== null ? this.#shared : this.#own;
    if (table === this.#table) return;
    this.leave();
    this.#table = table;
    this.#state = null;
  }

  /** Looks how the game stands, and what has happened in it since. */
  #look(): void {
    const { state } = this.#table;
    const before = this.#state;
    if (state === before) return;
    const last = this.#me;
    if (last) this.#said = this.line;
    this.#state = state;
    const me = state?.players.find(({ who }) => who === this.#self) ?? null;
    this.#me = this.#stale > 0 ? null : me;
    if (!state || !this.#me) return;
    const { emit } = this.#sources;
    if (state.phase === 'ready' && before?.phase !== 'ready') {
      [this.#struckFor, this.#missed] = [-1, -1];
      emit('give', this.id);
    }
    if (before?.phase !== 'call' || last?.role !== 'plays') return;
    // The card before this one was theirs, and nobody has struck for it.
    const slept = before.struck === null && before.card !== null;
    if (state.calls !== before.calls && slept && last.cards.includes(before.card))
      this.#missed = before.calls;
    if (state.won !== null && before.won === null)
      emit(state.won === this.#me.who ? 'won' : 'lost', this.id);
    const whole = state.won !== null || state.calls >= CHOI_RULES.longest;
    if (state.phase === 'gather' && whole) emit('done', this.id);
  }

  /** That one is mine! It is heard at once, also if the one who keeps the game is far away. */
  #strike(): void {
    const { card = null, calls = -1 } = this.#state ?? {};
    if (card === null) return;
    this.#struckFor = calls;
    this.visit.strike();
    this.#ask('knock', card);
    this.#look();
  }

  /** Late at night everybody goes home; and nobody waits for a round that is not to be. */
  #closeUp(): void {
    if (!this.#me) return;
    const { night } = this.#sources;
    const waits = this.#state?.phase === 'gather' && this.#me.role !== 'ready';
    const over = !night.tonight || night.time >= CONFIG.over || (waits && !night.plays);
    if (over) this.leave();
  }
}
