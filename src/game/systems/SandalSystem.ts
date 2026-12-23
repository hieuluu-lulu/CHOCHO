import { SANDAL_CONFIG, type SandalConfig } from '../../data/sandals';
import { DOG_AI_CONFIG } from '../../data/dogs';
import type { Dog } from '../entities/Dog/Dog';
import type { TransitionReason } from '../entities/Dog/DogBrain';
import type { DogState } from '../entities/Dog/DogState';
import { Sandal } from '../entities/Sandals/Sandal';
import type { Spot } from '../navigation/Spot';
import type { CollisionWorld, Point3 } from '../physics/CollisionWorld';
import type { EncounterSystem } from './EncounterSystem';

/** `lured`: a dog that gave chase went for it. `provoked`: it set a dog off. */
export type SandalEvent = 'thrown' | 'lured' | 'provoked';

/** Room a sandal needs in the air and on the ground. */
const SIZE = 0.09;
/** A sandal lying higher than this above whoever comes for it is out of reach. */
const PICKUP_HEIGHT = 1.2;
/** How far in front of its paws a dog carries a sandal, and how far a snatched one may lie. */
const MOUTH_REACH = 0.18;
const SNATCH_REACH = 1.4;

/**
 * The player's sandals, thrown to get a dog's attention. A sandal is thrown to land beside a dog
 * and never at one: it comes down short of the dog or to its side, and while it is in the air it
 * is kept away from every dog. Landing near a dog at peace sets it off as teasing does; a dog
 * that runs fetches it first and carries it along. Landing near a dog that is after the player
 * takes its mind off the chase. A sandal is picked up by walking over it, and comes back by
 * itself after a while, since it may lie where nobody gets to. Simulation only.
 */
export class SandalSystem {
  readonly sandals: readonly Sandal[];
  readonly #world: CollisionWorld;
  readonly #dogs: readonly Dog[];
  readonly #encounters: EncounterSystem;
  readonly #onEvent: ((event: SandalEvent) => void) | undefined;
  readonly #config: SandalConfig;
  readonly #target: Spot = { x: 0, z: 0 };
  #time = 0;
  #readyAt = 0;

  constructor(
    world: CollisionWorld,
    dogs: readonly Dog[],
    encounters: EncounterSystem,
    onEvent?: (event: SandalEvent) => void,
    config: SandalConfig = SANDAL_CONFIG,
  ) {
    this.#world = world;
    this.#dogs = dogs;
    this.#encounters = encounters;
    this.#onEvent = onEvent;
    this.#config = config;
    this.sandals = Array.from({ length: config.count }, () => new Sandal());
  }

  /** How many the player has on their feet, ready to throw. */
  get worn(): number {
    let worn = 0;
    for (const sandal of this.sandals) if (sandal.state === 'worn') worn += 1;
    return worn;
  }

