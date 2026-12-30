import { CHOI_RULES, HUT_COUNT, isSitter, type ChoiState } from '../../../../shared/baiChoi';
import { isNamed, STRIKE, sungAt } from './choiBeat';
import { sinceVillageCall, villageCallAt, villageEvening, type VillageCall } from './villageRound';

/** What is to be seen of a hut. Times are seconds since something; Infinity if it never was. */
export interface HutShow {
  /** Which of the players sits there; null for somebody of the village. */
  who: number | null;
  cards: readonly number[];
  /** Which of them have a flag: a bit for each. */
  flags: number;
  /** Since the mõ was struck for the last time, rightly or not; and since it was wrong. */
  struck: number;
  wrong: number;
  won: number;
}

/**
 * `rest`: nobody plays. `gather`: some sit there already, and wait for others. `ready`: the cards
 * are dealt. `call`: one after the other is called.
 */
export type ChoiScene = 'rest' | 'gather' | 'ready' | 'call';

/**
 * What can be heard of it at the moment it happens; `hut` is where. `strike`: each single knock.
 * `flag`: they have had it, and get a flag for it.
 */
export type ChoiSound = 'deal' | 'strike' | 'flag' | 'wrong' | 'win' | 'finish';
export type OnChoiSound = (sound: ChoiSound, hut: number | null) => void;

/** After more than this the hour has leapt: nobody has seen what happened in between. */
const LEAP = 1;
/** The referee answers within so long, or never. */
const HEARD = 1.2;

/**
 * Bài chòi as everybody around sees it, whoever plays: the game with the player and their friends
 * in it, or else the one that those of the village play among themselves. All of the figures, the
 * cards, the flags and the sounds go by this. It is told of nothing but the state of the game, so
 * that it is the same in every window.
 */
export class ChoiShow {
  scene: ChoiScene = 'rest';
  card: number | null = null;
  /** Since the scene has begun, or since the card was drawn. */
  since = 0;
  /** Which hut has struck for the card that is called. */
  struck: number | null = null;
  readonly huts: readonly HutShow[];
  /** Since everybody has begun to laugh at somebody, and in which hut they sit. */
  laughing = Infinity;
  laughedAt = 0;
  /** It gets one more with every round, so that new cards are told from old ones. */
  deals = 0;
  readonly #on: OnChoiSound;
  #state: ChoiState | null = null;
  /** Which call of the village it was last; and whether they wait for the next one. */
  #village = -1;
  #waits = false;
  #hour = 0;
  /** The mõ that rattles or knocks now: how often it still will, and when next. */
  #knocks = 0;
  #knock = 0;
  #knocking = 0;
  #apart = 0;
  /** Since the player's own mõ was heard, before the referee has said anything about it. */
  #ahead = Infinity;
  #own = 0;

  constructor(on: OnChoiSound) {
    this.#on = on;
    this.huts = Array.from({ length: HUT_COUNT }, () => ({
      ...{ who: null, cards: [], flags: 0 },
      ...{ struck: Infinity, wrong: Infinity, won: Infinity },
    }));
  }

  /** How many lines of the verse anh Hiệu has sung; and whether he has said the name. */
  get sung(): number {
    return this.scene === 'call' ? sungAt(this.since) : 0;
  }

  get named(): boolean {
    return this.scene === 'call' && (isNamed(this.since) || this.struck !== null);
  }

