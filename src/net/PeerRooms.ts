import {
  PROTOCOL,
  readClientMessage,
  readServerMessage,
  writeMessage,
  type ClientMessage,
  type Refusal,
} from '../../shared/protocol';
import { readCode } from '../../shared/roomCode';
import { HostedRoom } from './HostedRoom';
import { friendsCode, numberOf, VILLAGE_LIMIT, villageCode } from './numbers';
import type { Switchboard } from './Switchboard';
import type { OpenWire, Wire, WireEvents, WireProblem } from './Wire';

/** Whoever keeps a room came into it first. When they leave, the room is over where it was. */
const KEEPER_LEFT = writeMessage({ type: 'left', seat: 0 });
/** No message from whoever keeps a room is longer: everybody who can be there, with their names. */
const LONGEST = 32 * 1024;
/** How long a window that has been reached may take to answer, in milliseconds. */
const ANSWER_TIME = 6000;

/** How asking somebody for a place ended. */
type Answer = 'in' | 'absent' | 'blocked' | Refusal;

/** One connection as the `RoomClient` has it, on its way to wherever it leads. */
class Way {
  readonly events: WireEvents;
  line: Wire | null = null;
  #over = false;

  constructor(events: WireEvents) {
    this.events = events;
  }

  /** Whether nobody waits for it any more: it has ended, or the player has gone back. */
  isOver(): boolean {
    return this.#over;
  }

  hear(text: string): void {
    if (!this.#over) this.events.received(text);
  }

  refuse(reason: Refusal): void {
    this.hear(writeMessage({ type: 'refused', reason }));
  }

  end(problem?: WireProblem): void {
    if (this.#over) return;
    this.giveUp();
    this.events.closed(problem);
  }

  /** Ends it without a word. */
  giveUp(): void {
    this.#over = true;
    this.line?.close();
  }
}

/**
 * Rooms without a server: the window of whoever opens one keeps it, and the others call that
 * window. To the `RoomClient` it is all the same: it asks for a place, and gets one.
 *
 * When whoever keeps a room leaves, the others find the connection broken and ask for their place
 * again. The first of them to do so goes on with the room under the same code, and the rest come
 * back in. Xóm chung lives on like that from one window to the next.
 */
export class PeerRooms {
  readonly #switchboard: Switchboard;
  /** What the player is called, and whether they are in xóm chung, for coming back in. */
  #name = '';
  #open = false;
  /** Whoever kept the room has said goodbye: nobody knows the places of before any more. */
  #deserted = false;

  constructor(switchboard: Switchboard) {
    this.#switchboard = switchboard;
  }

  readonly open: OpenWire = (events) => {
    const way = new Way(events);
    let asked = false;
    queueMicrotask(() => {
      if (!way.isOver()) events.opened();
    });
    return {
      get ready() {
        return !way.isOver() && (way.line?.ready ?? !asked);
      },
      get backlog() {
        return way.line?.backlog ?? 0;
      },
      send: (text) => {
        if (way.isOver()) return;
        if (way.line) way.line.send(text);
        if (asked) return;
        // The first thing said is where to go; until one is there, nothing else is of interest.
        asked = true;
        const message = readClientMessage(text);
        if (!message) return;
        this.#go(way, message).catch(() => {
          way.end('unreachable');
        });
      },
      close: () => {
        way.giveUp();
      },
    };
  };

