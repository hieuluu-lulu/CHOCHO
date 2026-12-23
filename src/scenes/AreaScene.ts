import { Fog, MathUtils, PerspectiveCamera, Scene } from 'three';
import { BICYCLE_CONFIG } from '../data/bicycle';
import { ENCOUNTER_CONFIG } from '../data/encounters';
import { PALETTE } from '../data/palette';
import { fitVerticalFov } from '../game/camera/fitVerticalFov';
import { ThirdPersonCamera } from '../game/camera/ThirdPersonCamera';
import { DogDebugOverlay } from '../game/debug/DogDebugOverlay';
import { BicycleView } from '../game/entities/Bicycle/BicycleView';
import type { PlayerPresence } from '../game/entities/Dog/Dog';
import { DogPackView } from '../game/entities/Dog/DogPackView';
import { KeepsakeView } from '../game/entities/Keepsakes/KeepsakeView';
import { EncounterMarkers } from '../game/entities/Markers/EncounterMarkers';
import { PlayerAnimator, type PlayerMotion } from '../game/entities/Player/PlayerAnimator';
import { PlayerCharacter } from '../game/entities/Player/PlayerCharacter';
import { PlayerController } from '../game/entities/Player/PlayerController';
import { SandalView } from '../game/entities/Sandals/SandalView';
import type { EncounterResult, GameplayHud } from '../game/GameplayHud';
import type { PlayerActions } from '../game/input/PlayerActions';
import { DogAISystem } from '../game/systems/DogAISystem';
import { EncounterSystem } from '../game/systems/EncounterSystem';
import { ExplorationSystem } from '../game/systems/ExplorationSystem';
import { HudReporter } from '../game/systems/HudReporter';
import { InteractionSystem } from '../game/systems/InteractionSystem';
import { LessonSystem } from '../game/systems/LessonSystem';
import { NewsFeed } from '../game/systems/NewsFeed';
import { ProgressSystem } from '../game/systems/ProgressSystem';
import { RideSystem } from '../game/systems/RideSystem';
import { SandalSystem } from '../game/systems/SandalSystem';
import type { Area } from '../game/world/Area';
import { disposeObject3D } from '../utils/disposeObject3D';
import type { DebugInfo, GameScene } from './GameScene';
import { StoryStage } from './StoryStage';

const BASE_FOV = 50;
const MIN_HORIZONTAL_FOV = 48;
/**
 * Once the player has let go of the camera, it comes round to whoever speaks: over the listener's
 * shoulder, `offset` to the side, so that the listener is not in front of the speaker.
 */
const TALK_CAMERA = { delay: 0.4, rate: 2.4, offset: 0.55 } as const;
/** Fixes everything the dogs do at random. */
const DOG_SEED = 4;
/** What a player who has just been caught does: nothing, for a moment. */
const NO_INPUT: PlayerActions = {
  moveX: 0,
  moveY: 0,
  lookX: 0,
  lookY: 0,
  sprint: false,
  jumpPressed: false,
  interactPressed: false,
  throwPressed: false,
  skipPressed: false,
  resetPressed: false,
  pausePressed: false,
};

export interface AreaSceneOptions {
  /** Draws what the dogs know and intend into the world. */
  readonly debug?: boolean;
  /** Told what the HUD shows of the play, whenever that changes. */
  readonly onHud?: (hud: GameplayHud) => void;
  /** What the player has achieved. It outlives the scene; without one a visit starts from nothing. */
  readonly progress?: ProgressSystem;
}

/**
 * The player, the camera, the dogs and the chase games in an area. Everything that differs from
 * one place to the next comes with the `Area`; this is what they all have in common.
 *
 * Order of a step: the player moves, on foot or on the bicycle, "interact" and "throw" are
 * carried out, the dogs react to where the player has got to, the games judge what the dogs did,
 * sandals fly and land, what the player found is noted, the story goes on, and the HUD is told
 * what changed. Whoever listens to somebody stands still and does nothing else, until a dog has
 * something to say about it.
 */
