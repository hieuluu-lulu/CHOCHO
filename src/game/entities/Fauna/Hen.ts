import { MathUtils } from 'three';
import { ANIMAL_CONFIG } from '../../../data/animals';
import { PETTING_CONFIG } from '../../../data/petting';
import type { Spot } from '../../navigation/Spot';
import type { Bounds, CollisionWorld } from '../../physics/CollisionWorld';
import { AnimalBody, wait, wrapAngle, yawTowards, type OnCall, type Visitor } from './AnimalBody';

const CONFIG = ANIMAL_CONFIG.chicken;
const HEIGHT = 0.4;
/** How far a cock throws his head back, against 1 for down at the ground. */
const CROWS = -0.55;
/** Ways out for a frightened hen, against the one it would like best, in radians. */
const DODGES = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.2, -2.2, Math.PI];

/** Con gà: pecks and struts about its yard, and scatters, fluttering, from under everybody's feet. */
export class Hen {
  readonly body: AnimalBody;
  readonly rooster: boolean;
  readonly #world: CollisionWorld;
  readonly #range: Bounds;
  readonly #random: () => number;
  readonly #call: OnCall;
  #state: 'peck' | 'strut' | 'dash' = 'peck';
  #rest: number;
  #targetX = 0;
  #targetZ = 0;
  /** Of a dash: how long it is, for the flutter in it. */
  #dash = 1;
  #clock: number;
  #untilCall: number;
  /** Seconds that are left of a crow. */
  #crowing = 0;
  /** Grain on the ground, and for how much longer. */
  #grain: Spot | null = null;
  #feast = 0;

