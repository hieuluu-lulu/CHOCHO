import { Fog, MathUtils, PerspectiveCamera, Scene } from 'three';
import { PALETTE } from '../data/palette';
import { fitVerticalFov } from '../game/camera/fitVerticalFov';
import { ThirdPersonCamera } from '../game/camera/ThirdPersonCamera';
import { DogDebugOverlay } from '../game/debug/DogDebugOverlay';
import { DogPackView } from '../game/entities/Dog/DogPackView';
import { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import { PlayerCharacter } from '../game/entities/Player/PlayerCharacter';
import { PlayerController } from '../game/entities/Player/PlayerController';
import type { PlayerActions } from '../game/input/PlayerActions';
import { DogAISystem } from '../game/systems/DogAISystem';
import type { Area } from '../game/world/Area';
import { disposeObject3D } from '../utils/disposeObject3D';
import type { DebugInfo, GameScene } from './GameScene';

const BASE_FOV = 50;
const MIN_HORIZONTAL_FOV = 48;
/** Fixes everything the dogs do at random. */
const DOG_SEED = 4;

export interface AreaSceneOptions {
  /** Draws what the dogs know and intend into the world. */
  readonly debug?: boolean;
}

/**
 * The player, the camera and the dogs in an area. Everything that differs from one place to the
 * next comes with the `Area`; this is what they all have in common.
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
  #time = 0;
  #previousTime = 0;

  constructor(area: Area, options: AreaSceneOptions = {}) {
    const { world, navigation } = area;
    this.#area = area;
    this.#player = new PlayerController(world, area.spawn);
    this.#cameraRig = new ThirdPersonCamera(this.camera, world);
    this.#dogs = new DogAISystem(world, navigation, area.dogs, DOG_SEED);
    this.#dogViews = new DogPackView(this.#dogs.dogs);
    this.#dogOverlay = options.debug
      ? new DogDebugOverlay(navigation.graph, this.#dogs.dogs)
      : null;

    this.scene.fog = new Fog(PALETTE.skyHorizon, 34, 95);
    this.scene.add(area.object, this.#character.object, this.#dogViews.object);
    if (this.#dogOverlay) this.scene.add(this.#dogOverlay.object);
    this.respawnPlayer();
    this.interpolate(1);
  }

  update(dt: number, actions: PlayerActions): void {
    this.#previousTime = this.#time;
    this.#time += dt;

    this.#cameraRig.look(actions.lookX, actions.lookY);
    this.#player.step(dt, actions, this.#cameraRig.yaw);
    if (actions.interactPressed) this.#animator.startWave();
    this.#animator.step(dt, this.#player);

    if (this.#area.world.isOutOfBounds(this.#player.position)) {
      this.respawnPlayer();
    } else if (actions.resetPressed && this.#player.tryReset()) {
      this.#dogs.releasePlayer();
      this.#snapCamera();
    } else {
      this.#cameraRig.follow(dt, this.#player.position);
    }

    // Dogs react to where the player has got to in this step.
    this.#dogs.update(dt, this.#player);
    this.#dogViews.step(dt);
  }

  interpolate(alpha: number): void {
    const { object } = this.#character;
    this.#area.pose(MathUtils.lerp(this.#previousTime, this.#time, alpha));
    object.position.lerpVectors(this.#player.previousPosition, this.#player.position, alpha);
    object.rotation.y = this.#player.facingAt(alpha);
    object.visible = this.#cameraRig.hasRoomForTarget;
    this.#character.applyPose(this.#animator.pose);
    this.#dogViews.interpolate(alpha);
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
    // Back at the safe spot, nobody is after the player any more.
    this.#dogs.releasePlayer();
    this.#snapCamera();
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
      cameraYaw: this.#cameraRig.yaw,
      cameraPitch: this.#cameraRig.pitch,
      cameraDistance: this.#cameraRig.distance,
    };
    this.#dogs.describe(info);
    return info;
  }

  dispose(): void {
    this.#character.dispose();
    this.#dogViews.dispose();
    this.#dogOverlay?.dispose();
    disposeObject3D(this.scene);
    this.scene.clear();
  }

  #snapCamera(): void {
    this.#cameraRig.snapTo(this.#player.position, this.#player.facing);
  }
}
