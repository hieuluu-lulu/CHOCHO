import {
  GRACE_TIME,
  ROOM_CAPACITY,
  writeMessage,
  type Lure,
  type MemberInfo,
  type ServerMessage,
} from '../shared/protocol.ts';
import type { Report } from '../shared/report.ts';
import { FERRY, KEPT_COUNT } from '../shared/village.ts';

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
  /** When the connection broke, in seconds. */
  lostAt: number;
  /** What they told last, for whoever comes later. */
  report: Report | null;
}

/** Whether they play right now, so that something of the village can be left to them. */
const isPresent = ({ away, link }: Member): boolean => !away && link !== null;

const infoOf = ({ seat, name, away, link }: Member): MemberInfo => ({
  seat,
  name,
  away: away || link === null,
});

/**
 * A handful of players who see each other: who has which place, who is told what, and who keeps
 * what of the village. The server knows nothing of dogs but that somebody has to keep them.
 */
export class Room {
  readonly code: string;
  readonly #members = new Map<number, Member>();
  /** By place, for every dog and the ferry. */
  #keepers: readonly number[] = Array.from({ length: KEPT_COUNT }, () => 0);
  /** Since when nobody has been here, in seconds. */
  #emptySince: number;

  constructor(code: string, now: number) {
    this.code = code;
    this.#emptySince = now;
  }

  get size(): number {
    return this.#members.size;
  }

  get emptySince(): number | null {
    return this.#members.size === 0 ? this.#emptySince : null;
  }

  /** Gives somebody the first free place. Null if there is none. */
  join(name: string, token: string, link: Link): Member | null {
    const seat = Array.from({ length: ROOM_CAPACITY }, (_, index) => index).find(
      (index) => !this.#members.has(index),
    );
    if (seat === undefined) return null;
    const member: Member = {
      seat,
      name: this.#unlike(name),
      token,
      link,
      away: true,
      lostAt: 0,
      report: null,
    };
    this.#members.set(seat, member);
    // Whatever nobody is there to keep is theirs.
    this.#keepers = this.#keepers.map((keeper) => (this.#members.has(keeper) ? keeper : seat));
    this.#welcome(member, link);
    return member;
  }

  /** Somebody is back at the place that the token is for. Null if it is nobody's any more. */
  resume(token: string, link: Link): Member | null {
    const member = [...this.#members.values()].find((one) => one.token === token);
    if (!member) return null;
    // The old connection may not have noticed yet that it is broken.
    const old = member.link;
    member.link = link;
    old?.close();
    this.#welcome(member, link);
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
  }

  /** Their connection broke: the place is kept for a while. */
  lose(member: Member, now: number): void {
    if (this.#members.get(member.seat) !== member) return;
    member.link = null;
    member.lostAt = now;
    this.#tell({ type: 'member', member: infoOf(member) }, member);
    this.#share();
  }

  setAway(member: Member, away: boolean): void {
    if (member.away === away) return;
    member.away = away;
    this.#tell({ type: 'member', member: infoOf(member) }, member);
    this.#share();
  }

  /** They tell how they look, and what becomes of what they keep; of nothing else they can. */
  move(member: Member, told: Report): void {
    const { seat } = member;
    const report: Report = {
      ...told,
      dogs: told.dogs.filter(({ dog }) => this.#keepers[dog] === seat),
      ferry: this.#keepers[FERRY] === seat ? told.ferry : null,
      boats: this.#keepers[FERRY] === seat ? told.boats : [],
    };
    member.report = report;
    const text = writeMessage({ type: 'report', seat, report });
    for (const { link } of this.#members.values()) {
      // The next report says it all again: whoever lags behind can do without this one.
      if (link && link !== member.link && link.backlog < BACKLOG_LIMIT) link.send(text);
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

  /** They say something, which everybody else in the room hears. */
  say(member: Member, text: string): void {
    if (this.#members.get(member.seat) !== member) return;
    this.#tell({ type: 'said', seat: member.seat, text }, member);
  }

  /** Gives up the places of those who have not come back. */
  sweep(now: number): void {
    for (const member of [...this.#members.values()]) {
      if (!member.link && now - member.lostAt > GRACE_TIME) this.leave(member, now);
    }
  }

  /** Everybody has to go: the server closes. */
  close(): void {
    for (const { link } of this.#members.values()) link?.close();
    this.#members.clear();
  }

  /** Tells somebody who is here and how they looked last, and the others about them. */
  #welcome(member: Member, link: Link): void {
    const { seat, token } = member;
    const members = [...this.#members.values()].map(infoOf);
    const keepers = this.#keepers;
    link.send(writeMessage({ type: 'welcome', code: this.code, token, seat, members, keepers }));
    for (const { seat: other, report } of this.#members.values()) {
      if (other !== seat && report)
        link.send(writeMessage({ type: 'report', seat: other, report }));
    }
    this.#tell({ type: 'member', member: infoOf(member) }, member);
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
