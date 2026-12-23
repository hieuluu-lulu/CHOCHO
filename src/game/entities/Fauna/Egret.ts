import { MathUtils } from 'three';
import { ANIMAL_CONFIG } from '../../../data/animals';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import type { Spot } from '../../navigation/Spot';
import { AnimalBody, wait, yawTowards, type OnCall, type Visitor } from './AnimalBody';

const CONFIG = ANIMAL_CONFIG.egret;
/** Height of a buffalo's back at scale 1. */
const BACK = 1.5;

/**
 * Con cò: stands in the paddies, or on the back of a buffalo, until somebody comes too close; then
 * it flies up and comes down again well away from them.
 */
export class Egret {
  readonly body: AnimalBody;
  readonly #world: CollisionWorld;
  readonly #spots: readonly Spot[];
  readonly #random: () => number;
  readonly #call: OnCall;
  /** The buffalo it stands on, if any. */
  #mount: AnimalBody | null;
  #at = 0;
  #rest: number;
  #clock: number;
  #flight: { fromX: number; fromY: number; fromZ: number; to: number; time: number } | null = null;
  #progress = 0;

  constructor(
    spots: readonly Spot[],
    mount: AnimalBody | null,
    world: CollisionWorld,
    random: () => number,
    call: OnCall,
  ) {
    this.#spots = spots;
    this.#mount = mount;
    this.#world = world;
    this.#random = random;
    this.#call = call;
    const { x, z } = mount ?? spots[0] ?? { x: 0, z: 0 };
    this.body = new AnimalBody(x, this.#standing(x, z), z, random() * 7, 1);
    this.#rest = wait(CONFIG.stay, random);
    this.#clock = random() * 20;
  }

  get flying(): boolean {
    return this.#flight !== null;
  }

  update(dt: number, visitor: Visitor): void {
    const { body } = this;
    this.#clock += dt;
    if (this.#flight) {
      this.#fly(dt);
      return;
    }
    body.wings = MathUtils.damp(body.wings, 0, 5, dt);
    body.pace = 0;
    // It stands and looks; now and then it darts at a frog.
    const beat = this.#clock % 7;
    body.bow = this.#mount ? 0 : beat < 0.7 ? Math.sin((beat / 0.7) * Math.PI) : 0;
    body.look = Math.sin(this.#clock * 0.5) * 0.5;
    if (this.#mount) {
      const { x, y, z, yaw, scale } = this.#mount;
      [body.x, body.y, body.z, body.yaw] = [x, y + BACK * scale, z, yaw + 0.5];
    }
    const { walk, ride } = CONFIG.startle;
    const startled = body.distanceTo(visitor.x, visitor.z) < (visitor.riding ? ride : walk);
    this.#rest -= dt;
    if (startled || (this.#rest <= 0 && !this.#mount)) this.#takeOff(visitor, startled);
  }

  /** Off to another of its spots: away from whoever startled it, else to any. */
  #takeOff(visitor: Visitor, startled: boolean): void {
    const { body } = this;
    let [best, most] = [-1, -Infinity];
    this.#spots.forEach(({ x, z }, index) => {
      if (index === this.#at && !this.#mount) return;
      const away = Math.hypot(x - visitor.x, z - visitor.z);
      if (away < CONFIG.wary) return;
      const worth = startled ? away : this.#random();
      if (worth > most) [best, most] = [index, worth];
    });
    this.#rest = wait(CONFIG.stay, this.#random);
    const spot = this.#spots[best];
    if (!spot) return;
    const time = Math.max(body.distanceTo(spot.x, spot.z) / CONFIG.flySpeed, 1.6);
    this.#flight = { fromX: body.x, fromY: body.y, fromZ: body.z, to: best, time };
    this.#progress = 0;
    this.#mount = null;
    this.#call('flap', body);
  }

  #fly(dt: number): void {
    const { body } = this;
    const flight = this.#flight;
    const spot = flight ? this.#spots[flight.to] : undefined;
    if (!flight || !spot) return;
    this.#progress = Math.min(this.#progress + dt / flight.time, 1);
    const t = this.#progress;
    const eased = MathUtils.smoothstep(t, 0, 1) * 0.6 + t * 0.4;
    const [dx, dz] = [spot.x - flight.fromX, spot.z - flight.fromZ];
    body.x = flight.fromX + dx * eased;
    body.z = flight.fromZ + dz * eased;
    // Up quickly, and down in a long glide.
    const ground = MathUtils.lerp(flight.fromY, this.#standing(spot.x, spot.z), eased);
    const land = this.#world.terrainHeight(body.x, body.z);
    body.y = Math.max(ground, land) + Math.sin(Math.PI * Math.sqrt(t)) * CONFIG.height;
    body.turn(yawTowards(dx, dz), 6 * dt);
    body.wings = MathUtils.damp(body.wings, t < 0.94 ? 1 : 0.4, 9, dt);
    body.pace = Math.min(t * 6, (1 - t) * 6, 1);
    body.bow = 0;
    body.look = 0;
    if (t < 1) return;
    this.#at = flight.to;
    this.#flight = null;
    [body.x, body.z] = [spot.x, spot.z];
    body.y = this.#standing(spot.x, spot.z);
  }

  /** It wades: in a paddy its feet are under water. */
  #standing(x: number, z: number): number {
    return this.#world.terrainHeight(x, z);
  }
}
