import { MathUtils } from 'three';
import { ANIMAL_CONFIG, type GrazerKind } from '../../../data/animals';
import { BUFFALO_RIDE_CONFIG } from '../../../data/pastimes';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import type { BoxSolid } from '../../physics/Solid';
import { AnimalBody, wait, wrapAngle, yawTowards, type OnCall, type Visitor } from './AnimalBody';
import type { RoamMap } from './RoamMap';

const CONFIG = ANIMAL_CONFIG.buffalo;
/** What each of them is like, and how it makes itself heard. */
const KINDS = {
  buffalo: { ...CONFIG, call: 'moo' },
  cow: { ...CONFIG, ...ANIMAL_CONFIG.cow, call: 'low' },
} as const;
/** Where its solid is put while somebody rides it: out of everybody's way. */
const GONE = -50;
/** The room a ridden one needs, to all sides. */
const ROOM = 0.95;
type MovingBox = { -readonly [Key in keyof BoxSolid]: BoxSolid[Key] };

/**
 * Con trâu, or con bò: grazes, plods on to the next spot, and looks up at whoever comes by. It is
 * solid, and it stands still while somebody is close, so that it never pushes or treads on anybody.
 */
export class Buffalo {
  readonly body: AnimalBody;
  /** What stops the player; it goes along with the animal. */
  readonly solid: MovingBox;
  readonly #world: CollisionWorld;
  readonly #map: RoamMap;
  readonly #random: () => number;
  readonly #call: OnCall;
  readonly #kind: (typeof KINDS)[GrazerKind];
  #at: number;
  #target: number | null = null;
  #rest: number;
  #watching = 0;
  #untilWatch = 0;
  #untilMoo: number;
  #ridden = false;
  /** Where whoever sits on it wants to go, over the ground. */
  readonly #led = { x: 0, z: 0 };

  constructor(
    /** Number of the spot on the map where it starts. */
    at: number,
    scale: number,
    world: CollisionWorld,
    map: RoamMap,
    random: () => number,
    call: OnCall,
    kind: GrazerKind = 'buffalo',
    coat = 0,
  ) {
    this.#kind = KINDS[kind];
    const { halfWidth, halfLength, height, moo } = this.#kind;
    this.#world = world;
    this.#map = map;
    this.#random = random;
    this.#call = call;
    this.#at = at;
    const spot = map.spots[at];
    if (!spot) throw new Error('No room for a buffalo');
    const y = world.terrainHeight(spot.x, spot.z);
    this.body = new AnimalBody(spot.x, y, spot.z, random() * Math.PI * 2, scale, coat);
    this.body.bow = 1;
    this.#rest = wait(CONFIG.graze, random);
    this.#untilMoo = wait(moo, random);
    this.solid = {
      kind: 'box',
      x: spot.x,
      z: spot.z,
      yaw: this.body.yaw,
      halfX: halfWidth * scale,
      halfZ: halfLength * scale,
      minY: y,
      maxY: y + height,
      // The camera looks past it.
      unseen: true,
    };
  }

  get walking(): boolean {
    return this.#ridden ? this.body.pace > 0.3 : this.#target !== null;
  }

  /** Somebody climbs onto its back, or slides down again. */
  setRidden(ridden: boolean): void {
    this.#ridden = ridden;
    this.lead(0, 0);
    // Left to itself it goes back to a spot it knows.
    this.#target = ridden ? null : this.#map.nearest(this.body.x, this.body.z, []);
  }

  /** Whoever sits on it wants to go this way; it stays where it is for (0, 0). */
  lead(x: number, z: number): void {
    this.#led.x = x;
    this.#led.z = z;
  }

