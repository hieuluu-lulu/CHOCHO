import {
  GRACE_TIME,
  REPORT_RATE,
  writeMessage,
  type Care,
  type Lure,
  type MemberInfo,
  type ServerMessage,
} from '../../shared/protocol';
import type { MatchRequest } from '../../shared/footballMatch';
import type { RaidRequest } from '../../shared/gardenRaid';
import type { HideRequest } from '../../shared/hideAndSeek';
import { framesFor, type Boot, type PitchFrame } from '../../shared/pitch';
import { Tripods, type PhotoRequest } from '../../shared/photo';
import type { Report } from '../../shared/report';
import type { ChoiRequest } from '../../shared/baiChoi';
import type { HeistRequest } from '../../shared/sandalHeist';
import type { BikeRequest } from '../../shared/bikeRace';
import type { RaceRequest } from '../../shared/boatRace';
import type { TugRequest } from '../../shared/tugOfWar';
import { DAY_LENGTH, FERRY, KEPT_COUNT, SEAT_COUNT } from '../../shared/village';
import { shareOut } from './crowd';
import { decentName } from './decentName';
import { VillageGames } from './VillageGames';

/** The way to somebody's window. */
export interface Link {
  send(text: string): void;
  close(): void;
  /** Bytes that are still waiting to be sent. */
  readonly backlog: number;
}

/** A link with this much waiting is told no more about how others move until it has caught up. */
const BACKLOG_LIMIT = 64 * 1024;

/** Somebody's place in a room. */
export interface Member {
  readonly seat: number;
  readonly name: string;
  /** Proves, after a broken connection, that the place is theirs. Nobody else is told it. */
  readonly token: string;
  /** Null while their connection is broken. */
  link: Link | null;
  away: boolean;
  /** What they call their puppy, if it is a name of their own. */
  puppy: string;
  /** When the connection broke, in seconds; and since when they have been in a menu. */
  lostAt: number;
  awayAt: number;
  /** What they told last, for whoever comes later. */
  report: Report | null;
  /** Counts their reports: not every one is for everybody. */
  told: number;
  /** Of every how many reports of the others they are told one, by the place of each. */
  readonly hears: Map<number, number>;
}

/** So many friends are always told everything of each other, however far apart they are. */
const FEW = 4;
/** So often it is worked out anew who is told how much, in seconds. */
const ROUND = 0.5;

/** Whoever has been in a menu for so long, in seconds, no longer takes part in a game... */
const DROWSY = 20;
/** ...and gives up their place in xóm chung, where others may be waiting for one. */
const ASLEEP = 600;

/** Whether they play right now, so that something of the village can be left to them. */
const isPresent = ({ away, link }: Member): boolean => !away && link !== null;

/** How far apart two of them are; nothing for somebody who has not been told of yet. */
function apart({ report: one }: Member, { report: two }: Member): number {
  if (!one || !two) return 0;
  return Math.hypot(one.motion.x - two.motion.x, one.motion.z - two.motion.z);
}

const infoOf = ({ seat, name, away, link, puppy }: Member): MemberInfo => ({
  seat,
  name,
  away: away || link === null,
  puppy,
});

export interface RoomOptions {
  /** Xóm chung: strangers meet here, who say nothing in words of their own. */
  readonly open?: boolean;
  readonly random?: () => number;
}

/**
 * Players who see each other: who has which place, who is told what, and who keeps what of the
 * village. It knows nothing of dogs but that somebody has to keep them. In an open one the time
 * of the day is its own, so that nobody's story and nobody's sleep turns the sky for all others.
 */
export class Room {
  readonly code: string;
  readonly open: boolean;
  readonly #members = new Map<number, Member>();
  /** By place, for every dog and the ferry. */
  #keepers: readonly number[] = Array.from({ length: KEPT_COUNT }, () => 0);
  /** Since when nobody has been here, in seconds. */
  #emptySince: number;
  /** Trốn tìm, hái trộm rau, kéo co and đá banh, for whoever wants to play. */
  readonly #games: VillageGames;
  /** Whoever takes a picture has a camera standing somewhere. */
  readonly #tripods = new Tripods();
  /** Seconds until it is worked out again who is told how much. */
  #round = 0;
  /** Counts what is told of the ball: not all of it is for whoever only looks on. */
  #frames = 0;

