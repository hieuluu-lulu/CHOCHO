import {
  GRACE_TIME,
  PROTOCOL,
  readServerMessage,
  writeMessage,
  type ClientMessage,
  type Lure,
  type MemberInfo,
  type ServerMessage,
} from '../../shared/protocol';
import type { RaidRequest, RaidState } from '../../shared/gardenRaid';
import type { HideRequest, HideState } from '../../shared/hideAndSeek';
import type { Report } from '../../shared/report';
import { Allowance } from '../../shared/Allowance';
import { cleanSaying, SAYINGS } from '../../shared/saying';
import type { TugRequest, TugState } from '../../shared/tugOfWar';
import { DAY_LENGTH } from '../../shared/village';
import type { Company, Friend, Saying } from './Company';
import {
  NO_COMPANY,
  type ChatLine,
  type CompanyNews,
  type CompanyProblem,
  type CompanyView,
} from './CompanyView';
import { RemoteTrack } from './RemoteTrack';

/** A connection to the server. */
export interface Wire {
  /** Whether something can be sent. */
  readonly ready: boolean;
  /** Bytes that are still waiting to be sent. */
  readonly backlog: number;
  send(text: string): void;
  close(): void;
}

/** What a connection tells of itself: it stands, something came, and it is no more. */
export interface WireEvents {
  readonly opened: () => void;
  readonly received: (text: string) => void;
  readonly closed: () => void;
}

/** Starts to connect. It may throw where that is not possible at all. */
export type OpenWire = (events: WireEvents) => Wire;

/** For how long to wait for the server's answer, in milliseconds. */
const ANSWER_TIME = 6000;
/** So long after a server did not answer it is asked again, by whoever has the patience. */
const KNOCK_PAUSE = 3000;
/** Tries to mend a connection are this far apart, and a little further each time. */
const RETRY = { first: 400, factor: 1.7, longest: 5000 } as const;
/** With this many bytes unsent, a report is left out: the next one says it all again. */
const BACKLOG_LIMIT = 16 * 1024;
/** Sandals of friends that have not been looked at; nobody throws more than that at once. */
const LURE_LIMIT = 8;
/** So many of the last things that were said are kept for the UI. */
const LINES_KEPT = 30;
/** A little less than the server lets through, so that nothing said here is lost on the way. */
const OWN_SAYINGS = { rate: SAYINGS.rate * 0.8, burst: SAYINGS.burst - 1 } as const;

/** How the games of the room stand, each null while nobody plays it. */
type RoomGames = Pick<Company, 'hide' | 'raid' | 'tug'>;
const NO_GAMES: RoomGames = { hide: null, raid: null, tug: null };

interface Place {
  readonly code: string;
  readonly token: string;
  readonly seat: number;
  readonly open: boolean;
  /** In xóm chung: what time it was there, and when that was here, in milliseconds. */
  readonly clock: number | null;
  readonly since: number;
}

interface Companion extends Friend {
  name: string;
  away: boolean;
  said: Saying | null;
}

/** On the way into a room: what is asked of the server, and who waits to hear how it went. */
interface Errand {
  readonly message: ClientMessage;
  readonly done: (inside: boolean) => void;
  /** When it was begun, in milliseconds. */
  readonly since: number;
}

/**
 * This window's end of a room: gets into one, says who is there, passes the player's reports on
 * and takes in those of the others. When the connection breaks it is mended for as long as the
 * server keeps the place; after that the player goes on alone. The game never waits for it.
 */
