import { DataTexture, FloatType, MathUtils, NearestFilter, RedFormat, RepeatWrapping } from 'three';

/** So many cells to a side, each so large: a little more than the rain reaches. */
export const RAIN_GRID = { cells: 48, size: 0.5 } as const;
/** So many cells are looked at anew in one frame. */
const BUDGET = 170;
const { cells: CELLS, size: SIZE } = RAIN_GRID;

/**
 * Where the drops end around whoever looks on: on the ground, or on whatever roof is over it. A
 * window of cells that goes along with them; it wraps around, so that only new ones are looked at.
 */
export class RainGround {
  readonly texture: DataTexture;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #heights = new Float32Array(CELLS * CELLS).fill(1e4);
  /** Which cell of the world each of them stands for. */
  readonly #columns = new Int32Array(CELLS * CELLS).fill(0x7fffffff);
  readonly #rows = new Int32Array(CELLS * CELLS).fill(0x7fffffff);

  /** `heightAt` is the height of the highest thing at a spot that rain falls on. */
  constructor(heightAt: (x: number, z: number) => number) {
    this.#heightAt = heightAt;
    this.texture = new DataTexture(this.#heights, CELLS, CELLS, RedFormat, FloatType);
    this.texture.magFilter = this.texture.minFilter = NearestFilter;
    this.texture.wrapS = this.texture.wrapT = RepeatWrapping;
  }

  /** Looks at what has come into reach, the nearest first. Returns how many cells are left. */
  tend(x: number, z: number, budget = BUDGET): number {
    const [column, row] = [Math.floor(x / SIZE), Math.floor(z / SIZE)];
    let [looked, left] = [0, 0];
    for (let ring = 0; ring < CELLS / 2; ring += 1)
      for (let along = -ring; along <= ring; along += 1)
        for (const [i, j] of [
          [along, -ring],
          [along, ring],
          [-ring, along],
          [ring, along],
        ] as const) {
          const [atX, atZ] = [column + i, row + j];
          const index = indexOf(atX, atZ);
          if (this.#columns[index] === atX && this.#rows[index] === atZ) continue;
          if (looked >= budget) {
            left += 1;
            continue;
          }
          looked += 1;
          this.#columns[index] = atX;
          this.#rows[index] = atZ;
          this.#heights[index] = this.#heightAt((atX + 0.5) * SIZE, (atZ + 0.5) * SIZE);
        }
    if (looked > 0) this.texture.needsUpdate = true;
    return left;
  }

  /** Where a drop ends that falls there; null where nobody has looked yet. */
  at(x: number, z: number): number | null {
    const [column, row] = [Math.floor(x / SIZE), Math.floor(z / SIZE)];
    const index = indexOf(column, row);
    const known = this.#columns[index] === column && this.#rows[index] === row;
    return known ? (this.#heights[index] ?? null) : null;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

const indexOf = (column: number, row: number): number =>
  MathUtils.euclideanModulo(row, CELLS) * CELLS + MathUtils.euclideanModulo(column, CELLS);
