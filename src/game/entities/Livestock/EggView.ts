import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshToonMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  Euler,
  type BufferGeometry,
  type DataTexture,
} from 'three';
import { NEST_ROOM, type FowlId } from '../../../data/livestock';
import type { Point3 } from '../../physics/CollisionWorld';

/** Eggs that lie in the straw behind a house. */
export interface Nest extends Point3 {
  readonly id: FowlId;
  readonly eggs: number;
}

const YARDS = 8;
/** Under a brooding hen lie some as well. */
const MOST = YARDS * NEST_ROOM * 3;
/** A hen's egg is brown, a duck's larger and a little blue; half as long as it is high. */
const SHELLS = {
  chicken: { tints: ['#E9C39B', '#F0D6B8', '#DFAF82'], size: 0.031 },
  duck: { tints: ['#EEF3EC', '#E1ECE6', '#F6F4E8'], size: 0.037 },
} as const;
/** Where they lie in the straw, against the middle of the nest, and how each leans. */
const PLACES = [
  { x: 0, z: 0, turn: 0.4 },
  { x: 0.072, z: 0.03, turn: 1.9 },
  { x: -0.055, z: 0.055, turn: 3.1 },
  { x: 0.012, z: -0.078, turn: 5.2 },
  { x: -0.078, z: -0.03, turn: 4.1 },
  { x: 0.06, z: 0.1, turn: 0.9 },
] as const;

/** An egg on its side: blunt at one end. */
function createEgg(): BufferGeometry {
  const egg = new SphereGeometry(1, 12, 8);
  const at = egg.getAttribute('position');
  for (let corner = 0; corner < at.count; corner += 1) {
    const y = at.getY(corner);
    const slim = 1 - y * 0.14;
    at.setXYZ(corner, at.getX(corner) * slim, y * 1.3, at.getZ(corner) * slim);
  }
  egg.computeVertexNormals();
  return egg;
}

/** Draws the eggs in the straw of all coops and huts with one mesh. */
export class EggView {
  readonly object = new Group();
  readonly #material: MeshToonMaterial;
  readonly #mesh: InstancedMesh;
  readonly #matrix = new Matrix4();
  readonly #position = new Vector3();
  readonly #size = new Vector3();
  readonly #turn = new Quaternion();
  readonly #angles = new Euler();
  readonly #tints = {
    chicken: SHELLS.chicken.tints.map((tint) => new Color(tint)),
    duck: SHELLS.duck.tints.map((tint) => new Color(tint)),
  };

  constructor(tones: DataTexture) {
    this.#material = new MeshToonMaterial({ gradientMap: tones });
    this.#mesh = new InstancedMesh(createEgg(), this.#material, MOST);
    this.#mesh.name = 'stock-eggs';
    this.#mesh.frustumCulled = false;
    this.#mesh.visible = false;
    this.object.name = 'stock-nests';
    this.object.add(this.#mesh);
  }

  begin(): void {
    this.#mesh.count = 0;
  }

  lay(nests: readonly Nest[]): void {
    const mesh = this.#mesh;
    for (const { id, eggs, x, y, z } of nests) {
      const { size } = SHELLS[id];
      for (let egg = 0; egg < eggs && mesh.count < MOST; egg += 1) {
        const place = PLACES[egg % PLACES.length];
        const tint = this.#tints[id][egg % 3];
        if (!place || !tint) continue;
        this.#position.set(x + place.x, y + size * 0.7, z + place.z);
        this.#turn.setFromEuler(this.#angles.set(1.45, place.turn, 0, 'YXZ'));
        this.#size.setScalar(size);
        mesh.setMatrixAt(mesh.count, this.#matrix.compose(this.#position, this.#turn, this.#size));
        mesh.setColorAt(mesh.count, tint);
        mesh.count += 1;
      }
    }
  }

  end(): void {
    const mesh = this.#mesh;
    mesh.visible = mesh.count > 0;
    if (mesh.count === 0) return;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.#mesh.geometry.dispose();
    this.#mesh.dispose();
    this.#material.dispose();
  }
}
