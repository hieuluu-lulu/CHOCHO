import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  Vector3,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { KiteFlying } from '../../pastimes/KiteFlying';
import { tube } from '../../world/kit/shapes';
import { Cord } from './Cord';

/** Bigger than life, so that it can be made out up there. */
const SCALE = 1.9;
const RIBBONS = 7;
const HAND = { right: 0.2, up: 0.85, ahead: 0.25 } as const;

function sail(corners: readonly (readonly [number, number, number])[]): BufferGeometry {
  const geometry = new BufferGeometry();
  const [top, left, bottom, right] = corners;
  const positions = [top, left, bottom, top, bottom, right].flatMap((corner) => corner ?? []);
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  // Never used, but whatever it is merged with has it.
  geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array(12), 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** The kite lies in its own XY plane, nose up, and is flown with its face to whoever holds it. */
function createKiteGeometry(): BufferGeometry {
  return mergeColoredParts([
    {
      geometry: sail([
        [0, 0.62, 0],
        [-0.5, 0.16, 0],
        [0, -0.6, 0],
        [0.5, 0.16, 0],
      ]),
      color: PALETTE.plasticRed,
    },
    {
      geometry: sail([
        [0, 0.34, 0.01],
        [-0.24, 0.12, 0.01],
        [0, -0.26, 0.01],
        [0.24, 0.12, 0.01],
      ]),
      color: PALETTE.gold,
    },
    { geometry: tube([0, 0.62, -0.01], [0, -0.6, -0.01], 0.014, 4), color: PALETTE.bambooOld },
    { geometry: tube([-0.5, 0.16, -0.01], [0.5, 0.16, -0.01], 0.014, 4), color: PALETTE.bambooOld },
  ]);
}

/** Shows the kite that somebody flies, with its line and a tail of ribbons that trails behind. */
export class KiteView {
  readonly object = new Group();
  readonly #flying: KiteFlying;
  readonly #kite: Mesh;
  readonly #ribbons: readonly Mesh[];
  readonly #cord = new Cord(PALETTE.wallWhite, 16);
  readonly #hand = new Vector3();

  constructor(flying: KiteFlying) {
    this.#flying = flying;
    this.object.name = 'kite-flying';
    const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
    this.#kite = new Mesh(createKiteGeometry(), material);
    this.#kite.scale.setScalar(SCALE);
    this.#kite.castShadow = true;
    const ribbon = sail([
      [0, 0.2, 0],
      [-0.09, 0, 0],
      [0, -0.2, 0],
      [0.09, 0, 0],
    ]);
    const tones = [PALETTE.gold, PALETTE.plasticRed].map((color) =>
      mergeColoredParts([{ geometry: ribbon.clone(), color }]),
    );
    this.#ribbons = Array.from({ length: RIBBONS }, (_, index) => {
      const mesh = new Mesh(tones[index % 2], material);
      mesh.scale.setScalar(SCALE * (1 - index * 0.07));
      return mesh;
    });
    this.object.add(this.#kite, ...this.#ribbons, this.#cord.object);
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
    // Its face, along +Z, looks down the line at whoever holds it.
    const towards = Math.atan2(hand.x - x, hand.z - z);
    const roll = Math.sin(time * 1.9) * 0.16;
    kite.rotation.set(0.5, towards, roll, 'YXZ');
    const [backX, backZ] = [-Math.sin(towards), -Math.cos(towards)];
    this.#ribbons.forEach((ribbon, index) => {
      const along = 1.35 + index * 0.52;
      const wave = Math.sin(time * 5 - index * 0.9) * (0.08 + index * 0.045);
      ribbon.position.set(
        x + backX * along * 0.35 + backZ * wave,
        y - along * 0.86,
        z + backZ * along * 0.35 - backX * wave,
      );
      ribbon.rotation.set(0.3, towards + wave * 2, wave * 1.4, 'YXZ');
    });
    this.#cord.span(hand, kite.position, Math.min(y - hand.y, 20) * 0.09);
  }
}
