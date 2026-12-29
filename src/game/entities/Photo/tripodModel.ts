import {
  BufferGeometry,
  CircleGeometry,
  Color,
  Float32BufferAttribute,
  SphereGeometry,
  type LatheGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { faceted, tube, turned } from '../../world/kit/shapes';

/**
 * Máy ảnh thùng: the box camera of a travelling photographer, of polished wood and brass, with
 * leather bellows, a black cloth over its back and a flash like a small dish. It looks along
 * negative Z.
 */

const WOOD = '#9C5A2E';
const WOOD_LIGHT = '#C98647';
const WOOD_DARK = '#6B3A1E';
const BRASS = '#E0B04A';
const BRASS_DARK = '#A97A2C';
const LEATHER = '#8E2F2B';
const CLOTH = '#34303C';
const STEEL = '#DDE3E6';

/** From the ground up to where the legs meet, and out to where they stand. */
const HUB = 0.95;
const FOOT = 0.36;
export const LEG = {
  length: Math.hypot(HUB, FOOT),
  /** How far a leg leans out once the camera stands. */
  spread: Math.atan2(FOOT, HUB),
  /** The way each of them goes: one of them towards whoever is photographed. */
  headings: [Math.PI, Math.PI / 3, -Math.PI / 3],
} as const;
/** The middle of the lens over the plate that the camera turns on. */
export const LENS_UP = 0.17;
/** How far the front of the camera is drawn out from its back. */
export const DRAW = 0.23;
/** Half the depth of the back. */
const BACK = 0.055;

/** Something round that lies along the way the camera looks, its profile told from back to front. */
function lengthwise(profile: readonly (readonly [number, number])[], sides: number): LatheGeometry {
  return turned(profile, sides).rotateX(-Math.PI / 2);
}

/** One leg, hanging from the hub: two rods that slide past a third one, with a clamp of brass. */
export function createLegGeometry(): BufferGeometry {
  const { length } = LEG;
  const rod = (side: number): ColoredPart => ({
    geometry: tube([side * 0.034, 0, 0], [side * 0.022, -length * 0.62, 0], 0.0145, 7, 0.0135),
    color: WOOD_LIGHT,
  });
  return mergeColoredParts([
    rod(-1),
    rod(1),
    {
      geometry: tube([0, -length * 0.4, 0], [0, -length + 0.05, 0], 0.0155, 7, 0.0125),
      color: WOOD,
    },
    { geometry: new RoundedBoxGeometry(0.082, 0.036, 0.042, 2, 0.01), color: BRASS, y: -0.4 },
    {
      geometry: new RoundedBoxGeometry(0.074, 0.034, 0.04, 2, 0.01),
      color: BRASS,
      y: -length * 0.61,
    },
    { geometry: tube([0, 0, 0.02], [0, 0, 0.044], 0.012, 8), color: BRASS_DARK, y: -length * 0.61 },
    { geometry: tube([0, -length + 0.06, 0], [0, -length, 0], 0.014, 7, 0.004), color: STEEL },
  ]);
}

/** Where the legs meet, and the plate on which the camera turns; its origin is there. */
export function createHubGeometry(): BufferGeometry {
  return mergeColoredParts([
    {
      geometry: turned(
        [
          [0, -0.05],
          [0.03, -0.046],
          [0.058, -0.022],
          [0.074, -0.018],
          [0.076, -0.002],
          [0.05, 0.004],
          [0, 0.005],
        ],
        18,
      ),
      color: WOOD_DARK,
    },
    {
      geometry: turned(
        [
          [0.052, -0.004],
          [0.056, 0],
          [0.052, 0.008],
          [0, 0.009],
        ],
        18,
      ),
      color: BRASS,
    },
  ]);
}

const frame = (width: number, height: number, depth: number, z: number): ColoredPart => ({
  geometry: new RoundedBoxGeometry(width, height, depth, 3, 0.016),
  color: WOOD,
  y: LENS_UP,
  z,
});

/** Brass over the four corners of a frame, on the side that looks at whoever is photographed. */
function corners(width: number, height: number, z: number): ColoredPart[] {
  return [-1, 1].flatMap((side) =>
    [-1, 1].map((up) => ({
      geometry: new RoundedBoxGeometry(0.034, 0.034, 0.012, 2, 0.005),
      color: BRASS,
      ...{ x: side * (width / 2 - 0.018), y: LENS_UP + up * (height / 2 - 0.018), z },
    })),
  );
}

/** The back of the camera with the board on which its front slides, the cloth and the flash. */
export function createBackGeometry(): BufferGeometry {
  const [width, height] = [0.27, 0.27];
  return mergeColoredParts([
    frame(width, height, BACK * 2, 0),
    // A lighter frame round the hole into which the bellows go.
    {
      geometry: new RoundedBoxGeometry(width - 0.045, height - 0.045, 0.012, 2, 0.005),
      color: WOOD_LIGHT,
      ...{ y: LENS_UP, z: -BACK },
    },
    ...corners(width, height, -BACK - 0.002),
    // The board, and its two rails.
    {
      geometry: new RoundedBoxGeometry(0.15, 0.022, DRAW + 0.13, 2, 0.007),
      color: WOOD_DARK,
      ...{ y: 0.021, z: -DRAW / 2 - 0.015 },
    },
    ...[-1, 1].map((side) => ({
      geometry: new RoundedBoxGeometry(0.014, 0.012, DRAW + 0.1, 1, 0.004),
      color: BRASS,
      ...{ x: side * 0.05, y: 0.036, z: -DRAW / 2 - 0.02 },
    })),
    // The knob that draws it out.
    { geometry: tube([0.075, 0.022, -0.12], [0.105, 0.022, -0.12], 0.017, 12), color: BRASS },
    { geometry: new SphereGeometry(0.017, 10, 6), color: BRASS_DARK, x: 0.105, y: 0.022, z: -0.12 },
    // The flash on its rod.
    { geometry: tube([0.146, 0.1, 0], [0.152, 0.39, 0], 0.0085, 8), color: STEEL },
    {
      geometry: new RoundedBoxGeometry(0.026, 0.04, 0.034, 2, 0.006),
      color: BRASS,
      x: 0.142,
      y: 0.16,
    },
    {
      geometry: lengthwise(
        [
          [0, -0.022],
          [0.03, -0.018],
          [0.062, 0.006],
          [0.086, 0.044],
          [0.09, 0.046],
          [0.088, 0.04],
          [0.06, 0.012],
          [0.026, -0.008],
          [0, -0.01],
        ],
        20,
      ),
      color: STEEL,
      ...{ x: 0.152, y: 0.41 },
    },
    { geometry: createHood(width, height), color: CLOTH },
  ]);
}

/** The front, which carries the lens; its origin is that of the back when it is shut. */
export function createFrontGeometry(): BufferGeometry {
  const [width, height] = [0.18, 0.2];
  const z = -BACK - 0.02;
  return mergeColoredParts([
    frame(width, height, 0.03, z),
    ...corners(width, height, z - 0.014),
    // It stands on the rails with two feet.
    ...[-1, 1].map((side) => ({
      geometry: new RoundedBoxGeometry(0.03, 0.05, 0.036, 2, 0.007),
      color: BRASS_DARK,
      ...{ x: side * 0.05, y: 0.056, z },
    })),
    // The lens: a wide collar, a narrower barrel, and a rim.
    {
      geometry: lengthwise(
        [
          [0, 0],
          [0.064, 0],
          [0.066, 0.014],
          [0.05, 0.018],
          [0.047, 0.05],
          [0.056, 0.054],
          [0.058, 0.078],
          [0.05, 0.08],
          [0.044, 0.066],
        ],
        22,
      ),
      color: BRASS,
      ...{ y: LENS_UP, z: z - 0.012 },
    },
    {
      geometry: new SphereGeometry(0.046, 18, 8).scale(1, 1, 0.34),
      color: '#22384E',
      ...{ y: LENS_UP, z: z - 0.074 },
    },
    // The sky in it.
    {
      geometry: new SphereGeometry(0.011, 8, 6).scale(1.3, 1, 0.3),
      color: '#EAF6FF',
      ...{ x: -0.015, y: LENS_UP + 0.018, z: z - 0.088 },
    },
  ]);
}

/** The bellows, one meter long, to be shortened to where the front is; from the back forwards. */
export function createBellowsGeometry(): BufferGeometry {
  const folds = 7;
  // A square has its corners farther out than its sides.
  const corner = Math.SQRT2 / 2;
  const profile = Array.from({ length: folds * 2 + 1 }, (_, at) => {
    const along = at / (folds * 2);
    const size = 0.205 + (0.135 - 0.205) * along + (at % 2 === 0 ? 0 : 0.02);
    return [size * corner, along] as const;
  });
  const geometry = faceted(
    turned(profile, 4)
      .rotateY(Math.PI / 4)
      .rotateX(-Math.PI / 2),
  );
  return mergeColoredParts([{ geometry, color: LEATHER }]);
}

/** The black cloth: over the top of the back, and down behind it and at its sides, in folds. */
function createHood(width: number, height: number): BufferGeometry {
  const [columns, rows] = [44, 11];
  const [halfWide, top] = [width / 2 + 0.012, LENS_UP + height / 2 + 0.01];
  const front = -BACK * 0.35;
  const back = BACK + 0.05;
  const positions: number[] = [];
  const indices: number[] = [];
  /** Along the edge that it hangs from: up one side, round the back, and down the other one. */
  const edge = (u: number): readonly [x: number, z: number] => {
    const side = back - front;
    const total = side * 2 + halfWide * 2;
    const at = u * total;
    if (at < side) return [-halfWide, front + at];
    if (at < side + halfWide * 2) return [-halfWide + at - side, back];
    return [halfWide, back - (at - side - halfWide * 2)];
  };
  for (let row = 0; row <= rows; row += 1)
    for (let column = 0; column <= columns; column += 1) {
      const u = column / columns;
      const [x, z] = edge(u);
      if (row < 2) {
        // The top of it: from the middle out to the edge.
        const share = row === 0 ? 0 : 0.93;
        const middle = (front + back) / 2;
        positions.push(x * share, top + 0.012 * (1 - share), middle + (z - middle) * share);
        continue;
      }
      const down = (row - 2) / (rows - 2);
      const behind = Math.sin(u * Math.PI);
      const fold = Math.sin(u * Math.PI * 13) * 0.02 * Math.min(down * 1.8, 1);
      const out = 1 + down * 0.16 + fold / halfWide;
      // Longer behind than at the sides, where the photographer puts it over their head.
      const drop = 0.2 + behind ** 2 * 0.3;
      positions.push(
        x * out,
        top - 0.008 - down * drop + Math.sin(u * Math.PI * 13) * 0.008 * down,
        z + down * 0.07 * behind + (z - front) * (fold / 0.12) * 0.5,
      );
    }
  for (let row = 0; row < rows; row += 1)
    for (let column = 0; column < columns; column += 1) {
      const at = row * (columns + 1) + column;
      indices.push(at, at + 1, at + columns + 1, at + 1, at + columns + 2, at + columns + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Where the little lamp sits that blinks before it goes off, and where the flash goes off. */
export const LAMP = { x: -0.07, y: LENS_UP + 0.118, z: -BACK - 0.03 } as const;
export const FLASH = { x: 0.152, y: 0.41, z: -0.03 } as const;

export function createLampGeometry(): BufferGeometry {
  return new SphereGeometry(0.017, 12, 8);
}

/** Light that fades towards its rim: white in the middle, and nothing where it is black. */
export function createGlowGeometry(): BufferGeometry {
  const glow = new CircleGeometry(1, 28);
  const { count } = glow.getAttribute('position');
  const colors = new Float32Array(count * 3);
  const middle = new Color('#FFF8E2');
  [colors[0], colors[1], colors[2]] = [middle.r, middle.g, middle.b];
  glow.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return glow;
}