  constructor(code: string, now: number, { open = false, random = Math.random }: RoomOptions = {}) {
    this.code = code;
    this.open = open;
    this.#emptySince = now;
    this.#games = new VillageGames({
      random,
      present: () => this.present,
      isHere: (seat) => {
        const member = this.#members.get(seat);
        return member !== undefined && isPresent(member);
      },
      reportOf: (seat) => this.#members.get(seat)?.report ?? null,
      tell: (message) => {
        this.#tell(message);
      },
    });
  }

  get size(): number {
    return this.#members.size;
  }

  /** How many of them play right now. */
  get present(): number {
    return [...this.#members.values()].filter(isPresent).length;
  }

  get emptySince(): number | null {
    return this.#members.size === 0 ? this.#emptySince : null;
  }

  /** Gives somebody the first free place. Null if there is none. */
  join(name: string, token: string, link: Link, now: number): Member | null {
    const seat = Array.from({ length: SEAT_COUNT }, (_, index) => index).find(
      (index) => !this.#members.has(index),
    );
    if (seat === undefined) return null;
    const member: Member = {
      seat,
      name: this.#unlike(this.open ? decentName(name) : name),
      token,
      link,
      away: true,
      puppy: '',
      lostAt: 0,
      awayAt: now,
      report: null,
      told: 0,
      hears: new Map(),
    };
    this.#members.set(seat, member);
    // Whatever nobody is there to keep is theirs.
    this.#keepers = this.#keepers.map((keeper) => (this.#members.has(keeper) ? keeper : seat));
    this.#welcome(member, link, now);
    return member;
  }

  /** Somebody is back at the place that the token is for. Null if it is nobody's any more. */
  resume(token: string, link: Link, now: number): Member | null {
    const member = [...this.#members.values()].find((one) => one.token === token);
    if (!member) return null;
    // The old connection may not have noticed yet that it is broken.
    const old = member.link;
    member.link = link;
    old?.close();
    this.#welcome(member, link, now);
    return member;
  }

  /** They go, and their place is free. */
  leave(member: Member, now: number): void {
    if (this.#members.get(member.seat) !== member) return;
    this.#members.delete(member.seat);
    member.link = null;
    this.#emptySince = now;
    // Their camera goes with them: whoever hears of the one knows of the other.
    this.#tripods.forget(member.seat);
    this.#tell({ type: 'left', seat: member.seat }, member);
    this.#share();
    this.#games.quit(member.seat);
  }

  /** Their connection broke: the place is kept for a while. */
  lose(member: Member, now: number): void {
    if (this.#members.get(member.seat) !== member) return;
    member.link = null;
    member.lostAt = now;
    this.#tell({ type: 'member', member: infoOf(member) }, member);
    this.#share();
    this.#games.quit(member.seat);
    this.#foldUp(member);
  }

  setAway(member: Member, away: boolean, now: number): void {
    if (member.away === away) return;
    member.away = away;
    member.awayAt = now;
    this.#tell({ type: 'member', member: infoOf(member) }, member);
    this.#share();
  }

  /** They have another name for their puppy, which the others read when they come closer. */
  callPuppy(member: Member, name: string): void {
    const puppy = this.open && decentName(name) !== name ? '' : name;
    if (this.#members.get(member.seat) !== member || member.puppy === puppy) return;
    member.puppy = puppy;
    this.#tell({ type: 'member', member: infoOf(member) }, member);
  }

  /** They tell how they look, and what becomes of what they keep; of nothing else they can. */
  move(member: Member, told: Report): void {
    const { seat } = member;
    member.told += 1;
    const report: Report = {
      ...told,
      dogs: told.dogs.filter(({ dog }) => this.#keepers[dog] === seat),
      ferry: this.#keepers[FERRY] === seat ? told.ferry : null,
      boats: this.#keepers[FERRY] === seat ? told.boats : [],
    };
    member.report = report;
    const text = writeMessage({ type: 'report', seat, report });
    for (const other of this.#members.values()) {
      const { link } = other;
      if (!link || other === member) continue;
      // Whoever has only just come has to be shown everybody first.
      if (other.report && member.told % (other.hears.get(seat) ?? 1) !== 0) continue;
      // The next report says it all again: whoever lags behind can do without this one.
      if (link.backlog < BACKLOG_LIMIT) link.send(text);
    }
  }

  /** They want a dog, and have it if nobody is busy with it, by the last that was told of it. */
  take(member: Member, dog: number): void {
    const { seat } = member;
    const keeper = this.#members.get(this.#keepers[dog] ?? seat);
    if (!isPresent(member) || keeper === member) return;
    const last = keeper?.report?.dogs.find((row) => row.dog === dog);
    if (last && last.loose !== 1) return;
    this.#keep(this.#keepers.map((now, index) => (index === dog ? seat : now)));
  }

  /** They have thrown something to a dog that somebody else keeps. */
  lure(member: Member, lure: Lure): void {
    const keeper = this.#members.get(this.#keepers[lure.dog] ?? member.seat);
    if (keeper !== member) keeper?.link?.send(writeMessage(lure));
  }

  /** They have looked after the animals of somebody else, who is the only one to be told. */
  care({ seat }: Member, { to, deed }: Care): void {
    // Among strangers nobody sees the animals of others, let alone feeds them.
    if (this.open || to === seat) return;
    this.#members.get(to)?.link?.send(writeMessage({ type: 'cared', seat, deed }));
  }

  /** They say something, which everybody else in the room hears. Not among strangers. */
  say(member: Member, text: string): void {
    if (this.open || this.#members.get(member.seat) !== member) return;
    this.#tell({ type: 'said', seat: member.seat, text }, member);
  }

  /** They say one of the things that can be said anywhere. */
  phrase(member: Member, phrase: number): void {
    if (this.#members.get(member.seat) !== member) return;
    this.#tell({ type: 'phrased', seat: member.seat, phrase }, member);
  }

  /** They want something of the game of trốn tìm: for themselves, or for a child of the village. */
  hide(member: Member, request: HideRequest): void {
    if (this.#members.get(member.seat) === member) this.#games.hide(member.seat, request);
  }

  /** The same for hái trộm rau, for kéo co and for đua xe đạp. */
  raid(member: Member, request: RaidRequest): void {
    if (this.#members.get(member.seat) === member) this.#games.raid(member.seat, request);
  }

  tug(member: Member, request: TugRequest): void {
    if (this.#members.get(member.seat) === member) this.#games.tug(member.seat, request);
  }

  match(member: Member, request: MatchRequest): void {
    if (this.#members.get(member.seat) === member) this.#games.match(member.seat, request);
  }

  /** Their window tells what the football does: for all who play, and whoever looks on. */
  pitch(member: Member, frame: PitchFrame): void {
    if (this.#games.runner !== member.seat) return;
    this.#frames += 1;
    const text = writeMessage({ type: 'pitch', frame });
    const others = [...this.#members.values()].filter((other) => other !== member && other.link);
    const players = others.filter(({ seat }) => this.#games.isOnPitch(seat)).length;
    for (const { seat, link, report } of others) {
      if (!link || link.backlog >= BACKLOG_LIMIT) continue;
      if (!this.#games.isOnPitch(seat)) {
        const { x = Infinity, z = Infinity } = report?.motion ?? {};
        const away = Math.hypot(x - frame.row.x, z - frame.row.z);
        const every = framesFor(away, others.length - players, players);
        if (every === 0 || (this.#frames + seat) % every !== 0) continue;
      }
      link.send(text);
    }
  }

  /** They have done something with the football, which the window has to know that works it out. */
  boot(member: Member, boot: Boot): void {
    const { runner } = this.#games;
    if (runner === null || runner === member.seat || !this.#games.isOnPitch(member.seat)) return;
    const { seat } = member;
    this.#members.get(runner)?.link?.send(writeMessage({ type: 'boot', seat, boot }));
  }

  race(member: Member, request: RaceRequest): void {
    if (this.#members.get(member.seat) === member) this.#games.race(member.seat, request);
  }

  /** They do something with their camera, which everybody else sees standing there. */
  photograph(member: Member, request: PhotoRequest, now: number): void {
    const { seat } = member;
    if (this.#members.get(seat) !== member || !this.#tripods.take(seat, request, now)) return;
    // What has arrived is a message itself, and has a type of its own: it comes first.
    this.#tell({ ...request, type: 'photographing', seat }, member);
  }

  bikes(member: Member, request: BikeRequest): void {
    if (this.#members.get(member.seat) === member) this.#games.bikes(member.seat, request);
  }

  choi(member: Member, request: ChoiRequest): void {
    if (this.#members.get(member.seat) === member) this.#games.choi(member.seat, request);
  }

  heist(member: Member, request: HeistRequest): void {
    if (this.#members.get(member.seat) === member) this.#games.heist(member.seat, request);
  }

  /** Time passes for whatever goes on in this room. */
  tick(dt: number): void {
    this.#games.update(dt);
    this.#round -= dt;
    if (this.#round > 0) return;
    this.#round = ROUND;
    this.#shareOut();
  }

  /** Gives up the places of those who have not come back. */
  sweep(now: number): void {
    for (const member of [...this.#members.values()]) {
      const { link, lostAt, away, awayAt, seat } = member;
      const idle = away ? now - awayAt : 0;
      if (!link && now - lostAt > GRACE_TIME) this.leave(member, now);
      else if (this.open && idle > ASLEEP) {
        this.leave(member, now);
        link?.close();
      } else if (idle > DROWSY) this.#games.quit(seat);
    }
  }

  /** Everybody has to go: the room closes. */
  close(): void {
    for (const { link } of this.#members.values()) link?.close();
    this.#members.clear();
  }

  /** Tells somebody who is here and how they looked last, and the others about them. */
  #welcome(member: Member, link: Link, now: number): void {
    const { seat, token } = member;
    const members = [...this.#members.values()].map(infoOf);
    const { code, open } = this;
    const keepers = this.#keepers;
    const clock = open ? now % DAY_LENGTH : null;
    link.send(writeMessage({ type: 'welcome', code, token, seat, members, keepers, open, clock }));
    for (const { seat: other, report } of this.#members.values()) {
      if (other !== seat && report)
        link.send(writeMessage({ type: 'report', seat: other, report }));
    }
    for (const message of this.#games.news) link.send(writeMessage(message));
    for (const [other, pose] of this.#tripods.standing)
      if (other !== seat)
        link.send(writeMessage({ type: 'photographing', seat: other, act: 'set', pose }));
    this.#tell({ type: 'member', member: infoOf(member) }, member);
  }

  /** Nobody stands behind their camera any more. */
  #foldUp(member: Member): void {
    const { seat } = member;
    if (this.#tripods.fold(seat))
      this.#tell({ type: 'photographing', seat, act: 'away', pose: null }, member);
  }

  /** What was kept by somebody who does not play right now goes to somebody who does. */
  #share(): void {
    const present = [...this.#members.values()].filter(isPresent).map(({ seat }) => seat);
    const [first] = present;
    if (first === undefined) return;
    this.#keep(this.#keepers.map((keeper) => (present.includes(keeper) ? keeper : first)));
  }

  /** Works out who is told how much of whom. */
  #shareOut(): void {
    const members = [...this.#members.values()];
    const all = !this.open && members.length <= FEW;
    for (const member of members) {
      member.hears.clear();
      if (all) continue;
      const others = members
        .filter((other) => other !== member)
        .map((other) => ({ seat: other.seat, distance: apart(member, other) }))
        .sort((one, two) => one.distance - two.distance);
      const shares = shareOut(
        others.map(({ distance }) => distance),
        members.length,
        REPORT_RATE,
      );
      others.forEach(({ seat }, index) => member.hears.set(seat, shares[index] ?? 1));
    }
  }

  /** Says who keeps what from now on, if that is any news. */
  #keep(keepers: readonly number[]): void {
    if (keepers.every((keeper, index) => keeper === this.#keepers[index])) return;
    this.#keepers = keepers;
    this.#tell({ type: 'keepers', keepers });
  }

  #tell(message: ServerMessage, except?: Member): void {
    const text = writeMessage(message);
    for (const member of this.#members.values()) if (member !== except) member.link?.send(text);
  }

  /** Two of the same name are told apart by a number. */
  #unlike(name: string): string {
    const taken = new Set([...this.#members.values()].map((member) => member.name));
    if (!taken.has(name)) return name;
    let number = 2;
    while (taken.has(`${name} ${String(number)}`)) number += 1;
    return `${name} ${String(number)}`;
  }
}
