import {
  BackSide,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  Vector3,
  type Camera,
  type DataTexture,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Spot } from '../../navigation/Spot';
import { asHint } from '../../rendering/hints';
import type { FestivalPlacement, StorySystem } from '../../systems/StorySystem';
import { BODY_ORDER } from '../celShading';
import { FestivalView } from './FestivalView';
import { createBubble, createGroundPaw, createPage, PAPER } from './storyModels';
import { StoryThings } from './StoryThings';

/** How high a speech bubble floats over what somebody stands on. */
const SIGN_HEIGHT = 1.78;
/** And so much higher over an umbrella, in meters. */
const OVER = 0.62;
/** Right before the camera it would fill the picture: it shrinks from here on, and is gone here. */
const SIGN_NEAR = { from: 2.4, gone: 1.5 } as const;
/** How many sheets the wind takes, and for how long they are seen. */
const SHEETS = 6;
const GUST = 2.6;
/** Paw prints are this far apart along the trail, and this far to either side of it. */
const STRIDE = 0.62;
const STRADDLE = 0.13;

/**
 * What the story puts into the world: a speech bubble over whoever has something new to say, the
 * things that lie about to be found, Mực's paw prints, the finished list on the shop's wall, and
 * for a moment the sheets that a gust of wind carries off, and the lights of the night by the
 * river. It only reads the `StorySystem`.
 */
export class StoryView {
  readonly object = new Group();
  readonly #story: StorySystem;
  readonly #signs: InstancedMesh;
  readonly #things: StoryThings;
  readonly #trail: InstancedMesh;
  readonly #pinned: Mesh;
  readonly #sheets: InstancedMesh;
  readonly #festival: FestivalView | null;
  readonly #pose = new Object3D();
  /** Reused for every speech bubble. */
  readonly #sign = { spot: new Vector3(), matrix: new Matrix4() };
  /** Simulation time at which the wind got up; a long time ago if it never did. */
  #gustAt = -Infinity;
  #time = 0;

