import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  type Camera,
} from 'three';
import { LEAF_COLORS, LEAF_CONFIG, type LeafKind } from '../../../data/leaves';
import type { Leaf, LeafFall } from './LeafFall';

/** Half the outline of each leaf from its stalk to its tip: how far along, and how far out. */
const OUTLINES: Readonly<Record<LeafKind, readonly (readonly [along: number, out: number])[]>> = {
  // Large and oval, with a blunt point.
  banyan: [
    [0.04, 0],
    [0.16, 0.15],
    [0.38, 0.27],
    [0.62, 0.27],
    [0.84, 0.15],
    [1, 0],
  ],
  // A heart, drawn out to a long thin tip.
  bodhi: [
    [0.08, 0],
    [0, 0.2],
    [0.14, 0.37],
    [0.38, 0.34],
    [0.62, 0.13],
    [0.76, 0.035],
    [1, 0],
  ],
};
/** Larger than life, so that single ones are seen from the camera's distance. */
const LENGTH: Readonly<Record<LeafKind, number>> = { banyan: 0.27, bodhi: 0.23 };

/** Every leaf on the ground, on the heap and in the air: one draw call for each kind of tree. */
export class LeafFallView {
  readonly object = new Group();
  readonly #fall: LeafFall;
  readonly #kinds: { readonly mesh: InstancedMesh; readonly leaves: readonly Leaf[] }[];
  readonly #material = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true });
  /** The moves of each leaf that have been drawn. */
  readonly #drawn = new Map<Leaf, number>();
  readonly #pose = new Object3D();
  /** What lies deeper in the heap, seen between the leaves on it. */
  readonly #mound: Mesh<BufferGeometry, MeshLambertMaterial>;
  #grown = 0;

  constructor(fall: LeafFall, floor: number) {
    this.#fall = fall;
    this.object.name = 'leaf-fall';
    this.#mound = new Mesh(
      new IcosahedronGeometry(1, 2),
      new MeshLambertMaterial({ color: '#7D5226', flatShading: true }),
    );
    this.#mound.receiveShadow = true;
    this.#mound.position.set(fall.heap.x, floor, fall.heap.z);
    this.object.add(this.#mound);
    const color = new Color();
    this.#kinds = (['banyan', 'bodhi'] as const).map((kind) => {
      const leaves = fall.leaves.filter((leaf) => leaf.kind === kind);
      const mesh = new InstancedMesh(createLeaf(kind), this.#material, leaves.length);
      mesh.name = `leaf-fall-${kind}`;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const colors = LEAF_COLORS[kind];
      leaves.forEach(({ tone }, index) => {
        const shade = 0.86 + ((tone * 37) % 1) * 0.28;
        color.set(colors[Math.floor(tone * colors.length)] ?? '#B86A28').multiplyScalar(shade);
        mesh.setColorAt(index, color);
      });
      this.object.add(mesh);
      return { mesh, leaves };
    });
  }

  /** Puts whatever has moved in its place, between the last two steps. */
  update(alpha: number): void {
    // It sinks and swells slowly: no leaf more or less is noticed.
    this.#grown = MathUtils.lerp(this.#grown, this.#fall.grown, 0.06);
    const { radius, height } = this.#fall.heap;
    const wide = radius * this.#grown * 0.78;
    this.#mound.visible = this.#grown > 0.15;
    this.#mound.scale.set(wide, height * this.#grown * 0.62, wide);
    const pose = this.#pose;
    pose.rotation.order = 'YXZ';
    for (const { mesh, leaves } of this.#kinds) {
      let changed = false;
      for (let index = 0; index < leaves.length; index += 1) {
        const leaf = leaves[index];
        if (!leaf || (this.#drawn.get(leaf) === leaf.moves && leaf.state === 'lying')) continue;
        this.#drawn.set(leaf, leaf.moves);
        changed = true;
        pose.position.set(
          MathUtils.lerp(leaf.previousX, leaf.x, alpha),
          MathUtils.lerp(leaf.previousY, leaf.y, alpha),
          MathUtils.lerp(leaf.previousZ, leaf.z, alpha),
        );
        pose.rotation.set(leaf.pitch, leaf.yaw, leaf.roll);
        pose.scale.setScalar(leaf.size * (0.78 + ((leaf.tone * 91) % 1) * 0.5));
        pose.updateMatrix();
        mesh.setMatrixAt(index, pose.matrix);
      }
      if (changed) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Leaves too far off to be made out are not drawn. */
  cull({ position }: Camera): void {
    const { x, z } = this.#fall.middle;
    this.object.visible = Math.hypot(position.x - x, position.z - z) < LEAF_CONFIG.draw;
  }
}

/** A leaf in the XZ plane, its middle at the origin: folded along its rib, and curled up. */
function createLeaf(kind: LeafKind): BufferGeometry {
  const length = LENGTH[kind];
  const outline = OUTLINES[kind];
  const positions: number[] = [];
  const colors: number[] = [];
  const lift = (along: number, out: number): number =>
    (Math.abs(out) * 0.42 + (along - 0.5) ** 2 * 0.34) * length;
  const corner = (along: number, out: number, shade: number): void => {
    positions.push(out * length, lift(along, out), (0.5 - along) * length);
    colors.push(shade, shade, shade);
  };
  for (const side of [-1, 1]) {
    const shade = side < 0 ? 0.88 : 1.05;
    outline.slice(1).forEach(([along, out], index) => {
      const [before, was] = outline[index] ?? [0, 0];
      const [rib, ribWas] = [Math.max(along, 0.08), Math.max(before, 0.08)];
      corner(ribWas, 0, shade * 1.12);
      corner(before, was * side, shade * 0.92);
      corner(along, out * side, shade * 0.92);
      corner(ribWas, 0, shade * 1.12);
      corner(along, out * side, shade * 0.92);
      corner(rib, 0, shade * 1.12);
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  // Both halves are lit from above, whichever way round their corners go.
  const normals = geometry.getAttribute('normal');
  for (let at = 0; at < normals.count; at += 1)
    if (normals.getY(at) < 0)
      normals.setXYZ(at, -normals.getX(at), -normals.getY(at), -normals.getZ(at));
  return geometry;
}
