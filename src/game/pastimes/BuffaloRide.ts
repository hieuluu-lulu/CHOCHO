import { Vector3 } from 'three';
import { BUFFALO_RIDE_CONFIG as CONFIG, type PastimeAction } from '../../data/pastimes';
import type { Buffalo } from '../entities/Fauna/Buffalo';
import type { CollisionWorld, Point3 } from '../physics/CollisionWorld';
import { PLAYER_CONFIG } from '../../data/playerConfig';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from './Pastime';

const STILL = new Vector3();
/** Whoever slides down lands this far from the middle of the back. */
const BESIDE = 1.35;

/**
 * Chăn trâu: up on the back of a buffalo, legs dangling, and off through the pasture. It goes
 * where one wants it to, at its own pace, and grazes when it is left alone.
 */
export class BuffaloRide implements Pastime {
  readonly id = 'buffalo';
  readonly target = 'buffalo';
  readonly count = null;
  readonly total = null;
  readonly gauge = null;
  readonly #herd: readonly Buffalo[];
  readonly #world: CollisionWorld;
  readonly #emit: OnPastime;
  readonly #spot = new Vector3();
  #mount: Buffalo | null = null;
  #time = 0;
  #untilTune = 0;
  #done = false;

  constructor(herd: readonly Buffalo[], world: CollisionWorld, emit: OnPastime) {
    this.#herd = herd.filter(({ body }) => body.scale >= CONFIG.leastScale);
    this.#world = world;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#mount !== null;
  }

  get carries(): 'perched' | null {
    return this.#mount ? 'perched' : null;
  }

  get action(): PastimeAction {
    return this.#mount ? 'getOff' : 'perch';
  }

  get line(): string {
    if (this.#time >= CONFIG.enough) return 'tune';
    return this.#mount?.walking ? 'walk' : 'sit';
  }

  distanceFrom(player: Point3, riding: boolean): number {
    const nearest = riding ? null : this.#nearest(player);
    return nearest ? away(player, nearest.body) : Infinity;
  }

  interact(player: Performer): void {
    if (this.#mount) {
      this.#getOff(player);
      return;
    }
    const mount = this.#nearest(player.position);
    if (!mount) return;
    this.#mount = mount;
    this.#time = 0;
    this.#untilTune = CONFIG.tune / 2;
    mount.setRidden(true);
    this.#sit(mount);
    player.placeAt(this.#spot, this.#facing(mount));
    this.#emit('perch', this.id);
  }

  update(dt: number, player: Performer, { moveX, moveY, cameraYaw }: Steering): void {
    const mount = this.#mount;
    if (!mount) return;
    this.#time += dt;
    this.#untilTune -= dt;
    if (this.#untilTune <= 0) {
      this.#untilTune = CONFIG.tune;
      this.#emit('tune', this.id);
    }
    if (this.#time >= CONFIG.enough && !this.#done) {
      this.#done = true;
      this.#emit('done', this.id);
    }
    const [sin, cos] = [Math.sin(cameraYaw), Math.cos(cameraYaw)];
    mount.lead(moveX * cos - moveY * sin, -moveX * sin - moveY * cos);
    this.#sit(mount);
    player.carry(this.#spot, STILL, this.#facing(mount));
  }

  leave(): void {
    this.#mount?.setRidden(false);
    this.#mount = null;
  }

  reset(): void {
    this.leave();
  }

  #nearest(player: Point3): Buffalo | null {
    let nearest: Buffalo | null = null;
    let closest: number = CONFIG.reach;
    for (const buffalo of this.#herd) {
      // Nobody climbs onto one that is beside itself.
      if (buffalo.charge) continue;
      const distance = away(player, buffalo.body);
      if (distance <= closest) [nearest, closest] = [buffalo, distance];
    }
    return nearest;
  }

  /** Sideways, both legs over its left flank, as herd boys sit. */
  #facing({ body }: Buffalo): number {
    return body.yaw + Math.PI / 2;
  }

  #sit({ body }: Buffalo): void {
    this.#spot.set(body.x, body.y + CONFIG.back * body.scale, body.z);
  }

  #getOff(player: Performer): void {
    const mount = this.#mount;
    if (!mount) return;
    const { body } = mount;
    const { radius, height, stepHeight } = PLAYER_CONFIG;
    this.leave();
    // To the side the legs hang down on, else to the other, else over the tail.
    for (const turn of [Math.PI / 2, -Math.PI / 2, Math.PI, 0]) {
      const reach = turn === Math.PI || turn === 0 ? BESIDE * 1.6 : BESIDE;
      const yaw = body.yaw + turn;
      const [x, z] = [body.x - Math.sin(yaw) * reach, body.z - Math.cos(yaw) * reach];
      const y = this.#world.terrainHeight(x, z);
      if (!this.#world.isCircleFree(x, z, radius, y + stepHeight, y + height)) continue;
      this.#spot.set(x, y, z);
      break;
    }
    player.placeAt(this.#spot, player.facing);
  }
}
