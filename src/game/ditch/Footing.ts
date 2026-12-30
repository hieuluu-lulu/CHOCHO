import { DITCH_CONFIG } from '../../data/ditch';
import type { Bicycle } from '../entities/Bicycle/Bicycle';
import type { PlayerController } from '../entities/Player/PlayerController';
import type { CollisionWorld } from '../physics/CollisionWorld';
import type { Ditches, DitchFall } from './Ditches';

/** How somebody has just lost their footing, and where that takes them. */
export interface Slip {
  readonly fall: DitchFall;
  /** At the edge at a run, off a bicycle, or straight into the water from a jump. */
  readonly begins: 'teeter' | 'fling' | 'under';
}

/** Moving on for so many seconds is as far as their own way takes them along the edge. */
const LEAD = { teeter: 0.16, fling: 0.22, under: 0 } as const;
/** Past the edge by more than this one is in there already, on one's own feet. */
const PAST = 0.24;
/** As far as this over the land somebody stands on something, like a bridge. */
const ON_LAND = 0.14;

/**
 * Watches the feet of a player, and the front wheel under them, near a ditch: who walks down the
 * bank keeps their feet, who runs or rides over the edge does not, and who lands in the water from
 * a jump has landed in it. A jump right across is a jump right across.
 */
export class Footing {
  readonly #world: CollisionWorld;
  readonly #ditches: Ditches;
  readonly #player: PlayerController;
  /** Whether they were off the ground a step ago, and how high they stood before that. */
  #aloft = false;
  #stoodAt = 0;

  constructor(world: CollisionWorld, ditches: Ditches, player: PlayerController) {
    this.#world = world;
    this.#ditches = ditches;
    this.#player = player;
  }

  /** Forgets about a jump that has ended somewhere else. */
  reset(): void {
    this.#aloft = false;
    this.#stoodAt = this.#player.position.y;
  }

  /** After a step on foot. `minds`: they have a reason to look where they tread. */
  onFoot(minds: boolean): Slip | null {
    const player = this.#player;
    const { x, y, z } = player.position;
    const { landed, trip } = DITCH_CONFIG;
    const landsNow = player.grounded && this.#aloft;
    const from = this.#stoodAt;
    this.#aloft = !player.grounded;
    if (!player.grounded) return null;
    this.#stoodAt = y;
    if (minds) return null;
    const edge = this.#ditches.near(x, z);
    if (!edge) return null;
    const { x: goesX, z: goesZ } = player.velocity;
    if (landsNow && from > -landed && y < -landed && this.#ditches.fallsOff(edge, x, z))
      return this.#slip('under', x, z, goesX, goesZ);
    const inward = goesX * edge.inX + goesZ * edge.inZ;
    if (inward < trip.inward || player.horizontalSpeed < trip.speed) return null;
    if (edge.inside > edge.channel.bank.lip + PAST) return null;
    if (edge.inside + inward * trip.ahead < 0) return null;
    if (!this.#isOnLand(x, y, z) || !this.#ditches.fallsOff(edge, x, z)) return null;
    return this.#slip('teeter', x, z, goesX, goesZ);
  }

  /** After a step on a bicycle that somebody rides. */
  onWheels(bicycle: Bicycle, minds: boolean): Slip | null {
    this.reset();
    const { speed, inward: least, reach } = DITCH_CONFIG.ride;
    if (minds || bicycle.speed < speed) return null;
    const { x, y, z } = bicycle.position;
    const [aheadX, aheadZ] = [-Math.sin(bicycle.facing), -Math.cos(bicycle.facing)];
    const edge = this.#ditches.near(x + aheadX * reach, z + aheadZ * reach);
    // Only just over it: whoever rolls down there slowly rides through the water.
    if (!edge || edge.inside < 0 || edge.inside > edge.channel.bank.lip + PAST) return null;
    const { inX, inZ } = edge;
    if ((aheadX * inX + aheadZ * inZ) * bicycle.speed < least) return null;
    if (!this.#isOnLand(x, y, z)) return null;
    if (!this.#ditches.fallsOff(edge, x + aheadX * reach, z + aheadZ * reach)) return null;
    const { x: goesX, z: goesZ } = bicycle.velocity;
    return this.#slip('fling', x, z, goesX, goesZ);
  }

  #slip(begins: Slip['begins'], x: number, z: number, goesX: number, goesZ: number): Slip | null {
    const lead = LEAD[begins];
    const fall = this.#ditches.fallFrom(x, z, goesX * lead, goesZ * lead, {
      far: begins === 'fling',
    });
    return fall && { fall, begins };
  }

  #isOnLand(x: number, y: number, z: number): boolean {
    return y <= this.#world.terrainHeight(x, z) + ON_LAND;
  }
}
