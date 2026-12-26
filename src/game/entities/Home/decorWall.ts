import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube } from '../../world/kit/shapes';
import { TINT, box, part, plate } from './decorParts';

/**
 * What hangs on the wall, around the middle of it: the wall is behind it at z = 0, and it looks
 * into the room, to -Z. And what stands on the low cupboard, on y = 0, looking the same way.
 */

/** Lịch treo tường: a red card with a gilt picture, and a block of days to tear off. */
export function calendarParts(): ColoredPart[] {
  return [
    box(TINT.red, [0.36, 0.54, 0.016], 0, 0, -0.008),
    box(TINT.yellow, [0.3, 0.2, 0.006], 0, 0.14, -0.018),
    plate(TINT.bright, 0.06, 0, 0.14, -0.021),
    box(TINT.ink, [0.24, 0.022, 0.036], 0, 0.006, -0.03),
    box(TINT.white, [0.22, 0.24, 0.03], 0, -0.125, -0.03),
    box(TINT.blue, [0.15, 0.024, 0.004], 0, -0.04, -0.046),
    box(TINT.red, [0.1, 0.11, 0.004], 0, -0.135, -0.046),
  ];
}

/** Ảnh gia đình: the three of the family in a wooden frame, gone a little brown. */
export function familyPhotoParts(): ColoredPart[] {
  const people = [
    [-0.11, 0.1],
    [0.01, 0.13],
    [0.12, 0.07],
  ] as const;
  return [
    box(TINT.dark, [0.52, 0.4, 0.03], 0, 0, -0.015),
    box(TINT.cream, [0.44, 0.32, 0.006], 0, 0, -0.032),
    box('#B99B6B', [0.36, 0.24, 0.006], 0, 0, -0.036),
    ...people.flatMap(([x, tall]) => [
      box('#5B4630', [0.085, tall, 0.004], x, -0.12 + tall / 2, -0.041),
      plate('#EBD3A8', 0.032, x, -0.12 + tall + 0.026, -0.041, 10),
    ]),
  ];
}

/** Tranh đồng quê: paddies, a river and the hills behind them under a round sun, framed in gilt. */
export function paintingParts(): ColoredPart[] {
  return [
    box(TINT.gold, [0.74, 0.5, 0.03], 0, 0, -0.015),
    box('#9AD0E8', [0.66, 0.42, 0.006], 0, 0, -0.032),
    plate('#F6C343', 0.055, 0.2, 0.12, -0.036),
    plate('#5E9E8A', 0.16, -0.16, -0.02, -0.036),
    plate('#6FB58F', 0.12, 0.06, -0.03, -0.038),
    box('#8CC152', [0.66, 0.2, 0.01], 0, -0.11, -0.04),
    box('#E6D36A', [0.66, 0.05, 0.004], 0, -0.055, -0.046),
    box('#6FB8D6', [0.66, 0.045, 0.004], 0, -0.15, -0.046),
    box('#6B4A2E', [0.018, 0.2, 0.004], -0.24, 0, -0.049),
    plate('#2F7D4F', 0.06, -0.24, 0.11, -0.05, 7),
  ];
}

/** Đồng hồ quả lắc: a clock in a case of dark wood, its pendulum behind a pane. */
export function clockParts(): ColoredPart[] {
  return [
    box(TINT.dark, [0.3, 0.66, 0.1], 0, 0, -0.05),
    box(TINT.wood, [0.36, 0.05, 0.13], 0, 0.355, -0.065),
    box(TINT.wood, [0.34, 0.04, 0.12], 0, -0.35, -0.06),
    plate(TINT.gold, 0.125, 0, 0.17, -0.102),
    plate(TINT.white, 0.108, 0, 0.17, -0.106),
    box(TINT.ink, [0.012, 0.08, 0.004], 0, 0.21, -0.111),
    box(TINT.ink, [0.055, 0.012, 0.004], 0.0275, 0.17, -0.111),
    box('#3B2A1E', [0.2, 0.26, 0.006], 0, -0.16, -0.102),
    box(TINT.gold, [0.012, 0.19, 0.006], 0.02, -0.125, -0.107),
    plate(TINT.gold, 0.045, 0.02, -0.23, -0.109),
  ];
}

