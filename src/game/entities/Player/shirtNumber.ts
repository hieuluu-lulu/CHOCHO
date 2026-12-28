import { CatmullRomCurve3, TorusGeometry, TubeGeometry, Vector3, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { bead } from '../Figure/figureShapes';

/** The middle of the number, on the back of the shirt, from the hips. */
const PLACE = { y: 0.245, z: 0.183 } as const;
const STROKE = 0.034;
const HEIGHT = 0.14;
/** Half as broad, for what is round. */
const ROUND = 0.0145;
/** Two digits stand this far to either side of the middle. */
const APART = 0.047;

type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
type Strokes = Omit<ColoredPart, 'color'>[];

const bar = (width: number, height: number): BufferGeometry =>
  new RoundedBoxGeometry(width, height, 0.014, 1, 0.006);

/** A line drawn with a round brush through these points, with round ends. */
function drawn(...points: readonly (readonly [x: number, y: number])[]): Strokes {
  const way = new CatmullRomCurve3(points.map(([x, y]) => new Vector3(x, y, 0)));
  const ends = [points[0], points.at(-1)].filter((end) => end !== undefined);
  return [
    { geometry: new TubeGeometry(way, points.length * 4, ROUND, 6).scale(1, 1, 0.5) },
    ...ends.map(([x, y]) => ({ geometry: bead(ROUND).scale(1, 1, 0.5), x, y })),
  ];
}

/** Every digit around its own middle, drawn with the same broad stroke. */
const DIGITS: Readonly<Record<Digit, () => Strokes>> = {
  '0': () => [{ geometry: new TorusGeometry(0.037, 0.0135, 6, 18).scale(1, 1.5, 0.5) }],
  '1': () => [{ geometry: bar(STROKE, HEIGHT) }],
  '2': () => [
    ...drawn(
      [-0.033, 0.03],
      [-0.02, 0.052],
      [0.008, 0.056],
      [0.032, 0.036],
      [0.022, 0.006],
      [-0.03, -0.05],
    ),
    { geometry: bar(0.088, STROKE * 0.86), y: -(HEIGHT - STROKE) / 2 },
  ],
  '3': () => [
    ...drawn([-0.03, 0.044], [-0.004, 0.057], [0.028, 0.04], [0.022, 0.012], [-0.006, 0.002]),
    ...drawn([-0.006, 0.002], [0.028, -0.008], [0.034, -0.038], [0.004, -0.057], [-0.033, -0.043]),
  ],
  '4': () => [
    { geometry: bar(STROKE * 0.9, HEIGHT), x: 0.018 },
    { geometry: bar(0.1, STROKE * 0.86), y: -0.022 },
    { geometry: bar(STROKE * 0.86, 0.112).rotateZ(-0.62), x: -0.014, y: 0.022 },
  ],
  '5': () => [
    { geometry: bar(0.08, STROKE * 0.86), x: 0.002, y: (HEIGHT - STROKE) / 2 },
    { geometry: bar(STROKE * 0.86, 0.066), x: -0.026, y: 0.03 },
    ...drawn(
      [-0.026, 0.008],
      [0.008, 0.014],
      [0.034, -0.012],
      [0.026, -0.045],
      [-0.004, -0.057],
      [-0.033, -0.042],
    ),
  ],
  '6': () => [
    { geometry: new TorusGeometry(0.034, ROUND, 6, 18).scale(1, 1.02, 0.5), y: -0.027 },
    ...drawn([-0.034, -0.03], [-0.033, 0.012], [-0.016, 0.045], [0.022, 0.056]),
  ],
  '7': () => [
    { geometry: bar(0.096, STROKE), y: (HEIGHT - STROKE) / 2 },
    // From under the end of the bar down to the left.
    { geometry: bar(STROKE, 0.13).rotateZ(-0.4), x: 0.005, y: -0.008 },
  ],
  '8': () => [
    { geometry: new TorusGeometry(0.029, ROUND, 6, 18).scale(1, 0.98, 0.5), y: 0.031 },
    { geometry: new TorusGeometry(0.034, ROUND, 6, 18).scale(1, 0.95, 0.5), y: -0.026 },
  ],
  '9': () => {
    // Down from the right side of the loop, and round to the left.
    const tail = new CatmullRomCurve3([
      new Vector3(0.034, 0.03, 0),
      new Vector3(0.033, -0.012, 0),
      new Vector3(0.016, -0.045, 0),
      new Vector3(-0.022, -0.056, 0),
    ]);
    return [
      { geometry: new TorusGeometry(0.034, 0.0145, 6, 18).scale(1, 1.02, 0.5), y: 0.027 },
      { geometry: new TubeGeometry(tail, 10, 0.0145, 6).scale(1, 1, 0.5) },
      { geometry: bead(0.0145).scale(1, 1, 0.5), x: -0.022, y: -0.056 },
    ];
  },
};

/** The number on the back of a shirt, which is what the camera sees most of the time. */
export function createShirtNumber(number: number, color: string): BufferGeometry {
  const digits = Array.from(String(number)) as Digit[];
  return mergeColoredParts(
    digits.flatMap((digit, index) => {
      const middle = (index - (digits.length - 1) / 2) * 2 * APART;
      return DIGITS[digit]().map(({ geometry, x = 0, y = 0 }) => ({
        geometry,
        color,
        x: middle + x,
        y: PLACE.y + y,
        z: PLACE.z,
      }));
    }),
  );
}
