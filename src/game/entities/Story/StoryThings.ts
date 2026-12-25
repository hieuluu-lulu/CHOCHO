import {
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type BufferGeometry,
  type Camera,
  type Material,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { QUALITY_PRESETS } from '../../../data/settings';
import { STORY_CONFIG, type StoryThingKind } from '../../../data/story';
import type { PlacedThing } from '../../systems/StorySystem';
import { BODY_ORDER, CONTOUR_ORDER, createContour } from '../celShading';
import { BALL_RADIUS, createStoryThing } from './storyModels';

/** How high each kind floats over where it lies; what lies flat, or in a heap, does not. */
const HEIGHTS: Readonly<Record<StoryThingKind, number>> = {
  page: 0.7,
  hat: 0.5,
  ball: BALL_RADIUS,
  stash: 0.02,
  arrow: 0.065,
  photo: 1.15,
  corner: 0.62,
  carving: 0,
  box: 0,
  key: 0.62,
  lamp: 0,
};
/** These turn on the spot to be seen from every side. */
const FLOATS: ReadonlySet<StoryThingKind> = new Set(['page', 'hat', 'photo', 'corner', 'key']);
/** These are ringed in gold: they are to be picked up. */
const RINGED: ReadonlySet<StoryThingKind> = new Set([
  'page',
  'hat',
  'ball',
  'stash',
  'photo',
  'corner',
  'carving',
  'box',
  'key',
  'lamp',
]);
const { arrivalTime: ARRIVAL } = STORY_CONFIG;
/** Beyond this distance nobody makes them out. */
const DRAW_DISTANCE = 55;

interface ThingView {
  readonly thing: PlacedThing;
  readonly mesh: Mesh;
  /** Chalk on the ground has no outline. */
  readonly contour: Mesh | null;
  /** Simulation time at which it turned up; long ago if it was there from the start. */
  since: number;
  wasShown: boolean;
}

/** Shows what the story leaves lying about: pages, hats, the ball, chalk arrows, Mực's stash. */
export class StoryThings {
  readonly object = new Group();
  readonly #views: readonly ThingView[];
  readonly #rings: InstancedMesh;
  readonly #matrix = new Matrix4();
  #started = false;
  #outlineDistance: number = QUALITY_PRESETS.high.outlineDistance;

  /** The materials are those of whoever shows the story, and stay theirs. */
  constructor(things: readonly PlacedThing[], body: Material, outline: Material) {
    this.object.name = 'story-things';
    const shapes = new Map<StoryThingKind, { body: BufferGeometry; contour: BufferGeometry }>();
    this.#views = things.map((thing) => {
      const { kind, placement } = thing;
      let shape = shapes.get(kind);
      if (!shape) {
        const geometry = createStoryThing(kind);
        shape = { body: geometry, contour: createContour(geometry, 0.012) };
        shapes.set(kind, shape);
      }
      const mesh = new Mesh(shape.body, body);
      mesh.name = `story-${placement.flag}`;
      mesh.renderOrder = BODY_ORDER;
      const contour = kind === 'arrow' ? null : new Mesh(shape.contour, outline);
      if (contour) {
        contour.renderOrder = CONTOUR_ORDER;
        mesh.add(contour);
      }
      this.object.add(mesh);
      return { thing, mesh, contour, since: -Infinity, wasShown: false };
    });
    this.#rings = new InstancedMesh(
      new RingGeometry(0.4, 0.52, 28).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: PALETTE.gold }),
      Math.max(things.length, 1),
    );
    this.#rings.name = 'story-rings';
    this.#rings.frustumCulled = false;
    this.object.add(this.#rings);
  }

  /** Poses everything for a point in simulation time, in seconds. */
  update(time: number): void {
    let ringed = false;
    for (let index = 0; index < this.#views.length; index += 1) {
      const view = this.#views[index];
      if (!view) continue;
      const { thing, mesh } = view;
      const { shown, kind, placement } = thing;
      // What turns up while somebody plays comes from somewhere; what a save had lying is there.
      if (shown && !view.wasShown) view.since = this.#started ? time : -Infinity;
      view.wasShown = shown;
      mesh.visible = shown;
      const landed = shown && (!placement.from || time - view.since >= ARRIVAL);
      const ring = landed && RINGED.has(kind) ? 1 + Math.sin(time * 3) * 0.07 : 0;
      ringed ||= ring > 0;
      this.#matrix.makeScale(ring, 1, ring);
      this.#matrix.setPosition(placement.x, (placement.y ?? 0) + 0.06, placement.z);
      this.#rings.setMatrixAt(index, this.#matrix);
      if (shown) this.#pose(view, time, index);
    }
    this.#started = true;
    this.#rings.visible = ringed;
    this.#rings.instanceMatrix.needsUpdate = true;
  }

  /** Things are drawn with their outline up to this far from the camera. */
  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
  }

  /** Leaves out what is too far off to be made out. Call after `update`. */
  cull(camera: Camera): void {
    for (const { mesh, contour } of this.#views) {
      if (!mesh.visible) continue;
      const away = mesh.position.distanceTo(camera.position);
      mesh.visible = away < DRAW_DISTANCE;
      if (contour) contour.visible = away < this.#outlineDistance;
    }
  }

  #pose({ thing, mesh, since }: ThingView, time: number, index: number): void {
    const { kind, placement } = thing;
    const { x, y = 0, z, yaw = 0, from } = placement;
    const floats = FLOATS.has(kind);
    const bob = floats ? Math.sin(time * 2.2 + index) * 0.07 : 0;
    mesh.position.set(x, y + HEIGHTS[kind] + bob, z);
    if (kind === 'hat') mesh.rotation.set(0.35, time * 1.1 + index, 0);
    else if (floats) mesh.rotation.set(0.25, time * 1.3, Math.sin(time * 1.7) * 0.12);
    else mesh.rotation.set(0, yaw, 0);

    const come = (time - since) / ARRIVAL;
    if (!from || come >= 1) return;
    // On its way: a hat and a page through the air, the ball in bounces along the ground.
    const share = MathUtils.smoothstep(come, 0, 1);
    const start = from.y;
    const rolling = kind === 'ball';
    const arc = rolling
      ? Math.abs(Math.sin(come * Math.PI * 4)) * 0.7 * (1 - come)
      : Math.sin(come * Math.PI) * 2.2;
    mesh.position.set(
      MathUtils.lerp(from.x, x, share),
      MathUtils.lerp(start, mesh.position.y, share) + arc,
      MathUtils.lerp(from.z, z, share),
    );
    mesh.rotation.x += (1 - come) * (rolling ? 22 : 5);
    mesh.rotation.z += (1 - come) * (rolling ? 0 : 4);
  }
}
