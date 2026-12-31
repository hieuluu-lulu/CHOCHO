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
import type { MatchRequest, MatchState } from '../../shared/footballMatch';
import type { RaidRequest, RaidState } from '../../shared/gardenRaid';
import type { HideRequest, HideState } from '../../shared/hideAndSeek';
import type { Boot, PitchFrame } from '../../shared/pitch';
import { shortPose, type PhotoRequest } from '../../shared/photo';
import type { Report } from '../../shared/report';
import { Allowance } from '../../shared/Allowance';
import { cleanSaying, SAYINGS } from '../../shared/saying';
import type { ChoiRequest, ChoiState } from '../../shared/baiChoi';
import type { HeistRequest, HeistState } from '../../shared/sandalHeist';
import type { BikeRequest, BikeState } from '../../shared/bikeRace';
import type { RaceRequest, RaceState } from '../../shared/boatRace';
import type { TugRequest, TugState } from '../../shared/tugOfWar';
import { DAY_LENGTH } from '../../shared/village';
import type { CareDone, Company, Friend, FriendCamera, Saying, SentBoot } from './Company';
import {
  NO_COMPANY,
  type ChatLine,
  type CompanyNews,
  type CompanyProblem,
  type CompanyView,
} from './CompanyView';
import { decentName } from './decentName';
import { RemoteTrack } from './RemoteTrack';
import type { OpenWire, Wire, WireProblem } from './Wire';

/**
 * For how long to wait for an answer, in milliseconds: somebody may have to be looked for, and be
 * called in vain, before there is one.
 */
const ANSWER_TIME = 45_000;
/** Tries to mend a connection are this far apart, and a little further each time. */
const RETRY = { first: 400, factor: 1.7, longest: 5000 } as const;
/** With this many bytes unsent, a report is left out: the next one says it all again. */
const BACKLOG_LIMIT = 16 * 1024;
/** Sandals of friends that have not been looked at; nobody throws more than that at once. */
const LURE_LIMIT = 8;
/** And so many kicks of theirs at the football. */
const BOOT_LIMIT = 32;
/** So many of the last things that were said are kept for the UI. */
const LINES_KEPT = 30;
/** A little less than the room lets through, so that nothing said here is lost on the way. */
const OWN_SAYINGS = { rate: SAYINGS.rate * 0.8, burst: SAYINGS.burst - 1 } as const;

/** How the games of the room stand, each null while nobody plays it. */
type RoomGames = Pick<
  Company,
  'hide' | 'raid' | 'tug' | 'match' | 'race' | 'bikes' | 'choi' | 'heist'
>;
const NO_GAMES: RoomGames = {
  ...{ hide: null, raid: null, tug: null },
  ...{ match: null, race: null, bikes: null, choi: null, heist: null },
};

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
  puppy: string;
  said: Saying | null;
}

/** On the way into a room: who waits to hear how it went. */
interface Errand {
  readonly done: (inside: boolean) => void;
}

/**
 * This window's end of a room: gets into one, says who is there, passes the player's reports on
 * and takes in those of the others. When the connection breaks it is mended for as long as the
 * room keeps the place; after that the player goes on alone. The game never waits for it. Who
 * keeps the room is another player: what comes from there is read as carefully as anything else.
 */
export class RoomClient implements Company {
  readonly #open: OpenWire;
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
  /** What the player calls their puppy, if that is a name of their own. */
  #puppy = '';
  #news: CompanyNews | null = null;
  #keepers: readonly number[] | null = null;
  readonly #lures: Lure[] = [];
  readonly #cares: CareDone[] = [];
  /** The last that was told of the football, and what others have done with it. */
  #frame: PitchFrame | null = null;
  readonly #boots: SentBoot[] = [];
  #lines: readonly ChatLine[] = [];
  #said: Saying | null = null;
  #games: RoomGames = NO_GAMES;
  #cameras: readonly FriendCamera[] = [];
  #sayings = new Allowance(OWN_SAYINGS.rate, OWN_SAYINGS.burst, 0);
  #timer: ReturnType<typeof setTimeout> | undefined;
  #retries = 0;
  /** When the connection broke, in milliseconds; null while it holds. */
  #brokenAt: number | null = null;

