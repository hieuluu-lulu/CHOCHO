import { Vector3 } from 'three';
import type { DogRow } from '../../../../shared/village';
import { DOG_AI_CONFIG, type DogProfile } from '../../../data/dogs';
import { PLAYER_CONFIG } from '../../../data/playerConfig';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld, Point3 } from '../../physics/CollisionWorld';
import type { NavigationSystem } from '../../systems/NavigationSystem';
import { DogBody } from './DogBody';
import { DogBrain, type DogSenses, type TransitionListener } from './DogBrain';
import type { DogDuty } from './dogDuty';
import { DogNavigator } from './DogNavigator';
import { DOG_STATES, type DogState } from './DogState';

/** The player as dogs perceive it; a `PlayerController` is one. */
export interface PlayerPresence {
  /** Feet position. */
  readonly position: Point3;
  readonly horizontalSpeed: number;
  /** Whether they are on a bicycle. */
  readonly riding?: boolean;
  /** Whether a dog knows them for now, and lets them pass; none does if left out. */
  readonly isFamiliarTo?: (dog: DogProfile) => boolean;
  /** Whether a dog has them by the shorts. */
  readonly held?: boolean;
  /**
   * Where on the bank a dog can look down at them while they are in a ditch; null while they are
   * not, or have climbed out and shaken themselves.
   */
  readonly bank?: Spot | null;
}

/** Where a dog lives: it starts there, strolls around it and returns to it. */
export interface DogPlacement {
  readonly profile: DogProfile;
  readonly x: number;
  readonly z: number;
  /** Facing at the start, in radians; 0 looks along negative Z. */
  readonly facing: number;
  /** How it finds its way, if it lives out of reach of the area's own navigation. */
  readonly nav?: NavigationSystem;
}

/** Dogs look for the player's head, so that a low prop in between does not hide the player. */
const PLAYER_SIGHT_HEIGHT = 0.8;
/** Whoever sets off a dog that another window thinks for gets it within so many seconds, or not. */
const WISH_TIME = 1.2;

/** What the player did to a dog that another window thinks for: it reacts once it thinks here. */
interface Wish {
  readonly kind: 'tease' | 'inspect' | 'mind';
  readonly x: number;
  readonly z: number;
  left: number;
  asked: boolean;
}

/**
 * One dog in the simulation: a brain that decides, a navigator that finds the way and a body that
 * moves. It has no mesh; `DogCharacter` shows it. Among friends another window may do all that
 * for it: then it goes where it is told (`follow`), until it is this one's again (`adopt`).
 */
