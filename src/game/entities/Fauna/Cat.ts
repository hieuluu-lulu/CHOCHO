import { MathUtils } from 'three';
import { ANIMAL_CONFIG, type CatPlacement } from '../../../data/animals';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { AnimalBody, wait, wrapAngle, yawTowards, type OnCall, type Visitor } from './AnimalBody';

const CONFIG = ANIMAL_CONFIG.cat;
const { radius: RADIUS, height: HEIGHT } = ANIMAL_CONFIG.size.cat;
/** Ways out for a cat that is run at, against the one it would like best, in radians. */
const DODGES = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI];
/** How many spots it looks at before it stays where it is. */
const TRIES = 10;

type Mood = 'nap' | 'sit' | 'stroll' | 'dash';

/**
 * Con mèo: sleeps at its favourite spot, wanders about the yard, sits down and washes. It makes
 * off from whoever comes running; but whoever stands still for a while has it come up to them, sit
 * down before their feet and say so.
 */
export class Cat {
  readonly body: AnimalBody;
  readonly #placement: CatPlacement;
  readonly #world: CollisionWorld;
  readonly #random: () => number;
  readonly #call: OnCall;
  #mood: Mood = 'nap';
  #rest: number;
  #targetX: number;
  #targetZ: number;
  /** It has made up its mind to go and see who that is. */
  #visits = false;
  /** Seconds for which somebody has stood still close by, and until it cares for anybody again. */
  #patience = 0;
  #untilVisit = 0;
  /** Whether it goes back to where it sleeps, once it gets there. */
  #sleepy = false;
  #clock: number;
  #untilCall: number;
  /** For how much longer somebody strokes it, or it sits there thinking of that. */
  #enjoys = 0;

