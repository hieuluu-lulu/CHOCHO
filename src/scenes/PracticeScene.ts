import { Fog, MathUtils, PerspectiveCamera, Scene } from 'three';
import { PALETTE } from '../data/palette';
import type { LoadedAssets } from '../game/assets/assetTypes';
import type { BOOT_ASSETS } from '../game/assets/manifest';
import { fitVerticalFov } from '../game/camera/fitVerticalFov';
import { ThirdPersonCamera } from '../game/camera/ThirdPersonCamera';
import { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import { PlayerCharacter } from '../game/entities/Player/PlayerCharacter';
import { PlayerController } from '../game/entities/Player/PlayerController';
import type { PlayerActions } from '../game/input/PlayerActions';
import { CollisionWorld } from '../game/physics/CollisionWorld';
import {
  buildPracticeYard,
  PRACTICE_YARD_BOUNDS,
  PRACTICE_YARD_SPAWN,
} from '../game/world/buildPracticeYard';
import { createDaylight } from '../game/world/createDaylight';
import { buildSurroundings } from '../game/world/buildSurroundings';
import { createGround } from '../game/world/createGround';
import { createVegetation } from '../game/world/createVegetation';
import { Sky } from '../game/world/Sky';
import { createSurfaceMaterials } from '../game/world/surfaces';
import { VILLAGE_GATE_SOLIDS, VillageGate } from '../game/world/VillageGate';
import { createRandom } from '../utils/createRandom';
import { disposeObject3D } from '../utils/disposeObject3D';
import type { DebugInfo, GameScene } from './GameScene';

const BASE_FOV = 50;
const MIN_HORIZONTAL_FOV = 48;
/** Fixes the scattering of grass, flowers and clouds, so every visit looks the same. */
const WORLD_SEED = 20261222;

/** The player in a walled practice yard among village houses, to exercise movement and camera. */
export class PracticeScene implements GameScene {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(BASE_FOV, 1, 0.1, 200);
  readonly #gate: VillageGate;
  readonly #sky: Sky;
  readonly #character = new PlayerCharacter();
  readonly #animator = new PlayerAnimator();
  readonly #world: CollisionWorld;
  readonly #player: PlayerController;
  readonly #cameraRig: ThirdPersonCamera;
  #time = 0;
  #previousTime = 0;

  constructor(assets: LoadedAssets<typeof BOOT_ASSETS>) {
    const random = createRandom(WORLD_SEED);
    const materials = createSurfaceMaterials(assets);
    const yard = buildPracticeYard(materials);
    this.#gate = new VillageGate(materials);
    const world = new CollisionWorld(
      [...yard.solids, ...VILLAGE_GATE_SOLIDS],
      PRACTICE_YARD_BOUNDS,
    );
    this.#world = world;
    this.#player = new PlayerController(world, PRACTICE_YARD_SPAWN);
    this.#cameraRig = new ThirdPersonCamera(this.camera, world);
    this.#sky = new Sky(random);

    this.scene.fog = new Fog(PALETTE.skyHorizon, 34, 95);
    this.scene.add(
      this.#sky.object,
      createGround(assets.paving, random, materials),
      createVegetation(random, (x, z) => world.groundHeight(x, z, 0.25, Infinity) === 0),
      createDaylight(),
      buildSurroundings(materials),
      this.#gate.object,
      yard.object,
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
    this.#gate.pose(time);
    this.#sky.pose(time);
    object.position.lerpVectors(this.#player.previousPosition, this.#player.position, alpha);
    object.rotation.y = this.#player.facingAt(alpha);
    object.visible = this.#cameraRig.hasRoomForTarget;
    this.#character.applyPose(this.#animator.pose);
    this.#cameraRig.apply(alpha);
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