export class Dog {
  readonly profile: DogProfile;
  readonly home: Readonly<Spot>;
  readonly body: DogBody;
  readonly brain: DogBrain;
  readonly navigator: DogNavigator;
  readonly #world: CollisionWorld;
  readonly #senses: DogSenses = {
    playerX: 0,
    playerZ: 0,
    playerSpeed: 0,
    distance: Infinity,
    visible: false,
    reachable: true,
    riding: false,
    familiar: false,
    held: false,
    bank: null,
  };
  readonly #eye = new Vector3();
  readonly #mark = new Vector3();
  /** State whose journey the navigator is on. */
  #journeyState: DogState;
  /** What the window that thinks for it says it looks at. */
  #toldAttention: number | null = null;
  #wish: Wish | null = null;
  /** A sandal has landed beside it while it was after somebody else. */
  #lure: Spot | null = null;

  constructor(
    world: CollisionWorld,
    nav: NavigationSystem,
    placement: DogPlacement,
    random: () => number,
    onTransition?: TransitionListener,
  ) {
    const { profile, x, z, facing } = placement;
    this.#world = world;
    this.profile = profile;
    this.home = { x, z };
    this.body = new DogBody(world, profile, x, z, facing);
    this.brain = new DogBrain(profile, this.home, nav, random, onTransition);
    this.navigator = new DogNavigator(nav);
    this.#journeyState = this.brain.state;
  }

  /** Whether it is asleep: at night, or when it nods off, once it has nothing else to do. */
  get asleep(): boolean {
    return (this.brain.drowsy || this.brain.duty?.naps === true) && this.#rests;
  }

  /** Whether it lies there wide awake: because that is its place, or because it is full and happy. */
  get lies(): boolean {
    return (this.brain.duty?.lies === true || this.brain.content) && this.#rests && !this.asleep;
  }

  get #rests(): boolean {
    return this.brain.state === 'IDLE' && this.body.speed < 0.05;
  }

  /** What it guards, and what that has it do; see `PackWatch`. Null while it guards nothing. */
  set duty(duty: DogDuty | null) {
    this.brain.duty = duty;
  }

  /** Something to eat for it, and its place there; and for so many seconds nobody has to fear it. */
  treat(place: Readonly<Spot>, dish: Readonly<Spot>, content: number): void {
    this.brain.treat(place, dish, content);
  }

  /** Horizontal distance to the player, as of the last step. */
  get playerDistance(): number {
    return this.#senses.distance;
  }

  /**
   * Bearing of the player against the dog's facing while the dog has the player in sight, or of
   * whatever else it minds, in radians, positive to the left; null while there is nothing to look at.
   */
  get attention(): number | null {
    if (this.mirrored) return this.#toldAttention;
    const { focus, seesPlayer } = this.brain;
    if (focus) return this.body.bearingTo(focus.x, focus.z);
    if (!seesPlayer) return null;
    return this.body.bearingTo(this.#senses.playerX, this.#senses.playerZ);
  }

  /** One step. The line of sight is only tested when `checkSight` is set; it is the costly part. */
  update(dt: number, player: PlayerPresence, checkSight: boolean): void {
    this.#sense(player, checkSight);
    const senses = this.#senses;
    const { position } = this.body;
    const { brain, navigator } = this;
    const travel = brain.state === this.#journeyState ? navigator.status : 'idle';
    brain.update(dt, senses, position.x, position.z, travel);
    if (brain.state !== this.#journeyState) {
      // Every state plans its journeys from scratch.
      navigator.stop();
      this.#journeyState = brain.state;
    }
    this.#carryOut(dt);
  }

  /** Whether another window thinks for it. */
  get mirrored(): boolean {
    return this.brain.mirrored;
  }

  /**
   * One step as another window tells it; without anything told yet it comes to rest. Returns the
   * state it was in if that has changed, else null.
   */
  follow(
    dt: number,
    told: Readonly<DogRow> | null,
    player: PlayerPresence,
    checkSight: boolean,
  ): DogState | null {
    this.#sense(player, checkSight);
    if (this.#wish) {
      this.#wish.left -= dt;
      if (this.#wish.left <= 0) this.#wish = null;
    }
    if (told) this.body.follow(told);
    else this.body.halt(dt);
    this.#toldAttention = told?.watches === 1 ? told.attention : null;
    const mood = told && {
      state: DOG_STATES[told.state] ?? 'IDLE',
      trophy: told.trophy === 1,
      loose: told.loose === 1,
      ran: told.ran === 1,
      spent: told.spent === 1,
    };
    return this.brain.mirror(dt, mood, this.#senses);
  }

  /** It is this window's again, and does now what the player wanted of it a moment ago. */
  adopt(): void {
    if (!this.mirrored) return;
    this.brain.awake();
    this.navigator.stop();
    this.#journeyState = this.brain.state;
    this.#lure = null;
    const wish = this.#wish;
    this.#wish = null;
    if (wish?.kind === 'tease') this.brain.tease(wish.x, wish.z);
    else if (wish?.kind === 'inspect') this.brain.inspect(wish.x, wish.z);
  }

  /** Whether the player wants something of it that takes this window to think for it. True once. */
  takeWish(): boolean {
    if (!this.#wish || this.#wish.asked) return false;
    this.#wish.asked = true;
    return true;
  }

  /** The sandal that is to take its mind off somebody else. Returned once. */
  takeLure(): Spot | null {
    const lure = this.#lure;
    this.#lure = null;
    return lure;
  }

  /** Writes down what the other windows need to show it. */
  describeTo(row: DogRow): void {
    const { body, brain, attention } = this;
    row.x = body.position.x;
    row.z = body.position.z;
    row.facing = body.facing;
    row.speed = body.speed;
    row.turnSpeed = body.turnSpeed;
    row.state = DOG_STATES.indexOf(brain.state);
    row.watches = attention === null ? 0 : 1;
    row.attention = attention ?? 0;
    row.trophy = brain.hasTrophy ? 1 : 0;
    row.loose = brain.canBeTeased ? 1 : 0;
    row.ran = brain.hasRun ? 1 : 0;
    row.spent = brain.spent ? 1 : 0;
  }

  #sense(player: PlayerPresence, checkSight: boolean): void {
    const { position } = this.body;
    const target = player.position;
    const senses = this.#senses;
    senses.playerX = target.x;
    senses.playerZ = target.z;
    senses.playerSpeed = player.horizontalSpeed;
    senses.riding = player.riding === true;
    senses.familiar = player.isFamiliarTo?.(this.profile) === true;
    senses.held = player.held === true;
    senses.bank = player.bank ?? null;
    senses.distance = Math.hypot(target.x - position.x, target.z - position.z);
    const above = target.y - this.#world.terrainHeight(target.x, target.z);
    senses.reachable = above <= DOG_AI_CONFIG.reachHeight;
    if (checkSight) {
      this.#eye.set(position.x, position.y + this.profile.eyeHeight, position.z);
      this.#mark.set(target.x, target.y + PLAYER_CONFIG.height * PLAYER_SIGHT_HEIGHT, target.z);
      senses.visible = this.#world.hasLineOfSight(this.#eye, this.#mark);
    }
  }

  /** The player is out of play for now, e.g. back at the safe spawn. */
  releasePlayer(): void {
    this.brain.releasePlayer();
  }

  /** Whether the dog is at peace, so that the player can set it off. */
  get canBeTeased(): boolean {
    return this.brain.canBeTeased;
  }

  /** Whether the dog barks because the player teased it. */
  get teased(): boolean {
    return this.brain.teased;
  }

  /** The player, at the given spot, sets the dog off. Returns false if the dog is busy. */
  tease(playerX: number, playerZ: number): boolean {
    if (this.mirrored) return this.#ask('tease', playerX, playerZ);
    return this.brain.tease(playerX, playerZ);
  }

  /**
   * It has to do with the player of this window from now on, which is to think for it: it goes on
   * with what it does until its duty has something else for it. True if that is so already.
   */
  mind(): boolean {
    if (!this.mirrored) return true;
    if (this.#wish === null) this.#ask('mind', 0, 0);
    return false;
  }

  /** Whether a sandal that lands near the dog would take it off what it is doing. */
  get mindsSandals(): boolean {
    return this.brain.mindsSandals;
  }

  /** A sandal has landed at this spot, beside the dog. Returns false if it does not care. */
  inspect(sandalX: number, sandalZ: number): boolean {
    if (this.mirrored) {
      if (!this.mindsSandals) return false;
      if (this.canBeTeased) return this.#ask('inspect', sandalX, sandalZ);
      this.#lure = { x: sandalX, z: sandalZ };
      return true;
    }
    return this.brain.inspect(sandalX, sandalZ);
  }

  /** Has the dog, while it runs away, lead the player along a route and wait at its end. */
  leadAlong(route: readonly Spot[]): void {
    this.brain.leadAlong(route);
  }

  /** Ends the run along a route. */
  callOff(): void {
    this.brain.callOff();
  }

  /** Keeps in mind what the player did, for when this window thinks for the dog. */
  #ask(kind: Wish['kind'], x: number, z: number): boolean {
    if (!this.canBeTeased) return false;
    this.#wish = { kind, x, z, left: WISH_TIME, asked: false };
    return true;
  }

  /** Moves the body the way the brain intends. */
  #carryOut(dt: number): void {
    const { body, navigator } = this;
    const { intent } = this.brain;
    if (intent.action === 'rest') {
      navigator.stop();
      body.halt(dt);
      return;
    }
    if (intent.action === 'watch') {
      navigator.stop();
      body.turnTowards(dt, intent.x, intent.z);
      return;
    }

    navigator.travelTo(intent.x, intent.z, intent.arrive);
    navigator.update(dt, body.position.x, body.position.z);
    if (navigator.status === 'moving') {
      // Waypoints on the way are run through. It brakes for the goal, if the brain says so, and
      // for the last waypoint of a way that ends short of the goal.
      let standOff: number | null = null;
      if (navigator.isOnLastLeg) standOff = intent.standOff >= 0 ? intent.standOff : null;
      else if (navigator.isOnDeadEnd) standOff = 0;
      const { targetX, targetZ } = navigator;
      body.moveTowards(dt, targetX, targetZ, intent.speed, standOff, intent.leadSpeed);
    } else if (navigator.status === 'blocked') {
      // As close as it gets: keeps an eye on what it cannot reach.
      body.turnTowards(dt, intent.x, intent.z);
    } else {
      body.halt(dt);
    }
  }
}