export class RoomClient implements Company {
  readonly #open: OpenWire;
  readonly #patience: number;
  readonly #phrases: readonly string[];
  readonly #listeners = new Set<() => void>();
  readonly #companions = new Map<number, Companion>();
  #friends: readonly Friend[] = [];
  #view: CompanyView = NO_COMPANY;
  #wire: Wire | null = null;
  /** Goes up with every connection, so that an old one is not taken for the one in use. */
  #turn = 0;
  #errand: Errand | null = null;
  #place: Place | null = null;
  #me: MemberInfo | null = null;
  #away = true;
  #news: CompanyNews | null = null;
  #keepers: readonly number[] | null = null;
  readonly #lures: Lure[] = [];
  #lines: readonly ChatLine[] = [];
  #said: Saying | null = null;
  #games: RoomGames = NO_GAMES;
  #sayings = new Allowance(OWN_SAYINGS.rate, OWN_SAYINGS.burst, 0);
  #timer: ReturnType<typeof setTimeout> | undefined;
  #retries = 0;
  /** When the connection broke, in milliseconds; null while it holds. */
  #brokenAt: number | null = null;

  /**
   * For `patience` milliseconds a server that does not answer is asked again, before giving up.
   * `phrases` are the words for what can be said anywhere, by their order in `PHRASES`.
   */
  constructor(open: OpenWire, patience = 0, phrases: readonly string[] = []) {
    this.#open = open;
    this.#patience = patience;
    this.#phrases = phrases;
  }

