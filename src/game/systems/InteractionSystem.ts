import { BICYCLE_CONFIG } from '../../data/bicycle';
import { ENCOUNTER_CONFIG, type EncounterConfig } from '../../data/encounters';
import type { PastimeAction } from '../../data/pastimes';
import { STORY_CONFIG } from '../../data/story';
import type { Dog } from '../entities/Dog/Dog';
import type { InteractionAction } from '../GameplayHud';
import type { Point3 } from '../physics/CollisionWorld';
import type { EncounterSystem, RunRoute } from './EncounterSystem';

/** Something to read: a board or a sign. Its text belongs to the UI and is found by `id`. */
export interface AreaNotice {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  /** It can be read from this close. */
  readonly radius: number;
}

/** What the interactions need to know of the bicycle; a `RideSystem` is one. */
export interface Ride {
  readonly riding: boolean;
  readonly bicycle: { readonly position: Point3 } | null;
  canMount(player: Point3): boolean;
}

/** Whom there is to talk to, and whether a talk is going on; a `StorySystem` is one. */
export interface People {
  readonly villagers: readonly { readonly placement: { id: string; x: number; z: number } }[];
  readonly active: boolean;
  /** Whether a talk can begin now. */
  readonly ready: boolean;
  /** Whether what somebody has to say moves the story on. */
  hasNews(id: string): boolean;
}

/** What there is to do besides; a `PastimeSystem` is one. */
export interface Pastimes {
  /** Whether the player is in the middle of something: then only that has a say. */
  readonly active: boolean;
  readonly action: PastimeAction | null;
  readonly target: string | null;
  /** Looks for something to begin. Returns how far it is; Infinity if there is nothing. */
  look(player: Point3, riding: boolean): number;
}

const NO_PASTIMES: Pastimes = { active: false, action: null, target: null, look: () => Infinity };
const NO_PEOPLE: People = { villagers: [], active: false, ready: false, hasNews: () => false };
const NO_NOTICES: readonly AreaNotice[] = [];
const NO_RUNS: readonly RunRoute[] = [];
const NO_RIDE: Ride = { riding: false, bicycle: null, canMount: () => false };
/** What a prompt calls the bicycle; the UI has the words for it. */
export const BICYCLE_TARGET = 'bicycle';

/**
 * Works out what "interact" means where the player stands: the nearest thing in reach decides.
 * A dog that sees the player can be teased; a notice can be read and put away again; the bicycle
 * can be got onto; somebody of the village can be talked to; at its post a run can be started.
 * From the saddle only dogs count, from further away, since the bell carries, and on a run that
 * is ridden the next marker. With nothing in reach there is no target, and the scene falls back
 * to a wave, or to the bell. Getting onto the bicycle, talking, the bell and whatever belongs to a
 * pastime are left to the caller, who knows what else they take.
 */
export class InteractionSystem {
  readonly #dogs: readonly Dog[];
  readonly #notices: readonly AreaNotice[];
  readonly #encounters: EncounterSystem;
  readonly #config: EncounterConfig;
  readonly #ride: Ride;
  readonly #people: People;
  readonly #pastimes: Pastimes;
  /** Whether a pastime is the nearest thing in reach. */
  #pastime = false;
  #person: string | null = null;
  #dog: Dog | null = null;
  #bicycle = false;
  #run: RunRoute | null = null;
  #notice: AreaNotice | null = null;
  #open: AreaNotice | null = null;
  /** Whether what is being read was handed to the player, and hangs nowhere. */
  #handed = false;
  #openTimer = 0;
  /** Seconds since it was handed over. */
  #heldFor = 0;
  /** Set when the player has just been moved: what the dogs sense is from before that. */
  #settling = false;

  constructor(
    dogs: readonly Dog[],
    notices: readonly AreaNotice[],
    encounters: EncounterSystem,
    ride: Ride = NO_RIDE,
    people: People = NO_PEOPLE,
    config: EncounterConfig = ENCOUNTER_CONFIG,
    pastimes: Pastimes = NO_PASTIMES,
  ) {
    this.#dogs = dogs;
    this.#notices = notices;
    this.#encounters = encounters;
    this.#ride = ride;
    this.#people = people;
    this.#config = config;
    this.#pastimes = pastimes;
  }

