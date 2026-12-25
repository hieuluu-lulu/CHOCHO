import type { DogRow } from '../../../shared/village';
import { DOG_AI_CONFIG } from '../../data/dogs';
import { PLAYER_CONFIG } from '../../data/playerConfig';
import { createRandom } from '../../utils/createRandom';
import { hashString } from '../../utils/hashString';
import { Dog, type DogPlacement, type PlayerPresence } from '../entities/Dog/Dog';
import type { TransitionReason } from '../entities/Dog/DogBrain';
import type { DogState } from '../entities/Dog/DogState';
import { GAME_CONFIG } from '../GameConfig';
import type { CollisionWorld, Point3 } from '../physics/CollisionWorld';
import type { NavigationSystem } from './NavigationSystem';

export type DogTransitionListener = (
  dog: Dog,
  from: DogState,
  to: DogState,
  reason: TransitionReason,
) => void;

/**
 * Who thinks for which dog, among friends who play together. Dogs go by their order in the area.
 */
export interface DogKeeping {
  /** Whether this window does. */
  isMine(dog: number): boolean;
  /** What the window that does tells of it now; null if it has told nothing yet. */
  toldOf(dog: number): Readonly<DogRow> | null;
  /** Asks to be the one who does. */
  take(dog: number): void;
  /** A sandal of the player has landed here, beside a dog that is after somebody else. */
  lure(dog: number, x: number, z: number): void;
  /** Where everybody else stands. */
  readonly others: readonly Point3[];
}

/** What becomes of a dog without this window deciding it. */
export interface DogNews {
  /** The window that thinks for it has it do something else. */
  readonly onTold?: (dog: Dog, index: number, from: DogState, to: DogState) => void;
  /** Another window thinks for it from now on. */
  readonly onGone?: (dog: Dog) => void;
}

/**
 * Runs all dogs of a scene: steps them, spreads their line-of-sight checks over the steps and
 * keeps them from standing inside the player or each other. Those that a friend's window thinks for
 * go where that one has them. Simulation only.
 */
export class DogAISystem {
  readonly dogs: readonly Dog[];
  /** Steps between two line-of-sight checks of the same dog. */
  readonly #sightPeriod: number;
  readonly #news: DogNews;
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
    news: DogNews = {},
  ) {
    this.#news = news;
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

  /** One step. Without `keeping` this window thinks for all of them. */
  update(dt: number, player: PlayerPresence, keeping: DogKeeping | null = null): void {
    const period = this.#sightPeriod;
    const stride = Math.max(Math.floor(period / Math.max(this.dogs.length, 1)), 1);
    let offset = this.#step;
    this.dogs.forEach((dog, index) => {
      const checkSight = offset % period === 0;
      offset += stride;
      if (!keeping || keeping.isMine(index)) {
        dog.adopt();
        dog.update(dt, player, checkSight);
      } else {
        this.#follow(dt, dog, index, player, checkSight, keeping);
      }
    });
    this.#step += 1;
    this.#separate(player, keeping?.others ?? NOBODY);
  }

  /** One step of a dog that another window thinks for, and what the player wants of it. */
  #follow(
    dt: number,
    dog: Dog,
    index: number,
    player: PlayerPresence,
    checkSight: boolean,
    keeping: DogKeeping,
  ): void {
    const { onTold, onGone } = this.#news;
    const mine = !dog.mirrored;
    const from = dog.follow(dt, keeping.toldOf(index), player, checkSight);
    if (mine) onGone?.(dog);
    if (from) onTold?.(dog, index, from, dog.brain.state);
    if (dog.takeWish()) keeping.take(index);
    const lure = dog.takeLure();
    if (lure) keeping.lure(index, lure.x, lure.z);
  }

  /** At night they sleep wherever they are at home, and wake up only for whoever comes close. */
  doze(asleep: boolean): void {
    for (const { brain } of this.dogs) brain.drowsy = asleep;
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
      info[`${id}.asleep`] = dog.asleep;
      info[`${id}.distance`] = dog.playerDistance;
      info[`${id}.travel`] = dog.navigator.status;
    }
  }

  /**
   * Dogs step aside for whoever plays and for each other instead of overlapping. One that another
   * window thinks for steps aside there; here the others make room for it.
   */
  #separate(player: PlayerPresence, others: readonly Point3[]): void {
    const { dogs } = this;
    for (let index = 0; index < dogs.length; index += 1) {
      const dog = dogs[index];
      if (!dog) continue;
      const { position } = dog.body;
      if (!dog.mirrored) {
        stepAside(dog, player.position);
        for (const other of others) stepAside(dog, other);
      }
      for (let other = index + 1; other < dogs.length; other += 1) {
        const neighbour = dogs[other];
        if (!neighbour) continue;
        const gap = dog.profile.radius + neighbour.profile.radius;
        const offsetX = position.x - neighbour.body.position.x;
        const offsetZ = position.z - neighbour.body.position.z;
        const distance = Math.hypot(offsetX, offsetZ);
        if (distance >= gap || (dog.mirrored && neighbour.mirrored)) continue;
        const overlap = gap - distance;
        if (neighbour.mirrored) push(dog, null, offsetX, offsetZ, distance, overlap);
        else if (dog.mirrored) push(neighbour, null, -offsetX, -offsetZ, distance, overlap);
        else push(dog, neighbour, offsetX, offsetZ, distance, overlap / 2);
      }
    }
  }
}

const NOBODY: readonly Point3[] = [];

/** A dog makes room for somebody, unless they are up above it. */
function stepAside(dog: Dog, person: Point3): void {
  const { position } = dog.body;
  if (person.y >= position.y + dog.profile.height) return;
  const gap = dog.profile.radius + PLAYER_CONFIG.radius;
  const offsetX = position.x - person.x;
  const offsetZ = position.z - person.z;
  const distance = Math.hypot(offsetX, offsetZ);
  if (distance < gap) push(dog, null, offsetX, offsetZ, distance, gap - distance);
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
