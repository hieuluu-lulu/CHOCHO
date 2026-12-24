import { DOG_AI_CONFIG } from '../../data/dogs';
import { PLAYER_CONFIG } from '../../data/playerConfig';
import { createRandom } from '../../utils/createRandom';
import { hashString } from '../../utils/hashString';
import { Dog, type DogPlacement, type PlayerPresence } from '../entities/Dog/Dog';
import type { TransitionReason } from '../entities/Dog/DogBrain';
import type { DogState } from '../entities/Dog/DogState';
import { GAME_CONFIG } from '../GameConfig';
import type { CollisionWorld } from '../physics/CollisionWorld';
import type { NavigationSystem } from './NavigationSystem';

export type DogTransitionListener = (
  dog: Dog,
  from: DogState,
  to: DogState,
  reason: TransitionReason,
) => void;

/**
 * Runs all dogs of a scene: steps them, spreads their line-of-sight checks over the steps and
 * keeps them from standing inside the player or each other. Simulation only.
 */
export class DogAISystem {
  readonly dogs: readonly Dog[];
  /** Steps between two line-of-sight checks of the same dog. */
  readonly #sightPeriod: number;
  #step = 0;

  /**
   * `seed` fixes everything the dogs do at random. Each dog draws from its own sequence, which
   * depends on the seed and its id but not on the other dogs.
   */
  constructor(
    world: CollisionWorld,
    nav: NavigationSystem,
    placements: readonly DogPlacement[],
    seed: number,
    onTransition?: DogTransitionListener,
  ) {
    this.dogs = placements.map((placement) => {
      const random = createRandom(seed ^ hashString(placement.profile.id));
      const way = placement.nav ?? nav;
      const dog: Dog = new Dog(world, way, placement, random, (from, to, reason) => {
        onTransition?.(dog, from, to, reason);
      });
      return dog;
    });
    const { perceptionInterval } = DOG_AI_CONFIG;
    this.#sightPeriod = Math.max(
      Math.round(perceptionInterval / GAME_CONFIG.simulation.fixedStep),
      this.dogs.length,
      1,
    );
  }

  update(dt: number, player: PlayerPresence): void {
    const period = this.#sightPeriod;
    const stride = Math.max(Math.floor(period / Math.max(this.dogs.length, 1)), 1);
    let offset = this.#step;
    for (const dog of this.dogs) {
      dog.update(dt, player, offset % period === 0);
      offset += stride;
    }
    this.#step += 1;
    this.#separate(player);
  }

  /** The player is out of play for now, e.g. back at the safe spawn: every dog lets go. */
  releasePlayer(): void {
    for (const dog of this.dogs) dog.releasePlayer();
  }

  /** State of every dog for the debug panel, keyed by dog id. */
  describe(info: Record<string, number | string | boolean>): void {
    for (const dog of this.dogs) {
      const { id } = dog.profile;
      const { position, speed } = dog.body;
      info[`${id}.state`] = dog.brain.state;
      info[`${id}.reason`] = dog.brain.reason ?? '';
      info[`${id}.x`] = position.x;
      info[`${id}.z`] = position.z;
      info[`${id}.speed`] = speed;
      info[`${id}.sees`] = dog.brain.seesPlayer;
      info[`${id}.distance`] = dog.playerDistance;
      info[`${id}.travel`] = dog.navigator.status;
    }
  }

  /** Dogs step aside for the player and for each other instead of overlapping. */
  #separate(player: PlayerPresence): void {
    const { dogs } = this;
    for (let index = 0; index < dogs.length; index += 1) {
      const dog = dogs[index];
      if (!dog) continue;
      const { position } = dog.body;
      if (player.position.y < position.y + dog.profile.height) {
        const gap = dog.profile.radius + PLAYER_CONFIG.radius;
        const offsetX = position.x - player.position.x;
        const offsetZ = position.z - player.position.z;
        const distance = Math.hypot(offsetX, offsetZ);
        if (distance < gap) push(dog, null, offsetX, offsetZ, distance, gap - distance);
      }
      for (let other = index + 1; other < dogs.length; other += 1) {
        const neighbour = dogs[other];
        if (!neighbour) continue;
        const gap = dog.profile.radius + neighbour.profile.radius;
        const offsetX = position.x - neighbour.body.position.x;
        const offsetZ = position.z - neighbour.body.position.z;
        const distance = Math.hypot(offsetX, offsetZ);
        if (distance < gap) push(dog, neighbour, offsetX, offsetZ, distance, (gap - distance) / 2);
      }
    }
  }
}

/**
 * Moves a dog by `amount` along an offset of the given length, and `other`, if any, as far the
 * opposite way. Without an offset to go by, the dog backs off the way it came.
 */
function push(
  dog: Dog,
  other: Dog | null,
  offsetX: number,
  offsetZ: number,
  length: number,
  amount: number,
): void {
  const { facing } = dog.body;
  const apart = length > 1e-6;
  const x = (apart ? offsetX / length : Math.sin(facing)) * amount;
  const z = (apart ? offsetZ / length : Math.cos(facing)) * amount;
  dog.body.nudge(x, z);
  other?.body.nudge(-x, -z);
}
