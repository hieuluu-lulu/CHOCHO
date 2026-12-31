import { ConeGeometry, CylinderGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { shaded } from '../../world/kit/loft';
import { tube, type Point } from '../../world/kit/shapes';

/**
 * Lồng tre: the round cage of split bamboo in which young animals go home. Its origin is under the
 * middle of its floor. In meters.
 */
export const CAGE_SHAPE = {
  /** The top of its floor, on which they sit, and the rim on which the lid lies. */
  floor: 0.022,
  rim: 0.27,
  /** How wide it is at the floor, at its widest, and at the rim. */
  foot: 0.2,
  belly: 0.232,
  neck: 0.186,
  /** What one holds it by, over the middle of the lid. */
  grip: 0.43,
} as const;

const SLATS = 15;
/** Bamboo that was split and has dried, and the darker strips that tie it. */
const SLAT = '#D9BC74';
const TIE = PALETTE.strawShade;

const hoop = (radius: number, y: number, thick: number): ColoredPart => ({
  geometry: new TorusGeometry(radius, thick, 4, 18).rotateX(Math.PI / 2),
  color: TIE,
  y,
});

/** A sheet of strips, woven one over the other: a chequer of light and dark. */
const weave = (sheet: BufferGeometry): BufferGeometry =>
  shaded(sheet, ({ x, z }) => ((Math.round(x * 26) + Math.round(z * 26)) % 2 === 0 ? 1.08 : 0.82));

/** The floor and the slats, far enough apart to look through and too close to get out. */
export function cageBody(): ColoredPart[] {
  const { floor, rim, foot, belly, neck } = CAGE_SHAPE;
  const middle = 0.13;
  const slats = Array.from({ length: SLATS }, (_, index): ColoredPart[] => {
    const angle = ((index + 0.5) / SLATS) * Math.PI * 2;
    const at = (radius: number, y: number): Point => [
      Math.cos(angle) * radius,
      y,
      Math.sin(angle) * radius,
    ];
    const color = index % 4 === 0 ? PALETTE.bambooOld : SLAT;
    return [
      { geometry: tube(at(foot, 0.006), at(belly, middle), 0.0085, 4, 0.0075), color },
      { geometry: tube(at(belly, middle), at(neck, rim), 0.0075, 4, 0.0065), color },
    ];
  }).flat();
  return [
    {
      geometry: weave(new CylinderGeometry(foot, foot * 0.96, floor, 18, 1)),
      color: PALETTE.straw,
      y: floor / 2,
    },
    ...slats,
    hoop(foot + 0.004, floor, 0.011),
    hoop(belly + 0.004, middle, 0.009),
    hoop(neck, rim - 0.012, 0.011),
  ];
}

/** The lid, a flat cone with a loop of cane on its edge; it turns about the origin, its back edge. */
export function cageLid(): ColoredPart[] {
  const wide = CAGE_SHAPE.neck + 0.012;
  const ahead = -wide;
  return [
    {
      geometry: weave(new ConeGeometry(wide, 0.045, 18, 2).translate(0, 0.022, 0)),
      color: PALETTE.straw,
      z: ahead,
    },
    {
      geometry: weave(new CylinderGeometry(wide, wide, 0.008, 18, 1)),
      color: PALETTE.strawShade,
      z: ahead,
    },
    { ...hoop(wide, 0.002, 0.01), z: ahead },
    {
      geometry: new TorusGeometry(0.03, 0.006, 4, 8, Math.PI).translate(0, 0.004, ahead * 1.95),
      color: PALETTE.woodDark,
    },
  ];
}

/** The bail, a bent cane from one side to the other; it turns about the line between its ends. */
export function cageHandle(): ColoredPart[] {
  const { grip, rim, neck } = CAGE_SHAPE;
  const high = grip - rim;
  const steps = 8;
  const at = (step: number): Point => {
    const angle = Math.PI * (1 - step / steps);
    return [Math.cos(angle) * neck, Math.sin(angle) ** 0.8 * high, 0];
  };
  return [
    ...Array.from({ length: steps }, (_, step) => ({
      geometry: tube(at(step), at(step + 1), 0.0095, 5),
      color: PALETTE.bambooOld,
    })),
    // Where the hand is, it is wound with string.
    {
      geometry: tube([-0.05, high - 0.003, 0], [0.05, high - 0.003, 0], 0.014, 6),
      color: TIE,
    },
  ];
}
