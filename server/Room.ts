import {
  GRACE_TIME,
  ROOM_CAPACITY,
  VILLAGE_CAPACITY,
  writeMessage,
  type Lure,
  type MemberInfo,
  type ServerMessage,
} from '../shared/protocol.ts';
import { HideGame, isKid, type HideRequest } from '../shared/hideAndSeek.ts';
import type { Report } from '../shared/report.ts';
import { DAY_LENGTH, FERRY, KEPT_COUNT } from '../shared/village.ts';
import { decentName } from './decentName.ts';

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
  /** When the connection broke, in seconds; and since when they have been in a menu. */
  lostAt: number;
  awayAt: number;
  /** What they told last, for whoever comes later. */
  report: Report | null;
  /** Counts their reports: not every one is for everybody. */
  told: number;
}

/**
 * Whoever says that they have found somebody is no farther away from them than this, in meters: as
 * far as somebody is recognised, and a little more for whatever has happened since the last report.
 */
const FOUND_WITHIN = 10;

/**
 * How often it is told how somebody looks, by how far away from them one is, in meters: every
 * report to whoever stands beside them, every second one further off, and every sixth to those who
 * can hardly make them out. Without it a crowd of sixteen would be 4,800 messages in a second.
 */
const CLOSE = 18;
const IN_VIEW = 60;
const EVERY = { inView: 2, beyond: 6 } as const;

/** Whoever has been in a menu for so long, in seconds, no longer takes part in a game... */
const DROWSY = 20;
/** ...and gives up their place in xóm chung, where others may be waiting for one. */
const ASLEEP = 600;

/** Whether they play right now, so that something of the village can be left to them. */
const isPresent = ({ away, link }: Member): boolean => !away && link !== null;

/** Whether what somebody has just told of themselves is worth telling this one as well. */
function isDue({ report, told }: Member, other: Member): boolean {
  // Whoever has not moved yet has to be shown everybody first.
  if (!report || !other.report) return true;
  const [one, two] = [report.motion, other.report.motion];
  const apart = Math.hypot(one.x - two.x, one.z - two.z);
  if (apart <= CLOSE) return true;
  return told % (apart <= IN_VIEW ? EVERY.inView : EVERY.beyond) === 0;
}

const infoOf = ({ seat, name, away, link }: Member): MemberInfo => ({
  seat,
  name,
  away: away || link === null,
});

export interface RoomOptions {
  /** Xóm chung: strangers meet here, who say nothing in words of their own. */
  readonly open?: boolean;
  readonly random?: () => number;
}

/**
 * A handful of players who see each other: who has which place, who is told what, and who keeps
 * what of the village. The server knows nothing of dogs but that somebody has to keep them. An
 * open one has room for more, and the time of the day is its own, so that nobody's story and
 * nobody's sleep turns the sky for all the others.
 */
export class Room {
  readonly code: string;
  readonly open: boolean;
  readonly #members = new Map<number, Member>();
  /** By place, for every dog and the ferry. */
  #keepers: readonly number[] = Array.from({ length: KEPT_COUNT }, () => 0);
  /** Since when nobody has been here, in seconds. */
  #emptySince: number;
  /** Trốn tìm at the market, for whoever wants to play. */
  readonly #hide: HideGame;
  #hideTold: HideGame['state'] = null;

  constructor(code: string, now: number, { open = false, random = Math.random }: RoomOptions = {}) {
    this.code = code;
    this.open = open;
    this.#emptySince = now;
    this.#hide = new HideGame({
      random,
      present: () => this.present,
    });
  }

  get size(): number {
    return this.#members.size;
  }

  /** How many of them play right now. */
  get present(): number {
    return [...this.#members.values()].filter(isPresent).length;
  }

  /** How many can be here at once. */
  get capacity(): number {
    return this.open ? VILLAGE_CAPACITY : ROOM_CAPACITY;
  }

  get emptySince(): number | null {
    return this.#members.size === 0 ? this.#emptySince : null;
  }

  /** Gives somebody the first free place. Null if there is none. */
  join(name: string, token: string, link: Link, now: number): Member | null {
    const seat = Array.from({ length: this.capacity }, (_, index) => index).find(
      (index) => !this.#members.has(index),
    );
    if (seat === undefined) return null;
    const member: Member = {
      seat,
      name: this.#unlike(this.open ? decentName(name) : name),
      token,
      link,
      away: true,
      lostAt: 0,
      awayAt: now,
      report: null,
      told: 0,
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
    this.#tell({ type: 'left', seat: member.seat }, member);
    this.#share();
    this.#hide.quit(member.seat);
    this.#tellOfHiding();
  }

  /** Their connection broke: the place is kept for a while. */
  lose(member: Member, now: number): void {
    if (this.#members.get(member.seat) !== member) return;
    member.link = null;
    member.lostAt = now;
    this.#tell({ type: 'member', member: infoOf(member) }, member);
    this.#share();
    this.#hide.quit(member.seat);
    this.#tellOfHiding();
  }

  setAway(member: Member, away: boolean, now: number): void {
    if (member.away === away) return;
    member.away = away;
    member.awayAt = now;
    this.#tell({ type: 'member', member: infoOf(member) }, member);
    this.#share();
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
      if (!link || other === member || (this.open && !isDue(member, other))) continue;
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
  hide(member: Member, { act, by, whom }: HideRequest): void {
    const { seat } = member;
    if (this.#members.get(seat) !== member) return;
    const game = this.#hide;
    if (act === 'call') game.call(seat);
    else if (act === 'quit') game.quit(seat);
    else if (act === 'toot') game.toot(seat);
    else if (by === seat ? this.#isInReach(member, whom) : this.#isAloneWithKids(seat, by))
      game.find(by, whom);
    this.#tellOfHiding();
  }

  /** Time passes for whatever goes on in this room. */
  tick(dt: number): void {
    if (!this.#hide.state) return;
    this.#hide.update(dt);
    this.#tellOfHiding();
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
      } else if (idle > DROWSY) this.#hide.quit(seat);
    }
    this.#tellOfHiding();
  }

  /** Everybody has to go: the server closes. */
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
    const game = this.#hide.state;
    if (game) link.send(writeMessage({ type: 'hiding', game: { ...game, left: this.#hide.left } }));
    this.#tell({ type: 'member', member: infoOf(member) }, member);
  }

  /** Says how the game stands, if anything about it has changed. */
  #tellOfHiding(): void {
    const { state } = this.#hide;
    if (state === this.#hideTold) return;
    this.#hideTold = state;
    this.#tell({ type: 'hiding', game: state });
  }

  /** Whether somebody could have seen whom they point at. Where the children are they know best. */
  #isInReach({ report }: Member, whom: number | null): boolean {
    if (whom === null || isKid(whom)) return true;
    const other = this.#members.get(whom)?.report;
    if (!report || !other) return false;
    const [one, two] = [report.motion, other.motion];
    return Math.hypot(one.x - two.x, one.z - two.z) <= FOUND_WITHIN;
  }

  /** Where only one of them plays, their window thinks for the child that is after them. */
  #isAloneWithKids(seat: number, by: number): boolean {
    const people = this.#hide.state?.players.filter(({ who }) => !isKid(who)) ?? [];
    return isKid(by) && people.length === 1 && people[0]?.who === seat;
  }

  /** What was kept by somebody who does not play right now goes to somebody who does. */
  #share(): void {
    const present = [...this.#members.values()].filter(isPresent).map(({ seat }) => seat);
    const [first] = present;
    if (first === undefined) return;
    this.#keep(this.#keepers.map((keeper) => (present.includes(keeper) ? keeper : first)));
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
