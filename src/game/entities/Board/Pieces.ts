import {
  Color,
  InstancedMesh,
  MathUtils,
  Object3D,
  type BufferGeometry,
  type Material,
} from 'three';

/** Where a piece lies, seen from the middle of the board. */
export interface Resting {
  x: number;
  y: number;
  z: number;
}

interface Piece {
  readonly from: Resting;
  readonly to: Resting;
  readonly now: Resting;
  readonly turn: number;
  /** How much of its way it has gone, 0 to 1. */
  gone: number;
}

/** It flies for so long, and this high for every meter it goes. */
const FLIGHT = 0.19;
const ARC = { least: 0.05, share: 0.22 } as const;

const at = (): Resting => ({ x: 0, y: 0, z: 0 });

/**
 * The stones of a board as one draw call. How many lie at each place is told; those that are too
 * many at one place fly to where there are too few, one little arc each.
 */
export class Pieces {
  readonly object: InstancedMesh;
  readonly #pieces: readonly Piece[];
  /** Which pieces lie at each place, in the order in which they came there. */
  readonly #places: Piece[][];
  readonly #rest: (place: number, slot: number, out: Resting) => void;
  readonly #spare: Piece[] = [];
  readonly #pose = new Object3D();
  #moving = true;

  /** `rest` says where the piece with some number at a place lies. */
  constructor(
    shape: BufferGeometry,
    material: Material,
    colors: readonly string[],
    counts: readonly number[],
    rest: (place: number, slot: number, out: Resting) => void,
  ) {
    this.#rest = rest;
    const total = counts.reduce((sum, count) => sum + count, 0);
    this.object = new InstancedMesh(shape, material, total);
    // Whoever shows the board leaves all of it out when it is out of sight.
    this.object.frustumCulled = false;
    this.#pieces = Array.from({ length: total }, (_, index) => ({
      ...{ from: at(), to: at(), now: at(), gone: 1 },
      turn: index * 2.4,
    }));
    const tint = new Color();
    this.#pieces.forEach((_, index) => {
      this.object.setColorAt(index, tint.set(colors[index % colors.length] ?? '#FFFFFF'));
    });
    let next = 0;
    this.#places = counts.map((count, place) => {
      const here = this.#pieces.slice(next, next + count);
      next += count;
      here.forEach((piece, slot) => {
        for (const spot of [piece.from, piece.to, piece.now]) rest(place, slot, spot);
      });
      return here;
    });
  }

  /** Shows so many pieces at each place; `held` is the place that moves about with a hand. */
  update(counts: readonly number[], seconds: number, held: number): void {
    this.#places.forEach((here, place) => {
      while (here.length > (counts[place] ?? 0)) {
        const piece = here.pop();
        if (piece) this.#spare.push(piece);
      }
    });
    this.#places.forEach((here, place) => {
      while (here.length < (counts[place] ?? 0)) {
        const piece = this.#spare.pop();
        if (!piece) break;
        this.#send(piece, place, here.length);
        here.push(piece);
      }
      if (place !== held) return;
      here.forEach((piece, slot) => {
        this.#rest(place, slot, piece.to);
        this.#moving = true;
      });
    });
    if (!this.#moving) return;
    this.#moving = false;
    this.#pieces.forEach((piece, index) => {
      this.#fly(piece, seconds);
      const { x, y, z } = piece.now;
      this.#pose.position.set(x, y, z);
      this.#pose.rotation.set(0, piece.turn, 0);
      this.#pose.updateMatrix();
      this.object.setMatrixAt(index, this.#pose.matrix);
    });
    this.object.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.object.dispose();
  }

  #send(piece: Piece, place: number, slot: number): void {
    Object.assign(piece.from, piece.now);
    this.#rest(place, slot, piece.to);
    piece.gone = 0;
    this.#moving = true;
  }

  #fly(piece: Piece, seconds: number): void {
    const { from, to, now } = piece;
    piece.gone = Math.min(piece.gone + seconds / FLIGHT, 1);
    if (piece.gone < 1) this.#moving = true;
    const share = MathUtils.smoothstep(piece.gone, 0, 1);
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    now.x = MathUtils.lerp(from.x, to.x, share);
    now.z = MathUtils.lerp(from.z, to.z, share);
    const high = ARC.least + far * ARC.share;
    now.y = MathUtils.lerp(from.y, to.y, share) + Math.sin(piece.gone * Math.PI) * high;
  }
}
