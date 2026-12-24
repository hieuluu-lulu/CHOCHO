import { MathUtils } from 'three';
import { FOLK_CONFIG as CONFIG, type FolkPlacement, type FolkTask } from '../../../data/folk';
import type { CylinderSolid } from '../../physics/Solid';
import { wrapAngle, yawTowards, type Visitor } from '../Fauna/AnimalBody';
import { SideStep } from './SideStep';

/** A solid that goes where its owner goes. */
type MovingCylinder = { -readonly [Key in keyof CylinderSolid]: CylinderSolid[Key] };

/** Farmers shuffle along their row while they work: so far to either side, and so slowly. */
const SHUFFLE = { reach: 0.55, rate: 0.16 } as const;
/** Whoever stands about like this has their hands and feet free to get out of the way. */
const NIMBLE: readonly FolkTask[] = ['stroll', 'carry', 'play', 'chat', 'sweep', 'serve'];

/**
 * Somebody of the crowd: at work at a spot, or on the way along a route. They stop for the player
 * instead of walking into them, look up when somebody comes near, and wave now and then. When a
 * bicycle rings they step aside, watch it go by, and go back to what they were doing.
 */
export class Folk {
  readonly placement: FolkPlacement;
  readonly solid: MovingCylinder;
  x: number;
  y: number;
  z: number;
  yaw: number;
  previousX: number;
  previousY: number;
  previousZ: number;
  previousYaw: number;
  /** How far through a stride the legs are, and how much they swing. */
  stride = 0;
  pace = 0;
  /** Runs on for as long as somebody can see them; the poses are made from it. */
  clock: number;
  /** Turns their head to the player, in radians, and how much of a wave there is, 0 to 1. */
  headYaw = 0;
  wave = 0;
  /** The monk has knocked on the wooden fish in this step. */
  knocked = false;
  /** How far they have got out of somebody's way, and how much they walk instead of working. */
  readonly aside = new SideStep();
  astir = 0;
  /** Where they would be if they had not stepped aside. */
  #spotX = 0;
  #spotZ = 0;
  /** For how much longer they listen up. */
  #alert = 0;
  readonly #speed: number;
  readonly #random: () => number;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #route: readonly (readonly [number, number])[];
  #next = 0;
  #step = 1;
  #halt = 0;
  #blocked = 0;
  #waving = 0;
  #sinceWave: number;

  constructor(
    placement: FolkPlacement,
    random: () => number,
    heightAt: (x: number, z: number) => number,
  ) {
    this.placement = placement;
    this.#random = random;
    this.#heightAt = heightAt;
    this.#route = placement.route ?? [];
    this.x = placement.x;
    this.z = placement.z;
    this.y = heightAt(this.x, this.z);
    this.yaw = placement.yaw;
    [this.previousX, this.previousY, this.previousZ] = [this.x, this.y, this.z];
    this.previousYaw = this.yaw;
    this.clock = random() * 30;
    this.#sinceWave = random() * CONFIG.greet.pause;
    const { least, spread, child, carry } = CONFIG.walk;
    this.#speed =
      placement.task === 'play'
        ? child
        : placement.task === 'carry'
          ? carry
          : least + random() * spread;
    const { radius, height } = CONFIG;
    this.solid = {
      kind: 'cylinder',
      x: this.x,
      z: this.z,
      radius,
      minY: this.y - 0.3,
      maxY: this.y + height,
      // In the way of feet, not of eyes: neither a dog nor the camera is stopped by a crowd.
      unseen: true,
    };
  }

  /** Whether they are on their way somewhere. */
  get walking(): boolean {
    return this.#route.length > 0;
  }

  update(dt: number, visitor: Visitor): void {
    this.previousX = this.x;
    this.previousY = this.y;
    this.previousZ = this.z;
    this.previousYaw = this.yaw;
    const beat = Math.floor(this.clock * CONFIG.knock);
    this.clock += dt;
    this.knocked =
      this.placement.task === 'chant' && Math.floor(this.clock * CONFIG.knock) !== beat;
    if (this.aside.active) this.#makeRoom(dt, visitor);
    else if (this.walking) this.#walk(dt, visitor);
    else this.#work(dt);
    this.astir = MathUtils.damp(this.astir, this.aside.active ? 1 : 0, 12, dt);
    this.y = this.#heightAt(this.x, this.z);
    const { solid } = this;
    [solid.x, solid.z] = [this.x, this.z];
    [solid.minY, solid.maxY] = [this.y - 0.3, this.y + CONFIG.height];
    this.#notice(dt, visitor);
  }

  /** Somebody has greeted them: whoever is near enough waves back. */
  hail(x: number, z: number): void {
    if (Math.hypot(x - this.x, z - this.z) < CONFIG.greet.hail) this.#greet();
  }

  /** Whether they can get out of the way: nobody runs from their stall, their stool or a prayer. */
  get nimble(): boolean {
    return this.walking || NIMBLE.includes(this.placement.task);
  }

  /** Where they stand, or will in a moment if they are stepping aside. */
  get goalX(): number {
    return this.aside.asked ? this.#spotX + this.aside.toX : this.x;
  }

  get goalZ(): number {
    return this.aside.asked ? this.#spotZ + this.aside.toZ : this.z;
  }

  groundAt(x: number, z: number): number {
    return this.#heightAt(x, z);
  }

  /** A bell rings nearby: they look up. */
  hear(): void {
    this.#alert = CONFIG.bell.lasts;
  }

