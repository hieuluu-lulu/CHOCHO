import { PROTOCOL, readClientMessage, writeMessage, type Refusal } from '../../shared/protocol';
import { cleanName, createCode, readCode } from '../../shared/roomCode';
import { SAYINGS } from '../../shared/saying';
import { SEAT_COUNT } from '../../shared/village';
import { Allowance } from '../../shared/Allowance';
import { Room, type Link, type Member } from './Room';

export interface HallOptions {
  /** Seconds, on a clock that never goes back. */
  readonly now: () => number;
  /** A whole number below its argument that nobody can guess. */
  readonly pick: (below: number) => number;
  /** Something nobody can guess, never the same twice. */
  readonly createToken: () => string;
  /** How many rooms there can be at once. */
  readonly capacity?: number;
  /** The code of the first room, where whoever opens it has made one up already. */
  readonly code?: string;
}

/** What the connection of a window is told: every message that arrives, and its end. */
export interface Visitor {
  receive(text: string): void;
  gone(): void;
}

/** A room that nobody has been in for so long is closed: long enough to load a page again. */
const EMPTY_TIME = 60;
/** Whoever connects and then says nothing is shown the door. In seconds. */
const SILENCE_TIME = 10;
/** Messages in a second: a window sends some twenty. */
const MESSAGES = { rate: 60, burst: 120 } as const;
/** Messages beyond that which are let go before the connection is closed. */
const FLOOD = 240;
/** Rooms opened, and codes tried, from one address: nobody finds a room by trying. */
const KNOCKS = { rate: 0.5, burst: 20 } as const;

interface Guest {
  readonly link: Link;
  readonly address: string;
  readonly allowance: Allowance;
  /** For what they say to the others. */
  readonly sayings: Allowance;
  readonly since: number;
  excess: number;
  seat: { readonly room: Room; readonly member: Member } | null;
}

/**
 * The rooms, and the way into them. It knows nothing of sockets: whoever has a connection hands
 * it over as a `Link` and passes on what arrives.
 */
export class RoomHall {
  readonly #options: HallOptions;
  readonly #rooms = new Map<string, Room>();
  readonly #guests = new Set<Guest>();
  /** By address, for as long as there is something to remember. */
  readonly #knocks = new Map<string, Allowance>();

  constructor(options: HallOptions) {
    this.#options = options;
  }

  get rooms(): number {
    return this.#rooms.size;
  }