  constructor(
    range: Bounds,
    world: CollisionWorld,
    random: () => number,
    call: OnCall,
    rooster: boolean,
    coat: number,
  ) {
    this.#range = range;
    this.#world = world;
    this.#random = random;
    this.#call = call;
    this.rooster = rooster;
    let [x, z] = [(range.minX + range.maxX) / 2, (range.minZ + range.maxZ) / 2];
    for (let attempt = 0; attempt < 40; attempt += 1) {
      x = range.minX + random() * (range.maxX - range.minX);
      z = range.minZ + random() * (range.maxZ - range.minZ);
      if (this.#isFree(x, z)) break;
    }
    // No two cocks are of a size, and by that nobody has the voice of another.
    const size = Math.abs(Math.sin(x * 7.3 + z * 3.1));
    const scale = rooster ? 1.22 + size * 0.16 : 0.95 + random() * 0.15;
    this.body = new AnimalBody(x, world.terrainHeight(x, z), z, random() * 7, scale, coat);
    this.#rest = wait(CONFIG.peck, random);
    this.#clock = random() * 10;
    this.#untilCall = wait(rooster ? CONFIG.crow : CONFIG.cluck, random);
  }

  get frightened(): boolean {
    return this.#state === 'dash';
  }

  /** Somebody has strewn grain over there. */
  feed(grain: Spot, seconds: number): void {
    this.#grain = grain;
    this.#feast = seconds;
    if (this.#state !== 'dash') [this.#state, this.#rest] = ['peck', this.#random() * 0.5];
  }

  /** Ò ó o! He stands still for it, stretches his neck and beats his wings. */
  crow(): void {
    if (this.#state === 'dash') return;
    this.#state = 'peck';
    this.#crowing = CONFIG.crow.lasts;
    this.#rest = Math.max(this.#rest, CONFIG.crow.lasts + 0.4);
    this.#untilCall = wait(CONFIG.crow, this.#random);
    this.#call('crow', this.body);
  }

  update(dt: number, visitor: Visitor): void {
    const { body } = this;
    this.#clock += dt;
    this.#crowing = this.#state === 'dash' ? 0 : Math.max(this.#crowing - dt, 0);
    this.#speak(dt);
    const away = body.distanceTo(visitor.x, visitor.z);
    const { walk, run, ride } = CONFIG.startle;
    this.#feast = Math.max(this.#feast - dt, 0);
    const feasts = this.#feast > 0;
    const calm = feasts ? PETTING_CONFIG.hens.bold : walk;
    const startle = visitor.riding && visitor.speed > 2 ? ride : visitor.speed > 4 ? run : calm;
    if (away < startle && this.#state !== 'dash') this.#scatter(visitor);

    let moved = 0;
    if (this.#state === 'peck') {
      this.#rest -= dt;
      if (this.#rest <= 0) this.#stroll();
    } else {
      const dashing = this.#state === 'dash';
      const [dx, dz] = [this.#targetX - body.x, this.#targetZ - body.z];
      const distance = Math.hypot(dx, dz);
      if (distance < 0.1) {
        this.#state = 'peck';
        this.#rest = dashing ? 0.8 : feasts ? 1.4 : wait(CONFIG.peck, this.#random);
      } else {
        const yaw = yawTowards(dx, dz);
        body.turn(yaw, CONFIG.turnRate * (dashing ? 3 : 1) * dt);
        const ahead = dashing ? 1 : Math.max(Math.cos(wrapAngle(yaw - body.yaw)), 0);
        const strut = feasts ? PETTING_CONFIG.hens.hurry : CONFIG.strutSpeed;
        moved = Math.min((dashing ? CONFIG.runSpeed : strut) * ahead * dt, distance);
        body.x += (dx / distance) * moved;
        body.z += (dz / distance) * moved;
      }
    }
    this.#keepClear(visitor);
    const { x, z } = body;
    const left = Math.hypot(this.#targetX - x, this.#targetZ - z) / this.#dash;
    const flutter = this.#state === 'dash' ? Math.sin(Math.PI * MathUtils.clamp(left, 0, 1)) : 0;
    body.y = this.#world.terrainHeight(x, z) + flutter * CONFIG.flutter;
    const crows = this.#crowing > 0;
    const beats = this.#state === 'dash' || this.#crowing > CONFIG.crow.lasts - 0.6;
    body.wings = MathUtils.damp(body.wings, beats ? 1 : 0, 14, dt);
    body.walk(moved, 0.34, dt);
    // Pecks three times, then looks whether anybody is about.
    const beat = (this.#clock * 1.7) % 4;
    const pecking = this.#state === 'peck' && this.#rest > 0.7 && beat < 3 && !crows;
    body.bow = pecking
      ? Math.abs(Math.sin(beat * Math.PI))
      : MathUtils.damp(body.bow, crows ? CROWS : 0, 10, dt);
    body.look = pecking || crows || this.#state !== 'peck' ? 0 : Math.sin(this.#clock * 2.3) * 0.7;
  }

  #speak(dt: number): void {
    this.#untilCall -= dt;
    if (this.#untilCall > 0) return;
    if (this.rooster) {
      this.crow();
      return;
    }
    this.#untilCall = wait(CONFIG.cluck, this.#random);
    this.#call('cluck', this.body);
  }

  /** A few steps on, to where there is something to scratch for. */
  #stroll(): void {
    this.#rest = 0.5;
    if (this.#feast > 0 && this.#grain) {
      this.#gather(this.#grain);
      return;
    }
    const angle = this.#random() * Math.PI * 2;
    const reach = CONFIG.stroll * (0.3 + this.#random() * 0.7);
    if (this.#head(Math.cos(angle) * reach, Math.sin(angle) * reach)) this.#state = 'strut';
  }

  /** To a grain of its own, among the others. */
  #gather({ x, z }: Spot): void {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const angle = this.#random() * Math.PI * 2;
      const out = PETTING_CONFIG.hens.spread * (0.35 + this.#random() * 0.8);
      const [toX, toZ] = [x + Math.cos(angle) * out, z + Math.sin(angle) * out];
      if (!this.#head(toX - this.body.x, toZ - this.body.z)) continue;
      this.#state = 'strut';
      return;
    }
  }

  /** Out of the way: sideways of whoever comes fast, straight away from whoever only walks up. */
  #scatter(visitor: Visitor): void {
    const { body } = this;
    let angle = Math.atan2(body.z - visitor.z, body.x - visitor.x);
    if (visitor.speed > 2) {
      const [alongX, alongZ] = [-Math.sin(visitor.facing), -Math.cos(visitor.facing)];
      const side = alongX * (body.z - visitor.z) - alongZ * (body.x - visitor.x) < 0 ? -1 : 1;
      angle = Math.atan2(alongX * side, -alongZ * side);
    }
    const reach = wait(CONFIG.dash, this.#random);
    for (const share of [1, 0.55]) {
      for (const dodge of DODGES) {
        const [x, z] = [Math.cos(angle + dodge), Math.sin(angle + dodge)];
        if (!this.#head(x * reach * share, z * reach * share)) continue;
        this.#state = 'dash';
        this.#dash = reach * share;
        this.#call('cackle', body);
        return;
      }
    }
  }

  /** Sets off by so much, if that leads to a free spot in the yard. */
  #head(dx: number, dz: number): boolean {
    const { body } = this;
    const [x, z] = [body.x + dx, body.z + dz];
    const { minX, maxX, minZ, maxZ } = this.#range;
    if (x < minX || x > maxX || z < minZ || z > maxZ || !this.#isFree(x, z)) return false;
    const y = this.#world.terrainHeight(body.x, body.z);
    const [low, high] = [y + 0.05, y + HEIGHT];
    if (!this.#world.isSegmentClear(body.x, body.z, x, z, CONFIG.radius, low, high)) return false;
    this.#targetX = x;
    this.#targetZ = z;
    return true;
  }

  #isFree(x: number, z: number): boolean {
    const y = this.#world.terrainHeight(x, z);
    return (
      !this.#world.isMire({ x, y, z }) &&
      this.#world.isCircleFree(x, z, CONFIG.radius, y + 0.05, y + HEIGHT)
    );
  }

  /** However cornered it is, a hen always slips out from under whoever comes. */
  #keepClear(visitor: Visitor): void {
    const { body } = this;
    const away = body.distanceTo(visitor.x, visitor.z);
    if (away >= CONFIG.clearance) return;
    const [dx, dz] = away > 1e-3 ? [body.x - visitor.x, body.z - visitor.z] : [1, 0];
    const push = CONFIG.clearance / Math.max(away, 1e-3);
    const [x, z] = [visitor.x + dx * push, visitor.z + dz * push];
    if (this.#isFree(x, z)) [body.x, body.z] = [x, z];
    else {
      // Between a wall and a foot: past it, on the side away from the wall.
      const [otherX, otherZ] = [visitor.x - dx * push * 1.4, visitor.z - dz * push * 1.4];
      if (this.#isFree(otherX, otherZ)) [body.x, body.z] = [otherX, otherZ];
    }
  }
}
