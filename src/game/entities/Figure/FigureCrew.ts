import {
  BackSide,
  Bone,
  BufferAttribute,
  Group,
  Matrix4,
  MeshBasicMaterial,
  MeshToonMaterial,
  Skeleton,
  SkinnedMesh,
  type BufferGeometry,
  type Color,
  type DataTexture,
  type Object3D,
  type Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ExpressionId } from '../../../data/expressions';
import { PLAYER_COLORS } from '../../../data/playerColors';
import { hashString } from '../../../utils/hashString';
import { BODY_ORDER, CONTOUR_ORDER, createContour } from '../celShading';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { bindFaces, type FaceModel } from './face/bindFaces';
import type { FaceCanvas } from './face/FaceCanvas';
import { FaceMind } from './face/FaceMind';
import { createBones, poseBones, type FigureBones } from './figureBones';
import { FIGURE_BONES, type FigureBoneName } from './figureModel';
import { HEAD_BONE, HEAD_HEIGHT } from './FigureSkin';

/** Somebody of a crew: their shape, bound to the bones of a figure, and how large they are. */
export interface CrewMember {
  readonly geometry: BufferGeometry;
  readonly scale: number;
  readonly headScale: number;
  readonly face: FaceModel;
}

interface Placed {
  /** Carries everything of one person: where they are, which way they face, and their size. */
  readonly root: Bone;
  readonly bones: FigureBones;
  readonly scale: number;
  readonly face: FaceModel;
  readonly mind: FaceMind;
  /** When the face was painted last, by the clock of whoever shows them. */
  felt: number;
}

/**
 * How often a face in a crowd is painted, in seconds: in every picture face to face, in every other
 * one from a few steps off, now and then from across a street, and from farther away only when they
 * feel something else.
 */
const PAINTED = [
  { within: 3.5, every: 0 },
  { within: 9, every: 1 / 32 },
  { within: 20, every: 1 / 14 },
] as const;
/** Not all of them in the same picture. */
const TURNS = 4;
/** Whoever is seen so seldom has had the face for long: there is no way there. */
const AT_ONCE = 1;

const CONTOUR_WIDTH = 0.012;

/**
 * Many people as two draw calls: everybody's shape in one skinned mesh and everybody's contour in
 * another, on one skeleton that holds the bones of them all. Each of them moves on their own. For
 * those who are seen together, like a team or the crowd of a street. Their faces are part of that
 * shape too, and each shows how whoever it is feels.
 */
export class FigureCrew {
  readonly object = new Group();
  readonly #people: readonly Placed[];
  readonly #canvases: readonly FaceCanvas[];
  readonly #skeleton: Skeleton;
  readonly #body: SkinnedMesh;
  readonly #contour: SkinnedMesh;

