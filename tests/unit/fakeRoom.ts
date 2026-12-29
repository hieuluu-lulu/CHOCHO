import { createMotion, type Motion } from '../../shared/motion';
import {
  PROTOCOL,
  readServerMessage,
  writeMessage,
  type ClientMessage,
  type ServerMessage,
} from '../../shared/protocol';
import { reportOf, type Report } from '../../shared/report';
import { DOG_TABLE, FERRY_TABLE, type DogRow, type FerryRow } from '../../shared/village';
import type { Link } from '../../src/net/Room';
import { RoomHall, type HallOptions, type Visitor } from '../../src/net/RoomHall';

export function motionWith(changes: Partial<Motion> = {}): Motion {
  return { ...createMotion(), ...changes };
}

/** A report of somebody who looks like this and keeps nothing, or as `kept` says. */
export function reportWith(changes: Partial<Motion> = {}, kept: Partial<Report> = {}): Report {
  return { ...reportOf(motionWith(changes)), ...kept };
}

export function dogWith(changes: Partial<DogRow> = {}): DogRow {
  return { ...DOG_TABLE.create(), ...changes };
}

export function ferryWith(changes: Partial<FerryRow> = {}): FerryRow {
  return { ...FERRY_TABLE.create(), ...changes };
}

/** A window as the server sees it: it says things, and keeps what it is told. */
export class FakeWindow implements Link {
  readonly told: ServerMessage[] = [];
  backlog = 0;
  closed = false;
  readonly #visitor: Visitor;

  constructor(hall: RoomHall, address = 'here') {
    this.#visitor = hall.enter(this, address);
  }

  send(text: string): void {
    const message = readServerMessage(text);
    if (!message) throw new Error(`Not a message: ${text}`);
    this.told.push(message);
  }

  close(): void {
    this.closed = true;
  }

  say(message: ClientMessage): this {
    this.#visitor.receive(writeMessage(message));
    return this;
  }

  /** Says something that no window of the game would. */
  babble(text: string): void {
    this.#visitor.receive(text);
  }

  /** The connection breaks, without a word. */
  vanish(): void {
    this.#visitor.gone();
  }

  create(name: string): this {
    return this.say({ type: 'create', protocol: PROTOCOL, name });
  }

  join(code: string, name: string): this {
    return this.say({ type: 'join', protocol: PROTOCOL, code, name });
  }

  resume(code: string, token: string): this {
    return this.say({ type: 'resume', protocol: PROTOCOL, code, token });
  }

  get welcome(): Extract<ServerMessage, { type: 'welcome' }> {
    const welcome = this.told.find((message) => message.type === 'welcome');
    if (!welcome) throw new Error(`Not let in, but told ${JSON.stringify(this.told)}`);
    return welcome;
  }

  get refusal(): string | null {
    const refused = this.told.find((message) => message.type === 'refused');
    return refused?.reason ?? null;
  }

  /** What it has been told since the last time this was asked. */
  news(): ServerMessage[] {
    return this.told.splice(0);
  }
}

/** The rooms, with a clock that only moves when told to, and codes and tokens in a row. */
export function createHall(options: Partial<HallOptions> = {}) {
  const clock = { now: 100 };
  let [picked, tokens] = [0, 0];
  const hall = new RoomHall({
    now: () => clock.now,
    pick: (below) => (picked += 1) % below,
    createToken: () => `token-${String((tokens += 1))}`,
    ...options,
  });
  /** Time goes by, and the server looks after its rooms as it does every few seconds. */
  const wait = (seconds: number): void => {
    clock.now += seconds;
    hall.sweep();
  };
  return { hall, clock, wait };
}