  /** The player strikes, in that hut: it is heard at once, however far away the referee is. */
  rap(hut: number): void {
    this.#rap(hut, STRIKE.times, STRIKE.apart);
    [this.#own, this.#ahead] = [hut, 0];
  }

  /** One step: the game as it stands, how long its phase still takes, and what time it is. */
  step(dt: number, state: ChoiState | null, left: number, time: number, plays: boolean): void {
    this.since += dt;
    this.laughing += dt;
    this.#ahead += dt;
    for (const hut of this.huts) {
      hut.struck += dt;
      hut.wrong += dt;
      hut.won += dt;
    }
    if (state) {
      if (state !== this.#state) this.#follow(state, left);
      this.#keepTime(state, left);
      [this.#village, this.#waits] = [-1, true];
    } else {
      if (this.#state) this.#stop();
      this.#playAlone(time, plays);
    }
    this.#state = state;
    this.#hour = time;
    this.#hammer(dt);
  }

  /** The game has gone on: what has happened in it? */
  #follow(state: ChoiState, left: number): void {
    const before = this.#state;
    const { phase, card, struck, won, round, calls } = state;
    for (const hut of this.huts) hut.who = null;
    for (const { who, hut, cards, flags, barred } of state.players) {
      const show = this.huts[hut];
      if (!show) continue;
      if (!isSitter(who)) show.who = who;
      if (phase === 'gather') continue;
      [show.cards, show.flags] = [cards, flags];
      const last = before?.players.find((one) => one.who === who)?.barred ?? barred;
      if (barred === CHOI_RULES.barred && last < barred) this.#mistake(hut);
    }
    if (phase !== before?.phase || round !== before.round) {
      if (phase === 'ready') this.#deal(before !== null);
      else if (phase === 'gather') {
        this.#enter('gather');
        if (before?.phase === 'call') this.#on('finish', null);
      } else this.scene = 'call';
    }
    if (phase !== 'call') return;
    if (calls !== before?.calls || before.phase !== 'call') {
      [this.card, this.struck] = [card, null];
      this.since = struck === null ? Math.max(CHOI_RULES.call - left, 0) : CHOI_RULES.named;
    }
    if (struck === null || this.struck !== null) return;
    this.struck = state.players.find(({ who }) => who === struck)?.hut ?? null;
    // Whoever comes in the middle of it has not heard them.
    if (this.struck !== null && before) this.#hit(this.struck, won === struck);
  }

  /** As long as nobody has struck the referee says how far he has got. */
  #keepTime({ phase, struck }: ChoiState, left: number): void {
    if (phase === 'call' && struck === null) this.since = Math.max(CHOI_RULES.call - left, 0);
    else if (phase === 'ready') this.since = Math.max(CHOI_RULES.ready - left, 0);
  }

  /** The players have gone: those of the village play on by themselves. */
  #stop(): void {
    for (const hut of this.huts) hut.who = null;
    this.#enter('rest');
  }

  #playAlone(time: number, plays: boolean): void {
    const now = plays ? villageCallAt(time) : -1;
    const call = villageEvening()[now];
    if (!call) {
      this.#village = -1;
      if (this.scene !== 'rest') this.#enter('rest');
      return;
    }
    const leapt = Math.abs(time - this.#hour) > LEAP;
    if (now !== this.#village) {
      // After a game with others they do not begin in the middle of a verse.
      if (this.#waits && this.#village === -1 && !leapt) {
        this.#village = now;
        return;
      }
      [this.#village, this.#waits] = [now, false];
      this.#begin(call, sinceVillageCall(time));
    } else if (this.#waits) return;
    const since = sinceVillageCall(time);
    const { strikes, wrong, wins } = call;
    if (wrong && this.#passes(wrong.at, since)) this.#mistake(wrong.hut);
    if (strikes && this.#passes(strikes.at, since)) {
      const hut = this.huts[strikes.hut];
      if (hut) hut.flags |= 1 << hut.cards.indexOf(call.card ?? -1);
      this.struck = strikes.hut;
      this.#hit(strikes.hut, wins);
    }
    this.since = since;
  }

  #begin({ card, hands, flags, strikes }: VillageCall, since: number): void {
    this.huts.forEach((hut, index) => {
      hut.cards = hands[index] ?? [];
      hut.flags = flags[index] ?? 0;
    });
    if (card === null) this.#deal(since < LEAP);
    else {
      this.scene = 'call';
      [this.card, this.struck] = [card, null];
    }
    this.since = since;
    if (!strikes || since <= strikes.at) return;
    // Whoever comes later finds it as it is.
    const hut = this.huts[strikes.hut];
    if (hut) hut.flags |= 1 << hut.cards.indexOf(card ?? -1);
    this.struck = strikes.hut;
  }

  /** Whether it has just become so late in the call that goes on. */
  #passes(at: number, since: number): boolean {
    return sinceVillageCall(this.#hour) < at && since >= at;
  }

  #deal(heard: boolean): void {
    this.#enter('ready');
    this.deals += 1;
    for (const hut of this.huts) [hut.won, hut.wrong, hut.struck] = [Infinity, Infinity, Infinity];
    if (heard) this.#on('deal', null);
  }

  #enter(scene: ChoiScene): void {
    this.scene = scene;
    this.since = 0;
    [this.card, this.struck] = [null, null];
  }

  #hit(index: number, wins: boolean): void {
    const hut = this.huts[index];
    if (!hut) return;
    hut.struck = 0;
    if (wins) hut.won = 0;
    this.#rap(index, wins ? STRIKE.wins : STRIKE.times, wins ? STRIKE.rattle : STRIKE.apart);
    this.#on('flag', index);
    if (wins) this.#on('win', index);
  }

  /** Not theirs at all: everybody turns round to them and laughs. */
  #mistake(index: number): void {
    const hut = this.huts[index];
    if (!hut) return;
    [hut.struck, hut.wrong] = [0, 0];
    [this.laughing, this.laughedAt] = [0, index];
    this.#rap(index, STRIKE.times, STRIKE.apart);
    this.#on('wrong', index);
  }

  #rap(hut: number, times: number, apart: number): void {
    if (hut === this.#own && this.#ahead < HEARD && times === STRIKE.times) return;
    [this.#knocks, this.#knocking, this.#apart, this.#knock] = [times, hut, apart, 0];
  }

  /** Cốc, cốc, cốc. */
  #hammer(dt: number): void {
    if (this.#knocks <= 0) return;
    this.#knock -= dt;
    if (this.#knock > 0) return;
    this.#knock += this.#apart;
    this.#knocks -= 1;
    this.#on('strike', this.#knocking);
  }
}
