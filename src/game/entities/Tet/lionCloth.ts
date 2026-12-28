import { BufferAttribute, BufferGeometry, Color, MathUtils, Vector3 } from 'three';

const { sin, cos, abs, sign, PI, max } = Math;
const { lerp, smoothstep } = MathUtils;

/** Across the back, from hem to hem, and from the neck to the rump. */
const ACROSS = 22;
const BANDS = 13;
/** Of what the cloth is sewn: broad red bands, and between them fur, white and gold. */
const COLORS = {
  red: new Color('#DB2A20'),
  scale: new Color('#F0592B'),
  gold: new Color('#FFC52E'),
  white: new Color('#FFF6E4'),
  green: new Color('#1E9A5B'),
} as const;
/** This share of the way from the ridge to the hem goes over the back; the rest hangs down. */
const OVER = 0.52;
/** How the hem ends: in points, so long. */
const FRINGE = 0.075;

/** Where the cloth begins or ends, and which way it leaves there, along the ground and up. */
export interface ClothEnd {
  readonly at: Vector3;
  readonly out: Vector3;
}

/** A lock of fur on the cloth: where it grows, and which way. */
export interface Lock {
  readonly at: Vector3;
  readonly out: Vector3;
}

/**
 * The cloth of the lion between the one who holds the head and the one behind: hung over a line
 * from neck to rump, down to a hem that swings. It is made anew in every frame, always of the same
 * corners.
 */
export class LionCloth {
  readonly geometry = new BufferGeometry();
  /** Along every seam between two bands. */
  readonly locks: readonly Lock[];
  readonly #spots: BufferAttribute;
  readonly #normals: BufferAttribute;
  readonly #middle = new Vector3();
  readonly #ahead = new Vector3();
  readonly #points = [new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const;
  readonly #spot = new Vector3();
  readonly #normal = new Vector3();