  /** `phrases` are the words for what can be said anywhere, by their order in `PHRASES`. */
  constructor(open: OpenWire, phrases: readonly string[] = []) {
    this.#open = open;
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

  get match(): MatchState | null {
    return this.#brokenAt === null ? this.#games.match : null;
  }

  get race(): RaceState | null {
    return this.#brokenAt === null ? this.#games.race : null;
  }

  get bikes(): BikeState | null {
    return this.#brokenAt === null ? this.#games.bikes : null;
  }

  get choi(): ChoiState | null {
    return this.#brokenAt === null ? this.#games.choi : null;
  }

  get heist(): HeistState | null {
    return this.#brokenAt === null ? this.#games.heist : null;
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

  /** Tells the others what the player calls their puppy; empty for a name that they know. */
  callPuppy(name: string): void {
    if (name === this.#puppy) return;
    this.#puppy = name;
    this.#send({ type: 'puppy', name });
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

  care(to: number, deed: number): void {
    this.#send({ type: 'care', to, deed });
  }

  nextCare(): CareDone | null {
    return this.#cares.shift() ?? null;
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

  askMatch(request: MatchRequest): void {
    this.#send({ type: 'match', ...request });
  }

  tellPitch(frame: PitchFrame): void {
    if (this.#wire && this.#wire.backlog <= BACKLOG_LIMIT) this.#send({ type: 'pitch', frame });
  }

  tellBoot(boot: Boot): void {
    this.#send({ type: 'boot', boot });
  }

  /** Each of them says it all: only the last one counts. */
  nextFrame(): PitchFrame | null {
    const frame = this.#frame;
    this.#frame = null;
    return frame;
  }

  nextBoot(): SentBoot | null {
    return this.#boots.shift() ?? null;
  }

  askRace(request: RaceRequest): void {
    this.#send({ type: 'race', ...request });
  }

  get cameras(): readonly FriendCamera[] {
    return this.#cameras;
  }

  photograph({ act, pose }: PhotoRequest): void {
    if (act === 'away') this.#send({ type: 'photo', act, pose });
    else this.#send({ type: 'photo', act, pose: shortPose(pose) });
  }

  askBikes(request: BikeRequest): void {
    this.#send({ type: 'bikes', ...request });
  }

  askChoi(request: ChoiRequest): void {
    this.#send({ type: 'choi', ...request });
  }

  askHeist(request: HeistRequest): void {
    this.#send({ type: 'heist', ...request });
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
      this.#errand = { done };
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
        closed: (problem) => {
          heard(() => {
            this.#broke(problem);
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
        this.#frame = null;
        this.#boots.length = 0;
        this.#cameras = [];
        this.#brokenAt = null;
        this.#retries = 0;
        for (const known of [...this.#companions.keys()]) {
          // Places are given out anew when another window goes on with the room.
          if (known === seat || !message.members.some((member) => member.seat === known))
            this.#companions.delete(known);
        }
        for (const member of message.members) this.#meet(member);
        this.#send({ type: 'away', away: this.#away });
        if (this.#puppy !== this.#me?.puppy) this.#send({ type: 'puppy', name: this.#puppy });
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
        this.#setCamera(message.seat, null);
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
        // Among strangers nobody says anything in their own words, whatever their window tells.
        if (!this.open) this.#listen(message.seat, message.text);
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
      case 'matching':
        this.#games = { ...this.#games, match: message.game };
        return;
      case 'pitch':
        this.#frame = message.frame;
        return;
      case 'boot':
        if (this.#boots.length < BOOT_LIMIT) this.#boots.push(message);
        return;
      case 'racing':
        this.#games = { ...this.#games, race: message.game };
        return;
      case 'photographing':
        this.#watchCamera(message.seat, message);
        return;
      case 'biking':
        this.#games = { ...this.#games, bikes: message.game };
        return;
      case 'choi':
        this.#games = { ...this.#games, choi: message.game };
        return;
      case 'heist':
        this.#games = { ...this.#games, heist: message.game };
        return;
      case 'cared':
        if (this.#cares.length < LURE_LIMIT)
          this.#cares.push({ seat: message.seat, deed: message.deed });
        return;
      case 'lure':
        if (this.#lures.length < LURE_LIMIT) this.#lures.push(message);
    }
  }

  /** Somebody else puts up a camera, turns it, sets it off, or puts it away. */
  #watchCamera(seat: number, { act, pose }: PhotoRequest): void {
    if (act === 'away' || !this.#companions.has(seat)) {
      this.#setCamera(seat, null);
      return;
    }
    const before = this.#cameras.find((camera) => camera.seat === seat)?.snaps ?? 0;
    this.#setCamera(seat, { seat, pose, snaps: before + (act === 'snap' ? 1 : 0) });
  }

  #setCamera(seat: number, camera: FriendCamera | null): void {
    const others = this.#cameras.filter((other) => other.seat !== seat);
    if (camera || others.length !== this.#cameras.length)
      this.#cameras = camera ? [...others, camera] : others;
  }

  #meet(member: MemberInfo): void {
    const { seat, away } = member;
    const name = this.open ? decentName(member.name) : member.name;
    const puppy = this.open && decentName(member.puppy) !== member.puppy ? '' : member.puppy;
    if (seat === this.#place?.seat) {
      this.#me = { ...member, away: this.#away };
      return;
    }
    const known = this.#companions.get(seat);
    if (known?.name === name) {
      known.away = away;
      known.puppy = puppy;
      return;
    }
    const track = new RemoteTrack();
    this.#companions.set(seat, { seat, name, away, puppy, track, said: null });
  }

  /** Somebody else says something. */
  #listen(seat: number, text: string | undefined): void {
    const friend = this.#companions.get(seat);
    if (!friend || !text) return;
    friend.said = this.#note(friend, text, false);
    this.#publish();
  }

  /** Writes down what somebody said, for the UI, and returns it for the scene. */
  #note({ seat, name }: Pick<MemberInfo, 'seat' | 'name'>, text: string, me: boolean): Saying {
    const id = (this.#lines.at(-1)?.id ?? 0) + 1;
    this.#lines = [...this.#lines.slice(1 - LINES_KEPT), { id, seat, name, text, me }];
    return { id, text };
  }

  #hear(kind: CompanyNews['kind'], name: string): void {
    this.#news = { id: (this.#news?.id ?? 0) + 1, kind, name };
  }

  /** The connection is no more, or never was. */
  #broke(problem: WireProblem = 'unreachable'): void {
    this.#hangUp();
    if (!this.#place) {
      this.#end(problem);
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
    this.#cameras = [];
    this.#lures.length = 0;
    this.#cares.length = 0;
    this.#frame = null;
    this.#boots.length = 0;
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
