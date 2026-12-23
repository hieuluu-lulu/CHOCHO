import { ENCOUNTER_CONFIG, type EncounterConfig } from '../../data/encounters';
import type { Dog } from '../entities/Dog/Dog';
import type { InteractionAction } from '../GameplayHud';
import type { Point3 } from '../physics/CollisionWorld';
import type { EncounterSystem } from './EncounterSystem';

/** Something to read: a board or a sign. Its text belongs to the UI and is found by `id`. */
export interface AreaNotice {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  /** It can be read from this close. */
  readonly radius: number;
}

/**
 * Works out what "interact" means where the player stands: the nearest thing in reach decides.
 * A dog that sees the player can be teased; a notice can be read and put away again. With nothing
 * in reach there is no target, and the scene falls back to a friendly wave.
 */
export class InteractionSystem {
  readonly #dogs: readonly Dog[];
  readonly #notices: readonly AreaNotice[];
  readonly #encounters: EncounterSystem;
  readonly #config: EncounterConfig;
  #dog: Dog | null = null;
  #notice: AreaNotice | null = null;
  #open: AreaNotice | null = null;
  #openTimer = 0;
  /** Set when the player has just been moved: what the dogs sense is from before that. */
  #settling = false;

  constructor(
    dogs: readonly Dog[],
    notices: readonly AreaNotice[],
    encounters: EncounterSystem,
    config: EncounterConfig = ENCOUNTER_CONFIG,
  ) {
    this.#dogs = dogs;
    this.#notices = notices;
    this.#encounters = encounters;
    this.#config = config;
  }

  /** What interacting would do now; null with nothing in reach. */
  get action(): InteractionAction | null {
    if (this.#teasable) return 'tease';
    if (this.#notice) return this.#notice === this.#open ? 'close' : 'read';
    return null;
  }

  /** Whom or what the action is about: a dog's name or a notice's id. */
  get target(): string | null {
    return this.#teasable?.profile.displayName ?? this.#notice?.id ?? null;
  }

  /** The dog found in reach, unless it has been set off since: by the player or by itself. */
  get #teasable(): Dog | null {
    return this.#dog && this.#encounters.canTease(this.#dog) ? this.#dog : null;
  }

  /** Id of the notice being read. */
  get openNotice(): string | null {
    return this.#open?.id ?? null;
  }

  /** One step: finds the target for where the player is now. */
  update(dt: number, player: Point3): void {
    const open = this.#open;
    if (open) {
      this.#openTimer -= dt;
      const away = Math.hypot(player.x - open.x, player.z - open.z) > this.#config.noticeRange;
      if (away || this.#openTimer <= 0) this.#open = null;
    }

    let nearest = Infinity;
    this.#dog = null;
    this.#notice = null;
    for (const notice of this.#notices) {
      const distance = Math.hypot(player.x - notice.x, player.z - notice.z);
      if (distance > notice.radius || distance >= nearest) continue;
      nearest = distance;
      this.#notice = notice;
    }
    // After a respawn the dogs have not looked yet: none of them is a target for this step.
    const settling = this.#settling;
    this.#settling = false;
    if (settling) return;
    for (const dog of this.#dogs) {
      // From where the two are now, not from what the dog sensed a step ago.
      const { position } = dog.body;
      const distance = Math.hypot(player.x - position.x, player.z - position.z);
      if (distance > this.#config.teaseRange || distance >= nearest) continue;
      if (!dog.brain.seesPlayer || !this.#encounters.canTease(dog)) continue;
      nearest = distance;
      this.#dog = dog;
      this.#notice = null;
    }
  }

  /** Carries out the action. Returns what was done; null if there was nothing to do. */
  trigger(player: Point3): InteractionAction | null {
    const { action } = this;
    const dog = this.#teasable;
    if (dog) return this.#encounters.tease(dog, player) ? 'tease' : null;
    if (action === 'read') {
      this.#open = this.#notice;
      this.#openTimer = this.#config.noticeDuration;
    } else if (action === 'close') {
      this.#open = null;
    }
    return action;
  }

  /**
   * The player has been moved elsewhere, e.g. back to the spawn: whatever was being read is put
   * away and nothing is in reach until the next step has looked again.
   */
  reset(): void {
    this.#open = null;
    this.#dog = null;
    this.#notice = null;
    this.#settling = true;
  }

  describe(info: Record<string, number | string | boolean>): void {
    info.prompt = this.action ?? '';
    info['prompt.target'] = this.target ?? '';
    info.notice = this.openNotice ?? '';
  }
}
