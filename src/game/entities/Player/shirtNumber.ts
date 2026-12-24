import { CatmullRomCurve3, TorusGeometry, TubeGeometry, Vector3, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { ShirtNumber } from '../../../data/company';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { bead } from '../Figure/figureShapes';

/** The middle of the number, on the back of the shirt, from the hips. */
const PLACE = { y: 0.245, z: 0.183 } as const;
const STROKE = 0.034;
const HEIGHT = 0.14;
/** Two digits stand this far to either side of the middle. */
const APART = 0.047;

type Digit = '0' | '1' | '7' | '9';

const bar = (width: number, height: number): BufferGeometry =>
  new RoundedBoxGeometry(width, height, 0.014, 1, 0.006);

/** Every digit around its own middle, drawn with the same broad stroke. */
const DIGITS: Readonly<Record<Digit, () => Omit<ColoredPart, 'color'>[]>> = {
  '0': () => [{ geometry: new TorusGeometry(0.037, 0.0135, 6, 18).scale(1, 1.5, 0.5) }],
  '1': () => [{ geometry: bar(STROKE, HEIGHT) }],
  '7': () => [
    { geometry: bar(0.096, STROKE), y: (HEIGHT - STROKE) / 2 },
    // From under the end of the bar down to the left.
    { geometry: bar(STROKE, 0.13).rotateZ(-0.4), x: 0.005, y: -0.008 },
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
export function createShirtNumber(number: ShirtNumber, color: string): BufferGeometry {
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
