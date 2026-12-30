import { Color, type BufferGeometry, type Vector3 } from 'three';
import type { DogLook } from '../../../data/dogLooks';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import {
  ball,
  between,
  dyed,
  hull,
  limb,
  type DogPart,
  type Section,
  type Station,
} from './dogShapes';

const WHITE = '#FFFFFF';
/** From the back of the skull over the brow to the tip of the snout, against the head bone. */
const SKULL: readonly Section[] = [
  [0.088, 0.1, 0, 0, 0],
  [0.074, 0.1, 0.066, 0.06, 0.075],
  [0.034, 0.1, 0.118, 0.096, 0.116],
  [-0.02, 0.1, 0.138, 0.112, 0.12],
  [-0.07, 0.096, 0.134, 0.108, 0.108],
  [-0.108, 0.086, 0.115, 0.092, 0.08],
  [-0.138, 0.072, 0.09, 0.068, 0.054],
  [-0.168, 0.06, 0.071, 0.048, 0.034],
  [-0.21, 0.055, 0.06, 0.04, 0.026],
  [-0.255, 0.053, 0.053, 0.035, 0.024],
  [-0.29, 0.053, 0.042, 0.03, 0.022],
  [-0.308, 0.054, 0.024, 0.02, 0.016],
  [-0.314, 0.055, 0, 0, 0],
];
/** The lower jaw, against its own bone; closed, it lies under the snout. */
const JAW: readonly Section[] = [
  [0.03, -0.01, 0, 0, 0],
  [0.005, -0.008, 0.058, 0.02, 0.026],
  [-0.05, -0.002, 0.053, 0.014, 0.025],
  [-0.1, 0, 0.047, 0.013, 0.02],
  [-0.145, 0.003, 0.036, 0.012, 0.016],
  [-0.17, 0.006, 0.018, 0.008, 0.009],
  [-0.176, 0.007, 0, 0, 0],
];
/** The face leans back at the eyes, and they look this far to the sides, in radians. */
const BROW = 0.36;
const GAZE = 0.5;
/** The snout begins here: a pup's is shorter from there on. */
const STOP = -0.13;

/** Sections of the skull with a snout of the length that a look has. */
function skullOf(snout: number): readonly Section[] {
  return SKULL.map(([z, ...rest]): Section => [z < STOP ? STOP + (z - STOP) * snout : z, ...rest]);
}

/** How far forward the face reaches at a point of it. */
function faceAt(sections: readonly Section[], x: number, y: number): number {
  /** Beyond 1 the point is outside of that section. */
  const reach = ([, middle, wide, up, down]: Section): number =>
    wide === 0 ? Infinity : Math.hypot(x / wide, (y - middle) / (y > middle ? up : down));
  for (let index = sections.length - 1; index > 0; index -= 1) {
    const [front, behind] = [sections[index], sections[index - 1]];
    if (!front || !behind) continue;
    const [outside, inside] = [reach(front), reach(behind)];
    if (inside > 1) continue;
    const share = Number.isFinite(outside) ? (1 - inside) / Math.max(outside - inside, 1e-6) : 0.5;
    return behind[0] + (front[0] - behind[0]) * Math.min(share, 1);
  }
  return 0;
}

