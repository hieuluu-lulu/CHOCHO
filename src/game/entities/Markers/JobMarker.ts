import {
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { Spot } from '../../navigation/Spot';
import { asHint } from '../../rendering/hints';

/** The box floats this far above the ground, over the heads of those who stand there. */
const HEIGHT = 2.55;
const SPIN = 1.8;
const PULSE = 0.08;

/**
 * Where a parcel is expected: a golden ring on the ground, and a box floating over it that is
 * seen from far off.
 */
export class JobMarker {
  readonly object = new Group();
  readonly #landAt: (x: number, z: number) => number;
  readonly #ring = new Mesh(
    new RingGeometry(0.72, 0.92, 32).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: PALETTE.gold }),
  );
  readonly #box = new Mesh(
    createSign(),
    new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }),
  );

  constructor(landAt: (x: number, z: number) => number) {
    this.#landAt = landAt;
    this.object.name = 'job-marker';
    this.object.visible = false;
    this.object.add(this.#ring, this.#box);
    asHint(this.object);
  }

  /** Shows it at a spot, for a point in simulation time in seconds; null hides it. */
  update(spot: Spot | null, time: number): void {
    this.object.visible = spot !== null;
    if (!spot) return;
    this.object.position.set(spot.x, this.#landAt(spot.x, spot.z), spot.z);
    this.#ring.position.y = 0.05;
    this.#ring.scale.setScalar(1 + Math.sin(time * 4) * PULSE);
    this.#box.position.y = HEIGHT + Math.sin(time * 3) * 0.12;
    this.#box.rotation.y = time * SPIN;
  }
}

/** A box with a ribbon of tape, and an arrow under it that points down. */
function createSign(): BufferGeometry {
  const box = (w: number, h: number, d: number): BufferGeometry =>
    new RoundedBoxGeometry(w, h, d, 1, 0.02);
  return mergeColoredParts([
    { geometry: box(0.5, 0.4, 0.42), color: PALETTE.gold, y: 0.3 },
    { geometry: box(0.12, 0.41, 0.43), color: PALETTE.wallWhite, y: 0.3 },
    { geometry: box(0.51, 0.05, 0.43), color: PALETTE.warningOrange, y: 0.42 },
    { geometry: box(0.09, 0.16, 0.09), color: PALETTE.gold, y: -0.02 },
    {
      geometry: box(0.24, 0.24, 0.07)
        .rotateZ(Math.PI / 4)
        .scale(1, 0.75, 1),
      color: PALETTE.gold,
      y: -0.15,
    },
  ]);
}
