import { BufferAttribute, Color, type BufferGeometry } from 'three';
import type { FigureColors, FigureLook } from '../../../data/figureLooks';
import { createContour } from '../celShading';
import { bindFaces, type FaceModel } from './face/bindFaces';
import type { FaceCanvas } from './face/FaceCanvas';
import {
  bindPosition,
  createFigureGeometry,
  FIGURE_BONES,
  type FigureGeometry,
} from './figureModel';

/** Width of the dark line around the silhouette. */
const CONTOUR_WIDTH = 0.012;

/** The clothes an outfit can dye. */
export type Dye = Partial<
  Pick<FigureColors, 'shirt' | 'shorts' | 'sandal' | 'straw' | 'strawShade'>
>;

/** The head, among the bones, and how high the middle of it is. */
export const HEAD_BONE = FIGURE_BONES.indexOf('head');
export const HEAD_HEIGHT = bindPosition('head')[1];

/**
 * What is seen of a person in one look: their body and the contour around it, in the clothes and
 * with the sandals that they have on, and the face that is painted on it. Any number of them fit
 * the same skeleton.
 */
export class FigureSkin {
  readonly contour: BufferGeometry;
  readonly face: FaceCanvas | null;
  readonly #look: FigureLook;
  readonly #shape: FigureGeometry;
  /**
   * The colours and the places it was built with, which dyes and bare feet start from. Copied
   * when first needed: only the player ever changes clothes or loses a sandal.
   */
  #builtColors: Float32Array | null = null;
  #builtPositions: readonly [Float32Array, Float32Array] | null = null;
  #dye: Dye = {};
  #sandals = 2;

  constructor(look: FigureLook, face: FaceModel) {
    this.#look = look;
    this.#shape = createFigureGeometry(look);
    this.contour = createContour(this.#shape.geometry, CONTOUR_WIDTH);
    const at = { model: face, bone: HEAD_BONE, lift: HEAD_HEIGHT };
    this.face = bindFaces(this.#shape.geometry, [at])[0] ?? null;
    // What binds the line to the bones is still that of the body.
    for (const name of ['skinIndex', 'skinWeight'])
      this.contour.setAttribute(name, this.#shape.geometry.getAttribute(name));
  }

  get body(): BufferGeometry {
    return this.#shape.geometry;
  }

  /** Recolours the clothes: every colour named replaces the one the look was built in. */
  dye(dye: Dye): void {
    if (sameDye(dye, this.#dye)) return;
    this.#dye = dye;
    const base = this.#look.colors;
    const swaps = (Object.keys(dye) as (keyof Dye)[]).flatMap((part) => {
      const to = dye[part];
      return to === undefined ? [] : [{ from: new Color(base[part]), to: new Color(to) }];
    });
    const colors = attribute(this.body, 'color');
    const built = (this.#builtColors ??= Float32Array.from(colors.array));
    for (let i = 0; i < colors.count; i += 1) {
      const [r = 0, g = 0, b = 0] = [built[i * 3], built[i * 3 + 1], built[i * 3 + 2]];
      const swap = swaps.find(({ from }) => isSame(from, r, g, b));
      if (swap) colors.setXYZ(i, swap.to.r, swap.to.g, swap.to.b);
      else colors.setXYZ(i, r, g, b);
    }
    colors.needsUpdate = true;
  }

  /** Shows how many sandals are on the feet: the right one is the first to go. */
  setSandals(worn: number): void {
    if (worn === this.#sandals) return;
    this.#sandals = worn;
    const geometries = [this.body, this.contour];
    const places = (this.#builtPositions ??= [
      Float32Array.from(attribute(this.body, 'position').array),
      Float32Array.from(attribute(this.contour, 'position').array),
    ]);
    (['right', 'left'] as const).forEach((side, index) => {
      const bare = index >= worn;
      const { range, foot } = this.#shape.sandals[side];
      geometries.forEach((geometry, which) => {
        const positions = attribute(geometry, 'position');
        const built = places[which === 0 ? 0 : 1];
        for (let i = range.start; i < range.start + range.count; i += 1) {
          // Off the foot, a sandal is drawn as nothing: all of it in one spot.
          if (bare) positions.setXYZ(i, foot[0] ?? 0, foot[1] ?? 0, foot[2] ?? 0);
          else positions.setXYZ(i, built[i * 3] ?? 0, built[i * 3 + 1] ?? 0, built[i * 3 + 2] ?? 0);
        }
        positions.needsUpdate = true;
        positions.addUpdateRange(range.start * 3, range.count * 3);
      });
    });
  }

  dispose(): void {
    this.body.dispose();
    this.contour.dispose();
  }
}

function attribute(geometry: BufferGeometry, name: string): BufferAttribute {
  const found = geometry.getAttribute(name);
  if (!(found instanceof BufferAttribute)) throw new Error(`A figure without ${name}`);
  return found;
}

/** Whether a vertex has this colour; it went through single precision. */
function isSame(color: Color, r: number, g: number, b: number): boolean {
  return Math.abs(color.r - r) + Math.abs(color.g - g) + Math.abs(color.b - b) < 1e-5;
}

function sameDye(a: Dye, b: Dye): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Dye>;
  for (const key of keys) if (a[key] !== b[key]) return false;
  return true;
}
