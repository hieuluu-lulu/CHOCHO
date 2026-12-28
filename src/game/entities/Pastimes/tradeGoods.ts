import { TorusGeometry, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube, turned, type Point } from '../../world/kit/shapes';
import { lump } from '../../world/kit/streetLife';

/**
 * Banknotes, largest first, in the colours by which everybody knows them. What is printed on them
 * is nobody and nowhere: a frame, a window and a flower.
 */
export const NOTES = [
  { value: 50_000, paper: '#E58AA0', ink: '#B4476A' },
  { value: 20_000, paper: '#7DB4DC', ink: '#2F6FA8' },
  { value: 10_000, paper: '#DDBB62', ink: '#9A6E2A' },
  { value: 5_000, paper: '#8E9CCB', ink: '#4C5A92' },
  { value: 1_000, paper: '#CDB79B', ink: '#8A6F52' },
] as const;
export type Note = (typeof NOTES)[number];
const NOTE = { width: 0.23, height: 0.11 } as const;
/** Bao lì xì: how large it is. */
const ENVELOPE = { width: 0.12, height: 0.2 } as const;

/** A red envelope with a gold blossom on it, standing at the origin; looked at from both sides. */
export function envelopeParts(): ColoredPart[] {
  const { width, height } = ENVELOPE;
  const plate = (w: number, h: number, thick: number, y: number): BufferGeometry =>
    new RoundedBoxGeometry(w, h, thick, 1, 0.0015).translate(0, y, 0);
  const [red, gold] = ['#D8232A', '#FFCB3D'];
  return [
    { geometry: plate(width, height, 0.008, height / 2), color: red },
    // The flap, and a band of gold under it.
    { geometry: plate(width + 0.002, 0.042, 0.01, height - 0.02), color: '#B3161D' },
    { geometry: plate(width + 0.003, 0.007, 0.0106, height - 0.042), color: gold },
    ...[0, 1, 2, 3, 4].map((petal) => {
      const angle = (petal / 5) * Math.PI * 2 + 0.3;
      return {
        geometry: lump(0.0165, 0.0165, 0.007).translate(
          Math.cos(angle) * 0.022,
          height * 0.4 + Math.sin(angle) * 0.022,
          0,
        ),
        color: gold,
      };
    }),
    { geometry: lump(0.011, 0.011, 0.009).translate(0, height * 0.4, 0), color: red },
  ];
}

/** So many fit into a small hand. */
export const HANDFUL = 5;

/** Which notes make up an amount: as few as it takes, and no more than fit into one hand. */
export function notesFor(amount: number): readonly Note[] {
  const notes: Note[] = [];
  let left = amount;
  for (const note of NOTES)
    for (; left >= note.value && notes.length < HANDFUL; left -= note.value) notes.push(note);
  return notes.length > 0 ? notes : [NOTES[NOTES.length - 1] ?? NOTES[0]];
}

/** One note, standing on a short edge at the origin; it is looked at from +Z and from -Z. */
export function noteParts({ paper, ink }: Note): ColoredPart[] {
  const { width, height } = NOTE;
  const plate = (w: number, h: number, thick: number, x: number, y: number): BufferGeometry =>
    new RoundedBoxGeometry(w, h, thick, 1, 0.0008).translate(x, y, 0);
  const parts = [
    { geometry: plate(width, height, 0.003, 0, height / 2), color: PALETTE.sunlitCream },
    { geometry: plate(width - 0.016, height - 0.016, 0.0042, 0, height / 2), color: paper },
    { geometry: plate(0.062, 0.015, 0.0052, -0.058, height - 0.026), color: ink },
    { geometry: plate(0.042, 0.042, 0.005, 0.07, height / 2), color: PALETTE.sunlitCream },
    ...[0, 1, 2, 3, 4].map((petal) => {
      const angle = (petal / 5) * Math.PI * 2;
      return {
        geometry: lump(0.014, 0.014, 0.003).translate(
          -0.012 + Math.cos(angle) * 0.018,
          height * 0.42 + Math.sin(angle) * 0.018,
          0,
        ),
        color: ink,
      };
    }),
  ];
  for (const { geometry } of parts)
    geometry
      .translate(0, -height / 2, 0)
      .rotateZ(Math.PI / 2)
      .translate(0, width / 2, 0);
  return parts;
}

/** How high a creel is, and how far below its rim it is held. */
export const CREEL_HEIGHT = 0.27;

/**
 * Giỏ cá: a round creel of bamboo with a narrow neck, two tails sticking out of it. It stands on
 * its origin; on somebody's hip it hangs by a cord.
 */
