import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Growth } from '../../../data/livestock';
import { ROPE } from './toolShapes';

const LINKS = 16;
const SIDES = 5;
const THICK = 0.0115;
/** A little of it is wound round the hand, and round the pig. */
const LENGTH = 2.35;

interface Girth {
  /** The middle of the loop, up and back, and how far it reaches to the side and up. */
  readonly y: number;
  readonly z: number;
  readonly wide: number;
  readonly high: number;
}
/** Behind the front legs of a pig, round its chest, by how far it has grown. */
const GIRTHS: Readonly<Record<Growth, Girth>> = {
  young: { y: 0.14, z: -0.05, wide: 0.08, high: 0.075 },
  half: { y: 0.28, z: -0.1, wide: 0.15, high: 0.125 },
  grown: { y: 0.275, z: -0.12, wide: 0.258, high: 0.212 },
};

/** Whoever is at the other end of it. */
export interface Tethered {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly growth: Growth;
}

const UP = new Vector3(0, 1, 0);

/**
 * The rope from a hand to a pig: it lies on the ground between them while there is enough of it, hangs
 * in a bow, and is as straight as a stick once somebody pulls. And the loop round the pig.
 */
export class PigRope {
  readonly object = new Group();
  readonly #material = new MeshLambertMaterial({ color: ROPE });
  readonly #geometry = new BufferGeometry();
  readonly #points = new Float32BufferAttribute((LINKS + 1) * SIDES * 3, 3);
  readonly #normals = new Float32BufferAttribute((LINKS + 1) * SIDES * 3, 3);
  readonly #loop: Mesh;
  readonly #line = Array.from({ length: LINKS + 1 }, () => new Vector3());
  readonly #to = new Vector3();
  readonly #along = new Vector3();
  readonly #aside = new Vector3();
  readonly #over = new Vector3();
  readonly #out = new Vector3();

  constructor() {
    this.object.name = 'pig-rope';
    this.object.visible = false;
    const faces: number[] = [];
    for (let link = 0; link < LINKS; link += 1)
      for (let side = 0; side < SIDES; side += 1) {
        const next = (side + 1) % SIDES;
        const [a, b] = [link * SIDES + side, link * SIDES + next];
        faces.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
      }
    this.#geometry.setIndex(faces);
    this.#geometry.setAttribute('position', this.#points);
    this.#geometry.setAttribute('normal', this.#normals);
    const rope = new Mesh(this.#geometry, this.#material);
    this.#loop = new Mesh(new TorusGeometry(1, 0.05, 5, 18), this.#material);
    this.#loop.rotation.order = 'YXZ';
    for (const mesh of [rope, this.#loop]) {
      // Its ends go wherever somebody goes with it.
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      this.object.add(mesh);
    }
  }

  /** Runs from a fist to a pig; `floor` is the ground between them. */
  span(fist: Readonly<Vector3>, pig: Tethered, floor: number): void {
    const { y, z, wide, high } = GIRTHS[pig.growth];
    const [sin, cos] = [Math.sin(pig.yaw), Math.cos(pig.yaw)];
    this.#loop.position.set(pig.x + sin * z, pig.y + y, pig.z + cos * z);
    this.#loop.rotation.y = pig.yaw;
    this.#loop.scale.set(wide, high, (wide + high) / 2);
    this.#to.set(pig.x + sin * z, pig.y + y + high, pig.z + cos * z);
    const straight = Math.min(this.#to.distanceTo(fist), LENGTH);
    // How far a line of this length hangs down between two points that far apart.
    const sag = Math.sqrt((3 * straight * Math.max(LENGTH - straight, 0)) / 8);
    this.#line.forEach((point, link) => {
      const share = link / LINKS;
      point.lerpVectors(fist, this.#to, share);
      const ground = Math.min(floor + THICK, point.y);
      point.y = Math.max(point.y - Math.sin(share * Math.PI) * sag, ground);
    });
    this.#wrap();
    this.object.visible = true;
  }

  hide(): void {
    this.object.visible = false;
  }

  dispose(): void {
    this.#geometry.dispose();
    this.#loop.geometry.dispose();
    this.#material.dispose();
  }

  /** A thin skin round the line. */
  #wrap(): void {
    const [along, aside, over, out] = [this.#along, this.#aside, this.#over, this.#out];
    for (let link = 0; link <= LINKS; link += 1) {
      const [here, before, after] = [
        this.#line[link],
        this.#line[Math.max(link - 1, 0)],
        this.#line[Math.min(link + 1, LINKS)],
      ];
      if (!here || !before || !after) continue;
      along.subVectors(after, before);
      aside.crossVectors(along, UP);
      if (aside.lengthSq() < 1e-9) aside.set(1, 0, 0);
      aside.normalize();
      over.crossVectors(aside, along).normalize();
      for (let side = 0; side < SIDES; side += 1) {
        const angle = (side / SIDES) * Math.PI * 2;
        out.copy(aside).multiplyScalar(Math.cos(angle)).addScaledVector(over, Math.sin(angle));
        const corner = link * SIDES + side;
        this.#normals.setXYZ(corner, out.x, out.y, out.z);
        this.#points.setXYZ(
          corner,
          here.x + out.x * THICK,
          here.y + out.y * THICK,
          here.z + out.z * THICK,
        );
      }
    }
    this.#points.needsUpdate = true;
    this.#normals.needsUpdate = true;
  }
}

/** How tight the rope is between somebody and a pig that far away, from 0 to 1. */
export const tautAt = (distance: number): number =>
  Math.min(Math.max((distance - LENGTH * 0.88) / (LENGTH * 0.12), 0), 1);
