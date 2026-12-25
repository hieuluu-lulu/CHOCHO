import { Vector3 } from 'three';
import { PILLION_CONFIG as CONFIG } from '../../data/bicycle';
import { LEFT, RIGHT, spotBeside } from '../entities/Bicycle/spotBeside';
import type { PlayerController } from '../entities/Player/PlayerController';
import type { CollisionWorld, Point3 } from '../physics/CollisionWorld';

/** The rack of a friend's bicycle, as things stand in this step. */
export interface Rack {
  /** The place that its rider has in the room, and their name. */
  readonly seat: number;
  readonly name: string;
  /** Of the bicycle: on the ground between its wheels. */
  readonly position: Readonly<Vector3>;
  readonly facing: number;
  readonly speed: number;
  /** Whether they are in the saddle, and nobody else has the better right to sit behind them. */
  readonly ridden: boolean;
  readonly free: boolean;
}

const NO_RACKS: readonly Rack[] = [];

/**
 * The seat behind a friend: the player hops onto the rack of their bicycle while it stands or
 * rolls slowly, goes where it goes, and gets off whenever they like, or when their friend does.
 * Simulation only.
 */
export class PillionSystem {
  /** The bicycles of all friends in this step; whoever knows of them sets it. */
  racks: readonly Rack[] = NO_RACKS;
  readonly #world: CollisionWorld;
  readonly #player: PlayerController;
  readonly #spot = new Vector3();
  readonly #at = new Vector3();
  readonly #velocity = new Vector3();
  #behind: Rack | null = null;
  #near: Rack | null = null;
  /** Whose rack the player gets back onto as soon as it is there again, e.g. off the ferry. */
  #loyalTo: number | null = null;

  constructor(world: CollisionWorld, player: PlayerController) {
    this.#world = world;
    this.#player = player;
  }

  /** Whether the player sits behind somebody. */
  get riding(): boolean {
    return this.#behind !== null;
  }

  /** Behind whom: their place in the room. */
  get behind(): number | null {
    return this.#behind?.seat ?? null;
  }

  /** The way the bicycle goes, and how fast. */
  get facing(): number {
    return this.#behind?.facing ?? this.#player.facing;
  }

  get speed(): number {
    return this.#behind?.speed ?? 0;
  }

  /** Behind whom the player could get on here; the name of a friend, as of the last look. */
  get target(): string | null {
    return this.#near?.name ?? null;
  }

  /** Looks for a rack in reach. Returns how far away it is; Infinity if there is none. */
  look({ x, y, z }: Point3): number {
    this.#near = null;
    let nearest = Infinity;
    if (this.riding) return nearest;
    for (const rack of this.racks) {
      const { position } = rack;
      const distance = Math.hypot(position.x - x, position.z - z);
      if (!rack.ridden || !rack.free || rack.speed > CONFIG.fastest) continue;
      if (distance > CONFIG.range || distance >= nearest) continue;
      if (Math.abs(position.y - y) > CONFIG.rise) continue;
      nearest = distance;
      this.#near = rack;
    }
    return nearest;
  }

  /** Gets on behind whoever is in reach. Returns whether there is somebody. */
  hop(): boolean {
    if (!this.#near) return false;
    this.#getOn(this.#near);
    return true;
  }

  /** Gets off, and stands beside the bicycle. */
  dismount(): void {
    if (!this.#behind) return;
    // To the right: whoever steers gets off on the left.
    spotBeside(this.#world, this.#at, this.#behind.facing, [RIGHT, LEFT], this.#spot);
    this.#player.placeAt(this.#spot, this.#behind.facing);
    this.#behind = null;
  }

  /** The bicycle is out of reach for a while, but the player wants to go on with it. */
  waitFor(seat: number): void {
    this.#loyalTo = seat;
  }

  /**
   * One step behind somebody: the player is where the bicycle is. Returns the place of whoever
   * they sat behind until now, if that has just ended without them wanting it; else null.
   */
  update(dt: number): number | null {
    const seat = this.behind;
    if (seat === null) return null;
    const rack = this.racks.find((one) => one.seat === seat);
    const gone = rack && rack.position.distanceTo(this.#at) > CONFIG.leap;
    if (!rack?.ridden || !rack.free || gone) {
      this.dismount();
      return seat;
    }
    this.#behind = rack;
    this.#at.copy(rack.position);
    this.#velocity.set(-Math.sin(rack.facing), 0, -Math.cos(rack.facing));
    this.#velocity.multiplyScalar(rack.speed);
    this.#player.wait(dt);
    this.#player.carry(this.#at, this.#velocity, rack.facing);
    return null;
  }

  /** One step on foot: whoever waits for a bicycle gets on when it is there, or walks off. */
  updateOnFoot(): void {
    if (this.#loyalTo === null || this.riding) return;
    if (this.#player.horizontalSpeed > CONFIG.fickle) {
      this.#loyalTo = null;
      return;
    }
    const { position } = this.#player;
    const rack = this.racks.find(({ seat }) => seat === this.#loyalTo);
    if (rack?.ridden && rack.free && rack.position.distanceTo(position) <= CONFIG.reunion)
      this.#getOn(rack);
  }

  /** The player is elsewhere now. */
  reset(): void {
    this.#behind = null;
    this.#near = null;
    this.#loyalTo = null;
  }

  describe(info: Record<string, number | string | boolean>): void {
    info.pillion = this.behind ?? -1;
  }

  #getOn(rack: Rack): void {
    this.#behind = rack;
    this.#near = null;
    this.#loyalTo = null;
    this.#at.copy(rack.position);
    this.#player.placeAt(this.#at, rack.facing);
  }
}
