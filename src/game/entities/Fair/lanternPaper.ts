import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Vector3 } from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube, type Point } from '../../world/kit/shapes';

/** What a lantern is made of: thin strips of bamboo, and giấy kiếng, coloured cellophane. */

/** One colour of cellophane: right before the candle, a little off it, and far from it. */
export interface Cellophane {
  readonly heart: string;
  readonly paper: string;
  readonly far: string;
}

export const CELLOPHANE = {
  red: { heart: '#FFD36B', paper: '#FF4A2E', far: '#C41432' },
  gold: { heart: '#FFE884', paper: '#FFBE22', far: '#EE7F14' },
  orange: { heart: '#FFE58A', paper: '#FF7A22', far: '#D8361E' },
  pink: { heart: '#FFD9B0', paper: '#FF86AC', far: '#E0407E' },
  white: { heart: '#FFEDB4', paper: '#FFD2CC', far: '#FF9CB8' },
  green: { heart: '#F0FFB0', paper: '#5CC95A', far: '#1F8F5A' },
} as const satisfies Readonly<Record<string, Cellophane>>;
export type CellophaneId = keyof typeof CELLOPHANE;

/** Bamboo against the light, ink and paint. */
export const BAMBOO = '#8A4B20';
export const INK = '#3A1420';
/** The candle stands here in every lantern, in its middle. */
const FLAME = new Vector3(0, -0.02, 0);

/**
 * Lit from within: brightest where the candle is closest behind it. `near` is how far the paper is
 * from the flame at its brightest, and `far` where hardly anything of it arrives.
 */
export function shining(
  geometry: BufferGeometry,
  id: CellophaneId,
  near: number,
  far: number,
): ColoredPart {
  const { heart, paper, far: rim } = CELLOPHANE[id];
  const [hot, warm, dim] = [new Color(heart), new Color(paper), new Color(rim)];
  const spots = geometry.getAttribute('position');
  const colors = new Float32Array(spots.count * 3);
  const [spot, color] = [new Vector3(), new Color()];
  for (let at = 0; at < spots.count; at += 1) {
    const away = spot.fromBufferAttribute(spots, at).distanceTo(FLAME);
    const share = MathUtils.clamp((away - near) / (far - near), 0, 1);
    if (share < 0.45) color.lerpColors(hot, warm, MathUtils.smoothstep(share, 0, 0.45));
    else color.lerpColors(warm, dim, MathUtils.smoothstep(share, 0.45, 1));
    color.toArray(colors, at * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return { geometry, color: '#FFFFFF' };
}

/** Flat pieces of paper from corner to corner, each cut finely enough for light to fade on it. */
export function sheets(
  pieces: readonly (readonly [Point, Point, Point])[],
  fine = 4,
): BufferGeometry {
  const positions: number[] = [];
  const at = (piece: readonly [Point, Point, Point], b: number, c: number): void => {
    const a = fine - b - c;
    for (const axis of [0, 1, 2] as const)
      positions.push((piece[0][axis] * a + piece[1][axis] * b + piece[2][axis] * c) / fine);
  };
  for (const piece of pieces)
    for (let b = 0; b < fine; b += 1)
      for (let c = 0; c < fine - b; c += 1) {
        at(piece, b, c);
        at(piece, b + 1, c);
        at(piece, b, c + 1);
        if (b + c >= fine - 1) continue;
        at(piece, b + 1, c);
        at(piece, b + 1, c + 1);
        at(piece, b, c + 1);
      }
  const sheet = new BufferGeometry();
  sheet.setAttribute('position', new Float32BufferAttribute(positions, 3));
  sheet.computeVertexNormals();
  return sheet;
}

/** The same piece as seen from behind it: paper has two sides. */
export const bothSides = (
  pieces: readonly (readonly [Point, Point, Point])[],
): (readonly [Point, Point, Point])[] =>
  pieces.flatMap((piece) => [piece, [piece[0], piece[2], piece[1]] as const]);

/** A strip of bamboo, a thread or a line of paint through all of these spots. */
export function strip(
  spots: readonly Vector3[],
  radius: number,
  color: string,
  sides = 4,
): ColoredPart[] {
  return spots.slice(1).flatMap((spot, index) => {
    const from = spots[index];
    if (!from || from.distanceTo(spot) < 1e-4) return [];
    return [{ geometry: tube(from.toArray(), spot.toArray(), radius, sides), color }];
  });
}