export function creelParts(corded = false): ColoredPart[] {
  const hoop = (y: number, radius: number, thick: number): ColoredPart => ({
    geometry: new TorusGeometry(radius, thick, 5, 16).rotateX(Math.PI / 2),
    color: PALETTE.bambooOld,
    y,
  });
  const tail = (x: number, z: number, turn: number, color: string): ColoredPart[] => {
    const at: Point = [x, CREEL_HEIGHT + 0.07, z];
    return [
      { geometry: tube([x * 0.6, CREEL_HEIGHT - 0.06, z * 0.6], at, 0.03, 7, 0.013), color },
      ...[-1, 1].map((side) => ({
        geometry: lump(0.012, 0.04, 0.022)
          .rotateX(side * 0.75)
          .translate(0, 0.028, side * 0.024)
          .rotateY(turn),
        color,
        x: at[0],
        y: at[1],
        z: at[2],
      })),
    ];
  };
  const staves = Array.from({ length: 12 }, (_, index): ColoredPart => {
    const angle = (index / 12) * Math.PI * 2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return {
      geometry: tube([cos * 0.146, 0.09, sin * 0.146], [cos * 0.083, 0.22, sin * 0.083], 0.007, 4),
      color: index % 2 ? PALETTE.bamboo : PALETTE.strawShade,
    };
  });
  const cord: Point[] = [
    [0, CREEL_HEIGHT - 0.03, -0.085],
    [-0.13, CREEL_HEIGHT + 0.1, -0.06],
    [-0.13, CREEL_HEIGHT + 0.1, 0.06],
    [0, CREEL_HEIGHT - 0.03, 0.085],
  ];
  return [
    {
      geometry: turned(
        [
          [0, 0],
          [0.1, 0],
          [0.148, 0.075],
          [0.125, 0.16],
          [0.082, 0.22],
          [0.094, CREEL_HEIGHT],
          [0.08, CREEL_HEIGHT],
          [0.068, 0.22],
          [0, 0.2],
        ],
        18,
      ),
      color: PALETTE.straw,
    },
    hoop(0.012, 0.104, 0.01),
    hoop(0.085, 0.149, 0.008),
    hoop(0.225, 0.086, 0.012),
    hoop(CREEL_HEIGHT, 0.088, 0.009),
    ...staves,
    ...tail(0.03, 0.02, 0.5, '#7E93A0'),
    ...tail(-0.035, -0.02, 2.1, PALETTE.warningOrange),
    ...(corded
      ? cord.slice(1).map((to, index): ColoredPart => {
          return { geometry: tube(cord[index] ?? to, to, 0.009, 5), color: '#7A5A35' };
        })
      : []),
  ];
}

/**
 * Rổ rau: a flat round basket of bamboo, heaped with what grew in the garden: bunches of greens,
 * a few tomatoes and a small pumpkin. It stands on its origin.
 */
export function greensParts(): ColoredPart[] {
  const rim = 0.075;
  const bunch = (x: number, z: number, turn: number, color: string): ColoredPart => ({
    geometry: lump(0.092, 0.03, 0.04).rotateZ(0.18).rotateY(turn),
    color,
    x,
    y: rim + 0.004,
    z,
  });
  const fruit = (x: number, z: number, size: number, color: string): ColoredPart => ({
    geometry: lump(size, size * 0.86, size),
    color,
    x,
    y: rim + size * 0.6,
    z,
  });
  return [
    {
      geometry: turned(
        [
          [0, 0.012],
          [0.1, 0.008],
          [0.165, 0.04],
          [0.186, rim],
          [0.172, rim],
          [0.152, 0.048],
          [0.095, 0.024],
          [0, 0.028],
        ],
        16,
      ),
      color: PALETTE.straw,
    },
    {
      geometry: new TorusGeometry(0.18, 0.011, 5, 16).rotateX(Math.PI / 2),
      color: PALETTE.bambooOld,
      y: rim,
    },
    // Earth-dark at the bottom, so that nothing of the weave shows through the heap.
    { geometry: lump(0.14, 0.02, 0.14), color: '#3C6B34', y: rim - 0.022 },
    bunch(-0.045, 0.05, 0.5, PALETTE.leafGreen),
    bunch(-0.06, -0.02, -0.3, '#62A34B'),
    bunch(0.01, 0.085, 2.4, PALETTE.leafLight),
    fruit(0.075, 0.03, 0.03, '#D93A26'),
    fruit(0.105, -0.025, 0.027, '#E04A2A'),
    fruit(0.06, -0.045, 0.026, '#EC8A34'),
    fruit(-0.005, -0.085, 0.05, '#E2852B'),
  ];
}
