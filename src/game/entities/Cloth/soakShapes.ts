import { BufferGeometry, Color, Float32BufferAttribute, SphereGeometry } from 'three';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { HAT_HEIGHT, HAT_LIFT, HAT_RADIUS, HAT_TILT } from '../Figure/figureSkull';

/** Mud as it lies on cloth: wet in the middle, and drying from its edge. */
const [WET_MUD, DRY_MUD] = [new Color('#5A3E22'), new Color('#7C5A34')];

interface Splat {
  /** Which way round the body it is, in radians: 0 behind, and to the right of whoever wears it. */
  readonly at: number;
  readonly y: number;
  readonly size: number;
  readonly seed: number;
}

/**
 * Splats of mud on something round, `radiusAt` so thick, and flatter than wide by `depth`: each a
 * blob with a wavy edge and a run or two where it trickles down, bent around what it is on.
 */
export function createSplats(
  splats: readonly Splat[],
  radiusAt: (y: number) => number,
  depth: number,
): BufferGeometry {
  const [places, tones, corners]: [number[], number[], number[]] = [[], [], []];
  const tone = new Color();
  const [around, rings] = [18, 3];
  for (const { at, y, size, seed } of splats) {
    const first = places.length / 3;
    for (let ring = 0; ring <= rings; ring += 1) {
      for (let step = 0; step < around; step += 1) {
        const angle = (step / around) * Math.PI * 2;
        const wavy =
          0.8 + 0.16 * Math.sin(angle * 3 + seed) + 0.12 * Math.sin(angle * 5 + seed * 2.3);
        // What is at the bottom of it runs down farther.
        const runs = Math.max(-Math.sin(angle), 0) ** 3 * (0.35 + 0.35 * Math.sin(seed * 1.7));
        const reach = (ring / rings) * size * (wavy + runs);
        const high = y + Math.sin(angle) * reach;
        // A little proud of the cloth in the middle, and close to it at the edge.
        const radius = radiusAt(high) + 0.0045 + 0.004 * (1 - ring / rings);
        const turn = at + (Math.cos(angle) * reach) / radius;
        places.push(Math.sin(turn) * radius, high, Math.cos(turn) * radius * depth);
        tone.lerpColors(WET_MUD, DRY_MUD, (ring / rings) ** 2);
        tones.push(tone.r, tone.g, tone.b);
      }
    }
    for (let ring = 0; ring < rings; ring += 1)
      for (let step = 0; step < around; step += 1) {
        const next = (step + 1) % around;
        const [a, b] = [first + ring * around + step, first + ring * around + next];
        corners.push(a, a + around, b, b, a + around, b + around);
      }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(places, 3));
  shape.setAttribute('color', new Float32BufferAttribute(tones, 3));
  shape.setIndex(corners);
  shape.computeVertexNormals();
  return shape;
}

/** How thick a loose shirt over shorts is, by the height above the hips. */
const SHIRT = [
  [0, 0.2],
  [0.08, 0.228],
  [0.13, 0.23],
  [0.24, 0.217],
  [0.33, 0.187],
  [0.4, 0.13],
] as const;
export function shirtRadius(y: number): number {
  for (let row = 1; row < SHIRT.length; row += 1) {
    const [to, below] = [SHIRT[row], SHIRT[row - 1]];
    if (!to || !below || y > to[0]) continue;
    const share = Math.max((y - below[0]) / (to[0] - below[0]), 0);
    return below[1] + (to[1] - below[1]) * share;
  }
  return 0.13;
}

const [LEAF, LEAF_VEIN, WEED, WEED_DARK] = ['#5E9A4B', '#8FC07A', '#86B84E', '#5F8F3C'] as const;

/** Height of the outside of a leaf hat at a distance from its middle, before it is tilted. */
const onHat = (away: number): number => (1 - Math.min(away / HAT_RADIUS, 1)) * HAT_HEIGHT;

