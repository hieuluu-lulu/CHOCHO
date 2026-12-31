import {
  Bone,
  Group,
  Matrix4,
  Mesh,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Float32BufferAttribute,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { takenOut } from '../../world/bakeShapes';

/**
 * Many rigid things, each going its own way, drawn with one call for every material they are made
 * of: each hangs on a bone of its own. A thing whose bone has no size is not to be seen.
 */
export class RigidCrew {
  readonly object = new Group();
  readonly bones: readonly Bone[];
  readonly #skeleton: Skeleton;
  readonly #meshes: readonly SkinnedMesh[];

  /** The geometries of the shapes are copied; a shape may be given more than once. */
  constructor(name: string, shapes: readonly Object3D[]) {
    this.object.name = name;
    this.bones = shapes.map((_, index) => {
      const bone = new Bone();
      bone.name = `${name}-${String(index)}`;
      this.object.add(bone);
      return bone;
    });
    this.#skeleton = new Skeleton(
      [...this.bones],
      shapes.map(() => new Matrix4()),
    );
    const parts = new Map<Material, BufferGeometry[]>();
    shapes.forEach((shape, index) => {
      shape.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        const { geometry, material } = child as Mesh<BufferGeometry, Material>;
        const pieces = parts.get(material) ?? [];
        pieces.push(hang(geometry, index));
        parts.set(material, pieces);
      });
    });
    this.#meshes = [...parts].map(([material, pieces]) => {
      const mesh = new SkinnedMesh(mergeGeometries(pieces), material);
      for (const piece of pieces) piece.dispose();
      mesh.name = `${name}-${String(parts.size)}`;
      mesh.bind(this.#skeleton, new Matrix4());
      // Whoever moves the bones knows where they are.
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      this.object.add(mesh);
      return mesh;
    });
  }

  setShadow(shadow: boolean): void {
    for (const mesh of this.#meshes) mesh.castShadow = shadow;
  }

  /** Releases what `disposeObject3D` cannot reach: the skeleton. */
  dispose(): void {
    this.#skeleton.dispose();
  }
}

/** A copy of a shape with all its corners on one bone. */
function hang(geometry: BufferGeometry, bone: number): BufferGeometry {
  const hung = takenOut(geometry);
  const { count } = hung.getAttribute('position');
  const [indices, weights] = [new Uint16Array(count * 4), new Float32Array(count * 4)];
  for (let corner = 0; corner < count; corner += 1) {
    indices[corner * 4] = bone;
    weights[corner * 4] = 1;
  }
  hung.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4));
  hung.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
  return hung;
}
