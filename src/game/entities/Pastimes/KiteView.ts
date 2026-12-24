import { Euler, Group, InstancedMesh, MathUtils, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import type { KiteFlying } from '../../pastimes/KiteFlying';
import { Cord } from './Cord';
import { createKiteGeometry, createKiteMaterial, createRibbonGeometry } from './kiteModel';

/** Bigger than life, so that it can be made out up there. */
const SCALE = 2.5;
/** In the hand it is as small as the ones on the stand; it is full-grown at this height. */
const SMALL = { share: 0.32, until: 8 } as const;
const RIBBONS = 9;
/** The first ribbon hangs so far below the middle of the kite, the others at such steps. */
const TAIL = { from: 1.75, step: 0.52 } as const;
const HAND = { right: 0.2, up: 0.85, ahead: 0.25 } as const;

/** Shows the kite that somebody flies, with its line and a tail of ribbons that trails behind. */
export class KiteView {
  readonly object = new Group();
  readonly #flying: KiteFlying;
  readonly #kite: Mesh;
  readonly #ribbons: InstancedMesh;
  readonly #cord = new Cord(PALETTE.wallWhite, 16);
  readonly #hand = new Vector3();
  // Reused for every ribbon.
  readonly #matrix = new Matrix4();
  readonly #spot = new Vector3();
  readonly #size = new Vector3();
  readonly #turn = new Quaternion();
  readonly #angles = new Euler(0, 0, 0, 'YXZ');

  constructor(flying: KiteFlying) {
    this.#flying = flying;
    this.object.name = 'kite-flying';
    const material = createKiteMaterial();
    this.#kite = new Mesh(createKiteGeometry(PALETTE.plasticRed, PALETTE.gold), material);
    this.#kite.castShadow = true;
    this.#ribbons = new InstancedMesh(createRibbonGeometry(PALETTE.gold), material, RIBBONS);
    // They follow the kite, which is only drawn while somebody looks after it.
    this.#ribbons.frustumCulled = false;
    this.object.add(this.#kite, this.#ribbons, this.#cord.object);
    this.object.visible = false;
  }

  /** Poses it between the last two steps, for whoever stands at `feet`, facing `yaw`. */
  update(feet: Vector3, yaw: number, alpha: number, time: number): void {
    const flying = this.#flying;
    this.object.visible = flying.active;
    if (!flying.active) return;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const hand = this.#hand.set(
      feet.x + cos * HAND.right - sin * HAND.ahead,
      feet.y + HAND.up,
      feet.z - sin * HAND.right - cos * HAND.ahead,
    );
    const kite = this.#kite;
    kite.position.lerpVectors(flying.previousPosition, flying.position, alpha);
    const { x, y, z } = kite.position;
    const grown = MathUtils.lerp(SMALL.share, 1, MathUtils.smoothstep(y - hand.y, 0, SMALL.until));
    const size = SCALE * grown;
    kite.scale.setScalar(size);
    // Its face, along +Z, looks down the line at whoever holds it.
    const towards = Math.atan2(hand.x - x, hand.z - z);
    const roll = Math.sin(time * 1.9) * 0.16;
    kite.rotation.set(0.5, towards, roll, 'YXZ');
    const [backX, backZ] = [-Math.sin(towards), -Math.cos(towards)];
    for (let index = 0; index < RIBBONS; index += 1) {
      const along = (TAIL.from + index * TAIL.step) * grown;
      const wave = Math.sin(time * 5 - index * 0.9) * (0.08 + index * 0.05) * grown;
      this.#spot.set(
        x + backX * along * 0.35 + backZ * wave,
        y - along * 0.86,
        z + backZ * along * 0.35 - backX * wave,
      );
      this.#turn.setFromEuler(this.#angles.set(0.3, towards + wave * 2, wave * 1.4));
      this.#size.setScalar(size * (1 - index * 0.05));
      this.#ribbons.setMatrixAt(index, this.#matrix.compose(this.#spot, this.#turn, this.#size));
    }
    this.#ribbons.instanceMatrix.needsUpdate = true;
    this.#cord.span(hand, kite.position, hand.distanceTo(kite.position) * 0.055);
  }

  dispose(): void {
    this.#ribbons.dispose();
  }
}
