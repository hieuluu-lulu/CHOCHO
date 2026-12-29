import { Vector3 } from 'three';
import { createMotion } from '../../shared/motion';
import { reportOf } from '../../shared/report';
import { Football } from '../../src/game/pastimes/football/Football';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import { Hush } from '../../src/game/systems/Hush';
import { RoomClient } from '../../src/net/RoomClient';
import { Companions } from '../../src/scenes/Companions';
import { createRandom } from '../../src/utils/createRandom';
import { createHall } from './fakeRoom';
import { createSlowWires } from './slowWires';

export const DT = 1 / 60;
export const FIELD = { x: 0, north: -9.6, south: 9.6, halfWidth: 5.6 };
/** A window reports so many times a second how its player looks. */
const REPORT_EVERY = 3;

/** Somebody on the field who runs where they are told, unless the match takes them along. */
export class Runner {
  readonly position = new Vector3();
  facing = 0;
  horizontalSpeed = 0;
  face(facing: number): void {
    this.facing = facing;
  }
  carry(position: Vector3, velocity: Vector3, facing: number): void {
    this.position.copy(position);
    this.facing = facing;
    this.horizontalSpeed = Math.hypot(velocity.x, velocity.z);
  }
  placeAt(position: Vector3, facing: number): void {
    this.position.copy(position);
    this.facing = facing;
  }
  run(x: number, z: number, speed: number): void {
    const [dx, dz] = [x - this.position.x, z - this.position.z];
    const length = Math.hypot(dx, dz);
    const step = Math.min(speed * DT, length);
    if (length > 1e-6) {
      this.facing = Math.atan2(-dx, -dz);
      this.position.x += (dx / length) * step;
      this.position.z += (dz / length) * step;
    }
    this.horizontalSpeed = length > step ? speed : 0;
  }
}

/** The field in one window of a room, and whoever plays in it. */
export class FieldWindow {
  readonly client: RoomClient;
  readonly runner = new Runner();
  readonly heard: PastimeEvent[] = [];
  readonly game: Football;
  readonly hush = new Hush();
  readonly companions = new Companions();
  isOpen = true;
  /** In a menu: the game stands still, and nothing is told. */
  paused = false;
  /** What the player does in every step. */
  act: (window: FieldWindow) => void = () => undefined;
  #steps = 0;
  #time = 0;

  constructor(client: RoomClient, seed: number) {
    this.client = client;
    this.game = new Football(
      FIELD,
      [],
      createRandom(seed),
      (event) => this.heard.push(event),
      { hush: this.hush, ways: null, open: () => this.isOpen },
      {
        room: client,
        seat: () => client.seat,
        name: () => 'Tí',
        fellows: () => this.companions.all,
        floorAt: () => 0,
      },
    );
  }

  get state() {
    return this.game.room?.state ?? null;
  }

  /** The place of this window's player, and their row in the match. */
  get me() {
    return this.state?.players.find(({ who }) => who === this.client.seat) ?? null;
  }

  get ball(): Vector3 {
    return this.game.shownBall.position;
  }

  count(event: PastimeEvent): number {
    return this.heard.filter((each) => each === event).length;
  }

  distanceToBall(): number {
    const { x, z } = this.ball;
    return Math.hypot(x - this.runner.position.x, z - this.runner.position.z);
  }

  step(): void {
    if (this.paused) return;
    const { client, runner } = this;
    this.#time += DT;
    for (const { track } of client.friends) track.advance(DT);
    this.companions.step(DT, 0, client.friends, client.seat, null);
    if (this.game.carries === null) this.act(this);
    this.game.update(DT, runner);
    this.#steps += 1;
    if (this.#steps % REPORT_EVERY !== 0) return;
    const { x, y, z } = runner.position;
    const motion = { ...createMotion(), time: this.#time, x, y, z, facing: runner.facing };
    client.report(reportOf(motion));
  }
}

/** So many windows in one room, `lag` seconds away from it each; the first one is right beside it. */
export async function openField(count: number, lag: (index: number) => number = () => 0) {
  const { hall, clock } = createHall();
  const wires = createSlowWires(hall);
  const jitter = createRandom(5);
  const windows: FieldWindow[] = [];
  const knock = async (index: number): Promise<FieldWindow> => {
    const delay = (): number => (index === 0 ? 0 : lag(index) * (0.9 + 0.2 * jitter()));
    const client = new RoomClient(wires.openAt(delay));
    const inside =
      index === 0
        ? client.create('Tí')
        : client.join(windows[0]?.client.getSnapshot().code ?? '', `Bạn ${String(index)}`);
    for (let tries = 0; client.seat === null && tries < 400; tries += 1) {
      await Promise.resolve();
      wires.pass(0.01);
    }
    if (!(await inside)) throw new Error('Not let in');
    client.setAway(false);
    return new FieldWindow(client, 11 + index);
  };
  const enter = async (): Promise<FieldWindow> => {
    const window = await knock(windows.length);
    const index = windows.length;
    window.runner.position.set(-3 + index * 1.5, 0, index % 2 === 0 ? 4 : -4);
    windows.push(window);
    return window;
  };
  for (let index = 0; index < count; index += 1) await enter();
  let untilTick = 0;
  const step = (): void => {
    clock.now += DT;
    wires.pass(DT);
    // As the window that keeps the room does it: five times a second.
    untilTick -= DT;
    if (untilTick <= 0) {
      untilTick += 0.2;
      hall.tick(0.2);
    }
    for (const window of windows) window.step();
  };
  const run = (seconds: number, each: () => void = () => undefined): void => {
    for (let index = 0; index < Math.round(seconds / DT); index += 1) {
      step();
      each();
    }
  };
  const until = (what: string, condition: () => boolean, limit = 30): number => {
    for (let index = 0; index < limit / DT; index += 1) {
      if (condition()) return index * DT;
      step();
    }
    throw new Error(`Never happened: ${what}`);
  };
  /** Everybody joins, and the ball is in play. */
  const begin = (): void => {
    // They have to be in the room before they can ask it for a match.
    run(0.5);
    for (const { game, runner } of windows) game.interact(runner);
    until('kick-off', () => windows.every(({ state }) => state?.phase === 'play'), 40);
  };
  return { hall, wires, windows, enter, step, run, until, begin };
}
