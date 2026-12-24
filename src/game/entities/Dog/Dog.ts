import { Vector3 } from 'three';
import { DOG_AI_CONFIG, type DogProfile } from '../../../data/dogs';
import { PLAYER_CONFIG } from '../../../data/playerConfig';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld, Point3 } from '../../physics/CollisionWorld';
import type { NavigationSystem } from '../../systems/NavigationSystem';
import { DogBody } from './DogBody';
import { DogBrain, type DogSenses, type TransitionListener } from './DogBrain';
import { DogNavigator } from './DogNavigator';
import type { DogState } from './DogState';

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

/**
 * One dog in the simulation: a brain that decides, a navigator that finds the way and a body that
 * moves. It has no mesh; `DogCharacter` shows it.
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
  };
  readonly #eye = new Vector3();
  readonly #mark = new Vector3();
  /** State whose journey the navigator is on. */
  #journeyState: DogState;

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

  /** Horizontal distance to the player, as of the last step. */
  get playerDistance(): number {
    return this.#senses.distance;
  }

  /**
   * Bearing of the player against the dog's facing while the dog has the player in sight, in
   * radians, positive to the left; null while there is nothing to look at.
   */
  get attention(): number | null {
    if (!this.brain.seesPlayer) return null;
    return this.body.bearingTo(this.#senses.playerX, this.#senses.playerZ);
  }

  /** One step. The line of sight is only tested when `checkSight` is set; it is the costly part. */
  update(dt: number, player: PlayerPresence, checkSight: boolean): void {
    const { position } = this.body;
    const target = player.position;
    const senses = this.#senses;
    senses.playerX = target.x;
    senses.playerZ = target.z;
    senses.playerSpeed = player.horizontalSpeed;
    senses.riding = player.riding === true;
    senses.familiar = player.isFamiliarTo?.(this.profile) === true;
    senses.held = player.held === true;
    senses.distance = Math.hypot(target.x - position.x, target.z - position.z);
    const above = target.y - this.#world.terrainHeight(target.x, target.z);
    senses.reachable = above <= DOG_AI_CONFIG.reachHeight;
    if (checkSight) {
      this.#eye.set(position.x, position.y + this.profile.eyeHeight, position.z);
      this.#mark.set(target.x, target.y + PLAYER_CONFIG.height * PLAYER_SIGHT_HEIGHT, target.z);
      senses.visible = this.#world.hasLineOfSight(this.#eye, this.#mark);
    }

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
    return this.brain.tease(playerX, playerZ);
  }

  /** Whether a sandal that lands near the dog would take it off what it is doing. */
  get mindsSandals(): boolean {
    return this.brain.mindsSandals;
  }

  /** A sandal has landed at this spot, beside the dog. Returns false if it does not care. */
  inspect(sandalX: number, sandalZ: number): boolean {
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