export class AreaScene implements GameScene {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(BASE_FOV, 1, 0.1, 200);
  readonly #area: Area;
  readonly #character = new PlayerCharacter();
  readonly #animator = new PlayerAnimator();
  readonly #player: PlayerController;
  readonly #cameraRig: ThirdPersonCamera;
  readonly #dogs: DogAISystem;
  readonly #dogViews: DogPackView;
  readonly #dogOverlay: DogDebugOverlay | null;
  readonly #encounters: EncounterSystem;
  readonly #interactions: InteractionSystem;
  readonly #markers: EncounterMarkers;
  readonly #progress: ProgressSystem;
  readonly #exploration: ExplorationSystem;
  readonly #lessons: LessonSystem;
  readonly #news: NewsFeed;
  readonly #keepsakes: KeepsakeView;
  readonly #ride: RideSystem;
  readonly #sandals: SandalSystem;
  readonly #bicycleView: BicycleView | null;
  readonly #sandalView: SandalView;
  readonly #story: StoryStage;
  /** The player as the dogs and as the animation see them, on foot or in the saddle. */
  readonly #presence: PlayerPresence & PlayerMotion;
  readonly #hud: HudReporter | null;
  /** Seconds for which a player who was caught, or crashed, cannot go on. */
  #stumble = 0;
  /** Seconds since the player last turned the camera. */
  #sinceLook = 0;
  #time = 0;
  #previousTime = 0;

