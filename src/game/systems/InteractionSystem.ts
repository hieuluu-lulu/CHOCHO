import { BICYCLE_CONFIG } from '../../data/bicycle';
import { ENCOUNTER_CONFIG, type EncounterConfig } from '../../data/encounters';
import type { PastimeAction } from '../../data/pastimes';
import { STORY_CONFIG, type SpeakerId } from '../../data/story';
import type { Dog } from '../entities/Dog/Dog';
import type { InteractionAction } from '../GameplayHud';
import type { Point3 } from '../physics/CollisionWorld';
import type { EncounterSystem, RunRoute } from './EncounterSystem';
import { NO_LOANS, type Loans } from './Loans';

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
  readonly villagers: readonly { readonly placement: { id: SpeakerId; x: number; z: number } }[];
  readonly active: boolean;
  /** Whether somebody is being woken up for a talk; nobody is if left out. */
  readonly rousing?: boolean;
  /** Whether a talk can begin now. */
  readonly ready: boolean;
  /** Whether what somebody has to say moves the story on. */
  hasNews(id: string): boolean;
  /** Whether somebody is not at their place; everybody is if left out. */
  isAway?(id: SpeakerId): boolean;
  /** Whether they are in bed, and have to be woken up first; nobody is if left out. */
  isAsleep?(id: string): boolean;
  /** Whether they are at home behind their door; nobody is if left out. */
  isIndoors?(id: string): boolean;
}

/** What there is to do besides; a `PastimeSystem` is one. */
export interface Pastimes {
  /** Whether the player is in the middle of something: then only that has a say. */
  readonly active: boolean;
  readonly action: PastimeAction | null;
  readonly target: string | null;
  /** What the action costs, or brings in, in đồng; nothing for most. */
  readonly amount?: number | null;
  /** Looks for something to begin. Returns how far it is; Infinity if there is nothing. */
  look(player: Point3, riding: boolean): number;
}

/** The seat behind a friend; a `PillionSystem` is one. */
export interface Pillion {
  /** Whether the player sits there. */
  readonly riding: boolean;
  /** The name of the friend behind whom they could get on, as of the last look. */
  readonly target: string | null;
  /** Looks for a friend with room. Returns how far they are; Infinity if there is nobody. */
  look(player: Point3): number;
}

const NO_PILLION: Pillion = { riding: false, target: null, look: () => Infinity };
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
 * can be got onto, and that of somebody else be asked for; somebody of the village can be talked to; at its post a run can be started.
 * From the saddle only dogs count, from further away, since the bell carries, and on a run that
 * is ridden the next marker; whoever sits behind a friend waves at the dogs from there. With
 * nothing in reach there is no target, and the scene falls back to a wave, or to the bell.
 * Getting onto a bicycle, talking, the bell and whatever belongs to a pastime are left to the
 * caller, who knows what else they take.
 */
