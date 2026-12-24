import { MathUtils } from 'three';
import { FISH_CONFIG as CONFIG, type FishWater } from '../../../data/fish';
import type { Bounds } from '../../physics/CollisionWorld';
import { wrapAngle, yawTowards } from './AnimalBody';

/** A spot that a fish makes for, or keeps away from. */
interface Mark {
  readonly x: number;
  readonly z: number;
}

/**
 * One fish near the surface: it wanders about its water, turns before the shore, darts off when
 * somebody steps up to the edge, noses at a float, and now and then jumps.
 */
export class Fish {
  x: number;
  z: number;
  /** Height above the surface: 0 but in a jump. */
  lift = 0;
  yaw: number;
  previousX: number;
  previousZ: number;
  previousLift = 0;
  previousYaw: number;
  /** Nose up for positive, as it leaves the water, and down again as it comes back. */
  pitch = 0;
  speed: number;
  readonly size: number;
  readonly coat: number;
  readonly #cruise: number;
  readonly #water: FishWater;
  readonly #random: () => number;
  #turn = 0;
  #untilTurn = 0;
  #darting = 0;
  #jump = 0;

  constructor(water: FishWater, random: () => number, coats: number) {
    this.#water = water;
    this.#random = random;
    this.size = CONFIG.size.least + random() * CONFIG.size.spread;
    this.coat = Math.floor(random() * coats);
    this.#cruise = CONFIG.speed.least + random() * CONFIG.speed.spread;
    this.speed = this.#cruise;
    this.yaw = random() * Math.PI * 2;
    const { minX, maxX, minZ, maxZ } = water.bounds;
    [this.x, this.z] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const x = MathUtils.lerp(minX, maxX, random());
      const z = MathUtils.lerp(minZ, maxZ, random());
      if (this.#room(x, z) < CONFIG.shore) continue;
      [this.x, this.z] = [x, z];
      break;
    }
    [this.previousX, this.previousZ, this.previousYaw] = [this.x, this.z, this.yaw];
  }

  get jumping(): boolean {
    return this.#jump > 0;
  }

  remember(): void {
    this.previousX = this.x;
    this.previousZ = this.z;
    this.previousLift = this.lift;
    this.previousYaw = this.yaw;
  }

  /** Whether it has room ahead for a jump. */
  get canJump(): boolean {
    const reach = CONFIG.jump.room;
    const [x, z] = [this.x - Math.sin(this.yaw) * reach, this.z - Math.cos(this.yaw) * reach];
    return !this.jumping && this.#room(x, z) > 0.4 && this.#room(this.x, this.z) > 0.4;
  }

  jump(): void {
    this.#jump = CONFIG.jump.time;
  }

  awayFrom({ x, z }: Mark): number {
    return Math.hypot(this.x - x, this.z - z);
  }

  /** One step. `bait` is what it noses at, if that is for it. Returns whether it fell back in. */
  update(dt: number, visitor: Mark, bait: Mark | null): boolean {
    if (this.#jump > 0) return this.#fly(dt);
    const { shy, turnRate } = CONFIG;
    this.#darting = Math.max(this.#darting - dt, 0);
    let to: number | null = null;
    let pace = this.#cruise;
    if (bait) {
      const away = this.awayFrom(bait);
      to = yawTowards(bait.x - this.x, bait.z - this.z);
      pace = away < CONFIG.bait.close ? 0.02 : Math.min(CONFIG.bait.speed, away * 1.4);
    } else if (this.awayFrom(visitor) < shy.distance) {
      this.#darting = shy.time;
      to = yawTowards(this.x - visitor.x, this.z - visitor.z);
    }
    if (this.#darting > 0) pace = shy.speed;
    // Before the shore it turns back towards the middle, whatever it had in mind.
    const ahead = 0.7;
    const [aheadX, aheadZ] = [
      this.x - Math.sin(this.yaw) * ahead,
      this.z - Math.cos(this.yaw) * ahead,
    ];
    if (!bait && this.#room(aheadX, aheadZ) < CONFIG.shore) {
      const { x, z } = this.#inwards();
      to = yawTowards(x - this.x, z - this.z);
    }
    if (to === null) {
      this.#untilTurn -= dt;
      if (this.#untilTurn <= 0) {
        this.#untilTurn = 0.8 + this.#random() * 2.4;
        this.#turn = (this.#random() - 0.5) * CONFIG.wander;
      }
      this.yaw += this.#turn * dt;
    } else {
      const most = turnRate * (this.#darting > 0 ? 4 : 1.6) * dt;
      this.yaw += MathUtils.clamp(wrapAngle(to - this.yaw), -most, most);
    }
    this.speed = MathUtils.damp(this.speed, pace, 5, dt);
    this.#move(this.speed * dt);
    return false;
  }

  /** Up and over, along the way it swam. */
  #fly(dt: number): boolean {
    const { time, height, length } = CONFIG.jump;
    this.#jump = Math.max(this.#jump - dt, 0);
    const t = 1 - this.#jump / time;
    this.lift = Math.sin(t * Math.PI) * height * this.size;
    this.pitch = Math.cos(t * Math.PI) * 1.05;
    this.#move((length / time) * dt);
    if (this.#jump > 0) return false;
    this.lift = 0;
    this.pitch = 0;
    this.speed = 1.1;
    return true;
  }

  /** Swims on, unless that would take it out of its water. */
  #move(step: number): void {
    const [x, z] = [this.x - Math.sin(this.yaw) * step, this.z - Math.cos(this.yaw) * step];
    if (this.#room(x, z) < 0.12 && this.#room(x, z) < this.#room(this.x, this.z)) return;
    [this.x, this.z] = [x, z];
  }

  /** The nearest way back to where there is room. */
  #inwards(): Mark {
    const { minX, maxX, minZ, maxZ } = this.#water.bounds;
    const shut = this.#water.closed?.find(
      (closed) => outside(closed, this.x, this.z) < CONFIG.shore + 0.7,
    );
    const middle = { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
    if (!shut) return middle;
    // Straight away from what is shut, and a little towards the middle.
    const [x, z] = [(shut.minX + shut.maxX) / 2, (shut.minZ + shut.maxZ) / 2];
    return {
      x: this.x + (this.x - x) * 2 + (middle.x - this.x) * 0.4,
      z: this.z + (this.z - z) * 2 + (middle.z - this.z) * 0.4,
    };
  }

  /** How far a spot is from the shore and from whatever else is shut; negative beyond it. */
  #room(x: number, z: number): number {
    const { minX, maxX, minZ, maxZ } = this.#water.bounds;
    let room = Math.min(x - minX, maxX - x, z - minZ, maxZ - z);
    for (const closed of this.#water.closed ?? []) room = Math.min(room, outside(closed, x, z));
    return room;
  }
}

/** How far outside of a rectangle a spot lies; negative inside. */
function outside({ minX, maxX, minZ, maxZ }: Bounds, x: number, z: number): number {
  return Math.max(minX - x, x - maxX, minZ - z, z - maxZ);
}