  enter(link: Link, address: string): Visitor {
    const now = this.#options.now();
    const guest: Guest = {
      link,
      address,
      allowance: new Allowance(MESSAGES.rate, MESSAGES.burst, now),
      sayings: new Allowance(SAYINGS.rate, SAYINGS.burst, now),
      since: now,
      excess: 0,
      seat: null,
    };
    this.#guests.add(guest);
    return {
      receive: (text) => {
        this.#receive(guest, text);
      },
      gone: () => {
        this.#guests.delete(guest);
        const { seat } = guest;
        guest.seat = null;
        // Whoever is back already has another connection by now.
        if (seat?.member.link === link) seat.room.lose(seat.member, this.#options.now());
      },
    };
  }

  /** Now and then: gives up places, rooms and connections that nobody uses. */
  sweep(): void {
    const now = this.#options.now();
    for (const guest of [...this.#guests]) {
      if (!guest.seat && now - guest.since > SILENCE_TIME) this.#dismiss(guest);
    }
    for (const [code, room] of [...this.#rooms]) {
      room.sweep(now);
      if (room.emptySince !== null && now - room.emptySince > EMPTY_TIME) this.#rooms.delete(code);
    }
    for (const [address, knocks] of [...this.#knocks]) {
      if (knocks.isFull(now)) this.#knocks.delete(address);
    }
  }

  /** Time passes in the rooms: so many seconds. */
  tick(dt: number): void {
    for (const room of this.#rooms.values()) room.tick(dt);
  }

  close(): void {
    for (const room of this.#rooms.values()) room.close();
    for (const { link } of this.#guests) link.close();
    this.#rooms.clear();
    this.#guests.clear();
  }

  #receive(guest: Guest, text: string): void {
    if (!this.#guests.has(guest)) return;
    const now = this.#options.now();
    if (!guest.allowance.take(now)) {
      guest.excess += 1;
      if (guest.excess > FLOOD) this.#dismiss(guest);
      return;
    }
    const message = readClientMessage(text);
    if (!message) return;
    const { seat } = guest;
    switch (message.type) {
      case 'create':
      case 'join':
      case 'stroll':
      case 'resume':
        // A connection is for one place; for another one there is another connection.
        if (seat) return;
        if (message.protocol !== PROTOCOL) this.#refuse(guest, 'outdated');
        else if (message.type === 'stroll') this.#stroll(guest, message.name, now);
        else if (!this.#knock(guest.address, now)) this.#refuse(guest, 'busy');
        else if (message.type === 'create') this.#create(guest, message.name, now);
        else if (message.type === 'join') this.#join(guest, message.code, message.name, now);
        else this.#resume(guest, message.code, message.token, now);
        return;
      case 'report':
        seat?.room.move(seat.member, message.report);
        return;
      case 'take':
        seat?.room.take(seat.member, message.dog);
        return;
      case 'lure':
        seat?.room.lure(seat.member, message);
        return;
      case 'care':
        if (seat && guest.sayings.take(now)) seat.room.care(seat.member, message);
        return;
      case 'say':
        // Whoever talks too fast is not heard for a moment, and not told so.
        if (seat && guest.sayings.take(now)) seat.room.say(seat.member, message.text);
        return;
      case 'phrase':
        if (seat && guest.sayings.take(now)) seat.room.phrase(seat.member, message.phrase);
        return;
      case 'hide':
        seat?.room.hide(seat.member, message);
        return;
      case 'raid':
        seat?.room.raid(seat.member, message);
        return;
      case 'tug':
        seat?.room.tug(seat.member, message);
        return;
      case 'match':
        seat?.room.match(seat.member, message);
        return;
      case 'pitch':
        seat?.room.pitch(seat.member, message.frame);
        return;
      case 'boot':
        seat?.room.boot(seat.member, message.boot);
        return;
      case 'race':
        seat?.room.race(seat.member, message);
        return;
      case 'photo':
        seat?.room.photograph(seat.member, message, now);
        return;
      case 'bikes':
        seat?.room.bikes(seat.member, message);
        return;
      case 'choi':
        seat?.room.choi(seat.member, message);
        return;
      case 'heist':
        seat?.room.heist(seat.member, message);
        return;
      case 'away':
        seat?.room.setAway(seat.member, message.away, now);
        return;
      case 'puppy':
        // Everybody hears of it, as of something that is said: not more often than that.
        if (seat && guest.sayings.take(now)) seat.room.callPuppy(seat.member, message.name);
        return;
      case 'leave':
        guest.seat = null;
        seat?.room.leave(seat.member, now);
        this.#dismiss(guest);
    }
  }

  /**
   * Into xóm chung: into the one where most people are about, for that is what somebody comes for.
   * Only when all of them are full, or there is none, another one is opened.
   */
  #stroll(guest: Guest, name: string, now: number): void {
    let best: Room | null = null;
    for (const room of this.#rooms.values()) {
      if (!room.open || room.size >= SEAT_COUNT) continue;
      if (!best || room.present > best.present) best = room;
    }
    if (best) this.#seat(guest, best, name, now);
    else if (this.#knock(guest.address, now)) this.#create(guest, name, now, true);
    else this.#refuse(guest, 'busy');
  }

  #create(guest: Guest, name: string, now: number, open = false): void {
    const { capacity = 200, pick } = this.#options;
    if (this.#rooms.size >= capacity) {
      this.#refuse(guest, 'busy');
      return;
    }
    let code = this.#options.code ?? createCode(pick);
    while (this.#rooms.has(code)) code = createCode(pick);
    const room = new Room(code, now, { open });
    this.#rooms.set(code, room);
    this.#seat(guest, room, name, now);
  }

  #join(guest: Guest, code: string, name: string, now: number): void {
    const room = this.#find(code);
    if (room) this.#seat(guest, room, name, now);
    else this.#refuse(guest, 'no-room');
  }

  #resume(guest: Guest, code: string, token: string, now: number): void {
    const room = this.#find(code);
    const member = room?.resume(token, guest.link, now);
    if (room && member) guest.seat = { room, member };
    else this.#refuse(guest, 'no-room');
  }

  #seat(guest: Guest, room: Room, name: string, now: number): void {
    const { createToken } = this.#options;
    const member = room.join(cleanName(name) || '?', createToken(), guest.link, now);
    if (member) guest.seat = { room, member };
    else this.#refuse(guest, 'full');
  }

  #find(code: string): Room | undefined {
    const known = readCode(code);
    return known === null ? undefined : this.#rooms.get(known);
  }

  #knock(address: string, now: number): boolean {
    let knocks = this.#knocks.get(address);
    if (!knocks) {
      knocks = new Allowance(KNOCKS.rate, KNOCKS.burst, now);
      this.#knocks.set(address, knocks);
    }
    return knocks.take(now);
  }

  #refuse(guest: Guest, reason: Refusal): void {
    guest.link.send(writeMessage({ type: 'refused', reason }));
    this.#dismiss(guest);
  }

  #dismiss(guest: Guest): void {
    this.#guests.delete(guest);
    const { seat } = guest;
    guest.seat = null;
    if (seat) seat.room.leave(seat.member, this.#options.now());
    guest.link.close();
  }
}
