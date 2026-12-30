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
  Uint8BufferAttribute,
  type BufferGeometry,
  type DataTexture,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLAYER_COLORS } from '../../../data/playerColors';
import { BODY_ORDER, CONTOUR_ORDER, createContour } from '../celShading';

/** One rigid thing, with colours in its corners, and how thick the line round it is, in meters. */
export interface LooseThing {
  readonly geometry: BufferGeometry;
  readonly line: number;
}

/**
 * Many rigid things, no two alike, as two draw calls: each follows a bone of its own, in one skinned
 * mesh for all of them and another one for the lines round them. For what people carry about, which
 * is never where it was a moment ago.
 */
export class LooseThings {
  readonly object = new Group();
  readonly #bones: readonly Bone[];
  readonly #skeleton: Skeleton;
  readonly #body: SkinnedMesh;
  readonly #contour: SkinnedMesh;

  /** `tones` is the shading ramp of whoever shows them; it stays theirs. The shapes are consumed. */
  constructor(name: string, things: readonly LooseThing[], tones: DataTexture) {
    this.object.name = name;
    this.#bones = things.map((_, index) => {
      const bone = new Bone();
      bone.name = `${name}-${String(index)}`;
      this.object.add(bone);
      return bone;
    });
    this.object.updateMatrixWorld(true);
    this.#skeleton = new Skeleton([...this.#bones]);
    const bound = things.map(({ geometry }, index) => bind(geometry, index));
    const lines = bound.map((geometry, index) => createContour(geometry, things[index]?.line ?? 0));
    const body = mergeGeometries(bound);
    this.#body = new SkinnedMesh(
      body,
      new MeshToonMaterial({ vertexColors: true, gradientMap: tones }),
    );
    this.#contour = new SkinnedMesh(
      mergeGeometries(lines),
      new MeshBasicMaterial({ color: PLAYER_COLORS.contour, side: BackSide, depthWrite: false }),
    );
    this.#body.castShadow = true;
    this.#body.renderOrder = BODY_ORDER;
    this.#contour.renderOrder = CONTOUR_ORDER;
    const unmoved = new Matrix4();
    for (const [mesh, part] of [
      [this.#contour, 'contour'],
      [this.#body, 'body'],
    ] as const) {
      mesh.name = `${name}-${part}`;
      mesh.bind(this.#skeleton, unmoved);
      // Whoever carries them off takes them out of the bounds in which they were made.
      mesh.frustumCulled = false;
      this.object.add(mesh);
    }
    for (const geometry of [...bound, ...lines]) geometry.dispose();
  }

  /** What one of them hangs on: put it wherever the thing is. */
  at(index: number): Object3D {
    const bone = this.#bones[index];
    if (!bone) throw new Error(`There is no thing ${String(index)}`);
    return bone;
  }

  /** Drawn as nothing; giving it a size again brings it back. */
  hide(index: number): void {
    this.at(index).scale.setScalar(0);
  }

  /** From afar the line is thinner than a pixel, and no shadows are drawn. */
  setDetail(outline: boolean, shadow: boolean): void {
    this.#contour.visible = outline;
    this.#body.castShadow = shadow;
  }

  /** Releases what `disposeObject3D` cannot reach. */
  dispose(): void {
    this.#skeleton.dispose();
  }
}

/** Every corner of it follows the one bone. */
function bind(geometry: BufferGeometry, bone: number): BufferGeometry {
  const { count } = geometry.getAttribute('position');
  const [bones, weights] = [new Uint16Array(count * 4), new Uint8Array(count * 4)];
  for (let corner = 0; corner < count; corner += 1) {
    bones[corner * 4] = bone;
    weights[corner * 4] = 255;
  }
  geometry.deleteAttribute('uv');
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(bones, 4));
  geometry.setAttribute('skinWeight', new Uint8BufferAttribute(weights, 4, true));
  return geometry;
}
