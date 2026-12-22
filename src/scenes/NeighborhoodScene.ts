import { Fog, MathUtils, PerspectiveCamera, Scene } from 'three';
import { PALETTE } from '../data/palette';
import type { LoadedAssets } from '../game/assets/assetTypes';
import type { BOOT_ASSETS } from '../game/assets/manifest';
import type { SignRegions } from '../game/assets/signAtlas';
import { fitVerticalFov } from '../game/camera/fitVerticalFov';
import { ThirdPersonCamera } from '../game/camera/ThirdPersonCamera';
import { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import { PlayerCharacter } from '../game/entities/Player/PlayerCharacter';
import { PlayerController, type SpawnPoint } from '../game/entities/Player/PlayerController';
import type { PlayerActions } from '../game/input/PlayerActions';
import { CollisionWorld } from '../game/physics/CollisionWorld';
import { createGround } from '../game/world/createGround';
import { createVegetation } from '../game/world/createVegetation';
import { Daylight } from '../game/world/Daylight';
import type { Level } from '../game/world/Level';
import { Sky } from '../game/world/Sky';
import { createSurfaceMaterials, type SurfaceMaterials } from '../game/world/surfaces';
import { buildXomNho } from '../game/world/xomNho/buildXomNho';
import { createRandom } from '../utils/createRandom';
import { disposeObject3D } from '../utils/disposeObject3D';
import type { DebugInfo, GameScene } from './GameScene';

const BASE_FOV = 50;
const MIN_HORIZONTAL_FOV = 48;
/** Fixes everything scattered or varied at random, so every visit looks the same. */
const WORLD_SEED = 20261222;

/** A fixed camera for inspecting the world, in place of the one that follows the player. */
export interface CameraView {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Heading; 0 looks north (-Z). */
  readonly yaw: number;
  /** Tilt; positive looks down. */
  readonly pitch: number;
}

export interface SceneOptions {
  /** Starts at this spawn instead of the level's default. */
  readonly spawn?: string | undefined;
  /** For debugging: look at the world from here. */
  readonly view?: CameraView | undefined;
  /** Builds a level other than the neighborhood, e.g. a small one for a test. */
  readonly createLevel?: (
    materials: SurfaceMaterials,
    signs: SignRegions,
    random: () => number,
  ) => Level;
}

/** The player exploring a level, by default the neighborhood Xóm Nhỏ. */
export class NeighborhoodScene implements GameScene {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(BASE_FOV, 1, 0.1, 260);
  readonly #character = new PlayerCharacter();
  readonly #animator = new PlayerAnimator();
  readonly #daylight = new Daylight();
  readonly #sky: Sky;
  readonly #level: Level;
  readonly #world: CollisionWorld;
  readonly #player: PlayerController;
  readonly #cameraRig: ThirdPersonCamera;
  readonly #view: CameraView | undefined;
  #time = 0;
  #previousTime = 0;

  constructor(assets: LoadedAssets<typeof BOOT_ASSETS>, options: SceneOptions = {}) {
    const random = createRandom(WORLD_SEED);
    const materials = createSurfaceMaterials(assets, assets.signs.texture);
    const level = (options.createLevel ?? buildXomNho)(materials, assets.signs.regions, random);
    const world = new CollisionWorld(level.solids, level.bounds);
    this.#level = level;
    this.#world = world;
    this.#player = new PlayerController(world, selectSpawn(level, options.spawn));
    this.#cameraRig = new ThirdPersonCamera(this.camera, world);
    this.#sky = new Sky(random);
    this.#view = options.view;

    const { minX, maxX, minZ, maxZ } = level.bounds;
    // An inspection view sees the whole level at once; haze would only hide it.
    if (!this.#view) this.scene.fog = new Fog(PALETTE.skyHorizon, 34, 95);
    this.scene.add(
      this.#sky.object,
      createGround(random, (minX + maxX) / 2, (minZ + maxZ) / 2),
      createVegetation(random, level.meadows, (x, z, radius) => {
        return !world.overlapsCircle(x, z, radius, 0, 0.6);
      }),
      this.#daylight.object,
      level.object,
      this.#character.object,
    );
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

    if (this.#world.isOutOfBounds(this.#player.position)) {
      this.respawnPlayer();
    } else if (actions.resetPressed && this.#player.tryReset()) {
      this.#snapCamera();
    } else {
      this.#cameraRig.follow(dt, this.#player.position);
    }
  }

  interpolate(alpha: number): void {
    const { object } = this.#character;
    const time = MathUtils.lerp(this.#previousTime, this.#time, alpha);
    this.#level.pose(time);
    this.#sky.pose(time);
    object.position.lerpVectors(this.#player.previousPosition, this.#player.position, alpha);
    object.rotation.y = this.#player.facingAt(alpha);
    object.visible = this.#cameraRig.hasRoomForTarget;
    this.#character.applyPose(this.#animator.pose);
    this.#cameraRig.apply(alpha);
    this.#daylight.follow(object.position.x, object.position.z);

    if (!this.#view) return;
    const { x, y, z, yaw, pitch } = this.#view;
    this.camera.position.set(x, y, z);
    this.camera.rotation.set(-pitch, yaw, 0, 'YXZ');
    object.visible = true;
    this.#daylight.follow(x, z - Math.cos(yaw) * 15);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.fov = fitVerticalFov(aspect, BASE_FOV, MIN_HORIZONTAL_FOV);
    this.camera.updateProjectionMatrix();
  }

  respawnPlayer(): void {
    this.#player.respawn();
    this.#snapCamera();
  }

  debugInfo(): DebugInfo {
    const { position, horizontalSpeed, grounded, facing } = this.#player;
    return {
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
  }

  dispose(): void {
    this.#character.dispose();
    disposeObject3D(this.scene);
    this.scene.clear();
  }

  #snapCamera(): void {
    this.#cameraRig.snapTo(this.#player.position, this.#player.facing);
  }
}

function selectSpawn(level: Level, requested: string | undefined): SpawnPoint {
  const spawn = level.spawns[requested ?? level.defaultSpawn] ?? level.spawns[level.defaultSpawn];
  if (!spawn) throw new Error(`The level has no spawn "${level.defaultSpawn}".`);
  return spawn;
}
