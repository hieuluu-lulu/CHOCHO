import { MathUtils } from 'three';
import { ANIMAL_CONFIG } from '../../../data/animals';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { AnimalBody, wait, wrapAngle, yawTowards, type Visitor } from './AnimalBody';

const CONFIG = ANIMAL_CONFIG.egret;
/** Height of a buffalo's back at scale 1. */
const BACK = 1.5;
/** How much room it needs where it treads. */
const ROOM = 0.25;
/** It wades no deeper than this. */
const DEEPEST = -0.3;

/** Where an egret can stand: on the ground or, with `y`, on a bough at that height. */
export interface Perch extends Spot {
  readonly y?: number;
}

/** The way through the air: a curve from where it stood to where it comes down. */
interface Flight {
  readonly fromX: number;
  readonly fromY: number;
  readonly fromZ: number;
  /** The two points that pull the curve aside. */
  readonly outX: number;
  readonly outZ: number;
  readonly inX: number;
  readonly inZ: number;
  readonly to: Perch;
  readonly time: number;
  readonly height: number;
}

/**
 * Con cò: wades about its place in the paddy on slow steps, stands, and darts at a frog. When its
 * flock moves on it flies in a wide bow, first beating its wings, then gliding down.
 */
export class Egret {
  readonly body: AnimalBody;
  readonly #world: CollisionWorld;
  readonly #random: () => number;
  /** Height of the ground, where the world does not know it. */
  readonly #level: number | null;
  /** The buffalo it stands on, if any. */
  #mount: AnimalBody | null;
  /** Where it came down, and where it is wading to. */
  #home: Perch;
  #goal: Spot | null = null;
  #pause: number;
  #strike = 0;
  /** How far it is still to turn round on its bough. */
  #turning = 0;
  #clock: number;
  #flight: Flight | null = null;
  #progress = 0;

  constructor(
    home: Perch,
    mount: AnimalBody | null,
    world: CollisionWorld,
    random: () => number,
    level: number | null = null,
  ) {
    this.#home = home;
    this.#mount = mount;
    this.#world = world;
    this.#random = random;
    this.#level = level;
    const { x, z } = mount ?? home;
    const y = mount ? this.#standing(x, z) : this.#footing(home);
    this.body = new AnimalBody(x, y, z, random() * 7, 0.92 + random() * 0.16);
    this.#pause = wait(CONFIG.pause, random);
    this.#clock = random() * 20;
  }

  get flying(): boolean {
    return this.#flight !== null;
  }

  /** Where it stands, or is on its way to. */
  get home(): Perch {
    return this.#home;
  }

  get riding(): boolean {
    return this.#mount !== null;
  }

