import { MathUtils } from 'three';
import type { PigDoing } from '../../../data/livestock';
import type { Spot } from '../../navigation/Spot';
import { wrapAngle, yawTowards, type OnCall } from '../Fauna/AnimalBody';
import type { StockBody } from './StockBody';

/** What goes on in it, as far as it shows. */
export interface PigMoment {
  /** How worn out it is, from 0 to 1, and whether it has sat down over it. */
  readonly tired: number;
  readonly sits: boolean;
  /** On the rope: whether it has its snout in the ground, and how hard it is pulled. */
  readonly roots: boolean;
  readonly pulled: number;
  /** How hard it has just run into something; and how fast it slides sideways, to its left. */
  readonly bump: number;
  readonly slide: number;
  /** What it looks at while it stands. */
  readonly watch: Spot | null;
}

/** It gallops from this speed on; and the ground that it covers with a stride, at a walk and then. */
const GALLOPS = { from: 1.5, to: 2.8 } as const;
const STRIDE = { walk: 0.55, gallop: 1.15 } as const;
/** So many seconds between one squeal and the next, and between grunts. */
const CALLS = { held: 1.5, bolts: 2.6, calm: 5.5 } as const;

/** How a pig that is out holds itself, by what it does and how fast it goes. */
export class PigPose {
  readonly #random: () => number;
  readonly #call: OnCall;
  #clock = 0;
  #speed = 0;
  #untilCall = 1;
  #turning = 0;

  constructor(random: () => number, call: OnCall) {
    [this.#random, this.#call] = [random, call];
  }

  step(dt: number, body: StockBody, doing: PigDoing, moment: PigMoment): void {
    this.#clock += dt;
    const { held, rolls } = { held: doing === 'held', rolls: doing === 'wallows' };
    const moved = Math.hypot(body.x - body.previousX, body.z - body.previousZ);
    this.#speed = MathUtils.damp(this.#speed, held ? 0 : moved / dt, 12, dt);
    const turned = wrapAngle(body.yaw - body.previousYaw) / dt;
    this.#turning = MathUtils.damp(this.#turning, held ? 0 : turned, 8, dt);
    const to = (from: number, goal: number, rate: number): number =>
      MathUtils.damp(from, goal, rate, dt);

    const gallops = MathUtils.smoothstep(this.#speed, GALLOPS.from, GALLOPS.to);
    body.gallop = held ? to(body.gallop, 0, 10) : gallops;
    body.walk(held ? 0 : moved, MathUtils.lerp(STRIDE.walk, STRIDE.gallop, gallops), dt);
    // Up in front and up behind in turn; into a corner it leans, and slides out of it.
    body.pitch = to(body.pitch, Math.sin(body.stride) * 0.15 * gallops, 26);
    const leans = MathUtils.clamp(
      this.#turning * 0.05 * gallops - moment.slide * 0.07,
      -0.35,
      0.35,
    );
    body.bank = to(body.bank, leans, 10);
    body.kick = to(body.kick, held ? 1 : doing === 'slips' ? 0.35 : 0, 9);
    body.shake = to(body.shake, moment.bump > 0.3 ? 0.7 : 0, 14);
    body.sit = to(body.sit, moment.sits ? 1 : 0, 6);
    body.rear = to(body.rear, 0, 8);
    body.foam = to(body.foam, 0, 6);

    const roots = doing === 'roots' || moment.roots;
    // Pulled along by the rope it digs in its heels before it gives in.
    const stubborn = moment.pulled * (doing === 'led' ? 1 : 0);
    const puffs = moment.sits || moment.tired > 0.75 ? Math.sin(this.#clock * 9) * 0.09 : 0;
    const rootle = 0.88 + Math.sin(this.#clock * 9) * 0.07;
    body.bow = to(body.bow, roots ? rootle : held ? -0.1 : moment.sits ? 0.14 + puffs : puffs, 9);
    if (stubborn > 0) body.bow = to(body.bow, -0.15, 6 * stubborn);
    body.look = to(body.look, this.#glance(body, doing, moment), 6);
    body.wag = to(body.wag, roots || rolls || doing === 'led' ? 0.8 : gallops * 0.5, 8);

    // In the mud it lies down, goes over onto one side, and then onto the other.
    body.lie = to(body.lie, rolls ? 1 : 0, 6);
    const side = Math.sin(this.#clock * 0.9) > 0 ? 1 : -1;
    body.flop = to(body.flop, rolls ? side * 0.9 : 0, 3.2);
    body.shut = (rolls && this.#clock % 5 < 3) || (moment.sits && this.#clock % 1.6 < 0.5);
    this.#speak(dt, body, doing, roots);
  }

  #glance(body: StockBody, doing: PigDoing, { watch }: PigMoment): number {
    const calm = doing === 'stands' || doing === 'walks';
    if (doing === 'bolts' || doing === 'led' || doing === 'held')
      return Math.sin(this.#clock * 3) * 0.16;
    if (!calm || !watch) return Math.sin(this.#clock * 1.2) * 0.35;
    const aside = wrapAngle(yawTowards(watch.x - body.x, watch.z - body.z) - body.yaw);
    return MathUtils.clamp(aside, -0.85, 0.85);
  }

  #speak(dt: number, body: StockBody, doing: PigDoing, roots: boolean): void {
    this.#untilCall -= dt;
    if (this.#untilCall > 0) return;
    const random = this.#random;
    const loud = doing === 'held' || (doing === 'bolts' && random() < 0.4);
    const every = doing === 'held' ? CALLS.held : doing === 'bolts' ? CALLS.bolts : CALLS.calm;
    this.#untilCall = every * (0.6 + random() * 0.8);
    this.#call(loud && !roots ? 'squeal' : 'grunt', body);
  }
}