export class InteractionSystem {
  readonly #dogs: readonly Dog[];
  readonly #notices: readonly AreaNotice[];
  readonly #encounters: EncounterSystem;
  readonly #config: EncounterConfig;
  readonly #ride: Ride;
  readonly #people: People;
  readonly #pastimes: Pastimes;
  readonly #pillion: Pillion;
  readonly #loans: Loans;
  /** Whether a pastime is the nearest thing in reach. */
  #pastime = false;
  #person: string | null = null;
  #dog: Dog | null = null;
  #bicycle = false;
  /** Whether a friend with room behind them is the nearest thing in reach. */
  #rack = false;
  /** Whether a bicycle that can be borrowed is. */
  #loan = false;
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
    pillion: Pillion = NO_PILLION,
    loans: Loans = NO_LOANS,
  ) {
    this.#dogs = dogs;
    this.#notices = notices;
    this.#encounters = encounters;
    this.#ride = ride;
    this.#people = people;
    this.#config = config;
    this.#pastimes = pastimes;
    this.#pillion = pillion;
    this.#loans = loans;
  }

  /** How one gets to speak to somebody. */
  #addressing(id: string): 'talk' | 'wake' | 'knock' {
    if (this.#people.isAsleep?.(id) === true) return 'wake';
    return this.#people.isIndoors?.(id) === true ? 'knock' : 'talk';
  }

  /** What interacting would do now; null with nothing in reach. */
  get action(): InteractionAction | null {
    // Whoever listens to somebody does nothing else.
    if (this.#people.active || this.#people.rousing === true) return null;
    // Nor does whoever has just asked for a bicycle, until there is an answer.
    if (this.#loans.asking) return null;
    // Whatever stands around waits until the hands are free again.
    if (this.#handed && this.#open) return 'close';
    if (this.#pastimes.active) return this.#pastimes.action;
    if (this.#ride.riding && this.#encounters.bellInReach) return 'bell';
    if (this.#teasable) return this.#ride.riding ? 'ring' : 'tease';
    if (this.#talkable !== null) return this.#addressing(this.#talkable);
    if (this.canBegin) return this.#pastimes.action;
    if (this.run) return 'run';
    if (this.#friend !== null) return 'hop';
    if (this.#mountable) return 'mount';
    if (this.#borrowable) return this.#loans.lender === null ? 'borrow' : 'borrowFrom';
    if (this.#notice) return this.#notice === this.#open ? 'close' : 'read';
    return null;
  }

  /** Whom or what the action is about: the name of a dog or a friend, or the id of anything else. */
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
    if (this.#friend !== null) return this.#friend;
    if (this.#mountable) return BICYCLE_TARGET;
    if (this.#borrowable) return this.#loans.lender ?? BICYCLE_TARGET;
    return this.#notice?.id ?? null;
  }

  /** What the action costs, or brings in; null where no money changes hands. */
  get amount(): number | null {
    const { action } = this;
    return action !== null && action === this.#pastimes.action
      ? (this.#pastimes.amount ?? null)
      : null;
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
    return !this.#seated && this.#encounters.canStartRun ? this.#run : null;
  }

  /** The friend behind whom the player can get on now: nobody is carried away from a dog. */
  get #friend(): string | null {
    return this.#rack && this.#isFree ? this.#pillion.target : null;
  }

  /** Whether the player sits on a bicycle, their own or a friend's. */
  get #seated(): boolean {
    return this.#ride.riding || this.#pillion.riding;
  }

  /** Whether there is a bicycle in reach to get onto; not on a run that goes on foot. */
  get #mountable(): boolean {
    const { run } = this.#encounters;
    return this.#bicycle && !this.#seated && (!run || run.bicycle !== undefined);
  }

  /** Whether there is one to ask for; nobody stops for that with a dog after them, or on a run. */
  get #borrowable(): boolean {
    return this.#loan && !this.#seated && this.#isFree;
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
    this.#rack = false;
    this.#loan = false;
    this.#run = null;
    this.#person = null;
    this.#pastime = false;
    const { riding, bicycle } = this.#ride;
    // Whoever is carried by a friend leaves everything but the dogs to them.
    const carried = this.#pillion.riding;
    const seated = riding || carried;
    // Nobody reads a board from the saddle.
    for (const notice of seated ? NO_NOTICES : this.#notices) {
      const distance = Math.hypot(player.x - notice.x, player.z - notice.z);
      if (distance > notice.radius || distance >= nearest) continue;
      nearest = distance;
      this.#notice = notice;
    }
    if (bicycle && !carried && this.#ride.canMount(player)) {
      const { x, z } = bicycle.position;
      const distance = Math.hypot(player.x - x, player.z - z);
      if (distance < nearest) {
        nearest = distance;
        this.#bicycle = true;
        this.#notice = null;
      }
    }
    const loan = seated ? Infinity : this.#loans.look(player);
    if (loan < nearest) {
      nearest = loan;
      this.#loan = true;
      this.#notice = null;
      this.#bicycle = false;
    }
    const rack = seated ? Infinity : this.#pillion.look(player);
    if (rack < nearest) {
      nearest = rack;
      this.#rack = true;
      this.#notice = null;
      this.#bicycle = false;
      this.#loan = false;
    }
    for (const run of seated ? NO_RUNS : this.#encounters.runs) {
      const distance = Math.hypot(player.x - run.start.x, player.z - run.start.z);
      if (distance > this.#config.runStartRange || distance >= nearest) continue;
      nearest = distance;
      this.#run = run;
      this.#notice = null;
      this.#bicycle = false;
      this.#rack = false;
      this.#loan = false;
    }
    const pastime = carried ? Infinity : this.#pastimes.look(player, riding);
    if (pastime < nearest) {
      nearest = pastime;
      this.#pastime = true;
      this.#notice = null;
      this.#bicycle = false;
      this.#rack = false;
      this.#loan = false;
      this.#run = null;
    }
    // Nobody holds a conversation from the saddle either.
    // Of two who stand together the one with something new to say comes first, not the nearer.
    let news = false;
    for (const { placement } of seated ? NO_PEOPLE.villagers : this.#people.villagers) {
      const distance = Math.hypot(player.x - placement.x, player.z - placement.z);
      if (distance > STORY_CONFIG.talkRange || this.#people.isAway?.(placement.id)) continue;
      const hasNews = this.#people.hasNews(placement.id);
      const comesFirst = this.#person !== null && hasNews !== news ? hasNews : distance < nearest;
      if (!comesFirst) continue;
      news = hasNews;
      nearest = distance;
      this.#person = placement.id;
      this.#pastime = false;
      this.#notice = null;
      this.#bicycle = false;
      this.#rack = false;
      this.#loan = false;
      this.#run = null;
    }
    const reach = seated ? BICYCLE_CONFIG.bellRange : this.#config.teaseRange;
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
      this.#rack = false;
      this.#loan = false;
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
    this.#rack = false;
    this.#loan = false;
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