  constructor(placement: CatPlacement, world: CollisionWorld, random: () => number, call: OnCall) {
    this.#placement = placement;
    this.#world = world;
    this.#random = random;
    this.#call = call;
    const { home, coat, scale = 1 } = placement;
    const [x, z] = home;
    this.body = new AnimalBody(x, this.#floorAt(x, z), z, random() * 7, scale, coat);
    this.body.lie = this.body.bow = 1;
    [this.#targetX, this.#targetZ] = [x, z];
    this.#rest = wait(CONFIG.nap, random);
    this.#clock = random() * 20;
    this.#untilCall = wait(CONFIG.meow, random);
  }

  get mood(): Mood {
    return this.#mood;
  }

  /** Whether it stays where it is, and could be stroked. */
  get tame(): boolean {
    return (this.#mood === 'nap' || this.#mood === 'sit') && !this.body.away;
  }

  /** Somebody strokes it: it stays there for so long, shuts its eyes, and holds its head up to them. */
  enjoy(seconds: number): void {
    this.#enjoys = seconds;
    this.#rest = Math.max(this.#rest, seconds);
    this.#untilCall = Math.max(this.#untilCall, seconds);
  }

  update(dt: number, visitor: Visitor): void {
    const { body } = this;
    this.#clock += dt;
    this.#untilVisit = Math.max(this.#untilVisit - dt, 0);
    this.#enjoys = Math.max(this.#enjoys - dt, 0);
    const away = body.distanceTo(visitor.x, visitor.z);
    const { run, ride } = CONFIG.startle;
    const startle = visitor.riding && visitor.speed > 2 ? ride : visitor.speed > 4 ? run : 0;
    if (away < startle && this.#mood !== 'dash') this.#makeOff(visitor);
    else if (this.#enjoys <= 0) this.#getCurious(dt, visitor, away);

    let moved = 0;
    if (this.#mood === 'nap' || this.#mood === 'sit') {
      this.#rest -= dt;
      if (this.#rest <= 0) this.#getUp();
    } else moved = this.#walk(dt);
    this.#keepClear(visitor);

    const floor = this.#floorAt(body.x, body.z);
    // Up onto a step, or down from it, in one soft leap.
    const step = CONFIG.leap * dt;
    body.y += MathUtils.clamp(floor - body.y, -step * 1.6, step);
    body.walk(moved, CONFIG.stride, dt);
    this.#pose(dt, visitor, away);
    this.#untilCall -= dt;
    if (this.#untilCall <= 0) {
      this.#untilCall = wait(CONFIG.meow, this.#random);
      if (this.#mood !== 'nap') this.#call('meow', body);
    }
  }

  /** How it holds itself. */
  #pose(dt: number, visitor: Visitor, away: number): void {
    const { body } = this;
    const [naps, sits] = [this.#mood === 'nap', this.#mood === 'sit'];
    body.lie = MathUtils.damp(body.lie, naps ? 1 : 0, 4, dt);
    body.sit = MathUtils.damp(body.sit, sits ? 1 : 0, 5, dt);
    const near = away < CONFIG.notice;
    // Somebody is close: it opens its eyes, but does not get up for that.
    const awake = !naps || near;
    // It washes for a while, and then looks round for a while.
    const washing = sits && !near && this.#clock % 9 > 4;
    const lick = washing ? 0.62 + Math.sin(this.#clock * 7) * 0.2 : 0;
    body.bow = MathUtils.damp(body.bow, awake ? lick : 1, 5, dt);
    const towards = yawTowards(visitor.x - body.x, visitor.z - body.z);
    if (this.#enjoys > 0 && this.tame) {
      // Its head goes along with the hand; lying down it is all eyes shut.
      const nuzzle = Math.sin(this.#clock * 3.4);
      body.bow = MathUtils.damp(body.bow, naps ? 0.95 : 0.16 + nuzzle * 0.14, 6, dt);
      body.look = MathUtils.damp(body.look, nuzzle * 0.3, 6, dt);
      if (sits) body.turn(towards, CONFIG.turnRate * 0.3 * dt);
      return;
    }
    const looks = near
      ? MathUtils.clamp(wrapAngle(towards - body.yaw), -1, 1)
      : Math.sin(this.#clock * 0.8) * 0.5;
    body.look = MathUtils.damp(body.look, awake && !washing ? looks : 0, 5, dt);
    if (sits && this.#visits) body.turn(towards, CONFIG.turnRate * 0.4 * dt);
  }

  /** Whoever stands still close by is worth a visit, though not one after the other. */
  #getCurious(dt: number, visitor: Visitor, away: number): void {
    const { distance, still, beside } = CONFIG.visit;
    const stands = visitor.speed < 0.3 && !visitor.riding && away < distance;
    this.#patience = stands ? this.#patience + dt : 0;
    if (this.#mood === 'dash' || this.#visits || this.#untilVisit > 0) return;
    if (this.#patience < still) return;
    const { body } = this;
    const share = Math.max(away - beside, 0) / Math.max(away, 1e-3);
    const [dx, dz] = [(visitor.x - body.x) * share, (visitor.z - body.z) * share];
    if (away > beside + 0.2 && !this.#head(dx, dz)) {
      this.#patience = 0;
      return;
    }
    this.#visits = true;
    this.#sleepy = false;
    this.#mood = away > beside + 0.2 ? 'stroll' : 'sit';
    this.#rest = CONFIG.visit.time;
    this.#untilCall = Math.min(this.#untilCall, 0.8);
  }

  /** Enough of this: somewhere else, or home to sleep. */
  #getUp(): void {
    if (this.#visits) this.#untilVisit = CONFIG.visit.pause;
    this.#visits = false;
    this.#rest = 1;
    const [homeX, homeZ] = this.#placement.home;
    const { body } = this;
    const [dx, dz] = [homeX - body.x, homeZ - body.z];
    const isHome = Math.hypot(dx, dz) < 0.3;
    if (!isHome && this.#random() < CONFIG.sleepy && this.#head(dx, dz)) {
      this.#sleepy = true;
      this.#mood = 'stroll';
      return;
    }
    for (let attempt = 0; attempt < TRIES; attempt += 1) {
      const angle = this.#random() * Math.PI * 2;
      const reach = CONFIG.stroll * (0.35 + this.#random() * 0.65);
      if (!this.#head(Math.cos(angle) * reach, Math.sin(angle) * reach)) continue;
      this.#sleepy = false;
      this.#mood = 'stroll';
      return;
    }
  }

  #walk(dt: number): number {
    const { body } = this;
    const dashes = this.#mood === 'dash';
    const [dx, dz] = [this.#targetX - body.x, this.#targetZ - body.z];
    const distance = Math.hypot(dx, dz);
    if (distance < 0.06) {
      this.#mood = this.#sleepy && !dashes ? 'nap' : 'sit';
      if (this.#visits) this.#call('meow', body);
      else this.#rest = wait(this.#mood === 'nap' ? CONFIG.nap : CONFIG.wash, this.#random);
      this.#sleepy = false;
      return 0;
    }
    const yaw = yawTowards(dx, dz);
    body.turn(yaw, CONFIG.turnRate * (dashes ? 3 : 1) * dt);
    const ahead = dashes ? 1 : Math.max(Math.cos(wrapAngle(yaw - body.yaw)), 0) ** 2;
    // Not before it has got to its feet.
    const up = dashes ? 1 : 1 - Math.max(body.lie, body.sit);
    const speed = (dashes ? CONFIG.runSpeed : CONFIG.walkSpeed) * ahead * up;
    const moved = Math.min(speed * dt, distance);
    body.x += (dx / distance) * moved;
    body.z += (dz / distance) * moved;
    return moved;
  }

  /** Away from whoever comes running, to the side of the way they go. */
  #makeOff(visitor: Visitor): void {
    const { body } = this;
    this.#visits = this.#sleepy = false;
    this.#untilVisit = CONFIG.visit.pause;
    let angle = Math.atan2(body.z - visitor.z, body.x - visitor.x);
    if (visitor.speed > 2) {
      const [alongX, alongZ] = [-Math.sin(visitor.facing), -Math.cos(visitor.facing)];
      const side = alongX * (body.z - visitor.z) - alongZ * (body.x - visitor.x) < 0 ? -1 : 1;
      angle = Math.atan2(alongX * side, -alongZ * side);
    }
    const reach = wait(CONFIG.dash, this.#random);
    for (const share of [1, 0.55, 0.3])
      for (const dodge of DODGES) {
        const [x, z] = [Math.cos(angle + dodge), Math.sin(angle + dodge)];
        if (!this.#head(x * reach * share, z * reach * share)) continue;
        this.#mood = 'dash';
        this.#rest = wait(CONFIG.wash, this.#random);
        return;
      }
  }

  /** Sets its mind on a spot so far from here, if there is a free way to it in its own yard. */
  #head(dx: number, dz: number): boolean {
    const { body } = this;
    const [x, z] = [body.x + dx, body.z + dz];
    const { minX, maxX, minZ, maxZ } = this.#placement.range;
    if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
    const [here, there] = [this.#floorAt(body.x, body.z), this.#floorAt(x, z)];
    if (this.#world.isMire({ x, y: there, z })) return false;
    const [low, high] = [Math.max(here, there) + 0.06, Math.max(here, there) + HEIGHT];
    if (!this.#world.isCircleFree(x, z, RADIUS, there + 0.06, there + HEIGHT)) return false;
    if (!this.#world.isSegmentClear(body.x, body.z, x, z, RADIUS, low, high)) return false;
    this.#targetX = x;
    this.#targetZ = z;
    return true;
  }

  /** It lies on verandas and steps as well as on the ground. */
  #floorAt(x: number, z: number): number {
    const world = this.#world;
    return world.groundHeight(x, z, 0.05, world.terrainHeight(x, z) + CONFIG.climb);
  }

  /** Nobody ever treads on it: it is somewhere else already. */
  #keepClear(visitor: Visitor): void {
    const { body } = this;
    const away = body.distanceTo(visitor.x, visitor.z);
    if (away >= CONFIG.clearance) return;
    const [dx, dz] = away > 1e-3 ? [body.x - visitor.x, body.z - visitor.z] : [1, 0];
    const push = CONFIG.clearance / Math.max(away, 1e-3);
    for (const way of [1, -1.4]) {
      const [x, z] = [visitor.x + dx * push * way, visitor.z + dz * push * way];
      const y = this.#floorAt(x, z);
      if (!this.#world.isCircleFree(x, z, RADIUS, y + 0.06, y + HEIGHT)) continue;
      [body.x, body.z] = [x, z];
      if (this.#mood === 'nap') [this.#mood, this.#rest] = ['sit', 2];
      return;
    }
  }
}