  /** `tones` is the shading ramp of whoever shows the story; it stays theirs. */
  constructor(story: StorySystem, tones: DataTexture, festival?: FestivalPlacement) {
    this.#story = story;
    this.object.name = 'story';
    const toon = new MeshToonMaterial({
      vertexColors: true,
      gradientMap: tones,
      side: DoubleSide,
    });
    const outline = new MeshBasicMaterial({ color: '#4A3327', side: BackSide, depthWrite: false });

    this.#signs = new InstancedMesh(createBubble(), toon, Math.max(story.villagers.length, 1));
    this.#signs.name = 'story-signs';
    asHint(this.#signs);
    this.#signs.renderOrder = BODY_ORDER;
    this.#signs.frustumCulled = false;

    this.#things = new StoryThings(story.things, toon, outline);
    this.#trail = createTrail(story.trail);

    this.#pinned = new Mesh(createPage(), toon);
    this.#pinned.name = 'story-pinned-list';
    if (story.board) {
      const { x, y, z, yaw } = story.board;
      this.#pinned.position.set(x, y, z);
      this.#pinned.rotation.y = yaw;
    }

    this.#sheets = new InstancedMesh(
      new RoundedBoxGeometry(0.34, 0.44, 0.006, 1, 0.003),
      new MeshBasicMaterial({ color: PAPER, side: DoubleSide }),
      SHEETS,
    );
    this.#sheets.name = 'story-sheets';
    this.#sheets.frustumCulled = false;
    this.#sheets.visible = false;
    this.object.add(this.#signs, this.#things.object, this.#trail, this.#pinned, this.#sheets);
    this.#festival = festival ? new FestivalView(story, festival, toon) : null;
    if (this.#festival) this.object.add(this.#festival.object);
  }

  /** The wind gets up where somebody stands: the sheets of the list are off. */
  gust(): void {
    this.#gustAt = this.#time;
  }

  /**
   * Poses everything for a point in simulation time, in seconds. `cameraYaw` is the way the
   * camera looks: speech bubbles show it their face, not their edge.
   */
  update(time: number, cameraYaw: number): void {
    this.#time = time;
    const story = this.#story;
    const pose = this.#pose;
    let signs = false;
    for (let index = 0; index < story.villagers.length; index += 1) {
      const villager = story.villagers[index];
      if (!villager) continue;
      const { placement, rain } = villager;
      const { id } = placement;
      const shown = !story.active && story.hasNews(id) && !story.isAway(id);
      signs ||= shown;
      const bob = Math.sin(time * 3 + index * 1.7) * 0.06;
      const { sign } = placement;
      pose.position.set(
        sign?.x ?? placement.x,
        (sign?.y ?? (placement.y ?? 0) + SIGN_HEIGHT) + bob + (rain === 'umbrella' ? OVER : 0),
        sign?.z ?? placement.z,
      );
      pose.rotation.set(0, cameraYaw + Math.sin(time * 1.6 + index) * 0.3, 0);
      pose.scale.setScalar(shown ? 1 : 0);
      pose.updateMatrix();
      this.#signs.setMatrixAt(index, pose.matrix);
    }
    this.#signs.visible = signs;
    this.#signs.instanceMatrix.needsUpdate = true;

    this.#things.update(time);
    this.#trail.visible = story.trailShown;
    this.#pinned.visible = story.board !== null && story.pinned;
    this.#poseSheets(time);
    this.#festival?.update(time);
  }

  /** Things are drawn with their outline up to this far from the camera. */
  setOutlineDistance(distance: number): void {
    this.#things.setOutlineDistance(distance);
  }

  /** Leaves out what is too far off to be made out. Call after `update`. */
  cull(camera: Camera): void {
    this.#things.cull(camera);
    const { spot, matrix } = this.#sign;
    for (let index = 0; index < this.#story.villagers.length; index += 1) {
      this.#signs.getMatrixAt(index, matrix);
      const away = spot.setFromMatrixPosition(matrix).distanceTo(camera.position);
      if (away >= SIGN_NEAR.from) continue;
      const size = MathUtils.smoothstep(away, SIGN_NEAR.gone, SIGN_NEAR.from);
      this.#signs.setMatrixAt(index, matrix.scale(spot.setScalar(size)));
    }
  }

  /** Releases what `disposeObject3D` cannot reach. */
  dispose(): void {
    this.#festival?.dispose();
  }

  /** Sheets whirled up from between the friends and carried off down the lane, towards the page. */
  #poseSheets(time: number): void {
    const flown = (time - this.#gustAt) / GUST;
    const flying = flown >= 0 && flown < 1;
    this.#sheets.visible = flying;
    if (!flying) return;
    const [from] = this.#story.villagers;
    const start = from?.placement ?? { x: 0, z: 0 };
    const pose = this.#pose;
    for (let index = 0; index < SHEETS; index += 1) {
      // Each its own way: up in a spiral, then off to the west and south.
      const turn = index * 2.4 + flown * (5 + index);
      const reach = flown * (5 + index * 1.6);
      const rise = Math.sin(Math.min(flown * 1.4, 1) * Math.PI) * (2.2 + (index % 3) * 0.5);
      pose.position.set(
        start.x + 0.6 - reach * 0.75 + Math.cos(turn) * 0.5,
        1.1 + rise,
        start.z + reach * 0.55 + Math.sin(turn) * 0.5,
      );
      pose.rotation.set(turn * 1.3, turn, turn * 0.7);
      pose.scale.setScalar(MathUtils.smoothstep(1 - flown, 0, 0.25));
      pose.updateMatrix();
      this.#sheets.setMatrixAt(index, pose.matrix);
    }
    this.#sheets.instanceMatrix.needsUpdate = true;
  }
}

/** Paw prints along a line of spots, left and right of it in turn: one draw call. */
function createTrail(spots: readonly Spot[]): InstancedMesh {
  const prints: { x: number; z: number; yaw: number }[] = [];
  let side = 1;
  for (let index = 1; index < spots.length; index += 1) {
    const [from, to] = [spots[index - 1], spots[index]];
    if (!from || !to) continue;
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    const length = Math.hypot(dx, dz);
    const steps = Math.max(Math.round(length / STRIDE), 1);
    for (let step = 0; step < steps; step += 1) {
      const share = (step + 0.5) / steps;
      side = -side;
      prints.push({
        x: from.x + dx * share + (dz / length) * STRADDLE * side,
        z: from.z + dz * share - (dx / length) * STRADDLE * side,
        yaw: Math.atan2(-dx, -dz),
      });
    }
  }
  const trail = new InstancedMesh(
    createGroundPaw(),
    new MeshBasicMaterial({
      color: '#3B2A22',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
    Math.max(prints.length, 1),
  );
  trail.name = 'story-trail';
  const pose = new Object3D();
  prints.forEach(({ x, z, yaw }, index) => {
    // Just above lanes, paving and curbs.
    pose.position.set(x, 0.058, z);
    pose.rotation.y = yaw;
    pose.updateMatrix();
    trail.setMatrixAt(index, pose.matrix);
  });
  trail.computeBoundingSphere();
  return trail;
}
