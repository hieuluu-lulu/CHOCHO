import { Fog, MathUtils, PerspectiveCamera, Scene } from 'three';
import { ENCOUNTER_CONFIG } from '../data/encounters';
import { PALETTE } from '../data/palette';
import { fitVerticalFov } from '../game/camera/fitVerticalFov';
import { ThirdPersonCamera } from '../game/camera/ThirdPersonCamera';
import { DogDebugOverlay } from '../game/debug/DogDebugOverlay';
import { DogPackView } from '../game/entities/Dog/DogPackView';
import { KeepsakeView } from '../game/entities/Keepsakes/KeepsakeView';
import { EncounterMarkers } from '../game/entities/Markers/EncounterMarkers';
import { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import { PlayerCharacter } from '../game/entities/Player/PlayerCharacter';
import { PlayerController } from '../game/entities/Player/PlayerController';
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
import type { Area } from '../game/world/Area';
import { disposeObject3D } from '../utils/disposeObject3D';
import type { DebugInfo, GameScene } from './GameScene';

const BASE_FOV = 50;
const MIN_HORIZONTAL_FOV = 48;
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
 * Order of a step: the player moves, "interact" is carried out, the dogs react to where the
 * player has got to, the games judge what the dogs did, what the player found is noted, and the
 * HUD is told what changed.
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
  readonly #hud: HudReporter | null;
  /** Seconds for which a player who was caught cannot walk on. */
  #stumble = 0;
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
    this.#dogs = new DogAISystem(
      world,
      navigation,
      area.dogs,
      DOG_SEED,
      this.#encounters.onDogTransition,
    );
    this.#interactions = new InteractionSystem(this.#dogs.dogs, area.notices, this.#encounters);
    this.#markers = new EncounterMarkers(this.#encounters);
    this.#hud = options.onHud
      ? new HudReporter(
          {
            encounters: this.#encounters,
            interactions: this.#interactions,
            progress,
            news: this.#news,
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
    );
    if (this.#dogOverlay) this.scene.add(this.#dogOverlay.object);
    this.respawnPlayer();
    this.interpolate(1);
    this.#hud?.report();
  }

  update(dt: number, actions: PlayerActions): void {
    this.#previousTime = this.#time;
    this.#time += dt;

    this.#cameraRig.look(actions.lookX, actions.lookY);
    // Caught: the player stands and flails for a moment. Looking around and resetting still work.
    const stumbling = this.#stumble > 0;
    this.#stumble = Math.max(this.#stumble - dt, 0);
    this.#player.step(dt, stumbling ? NO_INPUT : actions, this.#cameraRig.yaw);
    if (!stumbling) this.#lessons.update(dt, actions, this.#player);
    this.#interactions.update(dt, this.#player.position);
    if (actions.interactPressed && !stumbling) this.#interact();
    this.#animator.step(dt, this.#player);

    if (this.#area.world.isOutOfBounds(this.#player.position)) {
      this.respawnPlayer();
    } else if (actions.resetPressed && this.#player.tryReset()) {
      this.#leavePlay();
      this.#snapCamera();
    } else {
      this.#cameraRig.follow(dt, this.#player.position);
    }

    // Dogs react to where the player has got to in this step.
    this.#dogs.update(dt, this.#player);
    this.#encounters.update(dt, this.#player.position);
    this.#exploration.update(this.#player.position);
    // The outcome of a game has the same place on the screen, and comes first.
    this.#news.update(dt, this.#encounters.result !== null);
    this.#dogViews.step(dt);
    this.#hud?.report();
  }

  interpolate(alpha: number): void {
    const { object } = this.#character;
    const time = MathUtils.lerp(this.#previousTime, this.#time, alpha);
    this.#area.pose(time);
    object.position.lerpVectors(this.#player.previousPosition, this.#player.position, alpha);
    object.rotation.y = this.#player.facingAt(alpha);
    object.visible = this.#cameraRig.hasRoomForTarget;
    this.#character.wear(this.#progress.outfit);
    this.#character.applyPose(this.#animator.pose);
    this.#dogViews.interpolate(alpha);
    this.#markers.update(time, alpha);
    this.#keepsakes.update(time);
    this.#dogOverlay?.update(alpha);
    this.#cameraRig.apply(alpha);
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
    this.#progress.describe(info);
    return info;
  }

  dispose(): void {
    this.#character.dispose();
    this.#dogViews.dispose();
    this.#markers.dispose();
    this.#keepsakes.dispose();
    this.#dogOverlay?.dispose();
    disposeObject3D(this.scene);
    this.scene.clear();
  }

  /** "Interact": whatever is in reach decides what it does; with nothing there, a friendly wave. */
  #interact(): void {
    const done = this.#interactions.trigger(this.#player.position);
    this.#lessons.greet();
    // Teasing a dog is done by waving at it.
    if (done === null || done === 'tease') this.#animator.startWave();
  }

  /**
   * The player is back at the safe spot: a running game is given up, what was being read is put
   * away, and nobody is after the player any more.
   */
  #leavePlay(): void {
    this.#encounters.forfeit();
    this.#interactions.reset();
    this.#dogs.releasePlayer();
    this.#stumble = 0;
    this.#animator.cancelStartle();
  }

  readonly #onResult = (result: EncounterResult): void => {
    if (result.outcome !== 'caught') return;
    this.#stumble = ENCOUNTER_CONFIG.stumbleDuration;
    // Nor does a jump that was pressed a moment before the dog got there still come.
    this.#player.cancelBufferedJump();
    this.#animator.startStartle(ENCOUNTER_CONFIG.stumbleDuration);
  };

  #snapCamera(): void {
    this.#cameraRig.snapTo(this.#player.position, this.#player.facing);
  }
}