  /** Out of the way, to there. */
  stepAside(x: number, z: number): void {
    if (!this.aside.active) [this.#spotX, this.#spotZ] = [this.x, this.z];
    const [toX, toZ] = [x - this.#spotX, z - this.#spotZ];
    if (Math.hypot(toX, toZ) > CONFIG.bell.room) return;
    // Some are quicker than others.
    this.aside.go(toX, toZ, (CONFIG.bell.delay * (this.placement.seed % 5)) / 4);
  }

  /** A few quick steps to the side, a look at who is passing, and back. */
  #makeRoom(dt: number, visitor: Visitor): void {
    const { aside } = this;
    const near = Math.hypot(visitor.x - this.#spotX, visitor.z - this.#spotZ);
    const [fromX, fromZ] = [aside.x, aside.z];
    aside.step(dt, near < CONFIG.bell.passing);
    [this.x, this.z] = [this.#spotX + aside.x, this.#spotZ + aside.z];
    // They turn the way they go, and once there to whoever is passing.
    const towards =
      aside.speed > 0
        ? yawTowards(aside.x - fromX, aside.z - fromZ)
        : yawTowards(visitor.x - this.x, visitor.z - this.z);
    const most = CONFIG.turnRate * (aside.asked ? 2 : 1) * dt;
    this.yaw += MathUtils.clamp(wrapAngle(towards - this.yaw), -most, most);
    this.stride += aside.speed * dt * 4.6;
    this.pace = MathUtils.damp(this.pace, Math.min(aside.speed / 1.2, 1.4), 14, dt);
  }

  #greet(): void {
    this.#waving = CONFIG.greet.time;
    this.#sinceWave = 0;
  }

  /** Those who plant and reap move along their row; everybody else stays where they are. */
  #work(dt: number): void {
    const { task, x, z, yaw } = this.placement;
    this.pace = 0;
    // Whoever stepped aside turns back to what they were doing.
    const most = CONFIG.turnRate * dt;
    this.yaw += MathUtils.clamp(wrapAngle(yaw - this.yaw), -most, most);
    if (task !== 'plant' && task !== 'reap') return;
    const along = Math.sin(this.clock * SHUFFLE.rate) * SHUFFLE.reach;
    // To their side, seen from the way they face.
    const [toX, toZ] = [x + Math.cos(yaw) * along, z - Math.sin(yaw) * along];
    const moved = Math.hypot(toX - this.x, toZ - this.z);
    this.stride += moved * 5;
    this.pace = MathUtils.clamp(moved / dt, 0, 1);
    [this.x, this.z] = [toX, toZ];
  }

  #walk(dt: number, visitor: Visitor): void {
    const to = this.#route[this.#next];
    if (!to) return;
    const [dx, dz] = [to[0] - this.x, to[1] - this.z];
    const left = Math.hypot(dx, dz);
    if (left < CONFIG.corner) this.#turnCorner();
    const towards = yawTowards(dx, dz);
    const off = wrapAngle(towards - this.yaw);
    const most = CONFIG.turnRate * dt;
    this.yaw += MathUtils.clamp(off, -most, most);
    this.#halt = Math.max(this.#halt - dt, 0);

    const stopped = this.#halt > 0 || this.#isInTheWay(visitor, dx / left, dz / left, dt);
    // Nobody walks sideways: they turn first.
    const speed = stopped ? 0 : this.#speed * Math.max(Math.cos(off), 0);
    const step = Math.min(speed * dt, left);
    if (left > 1e-4) {
      this.x += (dx / left) * step;
      this.z += (dz / left) * step;
    }
    this.stride += step * 4.6;
    this.pace = MathUtils.damp(this.pace, speed / 1.2, 9, dt);
  }

  #turnCorner(): void {
    const count = this.#route.length;
    if (this.placement.back === true) {
      if (this.#next + this.#step < 0 || this.#next + this.#step >= count) this.#step *= -1;
      this.#next = MathUtils.clamp(this.#next + this.#step, 0, count - 1);
    } else {
      this.#next = MathUtils.euclideanModulo(this.#next + this.#step, count);
    }
    const { chance, least, spread } = CONFIG.halt;
    if (this.placement.task !== 'play' && this.#random() < chance)
      this.#halt = least + this.#random() * spread;
  }

  /** The player stands in front of them: they wait, and after a while go back the other way. */
  #isInTheWay(visitor: Visitor, ahead: number, aside: number, dt: number): boolean {
    const [x, z] = [visitor.x - this.x, visitor.z - this.z];
    const near = Math.hypot(x, z) < CONFIG.polite.distance && x * ahead + z * aside > 0;
    if (!near) {
      this.#blocked = 0;
      return false;
    }
    this.#blocked += dt;
    if (this.#blocked > CONFIG.polite.patience) {
      this.#blocked = 0;
      this.#step *= -1;
      this.#next = MathUtils.euclideanModulo(this.#next + this.#step, this.#route.length);
    }
    return true;
  }

  #notice(dt: number, visitor: Visitor): void {
    const { look, wave, pause } = CONFIG.greet;
    const [dx, dz] = [visitor.x - this.x, visitor.z - this.z];
    const away = Math.hypot(dx, dz);
    const aside = wrapAngle(yawTowards(dx, dz) - this.yaw);
    // Nobody looks at what is behind their back.
    this.#alert = Math.max(this.#alert - dt, 0);
    const seen = (away < look || this.#alert > 0) && Math.abs(aside) < 1.9;
    this.headYaw = MathUtils.damp(
      this.headYaw,
      seen ? MathUtils.clamp(aside, -1.1, 1.1) : 0,
      5,
      dt,
    );
    this.#sinceWave += dt;
    if (seen && away < wave && this.#sinceWave > pause) this.#greet();
    this.#waving = Math.max(this.#waving - dt, 0);
    this.wave = MathUtils.damp(this.wave, this.#waving > 0 ? 1 : 0, 8, dt);
  }
}