  constructor(area: Area, options: AreaSceneOptions = {}) {
    const { world, navigation } = area;
    this.#area = area;
    this.#player = new PlayerController(world, area.spawn);
    this.#cameraRig = new ThirdPersonCamera(this.camera, world);
    const progress = options.progress ?? new ProgressSystem();
    this.#progress = progress;
    this.#exploration = new ExplorationSystem(area.finds, progress);
    this.#lessons = new LessonSystem(progress);
    this.#news = new NewsFeed(progress);
    this.#keepsakes = new KeepsakeView(area.finds.keepsakes, (id) => progress.hasKeepsake(id));
    this.#encounters = new EncounterSystem(area.encounters, progress, this.#onResult);
    this.#dogs = new DogAISystem(world, navigation, area.dogs, DOG_SEED, (...change) => {
      this.#encounters.onDogTransition(...change);
      this.#sandals.onDogTransition(...change);
    });
    const player = this.#player;
    const ride = new RideSystem(world, area.bicycle, player);
    this.#ride = ride;
    this.#presence = {
      position: player.position,
      get horizontalSpeed() {
        return player.horizontalSpeed;
      },
      get grounded() {
        return player.grounded;
      },
      get riding() {
        return ride.riding;
      },
      get crank() {
        return ride.bicycle?.crank ?? 0;
      },
      get steering() {
        return ride.bicycle?.steering ?? 0;
      },
    };
    this.#sandals = new SandalSystem(world, this.#dogs.dogs, this.#encounters, (event) => {
      if (event === 'lured') this.#lessons.did('lure');
    });
    this.#story = new StoryStage(progress, area.story);
    this.#interactions = new InteractionSystem(
      this.#dogs.dogs,
      area.notices,
      this.#encounters,
      ride,
      this.#story.system,
    );
    this.#bicycleView = ride.bicycle ? new BicycleView(ride.bicycle) : null;
    this.#sandalView = new SandalView(this.#sandals.sandals);
    this.#character.object.rotation.order = 'YXZ';
    this.#markers = new EncounterMarkers(this.#encounters);
    this.#hud = options.onHud
      ? new HudReporter(
          {
            encounters: this.#encounters,
            interactions: this.#interactions,
            progress,
            news: this.#news,
            sandals: this.#sandals,
            ride,
            story: this.#story.system,
          },
          options.onHud,
        )
      : null;
    this.#dogViews = new DogPackView(this.#dogs.dogs);
    this.#dogOverlay = options.debug
      ? new DogDebugOverlay(navigation.graph, this.#dogs.dogs)
      : null;

    this.scene.fog = new Fog(PALETTE.skyHorizon, 34, 95);
    this.scene.add(
      area.object,
      this.#character.object,
      this.#dogViews.object,
      this.#markers.object,
      this.#keepsakes.object,
      this.#sandalView.object,
      this.#story.object,
    );
    if (this.#bicycleView) this.scene.add(this.#bicycleView.object);
    if (this.#dogOverlay) this.scene.add(this.#dogOverlay.object);
    this.respawnPlayer();
    this.interpolate(1);
    this.#hud?.report();
  }

  update(dt: number, actions: PlayerActions): void {
    this.#previousTime = this.#time;
    this.#time += dt;

    this.#cameraRig.look(actions.lookX, actions.lookY);
    this.#sinceLook = actions.lookX !== 0 || actions.lookY !== 0 ? 0 : this.#sinceLook + dt;
    // Caught: the player stands and flails for a moment. Looking around and resetting still work.
    const stumbling = this.#stumble > 0;
    this.#stumble = Math.max(this.#stumble - dt, 0);
    // Listening: "interact" and "skip" belong to the talk, and the player stands where they are.
    const listening = this.#story.listen(actions);
    const input = stumbling || listening ? NO_INPUT : actions;
    if (listening && this.#sinceLook >= TALK_CAMERA.delay) {
      const over = this.#player.facing + TALK_CAMERA.offset;
      this.#cameraRig.swingTowards(over, TALK_CAMERA.rate * dt);
    }
    const gotOff = this.#move(dt, input);
    this.#interactions.update(dt, this.#player.position);
    // Whoever gets off in this step does not get straight back on with the same breath.
    if (input.interactPressed && !gotOff) this.#interact();
    if (input.throwPressed) this.#throw();
    this.#animator.step(dt, this.#presence);

    if (this.#area.world.isOutOfBounds(this.#player.position)) {
      this.respawnPlayer();
    } else if (actions.resetPressed && this.#player.tryReset()) {
      this.#leavePlay();
      this.#snapCamera();
    } else {
      this.#cameraRig.follow(dt, this.#player.position);
    }

    // Dogs react to where the player has got to in this step.
    this.#dogs.update(dt, this.#presence);
    this.#encounters.update(dt, this.#player.position);
    this.#sandals.update(dt, this.#player.position);
    this.#exploration.update(this.#player.position);
    // Nobody is kept talking while a dog is after them. What was being said can be heard again.
    if (this.#encounters.kind !== 'none') this.#story.system.abort();
    this.#story.step(dt, this.#player.position);
    // The outcome of a game has the same place on the screen, and comes first.
    this.#news.update(dt, this.#encounters.result !== null);
    this.#dogViews.step(dt);
    this.#hud?.report();
  }

  interpolate(alpha: number): void {
    const { object } = this.#character;
    const time = MathUtils.lerp(this.#previousTime, this.#time, alpha);
    object.position.lerpVectors(this.#player.previousPosition, this.#player.position, alpha);
    this.#area.pose(time, object.position);
    const { bicycle } = this.#ride;
    // In the saddle the rider leans into a turn with the bicycle.
    object.rotation.set(0, this.#player.facingAt(alpha), bicycle?.ridden ? bicycle.lean : 0);
    object.visible = this.#cameraRig.hasRoomForTarget;
    this.#character.wear(this.#progress.outfit);
    this.#character.setSandals(this.#sandals.worn);
    this.#character.applyPose(this.#animator.pose);
    this.#bicycleView?.update(alpha, time, this.#ride.sinceBell);
    this.#sandalView.update(alpha, time, this.#progress.outfit);
    this.#dogViews.interpolate(alpha);
    this.#markers.update(time, alpha);
    this.#keepsakes.update(time);
    this.#story.interpolate(alpha, time, this.#cameraRig.yaw);
    this.#dogOverlay?.update(alpha);
    this.#cameraRig.apply(alpha);
    this.#dogViews.cull(this.camera);
    this.#story.cull(this.camera);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.fov = fitVerticalFov(aspect, BASE_FOV, MIN_HORIZONTAL_FOV);
    this.camera.updateProjectionMatrix();
  }

  respawnPlayer(): void {
    this.#player.respawn();
    this.#leavePlay();
    this.#snapCamera();
    this.#hud?.report();
  }

  restart(): void {
    this.respawnPlayer();
    this.#encounters.restart();
    this.#lessons.reset();
    this.#story.system.restart();
    this.#news.clear();
    this.#hud?.report();
  }

  debugInfo(): DebugInfo {
    const { position, horizontalSpeed, grounded, facing } = this.#player;
    const info: Record<string, number | string | boolean> = {
      x: position.x,
      y: position.y,
      z: position.z,
      speed: horizontalSpeed,
      grounded,
      facing,
      waving: this.#animator.waving,
      startled: this.#animator.startled,
      cameraYaw: this.#cameraRig.yaw,
      cameraPitch: this.#cameraRig.pitch,
      cameraDistance: this.#cameraRig.distance,
    };
    this.#dogs.describe(info);
    this.#encounters.describe(info);
    this.#interactions.describe(info);
    this.#ride.describe(info);
    this.#sandals.describe(info);
    this.#story.system.describe(info);
    this.#progress.describe(info);
    return info;
  }

  dispose(): void {
    this.#character.dispose();
    this.#dogViews.dispose();
    this.#markers.dispose();
    this.#keepsakes.dispose();
    this.#bicycleView?.dispose();
    this.#sandalView.dispose();
    this.#story.dispose();
    this.#dogOverlay?.dispose();
    disposeObject3D(this.scene);
    this.scene.clear();
  }

  /**
   * The player moves for one step: on the bicycle if they sit on one, else on their feet.
   * Returns whether they got off the bicycle in it.
   */
  #move(dt: number, input: PlayerActions): boolean {
    const ride = this.#ride;
    const yaw = this.#cameraRig.yaw;
    if (!ride.riding) {
      ride.update(dt, input, yaw);
      this.#player.step(dt, input, yaw);
      if (input !== NO_INPUT) this.#lessons.update(dt, input, this.#player);
      return false;
    }
    // Nobody jumps a bicycle like this one: the jump button is how one gets off it.
    if (input.jumpPressed) {
      ride.dismount();
      return true;
    }
    if (ride.update(dt, input, yaw)) this.#startle(BICYCLE_CONFIG.crashStumble);
    this.#lessons.ride(ride.distance);
    // Left alone, the camera comes round behind the rider, so that steering stays steering.
    const { cameraDelay, cameraRate } = BICYCLE_CONFIG;
    const bicycle = ride.bicycle;
    if (bicycle && bicycle.speed > 1 && this.#sinceLook >= cameraDelay)
      this.#cameraRig.swingTowards(bicycle.facing, cameraRate * dt);
    return false;
  }

  /**
   * "Interact": whatever is in reach decides what it does. With nothing there, a friendly wave,
   * or from the saddle a ring of the bell.
   */
  #interact(): void {
    const { target } = this.#interactions;
    const done = this.#interactions.trigger(this.#player.position);
    this.#lessons.greet();
    if (done === 'talk') {
      // Whoever speaks to somebody turns to them, with a wave.
      const yaw = target === null ? null : this.#story.talkTo(target, this.#player.position);
      if (yaw === null) return;
      this.#player.face(yaw);
      this.#animator.startWave();
    } else if (done === 'mount') {
      this.#ride.mount();
    } else if (this.#ride.riding) {
      this.#ride.ring();
      if (done === 'ring') this.#lessons.did('ring');
    } else if (done === null || done === 'tease') {
      // Teasing a dog is done by waving at it.
      this.#animator.startWave();
    }
  }

  /** Throws a sandal, if there is one left: where a dog is, else where the camera looks. */
  #throw(): void {
    const yaw = this.#sandals.throw(this.#player.position, this.#cameraRig.yaw);
    if (yaw === null) return;
    if (!this.#ride.riding) this.#player.face(yaw);
    this.#animator.startThrow();
    this.#lessons.did('throw');
  }

  /** The player is shaken for a moment: they flail, and nothing they press counts. */
  #startle(duration: number): void {
    this.#stumble = duration;
    this.#story.system.abort();
    // Nor does a jump that was pressed a moment before still come.
    this.#player.cancelBufferedJump();
    this.#animator.startStartle(duration);
  }

  /**
   * The player is back at the safe spot: a running game is given up, what was being read is put
   * away, and nobody is after the player any more.
   */
  #leavePlay(): void {
    this.#encounters.forfeit();
    this.#interactions.reset();
    this.#dogs.releasePlayer();
    this.#ride.reset();
    this.#sandals.reset();
    this.#story.system.abort();
    this.#stumble = 0;
    this.#animator.cancelStartle();
  }

  readonly #onResult = (result: EncounterResult): void => {
    if (result.outcome !== 'caught') return;
    this.#ride.halt();
    this.#startle(ENCOUNTER_CONFIG.stumbleDuration);
  };

  #snapCamera(): void {
    this.#cameraRig.snapTo(this.#player.position, this.#player.facing);
  }
}