/** A skull with a brow and a snout in one skin, its eyes, a nose, and the jaw with the tongue. */
export function head({ colors, browDots, patches, snout }: DogLook): DogPart[] {
  const sections = skullOf(snout);
  const [muzzle, patch] = [new Color(colors.muzzle), new Color(patches ?? colors.coat)];
  const lips = new Color(colors.nose);
  const skull = dyed(hull(sections, { sides: 18 }), colors.coat, (mixed, at, normal) => {
    mixed.multiplyScalar(1 - between(normal.y, 0.6, 1) * 0.1);
    // One dark cheek and eye, as if it had looked into a coal bucket.
    if (patches !== undefined)
      mixed.lerp(
        patch,
        1 - between(Math.hypot(at.x - 0.09, at.y - 0.135, (at.z + 0.08) * 0.8), 0.062, 0.085),
      );
    // The snout and the cheeks are pale; the bridge of the nose less so.
    const forward = between(-at.z, 0.125, 0.165);
    const cheek = between(-at.z, 0, 0.07) * between(0.075 - at.y, 0, 0.045);
    const bridge = 1 - between(normal.y, 0.45, 0.9) * between(at.z, -0.27, -0.2) * 0.6;
    mixed.lerp(muzzle, Math.max(forward * bridge, cheek));
    // The dark line of the lips.
    mixed.lerp(lips, between(-normal.y, 0.5, 0.85) * between(-at.z, 0.12, 0.15) * 0.75);
  });
  const jaw = dyed(
    hull(
      JAW.map(([z, ...rest]): Section => [z * (z < 0 ? snout : 1), ...rest]),
      { sides: 10 },
    ),
    colors.muzzle,
    (mixed, _, normal) => {
      // Dark lips where the mouth opens.
      mixed.multiplyScalar(1 - between(normal.y, 0.1, 0.6) * 0.65);
    },
  );
  const tip = STOP + (-0.305 - STOP) * snout;
  const parts: DogPart[] = [
    { bone: 'head', geometry: skull, color: WHITE, fur: 0.8 },
    {
      bone: 'head',
      geometry: ball(9, 6).scale(0.027, 0.02, 0.02),
      color: colors.nose,
      y: 0.076,
      z: tip,
    },
    {
      bone: 'head',
      // A wet spot on it.
      geometry: ball(5, 3).scale(0.008, 0.004, 0.005),
      color: '#8D8280',
      x: -0.006,
      y: 0.092,
      z: tip - 0.009,
    },
    { bone: 'jaw', geometry: jaw, color: WHITE, fur: 0.5 },
    {
      bone: 'jaw',
      geometry: ball(8, 4).scale(0.032, 0.007, 0.062 * snout),
      color: colors.tongue,
      y: 0.013,
      z: -0.095 * snout,
    },
  ];
  /** Places a feature on the face, turned to face outwards, `proud` meters above the fur. */
  const onFace = (
    geometry: BufferGeometry,
    color: string,
    x: number,
    y: number,
    proud: number,
  ): DogPart => ({
    bone: 'head',
    geometry: geometry.rotateX(BROW + (y - 0.122) * 7).rotateY(-Math.sign(x) * GAZE),
    color,
    x: x + Math.sin(Math.sign(x) * GAZE) * proud,
    y,
    z: faceAt(sections, x, y) - Math.cos(GAZE) * proud,
  });
  for (const side of [-1, 1]) {
    const x = side * 0.064;
    parts.push(
      onFace(ball(12, 5).scale(0.0325, 0.0315, 0.013), colors.contour, x, 0.122, -0.003),
      onFace(eyeball(colors), WHITE, x, 0.122, -0.0075),
      // Catchlights on the same side of both eyes, as from one sun.
      onFace(
        ball(5, 3).scale(0.0072, 0.0072, 0.004).translate(-0.0085, 0.0095, -0.0215),
        WHITE,
        x,
        0.122,
        -0.0075,
      ),
    );
    if (browDots)
      parts.push(onFace(ball(7, 4).scale(0.02, 0.013, 0.008), colors.brow, side * 0.055, 0.168, 0));
  }
  return parts;
}

/**
 * Lids over both eyes of a dog that sleeps, in the space of its head: the fur closes over the
 * eyeball, and the lashes are a dark line along its lower edge.
 */