/** Quạt con cóc: a squat little fan of sea-green iron, its blades behind a guard of wire. */
export function fanParts(): ColoredPart[] {
  const [hub, body, wire] = [0.25, '#3FA79A', '#D8D8D0'];
  const spokes = Array.from({ length: 8 }, (_, spoke) => {
    const angle = (spoke / 8) * Math.PI * 2;
    const rim = [Math.cos(angle) * 0.17, Math.sin(angle) * 0.17, 0] as const;
    return part(tube([0, 0, 0], rim, 0.004, 4), wire, 0, hub, -0.118);
  });
  const blades = [0, 1, 2].map((blade) => {
    const leaf = new SphereGeometry(1, 8, 5).scale(0.05, 0.085, 0.006).translate(0, 0.085, 0);
    return part(leaf.rotateZ((blade / 3) * Math.PI * 2 + 0.3), '#8FD3C8', 0, hub, -0.085);
  });
  return [
    box('#2B8478', [0.26, 0.02, 0.22], 0, 0.01, 0),
    box(body, [0.24, 0.08, 0.2], 0, 0.06, 0),
    box(TINT.yellow, [0.05, 0.02, 0.012], 0, 0.06, -0.103),
    part(new CylinderGeometry(0.035, 0.05, 0.1, 8), body, 0, 0.145, 0.03),
    part(new CylinderGeometry(0.07, 0.07, 0.13, 12).rotateX(Math.PI / 2), body, 0, hub, 0.02),
    part(new TorusGeometry(0.17, 0.008, 5, 20), wire, 0, hub, -0.05),
    part(new TorusGeometry(0.17, 0.008, 5, 20), wire, 0, hub, -0.118),
    part(new TorusGeometry(0.09, 0.005, 4, 16), wire, 0, hub, -0.12),
    plate(TINT.yellow, 0.035, 0, hub, -0.124, 10),
    ...blades,
    ...spokes,
  ];
}

/** Đài cát-xét: two round speakers, a door for the tape between them, a handle and an aerial. */
export function radioParts(): ColoredPart[] {
  const [dark, front] = ['#22252A', -0.066];
  return [
    box('#4A4F57', [0.5, 0.2, 0.13], 0, 0.11, 0),
    box(TINT.steel, [0.5, 0.03, 0.136], 0, 0.205, 0),
    ...[-1, 1].flatMap((side) => [
      plate(TINT.steel, 0.078, side * 0.16, 0.1, front),
      plate(dark, 0.064, side * 0.16, 0.1, front - 0.003),
      plate(TINT.steel, 0.02, side * 0.16, 0.1, front - 0.006, 8),
      box('#33373D', [0.04, 0.02, 0.04], side * 0.2, 0.01, 0),
      part(tube([side * 0.2, 0.22, 0.03], [side * 0.2, 0.3, 0.03], 0.01), TINT.steel),
    ]),
    part(tube([-0.2, 0.3, 0.03], [0.2, 0.3, 0.03], 0.012), dark),
    box(dark, [0.12, 0.085, 0.008], 0, 0.095, front),
    box(TINT.cream, [0.09, 0.03, 0.004], 0, 0.105, front - 0.005),
    ...[0, 1, 2, 3].map((key) => box(dark, [0.03, 0.012, 0.02], -0.06 + key * 0.04, 0.226, -0.03)),
    box(TINT.bright, [0.03, 0.012, 0.02], 0.1, 0.226, -0.03),
    part(tube([0.22, 0.22, 0.05], [0.34, 0.54, 0.05], 0.005, 4), TINT.steel),
  ];
}

/** Tivi: a set in a wooden case with a bulging screen, two knobs, and its two aerials on top. */
export function televisionParts(): ColoredPart[] {
  const [front, middle, screen, knobs] = [-0.16, 0.25, -0.07, 0.225];
  return [
    ...[-1, 1].flatMap((side) =>
      [-1, 1].map((end) => box(TINT.dark, [0.05, 0.04, 0.05], side * 0.24, 0.02, end * 0.11)),
    ),
    box(TINT.wood, [0.6, 0.42, 0.34], 0, middle, 0.01),
    box(TINT.ink, [0.42, 0.34, 0.012], screen, middle, front - 0.004),
    box('#86B3AC', [0.37, 0.29, 0.008], screen, middle, front - 0.012),
    box('#C4E2DC', [0.11, 0.045, 0.004], screen - 0.1, middle + 0.09, front - 0.017),
    box('#3B2A1E', [0.1, 0.34, 0.012], knobs, middle, front - 0.004),
    plate(TINT.steel, 0.03, knobs, 0.35, front - 0.014, 10),
    plate(TINT.steel, 0.022, knobs, 0.275, front - 0.014, 10),
    ...[0, 1, 2, 3].map((slit) =>
      box('#C9B48A', [0.07, 0.008, 0.004], knobs, 0.13 + slit * 0.025, front - 0.011),
    ),
    part(new CylinderGeometry(0.035, 0.045, 0.03, 8), TINT.ink, 0.05, 0.475, 0.02),
    part(tube([0.05, 0.49, 0.02], [-0.16, 0.84, 0.02], 0.005, 4), TINT.steel),
    part(tube([0.05, 0.49, 0.02], [0.26, 0.84, 0.02], 0.005, 4), TINT.steel),
  ];
}
