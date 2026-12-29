import { CapsuleGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { FaceMark } from '../../../data/faceLooks';
import type { FigureLook } from '../../../data/figureLooks';
import { stubbleOf } from './face/faceTraits';
import { bead, turned, type ColoredPart } from './figureShapes';
import { HEAD, type Skull } from './figureSkull';

const GOLD = '#E0B050';

/** Puts features on the skin of one head. */
class FacePainter {
  readonly parts: ColoredPart[] = [];
  readonly #skull: Skull;

  constructor(skull: Skull) {
    this.#skull = skull;
  }

  /**
   * Places a feature on the skin, turned to face outwards, `proud` meters above the surface. The
   * spot is given for the usual head; on a longer or broader one it moves along.
   */
  add(geometry: BufferGeometry, color: string, x: number, y: number, proud = 0): this {
    const atX = (x / HEAD.x) * this.#skull.x;
    const atY = (y / HEAD.y) * this.#skull.y;
    this.parts.push({
      geometry: geometry.rotateY(-Math.atan2(atX, this.#skull.x) * 0.9),
      color,
      x: atX,
      y: HEAD.lift + atY,
      z: this.#skull.faceZ(atX, atY) - proud,
    });
    return this;
  }

  /** A short line on the skin: a wrinkle, a moustache. `angle` is counted from level. */
  line(
    color: string,
    { thick, length, angle }: { thick: number; length: number; angle: number },
    x: number,
    y: number,
    proud = 0,
  ): this {
    const stroke = new CapsuleGeometry(thick, length, 2, 6).rotateZ(Math.PI / 2 + angle);
    return this.add(stroke, color, x, y, proud);
  }
}

/**
 * What does not move on the front of the head: nose, ears, beard, and what is one's own. Eyes,
 * brows, cheeks and the mouth are painted by a `FeaturePainter`.
 */
export function face(look: FigureLook, skull: Skull): readonly ColoredPart[] {
  const painter = new FacePainter(skull);
  if (look.face.marks.includes('stubble')) {
    painter.parts.push({
      geometry: skull.surface(0.003, 'lower-face'),
      color: stubbleOf(look.colors),
      y: HEAD.lift,
    });
  }
  addNose(painter, look);
  if (look.face.mouth === 'smirk') {
    // A straw between the teeth.
    const straw = { thick: 0.005, length: 0.12, angle: 0.5 };
    painter.line(look.colors.straw, straw, 0.09, -0.115, 0.03);
  }
  for (const side of [-1, 1] as const) painter.parts.push(ear(look, skull, side));
  addBeard(painter, look);
  for (const mark of look.face.marks) MARKS[mark]?.(painter, look);
  return painter.parts;
}

function ear({ colors, face: { ears } }: FigureLook, skull: Skull, side: -1 | 1): ColoredPart {
  return {
    geometry: bead(1).scale(0.05 * ears, 0.07 * ears, 0.05),
    color: colors.skin,
    x: side * (skull.x + 0.012 * (ears - 1)),
    y: HEAD.lift - 0.02,
    z: 0.02,
  };
}

const EYE_Y = -0.02;

function addNose(painter: FacePainter, { colors, face: { nose } }: FigureLook): void {
  const s = nose.size;
  const y = -0.062;
  if (nose.kind === 'button') {
    painter.add(bead(0.017 * s), colors.skinShade, 0, y, 0.004);
  } else if (nose.kind === 'broad') {
    painter.add(bead(1).scale(0.032 * s, 0.025 * s, 0.03 * s), colors.skinShade, 0, y, 0.006);
    for (const side of [-1, 1]) {
      painter.add(bead(0.017 * s), colors.skinShade, side * 0.029 * s, y - 0.007, 0.002);
    }
  } else {
    // A bridge from between the eyes down to the tip.
    painter.add(bead(1).scale(0.015 * s, 0.05 * s, 0.022 * s), colors.skinShade, 0, y + 0.024, 0);
    painter.add(bead(0.02 * s), colors.skinShade, 0, y - 0.01, 0.01 * s);
  }
}

function addBeard(painter: FacePainter, { colors, face: { beard } }: FigureLook): void {
  if (beard === 'none') return;
  const [thick, length, droop] = beard === 'brush' ? [0.021, 0.075, 0.26] : [0.017, 0.07, 0.36];
  for (const side of [-1, 1]) {
    // Two halves that droop at their ends.
    const stroke = { thick, length, angle: -side * droop };
    painter.line(colors.hair, stroke, side * 0.054, -0.098 - droop * 0.02, 0.014);
  }
  if (beard !== 'long') return;
  const long = turned(
    [
      [0, -0.24],
      [0.035, -0.18],
      [0.085, -0.09],
      [0.125, -0.02],
      [0.12, 0.03],
      [0.06, 0.05],
      [0, 0.052],
    ],
    12,
  ).scale(1, 1, 0.55);
  painter.add(long.rotateX(0.12), colors.hair, 0, -0.215, -0.012);
}

/** What only some faces have. Shapes that belong to another part of the face are drawn there. */
const MARKS: Readonly<
  Record<FaceMark, ((painter: FacePainter, look: FigureLook) => void) | undefined>
> = {
  stubble: undefined,
  lashes: undefined,
  freckles(painter, { colors }) {
    for (const side of [-1, 1]) {
      for (const [x, y] of [
        [0.135, -0.082],
        [0.165, -0.07],
        [0.17, -0.098],
        [0.2, -0.084],
      ] as const) {
        painter.add(bead(1).scale(0.0085, 0.0085, 0.004), '#B8713F', side * x, y, 0.001);
      }
    }
    painter.add(bead(1).scale(0.008, 0.008, 0.004), colors.skinShade, 0.03, -0.05, 0.001);
  },
  plaster(painter) {
    const strip = (width: number, color: string, proud: number): void => {
      const shape = new RoundedBoxGeometry(width, 0.032, 0.007, 1, 0.003).rotateZ(0.5);
      painter.add(shape, color, 0.205, -0.075, proud);
    };
    strip(0.095, '#E9CB9A', 0.004);
    strip(0.034, '#FFF8E8', 0.007);
  },
  mole(painter) {
    painter.add(bead(1).scale(0.0085, 0.0085, 0.006), '#3A2620', -0.075, -0.122, 0.001);
  },
  earrings(painter, { face: { head, ears } }) {
    for (const side of [-1, 1]) {
      painter.parts.push({
        geometry: bead(0.018),
        color: GOLD,
        x: side * (HEAD.x * head.width + 0.02),
        y: HEAD.lift - 0.02 - 0.07 * ears,
        z: 0.01,
      });
    }
  },
  spectacles(painter, { face: { eyes, head } }) {
    const frame = '#3B3128';
    const reach = HEAD.x * head.width;
    /** Where an arm leaves its rim, as an angle round the head from the ear forward. */
    const hinge = Math.acos(Math.min((eyes.apart + 0.062) / HEAD.x, 1));
    for (const side of [-1, 1]) {
      const rim = new TorusGeometry(0.066, 0.0075, 6, 22);
      painter.add(rim, frame, side * eyes.apart, EYE_Y, 0.022);
      // The arm runs round the temple back to the ear.
      const arm = new TorusGeometry(1, 0.022, 4, 10, hinge);
      if (side < 0) arm.rotateZ(Math.PI - hinge);
      painter.parts.push({
        geometry: arm.rotateX(-Math.PI / 2).scale(reach + 0.012, 0.33, HEAD.z + 0.016),
        color: frame,
        y: HEAD.lift + EYE_Y + 0.012,
      });
    }
    painter.line(frame, { thick: 0.0065, length: 0.05, angle: 0 }, 0, EYE_Y + 0.012, 0.026);
  },
  smudge(painter) {
    for (const [x, y, size, angle] of [
      [-0.205, -0.045, 1, 0.5],
      [-0.185, -0.085, 0.7, 0.35],
      [0.09, 0.125, 0.8, -0.3],
    ] as const) {
      const spot = bead(1)
        .scale(0.036 * size, 0.011 * size, 0.006)
        .rotateZ(angle);
      painter.add(spot, '#5A4A42', x, y, 0.001);
    }
  },
  'forehead-lines'(painter, { colors }) {
    for (const [y, length] of [
      [0.135, 0.13],
      [0.165, 0.1],
    ] as const) {
      painter.line(colors.skinShade, { thick: 0.0045, length, angle: 0 }, 0, y, 0.001);
    }
  },
  'crow-feet'(painter, { colors, face: { eyes } }) {
    for (const side of [-1, 1]) {
      for (const angle of [0.45, 0, -0.45]) {
        const line = { thick: 0.004, length: 0.024, angle: side * angle };
        const x = side * (eyes.apart + 0.073);
        painter.line(colors.skinShade, line, x, EYE_Y + angle * 0.04, 0.002);
      }
    }
  },
  'laugh-lines'(painter, { colors }) {
    for (const side of [-1, 1]) {
      const line = { thick: 0.005, length: 0.055, angle: -side * 1.05 };
      painter.line(colors.skinShade, line, side * 0.094, -0.1, 0.001);
    }
  },
};
