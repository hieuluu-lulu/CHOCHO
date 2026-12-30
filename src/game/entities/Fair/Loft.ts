import { BufferGeometry, Float32BufferAttribute, MathUtils, Vector3 } from 'three';

/** One place along the spine of a shape, and how far its skin is from there. */
export interface Station {
  readonly x?: number;
  readonly y: number;
  readonly z: number;
  /** To either side, and up and down from the spine. */
  readonly wide: number;
  readonly high: number;
}

const { cos, sin, PI } = Math;
const TINY = 1e-3;

/** A smooth curve through four values, from the second to the third of them. */
function between(a: number, b: number, c: number, d: number, share: number): number {
  const [s2, s3] = [share * share, share * share * share];
  return (
    0.5 * (2 * b + (c - a) * share + (2 * a - 5 * b + 4 * c - d) * s2 + (3 * (b - c) + d - a) * s3)
  );
}

/**
 * A skin over a bent spine, as smooth as paper that was pasted over hoops: the body of a carp, or a
 * puppy from its rump to its nose. A spot on it is given by how far along the spine it is, from 0
 * to 1, and by its angle round it: 0 to the right of whoever looks along, a quarter turn up.
 */
export class Loft {
  readonly #stations: readonly Station[];
  readonly #middle = new Vector3();
  readonly #along = new Vector3();
  readonly #side = new Vector3();
  readonly #up = new Vector3();
  #wide = 0;
  #high = 0;

  constructor(stations: readonly Station[]) {
    this.#stations = stations;
  }

  /** A spot on the skin, or `lift` outside of it. */
  spot(share: number, angle: number, lift = 0, out = new Vector3()): Vector3 {
    this.#take(share);
    return out
      .copy(this.#middle)
      .addScaledVector(this.#side, cos(angle) * (this.#wide + lift))
      .addScaledVector(this.#up, sin(angle) * (this.#high + lift));
  }

  /** The whole skin, closed at both ends. */
  skin(rings: number, sides: number): BufferGeometry {
    return this.sheet(0, 1, 0, PI * 2, rings, sides, 0, true);
  }

  /** A part of it, from one share and one angle to another. */
  sheet(
    from: number,
    to: number,
    fromAngle: number,
    toAngle: number,
    rings: number,
    sides: number,
    lift = 0,
    closed = false,
  ): BufferGeometry {
    const { lerp } = MathUtils;
    const positions: number[] = [];
    const index: number[] = [];
    const spot = new Vector3();
    // Where it is closed, one ring more at either end is drawn together on the spine.
    const [first, last] = closed ? [-1, rings + 1] : [0, rings];
    for (let ring = first; ring <= last; ring += 1)
      for (let side = 0; side <= sides; side += 1) {
        const angle = lerp(fromAngle, toAngle, side / sides);
        this.spot(lerp(from, to, MathUtils.clamp(ring / rings, 0, 1)), angle, lift, spot);
        if (ring < 0 || ring > rings) spot.copy(this.#middle);
        positions.push(spot.x, spot.y, spot.z);
        if (ring === last || side === sides) continue;
        const at = (ring - first) * (sides + 1) + side;
        index.push(at, at + sides + 1, at + 1, at + 1, at + sides + 1, at + sides + 2);
      }
    const sheet = new BufferGeometry();
    sheet.setAttribute('position', new Float32BufferAttribute(positions, 3));
    sheet.setIndex(index);
    sheet.computeVertexNormals();
    return sheet;
  }

  /** The hoop under the paper at one place of the spine. */
  hoop(share: number, points = 18, lift = 0): Vector3[] {
    return Array.from({ length: points + 1 }, (_, at) =>
      this.spot(share, (at / points) * PI * 2, lift),
    );
  }

  /** A strip of bamboo that runs along the whole of it. */
  lath(angle: number, from: number, to: number, points = 14, lift = 0): Vector3[] {
    return Array.from({ length: points + 1 }, (_, at) =>
      this.spot(MathUtils.lerp(from, to, at / points), angle, lift),
    );
  }

  /** Where the spine is over there, how it runs, and how far the skin is from it. */
  #take(share: number): void {
    const [x, y, z] = [this.#at('x', share), this.#at('y', share), this.#at('z', share)];
    this.#middle.set(x, y, z);
    this.#wide = Math.max(this.#at('wide', share), 0);
    this.#high = Math.max(this.#at('high', share), 0);
    const [back, on] = [Math.max(share - TINY, 0), Math.min(share + TINY, 1)];
    this.#along
      .set(
        this.#at('x', on) - this.#at('x', back),
        this.#at('y', on) - this.#at('y', back),
        this.#at('z', on) - this.#at('z', back),
      )
      .normalize();
    this.#side.set(1, 0, 0).addScaledVector(this.#along, -this.#along.x).normalize();
    this.#up.crossVectors(this.#side, this.#along);
  }

  #at(what: keyof Station, share: number): number {
    const last = this.#stations.length - 1;
    const at = MathUtils.clamp(share, 0, 1) * last;
    const from = Math.min(Math.floor(at), last - 1);
    const value = (index: number): number =>
      this.#stations[MathUtils.clamp(index, 0, last)]?.[what] ?? 0;
    return between(value(from - 1), value(from), value(from + 1), value(from + 2), at - from);
  }
}
