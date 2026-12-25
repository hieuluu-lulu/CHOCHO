import { Vector3 } from 'three';
import { BICYCLE_CONFIG as CONFIG } from '../../data/bicycle';
import { Bicycle, type BicyclePlacement } from '../entities/Bicycle/Bicycle';
import type { PlayerController } from '../entities/Player/PlayerController';
import type { PlayerActions } from '../input/PlayerActions';
import type { CollisionWorld, Point3 } from '../physics/CollisionWorld';

/** The player cannot get onto a bicycle from a ledge above it, or from below it. */
const MOUNT_HEIGHT = 0.5;

/**
 * The player and the bicycle of an area: who is on it, and what riding does to the player. While
 * riding, the bicycle moves and takes the player along; everything else still asks the player
 * where they are. Simulation only.
 */
export class RideSystem {
  /** Null in an area without a bicycle. */
  readonly bicycle: Bicycle | null;
  readonly #player: PlayerController;
  readonly #spot = new Vector3();
  #time = 0;
  #rangAt = -Infinity;
  #distance = 0;

  constructor(world: CollisionWorld, placement: BicyclePlacement | null, player: PlayerController) {
    this.bicycle = placement ? new Bicycle(world, placement) : null;
    this.#player = player;
  }

  get riding(): boolean {
    return this.bicycle?.ridden ?? false;
  }

  /** Meters ridden since the player last got on. */
  get distance(): number {
    return this.#distance;
  }

  /** Seconds since the bell was last rung; a long time if it never was. */
  get sinceBell(): number {
    return this.#time - this.#rangAt;
  }

  /** Whether the player, on foot, stands close enough to the bicycle to get on. */
  canMount(player: Point3): boolean {
    const { bicycle } = this;
    if (!bicycle || bicycle.ridden || bicycle.loaded) return false;
    const { x, y, z } = bicycle.position;
    return (
      Math.abs(player.y - y) <= MOUNT_HEIGHT &&
      Math.hypot(player.x - x, player.z - z) <= CONFIG.mountRange
    );
  }

  /** The player gets on. Returns whether they did. */
  mount(): boolean {
    const { bicycle } = this;
    if (!bicycle || !this.canMount(this.#player.position)) return false;
    this.#getOn(bicycle);
    return true;
  }

  /** Somebody brings the bicycle to where it is needed, and the player gets on there. */
  lend(place: BicyclePlacement): void {
    const { bicycle } = this;
    if (!bicycle) return;
    bicycle.standAt(place);
    this.#getOn(bicycle);
  }

  /** The bicycle is taken on board a boat; whoever rode it stands beside it from now on. */
  load(): void {
    this.bicycle?.load();
  }

  /** The boat takes it along, for this step. */
  carry(position: Vector3, yaw: number): void {
    this.bicycle?.carry(position, yaw);
  }

  /** It is put ashore. */
  unload(place: BicyclePlacement): void {
    this.bicycle?.standAt(place);
  }

  /** The player gets off and stands beside the bicycle, which stays where it is. */
  dismount(): void {
    const { bicycle } = this;
    if (!bicycle?.ridden) return;
    bicycle.dismount(this.#spot);
    this.#player.placeAt(this.#spot, bicycle.facing);
  }

  /** One step. While riding, `actions` steer the bicycle. Returns whether it crashed. */
  update(dt: number, actions: PlayerActions, cameraYaw: number): boolean {
    this.#time += dt;
    const { bicycle } = this;
    if (!bicycle) return false;
    if (!bicycle.ridden) {
      bicycle.rest();
      return false;
    }
    bicycle.step(dt, actions, cameraYaw);
    this.#distance += bicycle.speed * dt;
    this.#player.wait(dt);
    this.#player.carry(bicycle.position, bicycle.velocity, bicycle.facing);
    return bicycle.crashed;
  }

  /** Rings the bell. Returns false if it has only just been rung. */
  ring(): boolean {
    if (!this.riding || this.sinceBell < CONFIG.bellCooldown) return false;
    this.#rangAt = this.#time;
    return true;
  }

  #getOn(bicycle: Bicycle): void {
    bicycle.mount();
    this.#distance = 0;
    this.#player.placeAt(bicycle.position, bicycle.facing);
  }

  /** The rider is stopped where they are, e.g. by a dog that caught them. */
  halt(): void {
    this.bicycle?.halt();
  }

  /** The bicycle is back where it belongs, or so far to the left of that, with nobody on it. */
  reset(aside = 0): void {
    this.bicycle?.reset(aside);
    this.#rangAt = -Infinity;
    this.#distance = 0;
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { bicycle } = this;
    info.riding = this.riding;
    if (!bicycle) return;
    info['bicycle.x'] = bicycle.position.x;
    info['bicycle.z'] = bicycle.position.z;
    info['bicycle.speed'] = bicycle.speed;
  }
}