  update(dt: number, visitor: Visitor, herd: readonly Buffalo[]): void {
    const { body } = this;
    const { moo, call, halfLength, height, turnRate, walkSpeed } = this.#kind;
    const away = body.distanceTo(visitor.x, visitor.z);
    this.#watch(dt, visitor, away);
    this.#untilMoo -= dt;
    if (this.#untilMoo <= 0) {
      this.#untilMoo = wait(moo, this.#random);
      this.#call(call, body);
    }

    let moved = 0;
    const target = this.#target === null ? undefined : this.#map.spots[this.#target];
    if (this.#ridden) {
      moved = this.#follow(dt);
    } else if (away < CONFIG.stand + (halfLength * body.scale) / 2) {
      // Somebody is close: not a hoof is lifted.
    } else if (!target) {
      this.#rest -= dt;
      if (this.#rest <= 0) this.#moveOn(herd);
    } else {
      const [dx, dz] = [target.x - body.x, target.z - body.z];
      const distance = Math.hypot(dx, dz);
      if (distance < 0.3) {
        this.#at = this.#target ?? this.#at;
        this.#target = null;
        this.#rest = wait(CONFIG.graze, this.#random);
      } else {
        const yaw = yawTowards(dx, dz);
        body.turn(yaw, turnRate * dt);
        const straight = Math.max(Math.cos(wrapAngle(yaw - body.yaw)), 0);
        moved = Math.min(walkSpeed * straight ** 3 * dt, distance);
        body.x -= Math.sin(body.yaw) * moved;
        body.z -= Math.cos(body.yaw) * moved;
        body.y = this.#world.terrainHeight(body.x, body.z);
      }
    }
    body.walk(moved, 1.5 * body.scale, dt);
    const grazing = this.#target === null && this.#watching <= 0 && moved === 0;
    body.bow = MathUtils.damp(body.bow, grazing ? 1 : 0.18, 2.2, dt);
    const { solid } = this;
    [solid.x, solid.z, solid.yaw] = [body.x, body.z, body.yaw];
    // Nobody runs into it who sits on it, and it does not run into itself.
    solid.minY = this.#ridden ? GONE : body.y;
    solid.maxY = solid.minY + height;
  }

  /** Goes where it is led, within its pasture and not into anything. Returns how far it got. */
  #follow(dt: number): number {
    const { body } = this;
    const { x, z } = this.#led;
    if (Math.hypot(x, z) < 0.2) return 0;
    const yaw = yawTowards(x, z);
    body.turn(yaw, CONFIG.turnRate * 1.7 * dt);
    const straight = Math.max(Math.cos(wrapAngle(yaw - body.yaw)), 0);
    const step = BUFFALO_RIDE_CONFIG.walkSpeed * straight * dt;
    const [toX, toZ] = [body.x - Math.sin(body.yaw) * step, body.z - Math.cos(body.yaw) * step];
    const y = this.#world.terrainHeight(toX, toZ);
    if (!this.#map.holds(toX, toZ)) return 0;
    if (!this.#world.isCircleFree(toX, toZ, ROOM, y + 0.3, y + CONFIG.height)) return 0;
    [body.x, body.y, body.z] = [toX, y, toZ];
    return step;
  }

  /** Looks up at whoever comes near, for a while; then the grass is more interesting again. */
  #watch(dt: number, visitor: Visitor, away: number): void {
    const { body } = this;
    this.#watching = Math.max(this.#watching - dt, 0);
    this.#untilWatch = Math.max(this.#untilWatch - dt, 0);
    const { distance, time, pause } = CONFIG.notice;
    if (away < distance && this.#untilWatch <= 0) {
      this.#watching = time;
      this.#untilWatch = pause;
      if (this.#random() < 0.35) this.#untilMoo = Math.min(this.#untilMoo, 0.6);
    }
    const towards =
      this.#watching > 0
        ? wrapAngle(yawTowards(visitor.x - body.x, visitor.z - body.z) - body.yaw)
        : 0;
    body.look = MathUtils.damp(body.look, MathUtils.clamp(towards, -0.8, 0.8), 3, dt);
  }

  /** Picks the next spot: one it can walk straight to, and where nobody else stands or goes. */
  #moveOn(herd: readonly Buffalo[]): void {
    const free = this.#map.from(this.#at).filter((index) => {
      const spot = this.#map.spots[index];
      return (
        spot !== undefined && herd.every((other) => other === this || other.#isClear(spot, this))
      );
    });
    this.#target = free[Math.floor(this.#random() * free.length)] ?? null;
    if (this.#target === null) this.#rest = 2;
  }

  /** Whether another one's way to a spot keeps clear of this one and of where it is going. */
  #isClear(spot: { readonly x: number; readonly z: number }, other: Buffalo): boolean {
    if (this.#target !== null) return false;
    const [dx, dz] = [spot.x - other.body.x, spot.z - other.body.z];
    const length = Math.max(Math.hypot(dx, dz), 1e-6);
    const [x, z] = [this.body.x - other.body.x, this.body.z - other.body.z];
    const along = MathUtils.clamp((x * dx + z * dz) / length, 0, length);
    return Math.hypot(x - (dx / length) * along, z - (dz / length) * along) > CONFIG.apart;
  }
}
