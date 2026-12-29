import { MathUtils } from 'three';
import type { GrazerKind } from '../../../data/animals';
import { HERD_CONFIG as CONFIG, type HerdEnd } from '../../../data/herd';
import type { Spot } from '../../navigation/Spot';
import { wrapAngle, yawTowards, type AnimalBody } from './AnimalBody';

/** Whoever waved the cloth, as the animal sees them. */
export interface Foe extends Spot {
  /** Out of its reach: up high, in the water, or taken along by something. */
  readonly out: boolean;
}

/** Where it may run: within its pasture, and not into anything. */
export interface Pasture {
  readonly holds: (x: number, z: number) => boolean;
  /** Whether there is room for it, as the ground lies there. */
  readonly isFree: (x: number, z: number) => boolean;
  readonly landAt: (x: number, z: number) => number;
}

export type ChargePhase = 'warns' | 'runs' | 'snorts' | 'over';

/** How the head is held: low while it scrapes, horns ahead at a gallop, and up again after. */
const HEAD = { warns: 0.85, runs: 0.68, snorts: 0.22 } as const;
/** A foreleg goes forward, and scrapes back over the ground. */
const PAW = { ahead: 0.55, back: -0.6 } as const;
/** At a gallop it leaves the ground a little, and rocks. */
const GALLOP = { up: 0.09, rock: 0.07 } as const;
/** So long it gets no farther before it gives up. */
const STUCK = 0.7;
/** On a slant it looks for a way past what stands before it: so far aside, in radians. */
const ASIDES = [0.6, -0.6] as const;

/**
 * A buffalo or a cow that has had a red cloth waved at it. It turns round, scrapes the ground, and
 * comes at a gallop: slower than whoever runs, and bad at corners. It stays within its pasture and
 * runs into nothing. One nudge at most, and then it stands, snorts, and thinks no more of it.
 * Simulation only.
 */
export class Charge {
  readonly #body: AnimalBody;
  readonly #pasture: Pasture;
  readonly #foe: Foe;
  readonly #pace: number;
  #phase: ChargePhase = 'warns';
  #clock = 0;
  #speed = 0;
  #stuck = 0;
  #end: HerdEnd | null = null;

  constructor(body: AnimalBody, kind: GrazerKind, pasture: Pasture, foe: Foe) {
    [this.#body, this.#pasture, this.#foe] = [body, pasture, foe];
    this.#pace = CONFIG.pace[kind];
  }

  get phase(): ChargePhase {
    return this.#phase;
  }

  /** Seconds since the phase began. */
  get clock(): number {
    return this.#clock;
  }

  /** How it ended, once it has. */
  get end(): HerdEnd | null {
    return this.#end;
  }

  /** Nobody is there any more to be after. */
  drop(): void {
    if (this.#phase === 'warns' || this.#phase === 'runs') this.#stop('safe');
  }

  /** One step. Returns how far it got. */
  step(dt: number): number {
    const body = this.#body;
    this.#clock += dt;
    let moved = 0;
    if (this.#phase === 'warns') this.#warn(dt);
    else if (this.#phase === 'runs') moved = this.#run(dt);
    else if (this.#phase === 'snorts' && this.#clock >= CONFIG.snorts) this.#enter('over');
    const head = this.#phase === 'over' ? HEAD.snorts : HEAD[this.#phase];
    body.bow = MathUtils.damp(body.bow, head, 7, dt);
    body.look = MathUtils.damp(body.look, 0, 8, dt);
    if (this.#phase !== 'warns') body.paw = MathUtils.damp(body.paw, 0, 12, dt);
    if (this.#phase !== 'runs') body.pitch = MathUtils.damp(body.pitch, 0, 10, dt);
    return moved;
  }

  #enter(phase: ChargePhase): void {
    this.#phase = phase;
    this.#clock = 0;
  }

  #stop(end: HerdEnd): void {
    this.#end = end;
    this.#speed = 0;
    this.#body.y = this.#pasture.landAt(this.#body.x, this.#body.z);
    this.#enter('snorts');
  }

  get #towards(): number {
    return yawTowards(this.#foe.x - this.#body.x, this.#foe.z - this.#body.z);
  }

  #warn(dt: number): void {
    const body = this.#body;
    body.turn(this.#towards, CONFIG.faces * dt);
    const stroke = (this.#clock / CONFIG.scrape) % 1;
    // Slowly forward, and quickly back.
    const back = MathUtils.smoothstep(stroke, 0.55, 0.9);
    const ahead = MathUtils.smoothstep(stroke, 0, 0.45);
    body.paw = PAW.ahead * ahead * (1 - back) + PAW.back * back * (1 - stroke) * 4;
    if (this.#clock >= CONFIG.warns) this.#enter('runs');
  }

  #run(dt: number): number {
    const { gathers, turn, lasts, lost, nudge } = CONFIG;
    const [body, foe, pasture] = [this.#body, this.#foe, this.#pasture];
    const away = body.distanceTo(foe.x, foe.z);
    if (foe.out) {
      this.#stop('safe');
      return 0;
    }
    if (away > lost || this.#clock >= lasts) {
      this.#stop(away > lost ? 'outrun' : 'tired');
      return 0;
    }
    const aim = wrapAngle(this.#towards - body.yaw);
    if (away < nudge.near * body.scale && Math.abs(aim) < nudge.ahead) {
      this.#stop('tossed');
      return 0;
    }
    this.#speed = Math.min(this.#speed + gathers * dt, this.#pace);
    body.yaw += MathUtils.clamp(aim, -turn * dt, turn * dt);
    // Sharp corners are taken more slowly.
    const step = this.#speed * MathUtils.lerp(1, 0.55, Math.min(Math.abs(aim) / 1.6, 1)) * dt;
    const yaw = this.#wayFor(step);
    if (yaw === null) {
      this.#stuck += dt;
      this.#speed = 0;
      if (this.#stuck >= STUCK) this.#stop(pasture.holds(foe.x, foe.z) ? 'tired' : 'safe');
      return 0;
    }
    this.#stuck = 0;
    body.x -= Math.sin(yaw) * step;
    body.z -= Math.cos(yaw) * step;
    const lift = Math.sin(body.stride);
    body.y = pasture.landAt(body.x, body.z) + Math.abs(lift) * GALLOP.up;
    body.pitch = lift * GALLOP.rock;
    return step;
  }

  /** The way it can go from here: straight on, or else past what is there; null for none. */
  #wayFor(step: number): number | null {
    const { yaw } = this.#body;
    if (this.#canGo(yaw, step)) return yaw;
    for (const aside of ASIDES) if (this.#canGo(yaw + aside, step)) return yaw + aside;
    return null;
  }

  #canGo(yaw: number, step: number): boolean {
    const { x, z } = this.#body;
    const [toX, toZ] = [x - Math.sin(yaw) * step, z - Math.cos(yaw) * step];
    return this.#pasture.holds(toX, toZ) && this.#pasture.isFree(toX, toZ);
  }
}
