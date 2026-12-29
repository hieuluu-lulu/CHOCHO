import { Color } from 'three';

/** One spot of something on a face: where it is on the usual head, in meters. */
export interface Dab {
  x: number;
  y: number;
  /** How far it stands out from the skin. */
  proud: number;
  /** How its surface falls away to the right and upwards, against the skin: for the light. */
  slopeX: number;
  slopeY: number;
}

/** Says where a spot of a patch is; `u` and `v` go from -1 to 1, to the right and upwards. */
export type Brush = (u: number, v: number, dab: Dab) => void;

/** What a face is painted on, or counted on. */
export interface FaceSheet {
  /**
   * A piece of one colour, so many points across and up. What is turned inside out is not seen: a
   * patch whose lower edge is over its upper one is as good as none.
   */
  patch(color: string, across: number, up: number, brush: Brush): void;
}

export type PaintFace = (sheet: FaceSheet) => void;

/** Which points a face is made of, their colours, and the triangles between them. */
export interface FacePlan {
  readonly points: number;
  readonly colors: readonly number[];
  readonly corners: readonly number[];
}

/** Finds out which patches there are, without painting any: they are always the same. */
export function planFace(paint: PaintFace): FacePlan {
  const colors: number[] = [];
  const corners: number[] = [];
  let points = 0;
  paint({
    patch(tone, across, up) {
      const { r, g, b } = new Color(tone);
      for (let row = 0; row < up; row += 1)
        for (let column = 0; column < across; column += 1) {
          colors.push(r, g, b);
          if (row === up - 1 || column === across - 1) continue;
          const at = points + row * across + column;
          // Seen from in front, where the face looks: from there the right hand is on the left.
          corners.push(at, at + across + 1, at + 1, at, at + across, at + across + 1);
        }
      points += across * up;
    },
  });
  return { points, colors, corners };
}
