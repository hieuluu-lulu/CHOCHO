import {
  CircleGeometry,
  ConeGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../../data/palette';
import type { EncounterSystem } from '../../systems/EncounterSystem';

/** Routes are short; a longer one shows its first markers only until those are passed. */
const POOL_SIZE = 12;
const FLOAT_HEIGHT = 1.25;
const NEXT_SCALE = 1.5;
const SPIN = 2.2;
/** The alert floats this far above a dog's back. */
const ALERT_CLEARANCE = 0.62;

/**
 * What the chase games put into the world: a floating paw print at every marker of the route
 * being followed, the next one larger, golden and ringed on the ground, and an exclamation mark
 * over a dog that warns or chases. It only reads the `EncounterSystem`.
 */
export class EncounterMarkers {
  readonly object = new Group();
  readonly #encounters: EncounterSystem;
  readonly #prints: Mesh<BufferGeometry, MeshBasicMaterial>[] = [];
  readonly #next = new MeshBasicMaterial({ color: PALETTE.gold, side: DoubleSide });
  readonly #later = new MeshBasicMaterial({ color: PALETTE.wallWhite, side: DoubleSide });
  readonly #ring: Mesh;
  readonly #alert: Mesh<BufferGeometry, MeshBasicMaterial>;
  #alertIsChase = false;

  constructor(encounters: EncounterSystem) {
    this.#encounters = encounters;
    this.object.name = 'encounter-markers';

    const print = createPawPrint();
    for (let index = 0; index < POOL_SIZE; index += 1) {
      const mesh = new Mesh(print, this.#later);
      mesh.visible = false;
      this.#prints.push(mesh);
      this.object.add(mesh);
    }
    this.#ring = new Mesh(
      new RingGeometry(0.62, 0.8, 24).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: PALETTE.gold }),
    );
    this.#ring.visible = false;
    this.#alert = new Mesh(
      createExclamation(),
      new MeshBasicMaterial({ color: PALETTE.warningOrange }),
    );
    this.#alert.visible = false;
    this.object.add(this.#ring, this.#alert);
  }

  /** Brings the markers up to date. `time` is simulation time in seconds, for their motion. */
  update(time: number, alpha: number): void {
    const { markers, collected } = this.#encounters;
    for (let index = 0; index < this.#prints.length; index += 1) {
      const mesh = this.#prints[index];
      const marker = markers[collected + index];
      if (!mesh) continue;
      mesh.visible = marker !== undefined;
      if (!marker) continue;
      const isNext = index === 0;
      mesh.material = isNext ? this.#next : this.#later;
      mesh.scale.setScalar(isNext ? NEXT_SCALE : 1);
      const bob = isNext ? Math.sin(time * 4) * 0.12 : 0;
      mesh.position.set(marker.x, FLOAT_HEIGHT + bob, marker.z);
      mesh.rotation.y = time * SPIN + index;
    }
    const next = markers[collected];
    this.#ring.visible = next !== undefined;
    if (next) {
      this.#ring.position.set(next.x, 0.05, next.z);
      this.#ring.scale.setScalar(1 + Math.sin(time * 4) * 0.08);
    }
    this.#poseAlert(time, alpha);
  }

  /** Releases the materials that no mesh may be wearing when the scene is disposed. */
  dispose(): void {
    this.#next.dispose();
    this.#later.dispose();
  }

  #poseAlert(time: number, alpha: number): void {
    const encounters = this.#encounters;
    const chaser = encounters.kind === 'escape' ? encounters.dog : null;
    const dog = chaser ?? encounters.warningDog;
    const alert = this.#alert;
    alert.visible = dog !== null;
    if (!dog) return;
    const isChase = chaser !== null;
    if (isChase !== this.#alertIsChase) {
      this.#alertIsChase = isChase;
      alert.material.color.set(isChase ? PALETTE.plasticRed : PALETTE.warningOrange);
    }
    alert.position.lerpVectors(dog.body.previousPosition, dog.body.position, alpha);
    alert.position.y = dog.profile.height + ALERT_CLEARANCE + Math.abs(Math.sin(time * 7)) * 0.1;
    alert.rotation.y = time * SPIN;
  }
}

/** A paw print standing upright in the XY plane: one pad and four toes. */
function createPawPrint(): BufferGeometry {
  const toes: readonly (readonly [number, number])[] = [
    [-0.23, 0.1],
    [-0.085, 0.24],
    [0.085, 0.24],
    [0.23, 0.1],
  ];
  return mergeGeometries([
    new CircleGeometry(0.19, 14).scale(1.15, 0.9, 1).translate(0, -0.09, 0),
    ...toes.map(([x, y]) => new CircleGeometry(0.08, 10).translate(x, y, 0)),
  ]);
}

/** An exclamation mark, its dot at the origin. */
function createExclamation(): BufferGeometry {
  return mergeGeometries([
    new IcosahedronGeometry(0.075, 1),
    // Merging needs both pieces without an index, as the icosahedron is.
    new ConeGeometry(0.1, 0.4, 8).rotateX(Math.PI).translate(0, 0.36, 0).toNonIndexed(),
  ]);
}