  async #go(way: Way, message: ClientMessage): Promise<void> {
    switch (message.type) {
      case 'create':
        this.#name = message.name;
        await this.#create(way, message);
        return;
      case 'stroll':
        this.#name = message.name;
        await this.#stroll(way, message);
        return;
      case 'join':
        this.#name = message.name;
        await this.#join(way, message.code, message);
        return;
      case 'resume':
        await this.#resume(way, message.code, message);
        return;
      case 'away':
      case 'bikes':
      case 'choi':
      case 'boot':
      case 'care':
      case 'heist':
      case 'hide':
      case 'leave':
      case 'lure':
      case 'match':
      case 'photo':
      case 'phrase':
      case 'pitch':
      case 'puppy':
      case 'race':
      case 'raid':
      case 'report':
      case 'say':
      case 'take':
      case 'tug':
        // For somebody who has a place already.
        way.end();
    }
  }

  async #create(way: Way, message: ClientMessage): Promise<void> {
    // One that somebody else has just picked is not to be had: then it is another.
    while (!way.isOver() && !(await this.#keep(way, friendsCode(), message)));
  }

  /** Into the first village that has a place free, or that nobody is in yet. */
  async #stroll(way: Way, message: ClientMessage): Promise<void> {
    for (let index = 0; index < VILLAGE_LIMIT && !way.isOver(); index += 1) {
      const code = villageCode(index);
      if (await this.#keep(way, code, message)) return;
      const answer = await this.#call(way, code, message, ['busy', 'full']);
      if (answer === 'in') return;
      // They have left this very moment.
      if (answer === 'absent' && (await this.#keep(way, code, message))) return;
    }
    way.refuse('busy');
  }

  async #join(way: Way, typed: string, message: ClientMessage): Promise<void> {
    const code = readCode(typed);
    const answer = code === null ? 'absent' : await this.#call(way, code, message);
    if (answer === 'absent') way.refuse('no-room');
    else if (answer === 'blocked') way.end('blocked');
  }

  /**
   * The connection broke. Either whoever kept the room is gone, and this window goes on with it;
   * or they are still there and know the player; or somebody else keeps it by now, who does not.
   */
  async #resume(way: Way, code: string, message: ClientMessage): Promise<void> {
    const [protocol, name] = [PROTOCOL, this.#name];
    if (await this.#keep(way, code, { type: this.#open ? 'stroll' : 'create', protocol, name }))
      return;
    let answer: Answer = 'no-room';
    if (!this.#deserted) answer = await this.#call(way, code, message, ['no-room']);
    if (answer === 'no-room')
      answer = await this.#call(way, code, { type: 'join', protocol, code, name });
    // Asked again in a moment, for as long as there is hope.
    if (answer === 'absent' || answer === 'blocked') way.end();
  }

  /** Opens a room in this window. False if another window has one under this code. */
  async #keep(way: Way, code: string, first: ClientMessage): Promise<boolean> {
    if (way.isOver()) return true;
    const room = new HostedRoom(code);
    try {
      const claim = await this.#switchboard.claim(numberOf(code), {
        called: (line, address) => room.welcome(line, address),
        lost: () => {
          room.close();
        },
      });
      if (!claim) {
        room.close();
        return false;
      }
      room.answerUnder(claim);
    } catch (error) {
      room.close();
      throw error;
    }
    if (way.isOver()) {
      room.close();
      return true;
    }
    this.#open = first.type === 'stroll';
    this.#deserted = false;
    way.line = room.enter({
      received: (text) => {
        way.hear(text);
      },
      closed: () => {
        way.end();
      },
    });
    way.line.send(writeMessage(first));
    return true;
  }

  /**
   * Asks the window that keeps a room for a place in it. If it refuses for one of the reasons in
   * `unheard`, nobody is told but whoever called this.
   */
  async #call(
    way: Way,
    code: string,
    first: ClientMessage,
    unheard: readonly Refusal[] = [],
  ): Promise<Answer> {
    if (way.isOver()) return 'in';
    let line: Wire | null = null;
    let answered = false;
    let settle: (answer: Answer) => void = () => undefined;
    const answer = new Promise<Answer>((resolve) => {
      settle = resolve;
    });
    const reached = await this.#switchboard.dial(numberOf(code), {
      received: (text) => {
        if (text.length > LONGEST) {
          way.end();
          return;
        }
        if (!answered) {
          answered = true;
          const message = readServerMessage(text);
          if (message?.type === 'refused' && unheard.includes(message.reason)) {
            settle(message.reason);
            return;
          }
          if (message?.type === 'welcome') {
            this.#open = message.open;
            this.#deserted = false;
          }
          settle('in');
        }
        way.hear(text);
        if (text === KEEPER_LEFT) {
          this.#deserted = true;
          way.end();
        }
      },
      closed: () => {
        settle('blocked');
        // Not while another number may still be called.
        if (line && way.line === line) way.end();
      },
    });
    if (typeof reached === 'string') return reached;
    line = reached;
    if (way.isOver()) {
      line.close();
      return 'in';
    }
    way.line = line;
    line.send(writeMessage(first));
    const timer = setTimeout(() => {
      settle('blocked');
    }, ANSWER_TIME);
    const outcome = await answer;
    clearTimeout(timer);
    if (outcome !== 'in') {
      way.line = null;
      line.close();
    }
    return outcome;
  }
}
