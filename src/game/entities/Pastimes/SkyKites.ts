import {
  Euler,
  Float32BufferAttribute,
  Group,
  MathUtils,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  BufferGeometry,
  Matrix4,
  Quaternion,
  Vector3,
  type Camera,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { KITE_CONFIG } from '../../../data/pastimes';
import type { KiteStand } from '../../pastimes/KiteFlying';
import { ViewCuller } from '../../rendering/ViewCuller';
import type { Hush } from '../../systems/Hush';
import { createKiteGeometry, createKiteMaterial } from './kiteModel';

/** The kites that are tied to every stand: how high, how far downwind for that, how far aside. */
const TIED = [
  { height: 15, slant: 1.5, aside: -9, size: 2.3 },
  { height: 23, slant: 1.25, aside: 5, size: 2.7 },
  { height: 19, slant: 1.9, aside: 16, size: 2.2 },
] as const;
const PAPERS = [
  [PALETTE.mango, PALETTE.leafGreen],
  [PALETTE.plasticBlue, PALETTE.sunlitCream],
  [PALETTE.leafGreen, PALETTE.gold],
] as const;
const DRAW_DISTANCE = 170;
/** A line is drawn in so many pieces, and hangs through by this share of its length. */
const PIECES = 10;
const SAG = 0.07;
/** The line is tied to the rail of the stand. */
const RAIL = 1.66;
const TAIL = 9;
/** Before a storm the lines are wound in, and let out again when it is over: so fast. */
const WINDS = { in: 0.55, out: 0.3 } as const;
/** Wound in, a kite hangs so close to its rail. */
const HANGS = 0.05;

/**
 * Kites that children have tied to the stands and left up in the wind: seen from all over the
 * fields, they show where kites are flown. Each colour is one instanced mesh, all lines are one.
 * When a storm comes up they are pulled in.
 */
export class SkyKites {
  readonly object = new Group();
  readonly #stands: readonly KiteStand[];
  readonly #kites: readonly InstancedMesh[];
  readonly #lines: LineSegments;
  readonly #points: Float32BufferAttribute;
  readonly #culler = new ViewCuller();
  // Reused for every kite.
  readonly #matrix = new Matrix4();
  readonly #spot = new Vector3();
  readonly #middle = new Vector3();
  readonly #size = new Vector3();
  readonly #turn = new Quaternion();
  readonly #angles = new Euler(0, 0, 0, 'YXZ');
  readonly #hush: Pick<Hush, 'storm'>;
  /** How much of their lines is out, and when that was. */
  #out = 1;
  #time = 0;

  constructor(stands: readonly KiteStand[], hush: Pick<Hush, 'storm'>) {
    this.#stands = stands;
    this.#hush = hush;
    this.object.name = 'sky-kites';
    const material = createKiteMaterial();
    this.#kites = PAPERS.map(([cloth, trim]) => {
      const mesh = new InstancedMesh(
        createKiteGeometry(cloth, trim, TAIL),
        material,
        Math.max(stands.length, 1),
      );
      // Culled one by one instead.
      mesh.frustumCulled = false;
      return mesh;
    });
    this.#points = new Float32BufferAttribute(stands.length * TIED.length * PIECES * 6, 3);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', this.#points);
    this.#lines = new LineSegments(
      geometry,
      new LineBasicMaterial({ color: PALETTE.wallWhite, transparent: true, opacity: 0.55 }),
    );
    this.#lines.frustumCulled = false;
    this.object.add(...this.#kites, this.#lines);
  }

  update(time: number, camera: Camera): void {
    this.#culler.set(camera);
    const seconds = Math.max(time - this.#time, 0);
    this.#time = time;
    const { storm } = this.#hush;
    this.#out = MathUtils.damp(this.#out, storm ? HANGS : 1, storm ? WINDS.in : WINDS.out, seconds);
    let corners = 0;
    TIED.forEach((tied, number) => {
      const mesh = this.#kites[number];
      if (!mesh) return;
      mesh.count = 0;
      this.#stands.forEach((stand, index) => {
        this.#fly(tied, stand, time + index * 5.3 + number * 2.1);
        const spot = this.#spot;
        if (spot.distanceTo(camera.position) > DRAW_DISTANCE) return;
        if (this.#culler.sees(spot, 6)) {
          this.#size.setScalar(tied.size);
          mesh.setMatrixAt(mesh.count, this.#matrix.compose(spot, this.#turn, this.#size));
          mesh.count += 1;
        }
        this.#middle.set((stand.x + spot.x) / 2, spot.y / 2, (stand.z + spot.z) / 2);
        if (this.#culler.sees(this.#middle, this.#middle.distanceTo(spot) + 1))
          corners = this.#tie(stand, spot, corners);
      });
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    });
    this.#lines.visible = corners > 0;
    this.#lines.geometry.setDrawRange(0, corners);
    this.#points.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of this.#kites) mesh.dispose();
  }

  /** Where the kite is at the end of its line, swinging about in the wind. */
  #fly({ height, slant, aside }: (typeof TIED)[number], stand: KiteStand, time: number): void {
    const { wind } = KITE_CONFIG;
    const share = this.#out;
    const out = height * slant * share;
    const across = (aside + Math.sin(time * 0.31) * 3.4 + Math.sin(time * 0.83) * 0.9) * share;
    this.#spot.set(
      stand.x + wind.x * out - wind.z * across,
      RAIL + (height - RAIL + Math.sin(time * 0.47) * 1.6 + Math.sin(time * 1.3) * 0.25) * share,
      stand.z + wind.z * out + wind.x * across,
    );
    const towards = Math.atan2(stand.x - this.#spot.x, stand.z - this.#spot.z);
    // It leans into its swing.
    const roll = Math.cos(time * 0.31) * -0.3 + Math.sin(time * 2.1) * 0.06;
    this.#turn.setFromEuler(this.#angles.set(0.45, towards, roll));
  }

  /** Draws the line from the rail to the kite; returns how many corners there are now. */
  #tie(stand: KiteStand, { x, y, z }: Vector3, corners: number): number {
    const sag = Math.hypot(x - stand.x, y - RAIL, z - stand.z) * SAG;
    for (let piece = 0; piece < PIECES; piece += 1) {
      for (const end of [piece, piece + 1]) {
        const share = end / PIECES;
        this.#points.setXYZ(
          corners,
          stand.x + (x - stand.x) * share,
          RAIL + (y - RAIL) * share - Math.sin(share * Math.PI) * sag,
          stand.z + (z - stand.z) * share,
        );
        corners += 1;
      }
    }
    return corners;
  }
}