  /**
   * Throws one from where the player stands: beside the dog that is after them, else short of
   * the nearest dog that can be set off, else straight ahead along `aimYaw`. Returns the
   * direction it was thrown in, for the thrower to turn to, or null if none was thrown.
   */
  throw(from: Point3, aimYaw: number): number | null {
    const config = this.#config;
    if (this.#time < this.#readyAt) return null;
    const sandal = this.sandals.find(({ state }) => state === 'worn');
    if (!sandal) return null;
    this.#readyAt = this.#time + config.cooldown;
    this.#aim(from, aimYaw);

    const target = this.#target;
    const distance = Math.hypot(target.x - from.x, target.z - from.z);
    const [shortest, longest] = config.flightTime;
    const duration = Math.min(Math.max(distance / config.airSpeed, shortest), longest);
    const height = from.y + config.releaseHeight;
    // Aimed at the ground there, as far as that is not above the hand.
    const ground = Math.min(this.#world.groundHeight(target.x, target.z, SIZE, height), height);
    sandal.state = 'flying';
    sandal.carrier = null;
    sandal.position.set(from.x, height, from.z);
    sandal.previousPosition.copy(sandal.position);
    sandal.velocity.set(
      (target.x - from.x) / duration,
      (ground - height) / duration + (config.gravity * duration) / 2,
      (target.z - from.z) / duration,
    );
    sandal.spin = 0;
    sandal.previousSpin = 0;
    sandal.yaw = distance > 1e-3 ? Math.atan2(from.x - target.x, from.z - target.z) : aimYaw;
    this.#onEvent?.('thrown');
    return sandal.yaw;
  }

  /** One step: sandals fly, land, are carried, picked up, and come back. */
  update(dt: number, player: Point3): void {
    this.#time += dt;
    const config = this.#config;
    for (const sandal of this.sandals) {
      sandal.previousPosition.copy(sandal.position);
      sandal.previousSpin = sandal.spin;
      if (sandal.state === 'flying') {
        this.#fly(dt, sandal, player);
      } else if (sandal.state === 'carried') {
        this.#carry(sandal);
      } else if (sandal.state === 'lying') {
        const { position } = sandal;
        const lain = this.#time - sandal.landedAt;
        const near =
          Math.hypot(player.x - position.x, player.z - position.z) <= config.pickupRadius &&
          Math.abs(position.y - player.y) <= PICKUP_HEIGHT;
        if ((near && lain >= config.settleTime) || lain >= config.returnTime) sandal.state = 'worn';
      }
    }
  }

  /** Pass the dogs' changes of state here too: it is how a sandal is made off with and dropped. */
  readonly onDogTransition = (
    dog: Dog,
    from: DogState,
    to: DogState,
    reason: TransitionReason,
  ): void => {
    if (to === 'FLEE_PLAYER' && reason === 'snatched') {
      const { x, z } = dog.body.position;
      const sandal = this.sandals.find(
        ({ state, position }) =>
          state === 'lying' && Math.hypot(position.x - x, position.z - z) <= SNATCH_REACH,
      );
      if (!sandal) return;
      sandal.state = 'carried';
      sandal.carrier = dog;
      this.#carry(sandal);
      sandal.previousPosition.copy(sandal.position);
    } else if (from === 'FLEE_PLAYER') {
      for (const sandal of this.sandals) {
        if (sandal.carrier !== dog) continue;
        // Dropped at its paws.
        sandal.carrier = null;
        sandal.state = 'lying';
        sandal.position.y = 0;
        sandal.landedAt = this.#time;
      }
    }
  };

  /** Every sandal is back on the player's feet. */
  reset(): void {
    for (const sandal of this.sandals) {
      sandal.state = 'worn';
      sandal.carrier = null;
    }
    this.#readyAt = 0;
  }

  describe(info: Record<string, number | string | boolean>): void {
    info.sandals = this.worn;
    info['sandals.states'] = this.sandals.map(({ state }) => state).join(',');
    const out = this.sandals.find(({ state }) => state !== 'worn');
    info['sandals.x'] = out?.position.x ?? 0;
    info['sandals.z'] = out?.position.z ?? 0;
  }

  /** Works out where to throw to, into `#target`. */
  #aim(from: Point3, aimYaw: number): void {
    const config = this.#config;
    const target = this.#target;
    const encounters = this.#encounters;
    const chaser = encounters.kind === 'escape' ? encounters.dog : null;
    if (chaser?.mindsSandals) {
      const { x, z } = chaser.body.position;
      const distance = Math.hypot(x - from.x, z - from.z);
      if (distance <= config.lureRange && distance > 1e-3) {
        // To one side of its way, where it has to turn off to get it.
        const sideX = -(z - from.z) / distance;
        const sideZ = (x - from.x) / distance;
        for (const side of [1, -1]) {
          target.x = x + sideX * side * config.lureOffset;
          target.z = z + sideZ * side * config.lureOffset;
          if (this.#isOpen(x, z, target)) return;
        }
      }
    }

    let nearest: number = config.aimRange;
    let found: Dog | null = null;
    for (const dog of this.#dogs) {
      const { x, z } = dog.body.position;
      const distance = Math.hypot(x - from.x, z - from.z);
      if (distance > nearest || !dog.brain.seesPlayer || !encounters.canTease(dog)) continue;
      nearest = distance;
      found = dog;
    }
    if (found && nearest > 1e-3) {
      const { x, z } = found.body.position;
      const awayX = (from.x - x) / nearest;
      const awayZ = (from.z - z) / nearest;
      if (nearest >= config.shortfall + config.minThrow) {
        target.x = x + awayX * config.shortfall;
        target.z = z + awayZ * config.shortfall;
      } else {
        // Too close to come down in between: it goes past the dog's side instead.
        target.x = x - awayZ * config.shortfall;
        target.z = z + awayX * config.shortfall;
      }
      return;
    }
    target.x = from.x - Math.sin(aimYaw) * config.freeRange;
    target.z = from.z - Math.cos(aimYaw) * config.freeRange;
  }

  /** Whether a dog at the given spot could walk straight to the target. */
  #isOpen(x: number, z: number, target: Spot): boolean {
    const { stepHeight } = DOG_AI_CONFIG;
    return this.#world.isSegmentClear(x, z, target.x, target.z, SIZE * 2, stepHeight, 0.5);
  }

  #fly(dt: number, sandal: Sandal, player: Point3): void {
    const config = this.#config;
    const { position, velocity } = sandal;
    const { x, y, z } = position;
    velocity.y -= config.gravity * dt;
    position.x += velocity.x * dt;
    position.y += velocity.y * dt;
    position.z += velocity.z * dt;
    sandal.spin += config.spin * dt;

    // Never at a dog: whichever of them gets in its way, it passes beside.
    for (const dog of this.#dogs) {
      const room = dog.profile.radius + config.clearance;
      if (position.y > dog.profile.height + config.clearance) continue;
      const centre = dog.body.position;
      const offsetX = position.x - centre.x;
      const offsetZ = position.z - centre.z;
      const distance = Math.hypot(offsetX, offsetZ);
      if (distance >= room) continue;
      const apart = distance > 1e-4;
      // Straight over its back there is no side to prefer: it goes off square to its flight.
      const speed = Math.hypot(velocity.x, velocity.z) || 1;
      const outX = apart ? offsetX / distance : -velocity.z / speed;
      const outZ = apart ? offsetZ / distance : velocity.x / speed;
      position.x = centre.x + outX * room;
      position.z = centre.z + outZ * room;
    }

    // A wall stops it, and it drops down along it.
    if (!this.#world.isCircleFree(position.x, position.z, SIZE, position.y, position.y + SIZE)) {
      position.x = x;
      position.z = z;
      velocity.x = 0;
      velocity.z = 0;
    }
    const ground = this.#world.groundHeight(position.x, position.z, SIZE, Math.max(y, 0) + 1e-3);
    if (velocity.y > 0 || position.y > ground) return;
    position.y = ground;
    velocity.set(0, 0, 0);
    sandal.state = 'lying';
    sandal.landedAt = this.#time;
    this.#land(sandal, player);
  }

