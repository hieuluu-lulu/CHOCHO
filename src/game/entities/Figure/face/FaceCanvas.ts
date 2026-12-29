import type { BufferAttribute, TypedArray } from 'three';
import { HEAD, type Skull } from '../figureSkull';
import type { Brush, Dab, FaceSheet, PaintFace } from './faceSheet';

/** The part of a body's geometry that is one face, and where in it the middle of the head is. */
export interface FacePlace {
  readonly places: BufferAttribute;
  readonly normals: BufferAttribute;
  readonly from: number;
  readonly points: number;
  readonly lift: number;
}

/**
 * A few hundred points on the skin of one head, on which a face is painted over and over: always
 * the same patches in the same order, so that only their places change. Every point is laid onto
 * the skull, wherever it goes: nothing sinks into a cheek or floats off it. They are part of the
 * body that the head belongs to, and cost no draw call of their own.
 */
export class FaceCanvas implements FaceSheet {
  readonly #skull: Skull;
  readonly #at: FacePlace;
  readonly #dab: Dab = { x: 0, y: 0, proud: 0, slopeX: 0, slopeY: 0 };
  readonly #places: TypedArray;
  readonly #normals: TypedArray;
  #next = 0;

  constructor(skull: Skull, at: FacePlace) {
    this.#skull = skull;
    this.#at = at;
    this.#places = at.places.array;
    this.#normals = at.normals.array;
  }

  repaint(paint: PaintFace): void {
    const { places, normals, from, points } = this.#at;
    this.#next = from;
    paint(this);
    for (const attribute of [places, normals]) {
      attribute.needsUpdate = true;
      // Of the whole body only the face goes to the graphics card; once, if nobody has looked since.
      const start = from * 3;
      if (attribute.updateRanges.every((range) => range.start !== start))
        attribute.addUpdateRange(start, points * 3);
    }
  }

  patch(_color: string, across: number, up: number, brush: Brush): void {
    const dab = this.#dab;
    for (let row = 0; row < up; row += 1)
      for (let column = 0; column < across; column += 1) {
        dab.proud = dab.slopeX = dab.slopeY = 0;
        brush((column / (across - 1)) * 2 - 1, (row / (up - 1)) * 2 - 1, dab);
        this.#place(dab);
      }
  }

  /**
   * Puts a point onto the skin, and turns it as the skin is turned there. In a market this is done
   * some hundred thousand times in a second: it writes straight into the arrays.
   */
  #place({ x, y, proud, slopeX, slopeY }: Readonly<Dab>): void {
    const skull = this.#skull;
    const atX = (x / HEAD.x) * skull.x;
    const atY = (y / HEAD.y) * skull.y;
    const wide = skull.x * skull.widthAt(atY);
    const [across, up] = [atX / wide, atY / skull.y];
    const z = skull.depthAt(across, up);
    let nx = across / wide;
    let ny = up / skull.y;
    let nz = z / (skull.z * skull.z);
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= length;
    ny /= length;
    nz /= length;
    const at = this.#next * 3;
    this.#next += 1;
    const { lift } = this.#at;
    const places = this.#places;
    places[at] = atX + nx * proud;
    places[at + 1] = lift + atY + ny * proud;
    places[at + 2] = z + nz * proud;
    nx += slopeX;
    ny += slopeY;
    const steep = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const normals = this.#normals;
    normals[at] = nx / steep;
    normals[at + 1] = ny / steep;
    normals[at + 2] = nz / steep;
  }
}