  readonly getSnapshot = (): CompanyView => this.#view;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  get seat(): number | null {
    return this.#place?.seat ?? null;
  }

  get open(): boolean {
    return this.#place?.open ?? false;
  }

  /** It goes on by itself, also while the connection is broken. */
  get clock(): number | null {
    const place = this.#place;
    if (place?.clock == null) return null;
    return (place.clock + Math.max(Date.now() - place.since, 0) / 1000) % DAY_LENGTH;
  }

  get friends(): readonly Friend[] {
    return this.#friends;
  }

  /** While the connection is broken nobody knows what the others keep. */
  get keepers(): readonly number[] | null {
    return this.#brokenAt === null ? this.#keepers : null;
  }

  get said(): Saying | null {
    return this.#said;
  }

  /** While the connection is broken nobody knows how a game goes. */
  get hide(): HideState | null {
    return this.#brokenAt === null ? this.#games.hide : null;
  }

  get raid(): RaidState | null {
    return this.#brokenAt === null ? this.#games.raid : null;
  }

  get tug(): TugState | null {
    return this.#brokenAt === null ? this.#games.tug : null;
  }

  /** Opens a room. Resolves with whether the player is in it, and never rejects. */
  create(name: string): Promise<boolean> {
    return this.#knock({ type: 'create', protocol: PROTOCOL, name });
  }

  /** Goes into the room with this code. Resolves with whether the player is in it. */
  join(code: string, name: string): Promise<boolean> {
    return this.#knock({ type: 'join', protocol: PROTOCOL, code, name });
  }

  /** Goes into xóm chung, to whoever is there. Resolves with whether the player is in it. */
  stroll(name: string): Promise<boolean> {
    return this.#knock({ type: 'stroll', protocol: PROTOCOL, name });
  }

  /** Out of the room, or no longer on the way into one. */
  leave(): void {
    this.#send({ type: 'leave' });
    this.#end(null);
  }

  /** Says whether the player plays, or is in a menu. */
  setAway(away: boolean): void {
    if (away === this.#away) return;
    this.#away = away;
    this.#send({ type: 'away', away });
    if (!this.#me) return;
    this.#me = { ...this.#me, away };
    this.#publish();
  }

  report(report: Report): void {
    if (!this.#place || !this.#wire || this.#wire.backlog > BACKLOG_LIMIT) return;
    this.#send({ type: 'report', report });
  }

  take(dog: number): void {
    this.#send({ type: 'take', dog });
  }

  lure(dog: number, x: number, z: number): void {
    this.#send({ type: 'lure', dog, x, z });
  }

  askHide(request: HideRequest): void {
    this.#send({ type: 'hide', ...request });
  }

  askRaid(request: RaidRequest): void {
    this.#send({ type: 'raid', ...request });
  }

  askTug(request: TugRequest): void {
    this.#send({ type: 'tug', ...request });
  }

  nextLure(): Lure | null {
    return this.#lures.shift() ?? null;
  }

  /**
   * Says something to everybody in the room. False if nothing was said: there was nothing to
   * say, nobody to say it to, or too much has been said in too short a time.
   */
  say(typed: string): boolean {
    const text = cleanSaying(typed);
    if (!text || !this.#me || !this.#wire?.ready) return false;
    if (!this.#sayings.take(Date.now() / 1000)) return false;
    this.#send({ type: 'say', text });
    this.#said = this.#note(this.#me, text, true);
    this.#publish();
    return true;
  }

  /** Says one of the things that can be said anywhere. False if it was not said. */
  phrase(phrase: number): boolean {
    const text = this.#phrases[phrase];
    if (!text || !this.#me || !this.#wire?.ready) return false;
    if (!this.#sayings.take(Date.now() / 1000)) return false;
    this.#send({ type: 'phrase', phrase });
    this.#said = this.#note(this.#me, text, true);
    this.#publish();
    return true;
  }

  #knock(message: ClientMessage): Promise<boolean> {
    if (this.#view.phase !== 'alone') this.leave();
    return new Promise((done) => {
      this.#errand = { message, done, since: Date.now() };
      this.#view = { ...NO_COMPANY, phase: 'knocking' };
      this.#announce();
      this.#connect(message);
    });
  }

  /** Opens a connection and says one thing as soon as it stands. */
  #connect(first: ClientMessage): void {
    this.#hangUp();
    const turn = this.#turn;
    // One that was given up may still have something to say, which nobody listens to.
    const heard = (then: () => void): void => {
      if (turn === this.#turn) then();
    };
    this.#wait(ANSWER_TIME, () => {
      this.#broke();
    });
    try {
      this.#wire = this.#open({
        opened: () => {
          heard(() => this.#wire?.send(writeMessage(first)));
        },
        received: (text) => {
          const message = readServerMessage(text);
          if (message)
            heard(() => {
              this.#receive(message);
            });
        },
        closed: () => {
          heard(() => {
            this.#broke();
          });
        },
      });
    } catch {
      this.#broke();
    }
  }

  #receive(message: ServerMessage): void {
    switch (message.type) {
      case 'welcome': {
        this.#stopWaiting();
        const { code, token, seat, open, clock } = message;
        this.#place = { code, token, seat, open, clock, since: Date.now() };
        this.#keepers = message.keepers;
        // Whoever comes into the middle of a game is told of it next.
        this.#games = NO_GAMES;
        this.#brokenAt = null;
        this.#retries = 0;
        for (const known of [...this.#companions.keys()]) {
          if (!message.members.some((member) => member.seat === known))
            this.#companions.delete(known);
        }
        for (const member of message.members) this.#meet(member);
        this.#send({ type: 'away', away: this.#away });
        this.#publish();
        this.#finish(true);
        return;
      }
      case 'refused':
        // Back from a broken connection, and the place is gone.
        this.#end(this.#place ? 'lost' : message.reason);
        return;
      case 'member': {
        const known = this.#companions.get(message.member.seat);
        this.#meet(message.member);
        if (!known) this.#hear('came', message.member.name);
        this.#publish();
        return;
      }
      case 'left': {
        const gone = this.#companions.get(message.seat);
        this.#companions.delete(message.seat);
        if (gone) this.#hear('left', gone.name);
        this.#publish();
        return;
      }
      case 'report':
        this.#companions.get(message.seat)?.track.push(message.report);
        return;
      case 'keepers':
        this.#keepers = message.keepers;
        return;
      case 'said':
        this.#listen(message.seat, message.text);
        return;
      case 'phrased':
        this.#listen(message.seat, this.#phrases[message.phrase]);
        return;
      case 'hiding':
        this.#games = { ...this.#games, hide: message.game };
        return;
      case 'raiding':
        this.#games = { ...this.#games, raid: message.game };
        return;
      case 'tugging':
        this.#games = { ...this.#games, tug: message.game };
        return;
      case 'lure':
        if (this.#lures.length < LURE_LIMIT) this.#lures.push(message);
    }
  }

  #meet(member: MemberInfo): void {
    const { seat, name, away } = member;
    if (seat === this.#place?.seat) {
      this.#me = { ...member, away: this.#away };
      return;
    }
    const known = this.#companions.get(seat);
    if (known?.name === name) known.away = away;
    else this.#companions.set(seat, { seat, name, away, track: new RemoteTrack(), said: null });
  }

  /** Somebody else says something. */
  #listen(seat: number, text: string | undefined): void {
    const friend = this.#companions.get(seat);
    if (!friend || !text) return;
    friend.said = this.#note(friend, text, false);
    this.#publish();
  }

  /** Writes down what somebody said, for the UI, and returns it for the scene. */
  #note({ seat, name }: MemberInfo | Friend, text: string, me: boolean): Saying {
    const id = (this.#lines.at(-1)?.id ?? 0) + 1;
    this.#lines = [...this.#lines.slice(1 - LINES_KEPT), { id, seat, name, text, me }];
    return { id, text };
  }

  #hear(kind: CompanyNews['kind'], name: string): void {
    this.#news = { id: (this.#news?.id ?? 0) + 1, kind, name };
  }

  /** The connection is no more, or never was. */
  #broke(): void {
    this.#hangUp();
    if (!this.#place) {
      const errand = this.#errand;
      if (!errand || Date.now() - errand.since >= this.#patience) this.#end('unreachable');
      else
        this.#wait(KNOCK_PAUSE, () => {
          this.#connect(errand.message);
        });
      return;
    }
    const { code, token } = this.#place;
    this.#brokenAt ??= Date.now();
    if (Date.now() - this.#brokenAt > GRACE_TIME * 1000) {
      this.#end('lost');
      return;
    }
    this.#publish();
    const pause = Math.min(RETRY.first * RETRY.factor ** this.#retries, RETRY.longest);
    this.#retries += 1;
    this.#wait(pause, () => {
      this.#connect({ type: 'resume', protocol: PROTOCOL, code, token });
    });
  }

  /** Alone again. */
  #end(problem: CompanyProblem | null): void {
    this.#hangUp();
    this.#place = null;
    this.#me = null;
    this.#news = null;
    this.#keepers = null;
    this.#games = NO_GAMES;
    this.#lures.length = 0;
    this.#lines = [];
    this.#said = null;
    this.#sayings = new Allowance(OWN_SAYINGS.rate, OWN_SAYINGS.burst, Date.now() / 1000);
    this.#brokenAt = null;
    this.#retries = 0;
    this.#companions.clear();
    this.#friends = [];
    this.#view = problem ? { ...NO_COMPANY, problem } : NO_COMPANY;
    this.#announce();
    this.#finish(false);
  }

  #finish(inside: boolean): void {
    const errand = this.#errand;
    this.#errand = null;
    errand?.done(inside);
  }

  #publish(): void {
    if (!this.#place || !this.#me) return;
    this.#friends = [...this.#companions.values()];
    const members = [
      { ...this.#me, me: true },
      ...this.#friends.map(({ seat, name, away }) => ({ seat, name, away, me: false })),
    ].sort((a, b) => a.seat - b.seat);
    this.#view = {
      phase: this.#brokenAt === null ? 'together' : 'astray',
      code: this.#place.code,
      open: this.#place.open,
      members,
      problem: null,
      news: this.#news,
      lines: this.#lines,
    };
    this.#announce();
  }

  #announce(): void {
    for (const listener of [...this.#listeners]) listener();
  }

  #send(message: ClientMessage): void {
    if (this.#wire?.ready) this.#wire.send(writeMessage(message));
  }

  #wait(time: number, then: () => void): void {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(then, time);
  }

  #stopWaiting(): void {
    clearTimeout(this.#timer);
  }

  /** Lets go of the connection without hearing of its end. */
  #hangUp(): void {
    this.#stopWaiting();
    this.#turn += 1;
    const wire = this.#wire;
    this.#wire = null;
    wire?.close();
  }
}
