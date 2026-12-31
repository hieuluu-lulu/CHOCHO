import { Vector3 } from 'three';
import type { YardDeed } from '../Player/StockGestures';
import type { Hands } from '../Figure/Hands';
import { CAUGHT, POURED, SCOOP, SCOOPS, STREWN } from '../Figure/stockPoses';
import { SPRAWL, WASHING } from '../Figure/pigPoses';
import type { StockBody } from '../Livestock/StockBody';
import type { Scatter, StuffId, Throw } from './Scatter';

/** One thing that somebody does, at this moment. */
export interface DeedSeen {
  readonly deed: YardDeed;
  /** How far it is now, and how far it was a step ago. */
  readonly at: number;
  readonly before: number;
  /** Where their hands are, and which way they face. */
  readonly hands: Hands;
  readonly yaw: number;
  readonly floor: number;
}

/**
 * What flies about while somebody looks after animals: grain in a wide arc, bran that slides out of a
 * bucket, lather and water, straw, and mud. It is thrown from where their hands are.
 */
export class DeedEffects {
  readonly #scatter: Scatter;
  readonly #throw: Throw = {
    ...{ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 },
    ...{ apart: 0, spread: 0, floor: 0 },
  };
  readonly #left = new Vector3();
  readonly #right = new Vector3();
  /** Parts of a piece that have not been thrown yet: so many in a second are few in a step. */
  #owed = 0;

  constructor(scatter: Scatter) {
    this.#scatter = scatter;
  }

  step(dt: number, seen: DeedSeen): void {
    const { deed, at, before, hands } = seen;
    hands.at(-1, this.#left);
    hands.at(1, this.#right);
    const between = (from: number, to: number): boolean => at > from && at < to;
    const passes = (moment: number): boolean => before < moment && at >= moment;
    switch (deed) {
      case 'strew':
        if (between(STREWN[0], STREWN[1])) this.#strew(dt, seen);
        break;
      case 'ladle':
        for (let turn = 0; turn < SCOOPS; turn += 1)
          if (passes(SCOOP.from + SCOOP.lasts * (turn + SCOOP.slides)))
            this.#drop('bran', 12, this.#right, seen, { ahead: 0.28, up: -0.02, sinks: 0.17 });
        break;
      case 'pour':
        if (between(POURED[0], POURED[1])) {
          this.#middle();
          this.#stream('bran', 95, dt, this.#left, seen, { ahead: 0.2, up: -0.02, out: 0.35 });
        }
        break;
      case 'gather':
        // Bits of straw come out with the hand.
        if (between(0.22, 0.42))
          this.#stream('straw', 22, dt, this.#right, seen, { ahead: 0, up: 0, out: -0.7 });
        if (passes(0.3)) this.#drop('down', 4, this.#right, seen, { ahead: 0, up: 0.05 });
        break;
      case 'brood':
        if (between(0.3, 0.5))
          this.#stream('straw', 10, dt, this.#right, seen, { ahead: 0, up: 0, out: -0.4 });
        break;
      case 'wash':
        this.#wash(dt, seen);
        break;
      case 'cage':
        // She has something to say about it, and a few feathers to spare.
        if (between(CAUGHT.shut, CAUGHT.inside)) {
          this.#middle();
          this.#stream('down', 26, dt, this.#left, seen, { ahead: 0, up: 0.05, out: 0 });
        }
        break;
      case 'lunge':
        if (passes(0.96)) this.splash(seen.hands.object.position, seen.yaw, seen.floor, 0.55);
        break;
      case 'sprawl':
        if (passes(0.06)) this.splash(seen.hands.object.position, seen.yaw, seen.floor, 0.4);
        // And off the face with it.
        if (between(SPRAWL.wipes, 0.92))
          this.#stream('mud', 24, dt, this.#right, seen, { ahead: 0, up: 0, out: 0.8 });
        break;
      case 'push':
        if (between(0.36, 0.72))
          this.#stream('straw', 26, dt, this.#right, seen, { ahead: 0.25, up: -0.2, out: 0.5 });
        break;
      case 'uncage':
        if (between(0.36, 0.7)) {
          this.#middle();
          this.#stream('straw', 14, dt, this.#left, seen, { ahead: 0.05, up: -0.05, out: 0.5 });
        }
        break;
      case 'scratch':
      case 'tie':
      case 'hold':
        break;
    }
  }

  /** Somebody comes down flat in the mud, stretched out to the front. */
  splash({ x, z }: Readonly<Vector3>, yaw: number, floor: number, ahead: number): void {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const from = this.#throw;
    [from.apart, from.spread, from.floor] = [0.12, 0.9, floor];
    for (let corner = 0; corner < 4; corner += 1) {
      const side = corner % 2 === 0 ? -1 : 1;
      const on = corner < 2 ? 0.2 : 1;
      from.x = x - sin * ahead * on + cos * side * 0.2;
      from.y = floor + 0.06;
      from.z = z - cos * ahead * on - sin * side * 0.2;
      from.vx = cos * side * 1.3 - sin * on * 1.2;
      from.vy = 2.1;
      from.vz = -sin * side * 1.3 - cos * on * 1.2;
      this.#scatter.fling('mud', 9, from);
    }
  }

  /** A pig shakes itself there: water and lather fly to all sides, and some of it into one's face. */
  shake(x: number, y: number, z: number, floor: number): void {
    const from = this.#throw;
    [from.x, from.y, from.z] = [x, y, z];
    [from.vx, from.vy, from.vz] = [0, 1.6, 0];
    [from.apart, from.spread, from.floor] = [0.2, 3.1, floor];
    this.#scatter.fling('water', 12, from);
    this.#scatter.fling('lather', 4, from);
  }

  /** A hen that lies in the dust and shakes herself has it all about her, and over her back. */
  bathe({ x, y, z, lie, shake, shape }: Readonly<StockBody>, dt: number): void {
    if (lie < 0.7 || shake < 0.3 || shape === 'pig' || shape === 'shoat') return;
    const from = this.#throw;
    [from.x, from.y, from.z] = [x, y + 0.05, z];
    [from.vx, from.vy, from.vz] = [0, 1.5, 0];
    [from.apart, from.spread, from.floor] = [0.13, 1.1, y];
    this.#some('dust', 42, dt);
  }

  /** Out of the open hand, in the direction in which it goes just now. */
  #strew(dt: number, { at, yaw, floor }: DeedSeen): void {
    const share = (at - STREWN[0]) / (STREWN[1] - STREWN[0]);
    // The arm goes from the left over the front to the right.
    const turn = yaw + 0.95 - share * 1.7;
    this.#toward(this.#right, turn, 2.7, 1.15, 0.05, 0.75, floor);
    this.#some('grain', 270, dt);
  }

  #wash(dt: number, seen: DeedSeen): void {
    const { at, yaw, floor } = seen;
    const { pours, scrubs, shakes } = WASHING;
    if (at > pours && at < pours + 0.1)
      this.#stream('water', 110, dt, this.#right, seen, { ahead: 0.3, up: 0.02, out: 0.15 });
    if (at > scrubs + 0.03 && at < shakes - 0.04) {
      this.#toward(this.#right, yaw, 0.1, 0.9, 0.08, 0.75, floor);
      this.#some('lather', 46, dt);
    }
    if (at > shakes && at < 0.94) {
      const { x, z } = seen.hands.object.position;
      this.#owed += dt * 24;
      for (; this.#owed >= 1; this.#owed -= 1)
        this.shake(x - Math.sin(yaw) * 0.75, floor + 0.42, z - Math.cos(yaw) * 0.75, floor);
    }
  }

  /** The middle between both hands, instead of the left one. */
  #middle(): void {
    this.#left.add(this.#right).multiplyScalar(0.5);
  }

  /** A few at once, that fall from `ahead` of a hand and are gone `sinks` lower than that. */
  #drop(
    what: StuffId,
    count: number,
    hand: Readonly<Vector3>,
    { yaw, floor }: DeedSeen,
    way: { readonly ahead: number; readonly up: number; readonly sinks?: number },
  ): void {
    this.#toward(hand, yaw, 0, 0.1, 0.035, 0.22, floor);
    this.#from(yaw, way.ahead, way.up);
    if (way.sinks !== undefined) this.#throw.floor = floor + way.sinks;
    this.#scatter.fling(what, count, this.#throw);
  }

  /** So many of them in a second, `out` to the front as they go. */
  #stream(
    what: StuffId,
    rate: number,
    dt: number,
    hand: Readonly<Vector3>,
    { yaw, floor }: DeedSeen,
    way: { readonly ahead: number; readonly up: number; readonly out: number },
  ): void {
    this.#toward(hand, yaw, way.out, 0.15, 0.07, 0.34, floor);
    this.#from(yaw, way.ahead, way.up);
    this.#some(what, rate, dt);
  }

  #from(yaw: number, ahead: number, up: number): void {
    const from = this.#throw;
    from.x -= Math.sin(yaw) * ahead;
    from.z -= Math.cos(yaw) * ahead;
    from.y += up;
  }

  #toward(
    { x, y, z }: Readonly<Vector3>,
    yaw: number,
    speed: number,
    rises: number,
    apart: number,
    spread: number,
    floor: number,
  ): void {
    const from = this.#throw;
    [from.x, from.y, from.z] = [x, y, z];
    [from.vx, from.vy, from.vz] = [-Math.sin(yaw) * speed, rises, -Math.cos(yaw) * speed];
    [from.apart, from.spread, from.floor] = [apart, spread, floor];
  }

  #some(what: StuffId, rate: number, dt: number): void {
    this.#owed += rate * dt;
    const count = Math.floor(this.#owed);
    this.#owed -= count;
    this.#scatter.fling(what, count, this.#throw);
  }
}