  /** `tones` is the shading ramp of whoever shows them; it stays theirs. The shapes are consumed. */
  constructor(name: string, members: readonly CrewMember[], tones: DataTexture) {
    this.object.name = name;
    const all: Bone[] = [];
    this.#people = members.map(({ scale, face }, index) => {
      const root = new Bone();
      root.name = `${name}-${String(index)}`;
      const bones = createBones(root.name);
      root.add(bones.body);
      root.updateMatrixWorld(true);
      all.push(...FIGURE_BONES.map((bone) => bones[bone]));
      this.object.add(root);
      const mind = new FaceMind(hashString(root.name));
      return { root, bones, scale, face, mind, felt: -Infinity };
    });
    // The bind pose is taken while everybody still stands at the origin, unscaled.
    this.#skeleton = new Skeleton(all);

    const shape = merge(members.map(({ geometry }) => geometry));
    const outline = createContour(shape, CONTOUR_WIDTH);
    this.#canvases = bindFaces(
      shape,
      members.map(({ face }, index) => ({
        model: face,
        bone: index * FIGURE_BONES.length + HEAD_BONE,
        lift: HEAD_HEIGHT,
      })),
    );
    this.#body = new SkinnedMesh(
      shape,
      new MeshToonMaterial({ vertexColors: true, gradientMap: tones }),
    );
    this.#body.name = `${name}-body`;
    this.#body.castShadow = true;
    this.#body.renderOrder = BODY_ORDER;
    this.#contour = new SkinnedMesh(
      outline,
      new MeshBasicMaterial({ color: PLAYER_COLORS.contour, side: BackSide, depthWrite: false }),
    );
    this.#contour.name = `${name}-contour`;
    this.#contour.renderOrder = CONTOUR_ORDER;
    const unmoved = new Matrix4();
    for (const mesh of [this.#contour, this.#body]) {
      mesh.bind(this.#skeleton, unmoved);
      // Whoever shows a crew knows where its people are, and leaves it out when out of sight.
      mesh.frustumCulled = false;
      this.object.add(mesh);
    }
    this.#people.forEach(({ root, bones, scale }, index) => {
      root.scale.setScalar(scale);
      bones.head.scale.setScalar(members[index]?.headScale ?? 1);
    });
  }

  /** Puts somebody at a spot, turned by `yaw`, tipped to the side by `roll` and back by `pitch`. */
  place(index: number, x: number, y: number, z: number, yaw: number, roll = 0, pitch = 0): void {
    const person = this.#people[index];
    if (!person) return;
    person.root.position.set(x, y, z);
    person.root.rotation.set(pitch, yaw, roll, 'YXZ');
    person.root.scale.setScalar(person.scale);
  }

  pose(index: number, pose: PlayerPose): void {
    const person = this.#people[index];
    if (person) poseBones(person.bones, pose);
  }

  /**
   * What is on somebody's mind, at `time` by a clock that only goes forward; `away` is how far they
   * are from the camera, and `talks` for whoever is speaking.
   */
  feel(index: number, expression: ExpressionId, time: number, away = 0, talks = false): void {
    const person = this.#people[index];
    if (!person) return;
    const { mind, face } = person;
    const changes = expression !== mind.expression;
    const often = PAINTED.find(({ within }) => away < within);
    if (!often && !changes) return;
    // Whoever has not been seen before has the face that they have by now.
    const passed = often ? Math.min(time - person.felt, AT_ONCE) : AT_ONCE;
    if (often && passed < often.every) return;
    const first = person.felt === -Infinity;
    person.felt = first ? time - ((index % TURNS) / TURNS) * PAINTED[2].every : time;
    if (!mind.update(expression, passed, talks && often !== undefined)) return;
    face.painter.set(mind.shown, mind.blink, mind.time);
    this.#canvases[index]?.repaint(face.painter.paint);
  }

  /** What is to be read in somebody's face right now; null for nobody. */
  expressionOf(index: number): ExpressionId | null {
    return this.#people[index]?.mind.expression ?? null;
  }

  /** Hangs something on somebody's bone, to go wherever that goes. */
  attach(index: number, bone: FigureBoneName, object: Object3D): void {
    this.#people[index]?.bones[bone].add(object);
  }

  /** Where a spot that is given in the coordinates of somebody's bone is in the world, as posed. */
  spotOn(index: number, bone: FigureBoneName, spot: Vector3, target: Vector3): Vector3 {
    target.copy(spot);
    return this.#people[index]?.bones[bone].localToWorld(target) ?? target;
  }

  /** Where somebody's bone is in the world and how it is turned, as posed; null for nobody. */
  boneOf(index: number, bone: FigureBoneName): Matrix4 | null {
    return this.#people[index]?.bones[bone].matrixWorld ?? null;
  }

  /** Whoever is not to be seen is drawn as nothing; `place` brings them back. */
  hide(index: number): void {
    this.#people[index]?.root.scale.setScalar(0);
  }

  /** What all their colours are multiplied by: the lamp that they sit under. */
  setLight(light: Color): void {
    (this.#body.material as MeshToonMaterial).color.copy(light);
  }

  /** From afar the outline is thinner than a pixel, and a shadow falls where none are drawn. */
  setDetail(outline: boolean, shadow: boolean): void {
    this.#contour.visible = outline;
    this.#body.castShadow = shadow;
  }

  /** Releases what `disposeObject3D` cannot reach: the skeleton. */
  dispose(): void {
    this.#skeleton.dispose();
  }
}

/** One geometry of all shapes, the bones of each counted on from those of the one before. */
function merge(shapes: readonly BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries([...shapes]);
  const { count } = merged.getAttribute('position');
  // A byte is enough for the bones of two dozen people.
  const few = shapes.length * FIGURE_BONES.length <= 256;
  const bones = few ? new Uint8Array(count * 4) : new Uint16Array(count * 4);
  let at = 0;
  shapes.forEach((shape, person) => {
    const own = shape.getAttribute('skinIndex');
    for (let i = 0; i < own.count; i += 1)
      bones[(at + i) * 4] = own.getX(i) + person * FIGURE_BONES.length;
    at += own.count;
  });
  merged.setAttribute('skinIndex', new BufferAttribute(bones, 4));
  for (const shape of shapes) shape.dispose();
  return merged;
}