/**
 * A lotus leaf that has come up on somebody's hat: round, with a notch and pale veins, laid over
 * the cone askew, its far edge hanging over the brim.
 */
function lotusLeaf(): BufferGeometry {
  const [places, tones, corners]: [number[], number[], number[]] = [[], [], []];
  const [around, rings, size] = [40, 6, 0.27];
  const [middleX, middleZ] = [0.12, -0.05];
  const [green, vein, tone] = [new Color(LEAF), new Color(LEAF_VEIN), new Color()];
  for (let ring = 0; ring <= rings; ring += 1)
    for (let step = 0; step <= around; step += 1) {
      const angle = 0.12 + (step / around) * (Math.PI * 2 - 0.24);
      const reach = (ring / rings) * size * (1 + 0.035 * Math.sin(angle * 8));
      const [x, z] = [middleX + Math.cos(angle) * reach, middleZ + Math.sin(angle) * reach];
      const away = Math.hypot(x, z);
      const hangs = Math.max(away - HAT_RADIUS, 0);
      const waves = 0.012 * Math.sin(angle * 5) * (ring / rings) ** 2;
      places.push(x, onHat(away) + 0.016 + waves - hangs * 0.9, z);
      const veined = Math.abs(Math.sin(angle * 6)) < 0.16 || ring === 0;
      tones.push(...tone.lerpColors(green, vein, veined ? 0.8 : ring / rings / 4).toArray());
    }
  const wide = around + 1;
  for (let ring = 0; ring < rings; ring += 1)
    for (let step = 0; step < around; step += 1) {
      const at = ring * wide + step;
      corners.push(at, at + 1, at + wide, at + 1, at + wide + 1, at + wide);
    }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(places, 3));
  shape.setAttribute('color', new Float32BufferAttribute(tones, 3));
  shape.setIndex(corners);
  shape.computeVertexNormals();
  return shape;
}

/** Bèo: little pairs of round leaves all over a hat, and a string of weed down over its brim. */
function duckweed(): ColoredPart[] {
  const parts: ColoredPart[] = [];
  for (let leaf = 0; leaf < 13; leaf += 1) {
    const angle = leaf * 2.39996;
    const away = 0.09 + 0.32 * Math.sqrt((leaf + 0.5) / 13);
    // Not where the lotus leaf lies.
    if (Math.cos(angle) > 0.35 && away < 0.36) continue;
    for (const side of [-1, 1]) {
      const [x, z] = [Math.cos(angle) * away + side * 0.016, Math.sin(angle) * away];
      parts.push({
        geometry: new SphereGeometry(0.023, 8, 5).scale(1, 0.42, 0.86),
        color: leaf % 3 === 0 ? WEED_DARK : WEED,
        ...{ x, y: onHat(Math.hypot(x, z)) + 0.012, z },
      });
    }
  }
  // Down over the brim at the side, longer and thinner.
  for (let knot = 0; knot < 7; knot += 1) {
    const down = Math.max(knot - 2, 0);
    const away = Math.min(0.32 + knot * 0.055, HAT_RADIUS + 0.012);
    parts.push({
      geometry: new SphereGeometry(0.026 - down * 0.002, 7, 5).scale(0.8, 1.25, 0.55),
      color: knot % 2 === 0 ? WEED : WEED_DARK,
      x: -away * 0.86,
      y: onHat(away) + 0.008 - down * 0.044,
      z: -away * 0.5 + (knot % 2) * 0.012,
    });
  }
  return parts;
}

/** What somebody has on their hat who comes up out of a ditch; the origin is that of the head. */
export function createGreens(): BufferGeometry {
  const parts: ColoredPart[] = [{ geometry: lotusLeaf(), color: '#FFFFFF' }, ...duckweed()];
  return mergeColoredParts(parts).rotateX(HAT_TILT).translate(0, HAT_LIFT, 0);
}
