import {
  BackSide,
  Bone,
  Group,
  Matrix4,
  MeshBasicMaterial,
  MeshToonMaterial,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  type BufferGeometry,
  type Color,
  type DataTexture,
  type Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLAYER_COLORS } from '../../../data/playerColors';
import { BODY_ORDER, CONTOUR_ORDER, createContour } from '../celShading';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { createBones, poseBones, type FigureBones } from './figureBones';
import { FIGURE_BONES, type FigureBoneName } from './figureModel';

/** Somebody of a crew: their shape, bound to the bones of a figure, and how large they are. */
export interface CrewMember {
  readonly geometry: BufferGeometry;
  readonly scale: number;
  readonly headScale: number;
}

interface Placed {
  /** Carries everything of one person: where they are, which way they face, and their size. */
  readonly root: Bone;
  readonly bones: FigureBones;
  readonly scale: number;
}

const CONTOUR_WIDTH = 0.012;

/**
 * Many people as two draw calls: everybody's shape in one skinned mesh and everybody's contour in
 * another, on one skeleton that holds the bones of them all. Each of them moves on their own. For
 * those who are seen together, like a team or the crowd of a street.
 */
export class FigureCrew {
  readonly object = new Group();
  readonly #people: readonly Placed[];
  readonly #skeleton: Skeleton;
  readonly #body: SkinnedMesh;
  readonly #contour: SkinnedMesh;

  /** `tones` is the shading ramp of whoever shows them; it stays theirs. The shapes are consumed. */
  constructor(name: string, members: readonly CrewMember[], tones: DataTexture) {
    this.object.name = name;
    const all: Bone[] = [];
    this.#people = members.map(({ scale }, index) => {
      const root = new Bone();
      root.name = `${name}-${String(index)}`;
      const bones = createBones(root.name);
      root.add(bones.body);
      root.updateMatrixWorld(true);
      all.push(...FIGURE_BONES.map((bone) => bones[bone]));
      this.object.add(root);
      return { root, bones, scale };
    });
    // The bind pose is taken while everybody still stands at the origin, unscaled.
    this.#skeleton = new Skeleton(all);

    const shape = merge(members.map(({ geometry }) => geometry));
    this.#body = new SkinnedMesh(
      shape,
      new MeshToonMaterial({ vertexColors: true, gradientMap: tones }),
    );
    this.#body.name = `${name}-body`;
    this.#body.castShadow = true;
    this.#body.renderOrder = BODY_ORDER;
    this.#contour = new SkinnedMesh(
      createContour(shape, CONTOUR_WIDTH),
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

  /** Puts somebody at a spot, turned by `yaw`, and tipped to the side by `roll`. */
  place(index: number, x: number, y: number, z: number, yaw: number, roll = 0): void {
    const person = this.#people[index];
    if (!person) return;
    person.root.position.set(x, y, z);
    person.root.rotation.set(0, yaw, roll, 'YXZ');
    person.root.scale.setScalar(person.scale);
  }

  pose(index: number, pose: PlayerPose): void {
    const person = this.#people[index];
    if (person) poseBones(person.bones, pose);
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
  const bones = new Uint16Array(merged.getAttribute('position').count * 4);
  let at = 0;
  shapes.forEach((shape, person) => {
    const own = shape.getAttribute('skinIndex');
    for (let i = 0; i < own.count; i += 1)
      bones[(at + i) * 4] = own.getX(i) + person * FIGURE_BONES.length;
    at += own.count;
  });
  merged.setAttribute('skinIndex', new Uint16BufferAttribute(bones, 4));
  for (const shape of shapes) shape.dispose();
  return merged;
}