  /** It has come down: the dog it lies near, if any, takes notice. */
  #land(sandal: Sandal, player: Point3): void {
    const config = this.#config;
    const { x, y, z } = sandal.position;
    // What lies on a wall or a roof is of no interest to anyone on the ground.
    if (y > DOG_AI_CONFIG.reachHeight) return;
    const encounters = this.#encounters;
    const chaser = encounters.kind === 'escape' ? encounters.dog : null;
    if (chaser && this.#distanceTo(chaser, x, z) <= config.lureRadius && chaser.inspect(x, z)) {
      this.#onEvent?.('lured');
      return;
    }
    let nearest: number = config.provokeRadius;
    let found: Dog | null = null;
    for (const dog of this.#dogs) {
      const distance = this.#distanceTo(dog, x, z);
      if (distance > nearest || !encounters.canTease(dog)) continue;
      nearest = distance;
      found = dog;
    }
    if (!found) return;
    const taken =
      found.profile.reaction === 'flee' ? found.inspect(x, z) : encounters.tease(found, player);
    if (taken) this.#onEvent?.('provoked');
  }

  #distanceTo(dog: Dog, x: number, z: number): number {
    const { position } = dog.body;
    return Math.hypot(position.x - x, position.z - z);
  }

  /** In the mouth of the dog that has it. */
  #carry(sandal: Sandal): void {
    const dog = sandal.carrier;
    if (!dog) return;
    const { position, facing } = dog.body;
    const reach = dog.profile.radius + MOUTH_REACH;
    sandal.position.set(
      position.x - Math.sin(facing) * reach,
      dog.profile.eyeHeight - 0.1,
      position.z - Math.cos(facing) * reach,
    );
    // Held across the muzzle.
    sandal.yaw = facing + Math.PI / 2;
  }
}
