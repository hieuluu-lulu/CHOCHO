import { BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute } from 'three';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';

/** The gingham of a patch: its threads cross pale on pale, red on pale and red on red. */
const GINGHAM = ['#FBF0D0', '#E8917C', '#C8412F'] as const;
const STITCH = '#FFE9A8';
const CHECKS = { across: 6, up: 5 } as const;

/** Where a patch goes: how far out the cloth is, how flat it is there, and how large the patch. */
export interface PatchShape {
  readonly radius: number;
  /** Depth against width of what it is sewn onto; 1 is round. */
  readonly depth: number;
  readonly width: number;
  readonly height: number;
}

/**
 * A gingham patch with big stitches all round, sewn on in a hurry. It bends around an upright
 * axis through the origin and faces +Z, the back of whoever wears it.
 */
export function createPatch({ radius, depth, width, height }: PatchShape): BufferGeometry {
  const parts: ColoredPart[] = [];
  const arc = width / radius;
  for (let across = 0; across < CHECKS.across; across += 1) {
    for (let up = 0; up < CHECKS.up; up += 1) {
      parts.push({
        geometry: new CylinderGeometry(
          radius,
          radius,
          height / CHECKS.up,
          1,
          1,
          true,
          (across / CHECKS.across - 0.5) * arc,
          arc / CHECKS.across,
        ),
        color: GINGHAM[(across % 2) + (up % 2)] ?? GINGHAM[0],
        y: ((up + 0.5) / CHECKS.up - 0.5) * height,
      });
    }
  }
  // Every stitch goes over the edge: half on the patch, half on what it is sewn to.
  const stitch = (angle: number, y: number, upright: boolean): void => {
    const [long, thick] = [0.019, 0.0055];
    const [wide, high] = upright ? [thick, long] : [long, thick];
    parts.push({
      geometry: new CylinderGeometry(
        radius + 0.003,
        radius + 0.003,
        high,
        1,
        1,
        true,
        angle - wide / radius / 2,
        wide / radius,
      ),
      color: STITCH,
      y,
    });
  };
  for (let along = 0; along < 5; along += 1) {
    const angle = ((along + 0.5) / 5 - 0.5) * arc;
    for (const side of [-1, 1]) stitch(angle, (side * height) / 2, true);
  }
  for (let along = 0; along < 4; along += 1) {
    const y = ((along + 0.5) / 4 - 0.5) * height;
    for (const side of [-1, 1]) stitch((side * arc) / 2, y, false);
  }
  const patch = mergeColoredParts(parts).scale(1, 1, depth);
  patch.deleteAttribute('uv');
  return patch;
}

/** How a scrap hangs: gathered between the teeth and wider further down. */
const SCRAP = { long: 0.21, top: 0.03, bottom: 0.105, columns: 9, rows: 5 } as const;

/**
 * A scrap of cloth that hangs down from the origin: gathered at the top, where teeth hold it, in
 * folds below, and torn along its lower edge. White, but for the shade in its folds.
 */
export function createScrap(): BufferGeometry {
  const { long, top, bottom, columns, rows } = SCRAP;
  const shape = new BufferGeometry();
  const [places, tones, corners]: [number[], number[], number[]] = [[], [], []];
  const shade = new Color();
  for (let row = 0; row <= rows; row += 1) {
    const down = row / rows;
    for (let column = 0; column <= columns; column += 1) {
      const across = (column / columns) * 2 - 1;
      const fold = Math.cos(across * Math.PI * 2.5);
      const reach = top + (bottom - top) * down ** 0.7;
      // The tear: one long tooth, one short, all along the lower edge.
      const tear = row === rows ? (column % 2 === 0 ? 0.045 : -0.02) - across * 0.03 : 0;
      // Wrapped half around, so that it is seen from the side as well.
      const turn = across * 1.35;
      places.push(
        Math.sin(turn) * reach,
        -down * long + tear + 0.01,
        -Math.cos(turn) * reach * 0.75 + fold * 0.014 * down,
      );
      shade.setScalar(0.72 + 0.28 * (0.5 + 0.5 * fold));
      tones.push(shade.r, shade.g, shade.b);
    }
  }
  const wide = columns + 1;
  for (let row = 0; row < rows; row += 1)
    for (let column = 0; column < columns; column += 1) {
      const at = row * wide + column;
      corners.push(at, at + wide, at + 1, at + 1, at + wide, at + wide + 1);
    }
  shape.setAttribute('position', new Float32BufferAttribute(places, 3));
  shape.setAttribute('color', new Float32BufferAttribute(tones, 3));
  shape.setIndex(corners);
  shape.computeVertexNormals();
  return shape;
}