export function lids({ colors, markings, patches, snout }: DogLook): BufferGeometry {
  const sections = skullOf(snout);
  const parts = [-1, 1].flatMap((side) => {
    const x = side * 0.064;
    // The coal-black cheek is on its right; a mask is over both.
    const spot = markings?.kind === 'pied' ? markings.color : side > 0 ? patches : undefined;
    // The dark face of a brindled dog goes up to its eyes.
    const dark = markings?.kind === 'brindle' ? colors.muzzle : colors.coat;
    const coat = spot ?? `#${new Color(colors.coat).lerp(new Color(dark), 0.6).getHexString()}`;
    const place = (
      geometry: BufferGeometry,
      color: string,
      y: number,
      proud: number,
    ): ColoredPart => ({
      geometry: geometry.rotateX(BROW).rotateY(-side * GAZE),
      color,
      x: x + Math.sin(side * GAZE) * proud,
      y,
      z: faceAt(sections, x, 0.122) - Math.cos(GAZE) * proud,
    });
    return [
      place(ball(12, 8).scale(0.031, 0.0305, 0.0262), coat, 0.122, -0.0075),
      place(ball(10, 5).scale(0.0275, 0.0042, 0.0125), colors.contour, 0.1075, 0.0105),
    ];
  });
  return mergeColoredParts(parts);
}

/** Round and dark, with a big pupil that looks along -Z and a brown ring that fades to the rim. */
function eyeball({ eye, iris, contour }: DogLook['colors']): BufferGeometry {
  const [ring, rim] = [new Color(iris), new Color(contour)];
  // Its rings run round the gaze, so that each has one colour.
  const globe = ball(12, 10).rotateX(-Math.PI / 2);
  return dyed(globe, eye, (mixed, { z }) => {
    const aside = Math.acos(Math.min(Math.max(-z, -1), 1));
    mixed.lerp(ring, between(aside, 0.5, 0.7)).lerp(rim, between(aside, 1.1, 1.3));
  }).scale(0.0275, 0.0275, 0.0245);
}

/** The outer edge of the left ear, where there is a piece missing. */
const NOTCH: readonly Station[] = [
  [-0.007, 0.06, -0.002, 0.04, 0.016],
  [0.006, 0.071, -0.001, 0.021, 0.014],
  [-0.009, 0.084, 0, 0.031, 0.013],
];
/** Pricked ears are shells open to the front, pale inside; floppy ears hang from the skull. */
export function ears({ colors, ears: kind, notch }: DogLook): DogPart[] {
  const inside = new Color(colors.muzzle).lerp(new Color(colors.tongue), 0.45);
  return [-1, 1].map((side): DogPart => {
    const bone = side < 0 ? 'earL' : 'earR';
    if (kind === 'floppy') {
      const flap: readonly Station[] = [
        [-side * 0.03, 0.012, 0, 0.024, 0.036],
        [side * 0.006, 0.004, -0.002, 0.026, 0.053],
        [side * 0.028, -0.04, -0.006, 0.019, 0.063],
        [side * 0.034, -0.095, -0.012, 0.015, 0.057],
        [side * 0.029, -0.14, -0.018, 0.012, 0.037],
        [side * 0.024, -0.162, -0.02, 0, 0],
      ];
      return {
        bone,
        geometry: dyed(limb(flap, 10), colors.coat, (mixed) => {
          mixed.multiplyScalar(0.86);
        }),
        color: WHITE,
        fur: 1,
      };
    }
    const shell = limb(
      [
        [-side * 0.004, -0.045, 0.006, 0.05, 0.034],
        [0, 0, 0, 0.056, 0.026],
        [side * 0.006, 0.05, -0.002, 0.044, 0.017],
        ...(notch === true && side < 0 ? NOTCH : []),
        [side * 0.011, 0.1, 0.002, 0.024, 0.011],
        [side * 0.014, 0.138, 0.008, 0, 0],
      ],
      12,
    );
    const paint = (mixed: Color, at: Vector3, normal: Vector3): void => {
      const open = between(-normal.z, 0.72, 0.95) * between(at.y, -0.03, 0.01);
      mixed.multiplyScalar(0.92).lerp(inside, open * (1 - between(at.y, 0.08, 0.12)));
    };
    return {
      bone,
      geometry: dyed(shell.rotateZ(-side * 0.14), colors.coat, paint),
      color: WHITE,
      fur: 0.8,
    };
  });
}