  /** What interacting would do now; null with nothing in reach. */
  get action(): InteractionAction | null {
    // Whoever listens to somebody does nothing else.
    if (this.#people.active) return null;
    // Whatever stands around waits until the hands are free again.
    if (this.#handed && this.#open) return 'close';
    if (this.#pastimes.active) return this.#pastimes.action;
    if (this.#ride.riding && this.#encounters.bellInReach) return 'bell';
    if (this.#teasable) return this.#ride.riding ? 'ring' : 'tease';
    if (this.#talkable !== null) return 'talk';
    if (this.canBegin) return this.#pastimes.action;
    if (this.run) return 'run';
    if (this.#mountable) return 'mount';
    if (this.#notice) return this.#notice === this.#open ? 'close' : 'read';
    return null;
  }

  /** Whom or what the action is about: a dog's name or the id of anything else. */
  get target(): string | null {
    if (this.#handed && this.#open) return this.#open.id;
    if (this.#pastimes.active) return this.#pastimes.target;
    const { run } = this.#encounters;
    if (run && this.#ride.riding && this.#encounters.bellInReach) return run.id;
    const dog = this.#teasable;
    if (dog) return dog.profile.displayName;
    if (this.#talkable !== null) return this.#talkable;
    if (this.canBegin) return this.#pastimes.target;
    if (this.run) return this.run.id;
    if (this.#mountable) return BICYCLE_TARGET;
    return this.#notice?.id ?? null;
  }

  /**
   * Hands the player something to read that is nowhere to be found, like a postcard. They keep it
   * in their hand until they put it away, with the button or by walking off.
   */
  hand(id: string, { x, z }: Point3): void {
    this.#open = { id, x, z, radius: this.#config.noticeRange };
    this.#handed = true;
    this.#openTimer = Infinity;
    this.#heldFor = 0;
  }

  /** The dog found in reach, unless it has been set off since: by the player or by itself. */
  get #teasable(): Dog | null {
    return this.#dog && this.#encounters.canTease(this.#dog) ? this.#dog : null;
  }

  /** Whoever is in reach and can be spoken to now. */
  get #talkable(): string | null {
    return this.#people.ready && this.#isFree ? this.#person : null;
  }

  /** Whether a pastime can be begun, or gone on with, here and now. */
  get canBegin(): boolean {
    return this.#pastimes.active || (this.#pastime && this.#isFree);
  }

  /** The run whose post is in reach, if it can be started now: one game at a time. */
  get run(): RunRoute | null {
    return !this.#ride.riding && this.#encounters.canStartRun ? this.#run : null;
  }

  /** Whether there is a bicycle in reach to get onto; not on a run that goes on foot. */
  get #mountable(): boolean {
    const { run } = this.#encounters;
    return this.#bicycle && !this.#ride.riding && (!run || run.bicycle !== undefined);
  }

  /** Not with a dog after them, nor on a run; a dog that only runs ahead can be left to it. */
  get #isFree(): boolean {
    const { kind } = this.#encounters;
    return kind === 'none' || kind === 'pursuit';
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
      this.#heldFor += dt;
      const away = Math.hypot(player.x - open.x, player.z - open.z) > this.#config.noticeRange;
      if (away || this.#openTimer <= 0) this.#open = null;
    }

    let nearest = Infinity;
    this.#dog = null;
    this.#notice = null;
    this.#bicycle = false;
    this.#run = null;
    this.#person = null;
    this.#pastime = false;
    const { riding, bicycle } = this.#ride;
    // Nobody reads a board from the saddle.
    for (const notice of riding ? NO_NOTICES : this.#notices) {
      const distance = Math.hypot(player.x - notice.x, player.z - notice.z);
      if (distance > notice.radius || distance >= nearest) continue;
      nearest = distance;
      this.#notice = notice;
    }
    if (bicycle && this.#ride.canMount(player)) {
      const { x, z } = bicycle.position;
      const distance = Math.hypot(player.x - x, player.z - z);
      if (distance < nearest) {
        nearest = distance;
        this.#bicycle = true;
        this.#notice = null;
      }
    }
    for (const run of riding ? NO_RUNS : this.#encounters.runs) {
      const distance = Math.hypot(player.x - run.start.x, player.z - run.start.z);
      if (distance > this.#config.runStartRange || distance >= nearest) continue;
      nearest = distance;
      this.#run = run;
      this.#notice = null;
      this.#bicycle = false;
    }
    const pastime = this.#pastimes.look(player, riding);
    if (pastime < nearest) {
      nearest = pastime;
      this.#pastime = true;
      this.#notice = null;
      this.#bicycle = false;
      this.#run = null;
    }
    // Nobody holds a conversation from the saddle either.
    // Of two who stand together the one with something new to say comes first, not the nearer.
    let news = false;
    for (const { placement } of riding ? NO_PEOPLE.villagers : this.#people.villagers) {
      const distance = Math.hypot(player.x - placement.x, player.z - placement.z);
      if (distance > STORY_CONFIG.talkRange) continue;
      const hasNews = this.#people.hasNews(placement.id);
      const comesFirst = this.#person !== null && hasNews !== news ? hasNews : distance < nearest;
      if (!comesFirst) continue;
      news = hasNews;
      nearest = distance;
      this.#person = placement.id;
      this.#pastime = false;
      this.#notice = null;
      this.#bicycle = false;
      this.#run = null;
    }
    const reach = riding ? BICYCLE_CONFIG.bellRange : this.#config.teaseRange;
    // After a respawn the dogs have not looked yet: none of them is a target for this step.
    const settling = this.#settling;
    this.#settling = false;
    if (settling) return;
    for (const dog of this.#dogs) {
      // From where the two are now, not from what the dog sensed a step ago.
      const { position } = dog.body;
      const distance = Math.hypot(player.x - position.x, player.z - position.z);
      if (distance > reach || distance >= nearest) continue;
      if (!dog.brain.seesPlayer || !this.#encounters.canTease(dog)) continue;
      nearest = distance;
      this.#dog = dog;
      this.#notice = null;
      this.#bicycle = false;
      this.#run = null;
      this.#person = null;
      this.#pastime = false;
    }
  }

  /**
   * Carries out the action. Returns what was done; null if there was nothing to do. Getting onto
   * the bicycle is left to the caller, who knows what else that takes.
   */
  trigger(player: Point3): InteractionAction | null {
    const { action, run } = this;
    if (action === 'bell' || this.#pastimes.active) return action;
    if (this.#handed && action === 'close') {
      // A press too many after the last word does not put away what has just been handed over.
      if (this.#heldFor >= STORY_CONFIG.talkPause) this.#open = null;
      return action;
    }
    const dog = this.#teasable;
    if (dog) return this.#encounters.tease(dog, player) ? action : null;
    if (action === 'run' && run) return this.#encounters.startRun(run) ? action : null;
    if (action === 'read') {
      this.#open = this.#notice;
      this.#handed = false;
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
    this.#bicycle = false;
    this.#run = null;
    this.#person = null;
    this.#pastime = false;
    this.#settling = true;
  }

  describe(info: Record<string, number | string | boolean>): void {
    info.prompt = this.action ?? '';
    info['prompt.target'] = this.target ?? '';
    info.notice = this.openNotice ?? '';
  }
}