  constructor() {
    const rows = BANDS * 2;
    const count = rows * (ACROSS + 1);
    this.#spots = new BufferAttribute(new Float32Array(count * 3), 3);
    this.#normals = new BufferAttribute(new Float32Array(count * 3), 3);
    const colors = new Float32Array(count * 3);
    const index: number[] = [];
    for (let row = 0; row < rows; row += 1)
      for (let corner = 0; corner <= ACROSS; corner += 1) {
        const at = row * (ACROSS + 1) + corner;
        colorOf(row >> 1, corner).toArray(colors, at * 3);
        // Both rows of a band belong together, and the next band has corners of its own.
        if (row % 2 === 1 || corner === ACROSS) continue;
        const below = at + ACROSS + 1;
        index.push(at, at + 1, below, at + 1, below + 1, below);
      }
    this.geometry.setAttribute('position', this.#spots);
    this.geometry.setAttribute('normal', this.#normals);
    this.geometry.setAttribute('color', new BufferAttribute(colors, 3));
    this.geometry.setIndex(index);
    this.locks = Array.from({ length: (BANDS - 1) * LOCKS_ACROSS }, () => ({
      at: new Vector3(),
      out: new Vector3(),
    }));
  }

  /** From the neck to the rump; `hem` is how high its edge hangs over the ground, at `floor`. */
  hang(neck: ClothEnd, rump: ClothEnd, floor: number, hem: number, time: number): void {
    const [a, b, c, d] = this.#points;
    a.copy(neck.at);
    d.copy(rump.at);
    const reach = a.distanceTo(d) * 0.36;
    b.copy(a).addScaledVector(neck.out, reach);
    c.copy(d).addScaledVector(rump.out, reach);
    let lock = 0;
    for (let row = 0; row < BANDS * 2; row += 1) {
      const share = ((row + 1) >> 1) / BANDS;
      this.#along(share);
      const seam = row % 2 === 1 && row < BANDS * 2 - 1;
      for (let corner = 0; corner <= ACROSS; corner += 1) {
        this.#place(share, (corner / ACROSS) * 2 - 1, floor, hem, time, corner % 2 === 0);
        const at = row * (ACROSS + 1) + corner;
        const { x, y, z } = this.#spot;
        this.#spots.setXYZ(at, x, y, z);
        this.#normals.setXYZ(at, this.#normal.x, this.#normal.y, this.#normal.z);
      }
      if (!seam) continue;
      for (let each = 0; each < LOCKS_ACROSS; each += 1) {
        const across = ((each + 0.5) / LOCKS_ACROSS) * 1.72 - 0.86;
        this.#place(share, across, floor, hem, time, true);
        const grown = this.locks[lock];
        lock += 1;
        if (!grown) continue;
        grown.at.copy(this.#spot);
        grown.out.copy(this.#normal);
      }
    }
    this.#spots.needsUpdate = true;
    this.#normals.needsUpdate = true;
  }

  /** The line of its back, so far along it. */
  #along(t: number): void {
    const [a, b, c, d] = this.#points;
    const s = 1 - t;
    this.#middle
      .copy(a)
      .multiplyScalar(s ** 3)
      .addScaledVector(b, 3 * s * s * t)
      .addScaledVector(c, 3 * s * t * t)
      .addScaledVector(d, t ** 3);
    this.#ahead
      .copy(b)
      .sub(a)
      .multiplyScalar(s * s)
      .addScaledVector(c, 2 * s * t)
      .addScaledVector(b, -2 * s * t)
      .addScaledVector(d, t * t)
      .addScaledVector(c, -t * t);
    this.#ahead.y = 0;
    this.#ahead.normalize();
  }

  /** One corner: `across` goes from the hem on one side, -1, over the back to the other, 1. */
  #place(
    along: number,
    across: number,
    floor: number,
    hem: number,
    time: number,
    pointed: boolean,
  ): void {
    const { x: dx, z: dz } = this.#ahead;
    const side = sign(across);
    const out = abs(across);
    // Broad at the neck, full in the middle, and gathered at the rump.
    const close = 1 - smoothstep(along, 0.8, 1) * 0.55;
    const wide = lerp(0.37, 0.41, sin(along * PI)) * close;
    const top = this.#middle.y;
    const round = 0.3 * close;
    let aside: number;
    let y: number;
    let up: number;
    if (out <= OVER) {
      const angle = (out / OVER) * (PI / 2);
      aside = sin(angle) * wide;
      y = top - (1 - cos(angle)) * round;
      up = cos(angle);
    } else {
      const down = (out - OVER) / (1 - OVER);
      const edge = floor + hem + smoothstep(along, 0.82, 1) * 0.12;
      const swing = sin(time * 5.2 + along * 17 + side) * 0.022 + sin(along * 34) * 0.016;
      aside = wide + down * (0.05 + swing);
      y = lerp(top - round, max(edge, floor + 0.1), down);
      if (out > 0.999 && pointed) y -= FRINGE;
      up = 0.08;
    }
    // To its left is (dz, -dx), seen from above, for a way that goes from the neck to the rump.
    this.#spot.set(this.#middle.x + dz * aside * side, y, this.#middle.z - dx * aside * side);
    const flat = Math.sqrt(1 - up * up) * side;
    this.#normal.set(dz * flat, up, -dx * flat);
  }
}

/** So many locks of fur stand along a seam, from hem to hem. */
export const LOCKS_ACROSS = 13;
export const LOCKS = (BANDS - 1) * LOCKS_ACROSS;

function colorOf(band: number, corner: number): Color {
  const edge = corner === 0 || corner === ACROSS;
  if (edge || corner === 1 || corner === ACROSS - 1) return COLORS.gold;
  if (band % 4 === 1) return COLORS.gold;
  if (band % 4 === 3) return COLORS.green;
  // Scales on the red ones.
  return (corner + (band >> 1)) % 3 === 0 ? COLORS.scale : COLORS.red;
}