  /** Back in the morning, as if it had never been away. */
  comeBack(to: Perch, mount: AnimalBody | null): void {
    const { body } = this;
    this.#flight = null;
    this.#goal = null;
    this.#mount = mount;
    this.#home = to;
    [body.x, body.y, body.z] = [to.x, this.#footing(to), to.z];
    body.wings = body.bank = body.pace = 0;
    body.remember();
  }

  /**
   * Off to somewhere else, in a bow that swings `wide` meters to one side or, below 0, the other,
   * at so many meters over the ground, or a little less or more.
   */
  flyTo(to: Perch, wide: number, high: number = CONFIG.height): void {
    const { body } = this;
    const [dx, dz] = [to.x - body.x, to.z - body.z];
    const distance = Math.max(Math.hypot(dx, dz), 0.01);
    const [asideX, asideZ] = [(-dz / distance) * wide, (dx / distance) * wide];
    const flight = {
      fromX: body.x,
      fromY: body.y,
      fromZ: body.z,
      outX: body.x + dx * 0.2 + asideX,
      outZ: body.z + dz * 0.2 + asideZ,
      inX: body.x + dx * 0.8 + asideX,
      inZ: body.z + dz * 0.8 + asideZ,
      to,
      height: high * (0.75 + this.#random() * 0.5) + Math.abs(wide) * 0.12,
      time: 0,
    };
    const length = distance + Math.abs(wide) * 1.1;
    this.#flight = { ...flight, time: Math.max(length / CONFIG.flySpeed, 1.6) };
    this.#progress = 0;
    this.#mount = null;
    this.#goal = null;
    this.#home = to;
  }

  update(dt: number): void {
    const { body } = this;
    this.#clock += dt;
    if (this.#flight) {
      this.#fly(dt, this.#flight);
      return;
    }
    body.wings = MathUtils.damp(body.wings, 0, 5, dt);
    body.glide = 0;
    body.bank = MathUtils.damp(body.bank, 0, 6, dt);
    if (this.#mount) {
      const { x, y, z, yaw, scale } = this.#mount;
      [body.x, body.y, body.z, body.yaw] = [x, y + BACK * scale, z, yaw + 0.5];
      body.pace = 0;
      body.bow = 0;
      body.look = Math.sin(this.#clock * 0.5) * 0.5;
      return;
    }
    if (this.#goal) this.#wade(dt, this.#goal);
    else if (this.#home.y !== undefined) this.#perch(dt);
    else this.#stand(dt);
  }

  startledBy(visitor: Visitor): boolean {
    const { walk, ride } = CONFIG.startle;
    const near = visitor.riding ? ride : walk;
    return !this.#flight && this.body.distanceTo(visitor.x, visitor.z) < near;
  }

  /** Up in a tree it looks about, turns round on its bough, and sees to its feathers. */
  #perch(dt: number): void {
    const { body } = this;
    body.walk(0, CONFIG.wade.stride, dt);
    this.#strike = Math.max(this.#strike - dt / CONFIG.preen, 0);
    const preening = MathUtils.smoothstep(Math.sin(this.#strike * Math.PI), 0, 0.5);
    body.bow = preening * (0.5 + Math.sin(this.#clock * 9) * 0.05);
    body.look = MathUtils.lerp(Math.sin(this.#clock * 0.6) * 0.9, 1.5, preening);
    if (Math.abs(this.#turning) > 0.01) {
      const turn = MathUtils.clamp(this.#turning, -dt * 1.6, dt * 1.6);
      body.yaw += turn;
      this.#turning -= turn;
    }
    this.#pause -= dt;
    if (this.#pause > 0) return;
    this.#pause = wait(CONFIG.pause, this.#random) * 1.6;
    if (this.#random() < 0.45) this.#strike = 1;
    else this.#turning = (this.#random() - 0.5) * 2.4;
  }

  /** It looks about and waits; before it goes on it may dart at something in the water. */
  #stand(dt: number): void {
    const { body } = this;
    body.walk(0, CONFIG.wade.stride, dt);
    this.#strike = Math.max(this.#strike - dt / CONFIG.strike, 0);
    body.bow = Math.sin(this.#strike * Math.PI);
    body.look = Math.sin(this.#clock * 0.7) * 0.6;
    this.#pause -= dt;
    if (this.#pause > 0) return;
    this.#pause = wait(CONFIG.pause, this.#random);
    if (this.#random() < 0.35) {
      this.#strike = 1;
      return;
    }
    const { range } = CONFIG.wade;
    const angle = this.#random() * Math.PI * 2;
    const reach = range * Math.sqrt(this.#random());
    const x = this.#home.x + Math.cos(angle) * reach;
    const z = this.#home.z + Math.sin(angle) * reach;
    const y = this.#standing(x, z);
    if (y > DEEPEST && this.#world.isCircleFree(x, z, ROOM, y + 0.1, y + 0.8))
      this.#goal = { x, z };
  }

  #wade(dt: number, goal: Spot): void {
    const { body } = this;
    const { speed, stride, turnRate } = CONFIG.wade;
    const [dx, dz] = [goal.x - body.x, goal.z - body.z];
    const away = Math.hypot(dx, dz);
    if (away < 0.08) {
      this.#goal = null;
      return;
    }
    const left = body.turn(yawTowards(dx, dz), turnRate * dt);
    // It lifts a foot, waits, and puts it down: the steps come in little surges.
    const surge = 0.55 + 0.45 * Math.sin(body.stride * 2);
    const step = left > 0.6 ? 0 : Math.min(speed * surge * dt, away);
    body.x += (dx / away) * step;
    body.z += (dz / away) * step;
    body.y = this.#standing(body.x, body.z);
    body.walk(step, stride, dt);
    body.bow = MathUtils.damp(body.bow, 0.16, 5, dt);
    body.look = 0;
  }

  #fly(dt: number, flight: Flight): void {
    const { body } = this;
    this.#progress = Math.min(this.#progress + dt / flight.time, 1);
    const t = this.#progress;
    const s = MathUtils.smoothstep(t, 0, 1) * 0.6 + t * 0.4;
    const r = 1 - s;
    const [a, b, c, d] = [r * r * r, 3 * r * r * s, 3 * r * s * s, s * s * s];
    const x = a * flight.fromX + b * flight.outX + c * flight.inX + d * flight.to.x;
    const z = a * flight.fromZ + b * flight.outZ + c * flight.inZ + d * flight.to.z;
    const [dx, dz] = [x - body.x, z - body.z];
    [body.x, body.z] = [x, z];
    // Up quickly, and down in a long glide.
    const ground = MathUtils.lerp(flight.fromY, this.#footing(flight.to), s);
    const rise = Math.sin(Math.PI * Math.sqrt(t)) * flight.height;
    body.y = Math.max(ground, this.#standing(x, z)) + rise;
    if (Math.hypot(dx, dz) > 1e-4) {
      const before = body.yaw;
      body.turn(yawTowards(dx, dz), 5 * dt);
      const lean = MathUtils.clamp(wrapAngle(body.yaw - before) / dt, -1.6, 1.6) * 0.32;
      body.bank = MathUtils.damp(body.bank, lean, 5, dt);
    }
    body.wings = MathUtils.damp(body.wings, t < 0.95 ? 1 : 0.5, 9, dt);
    // Before it lands it brakes with its wings.
    const gliding = t > 0.5 && t < 0.9 ? 1 : 0;
    body.glide = MathUtils.damp(body.glide, gliding, 5, dt);
    body.pace = Math.min(t * 6, (1 - t) * 6, 1);
    body.bow = 0;
    body.look = 0;
    if (t < 1) return;
    this.#flight = null;
    this.#pause = wait(CONFIG.pause, this.#random);
    [body.x, body.z] = [flight.to.x, flight.to.z];
    body.y = this.#footing(flight.to);
    body.bank = 0;
    this.#strike = 0;
  }

  #footing({ x, y, z }: Perch): number {
    return y ?? this.#standing(x, z);
  }

  /** It wades: in a paddy its feet are under water. */
  #standing(x: number, z: number): number {
    return this.#level ?? this.#world.terrainHeight(x, z);
  }
}
