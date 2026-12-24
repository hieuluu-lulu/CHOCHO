import { type BufferGeometry, IcosahedronGeometry } from 'three';
import type { CatchId } from '../../../data/pastimes';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { createSandalGeometry } from '../Keepsakes/keepsakeModels';
import { tube } from '../../world/kit/shapes';

interface FishShape {
  /** Length, height and thickness. */
  readonly size: readonly [number, number, number];
  readonly back: string;
  readonly belly: string;
  readonly whiskers?: boolean;
}

const FISH: Readonly<Record<Exclude<CatchId, 'sandal' | 'tom'>, FishShape>> = {
  ro: { size: [0.26, 0.12, 0.05], back: PALETTE.moss, belly: PALETTE.straw },
  chep: { size: [0.42, 0.17, 0.08], back: PALETTE.warningOrange, belly: PALETTE.gold },
  loc: { size: [0.5, 0.11, 0.09], back: PALETTE.gateCharcoal, belly: PALETTE.concrete },
  tre: {
    size: [0.44, 0.1, 0.1],
    back: PALETTE.soil,
    belly: PALETTE.warmPlaster,
    whiskers: true,
  },
};

/** A fish that hangs by its mouth: the head up, at the origin, and the tail down. */
function fish({ size: [length, height, thick], back, belly, whiskers }: FishShape): ColoredPart[] {
  const lump = (x: number, y: number, z: number): BufferGeometry =>
    new IcosahedronGeometry(1, 1).scale(x / 2, y / 2, z / 2);
  const parts: ColoredPart[] = [
    { geometry: lump(height, length, thick).translate(0, -length / 2, 0), color: back },
    {
      geometry: lump(height * 0.7, length * 0.8, thick * 1.08).translate(
        height * 0.2,
        -length * 0.48,
        0,
      ),
      color: belly,
    },
    {
      geometry: lump(height * 0.95, height * 0.7, thick * 0.3).translate(0, -length * 1.06, 0),
      color: back,
    },
    {
      geometry: lump(height * 0.5, length * 0.35, thick * 0.3).translate(
        -height * 0.5,
        -length * 0.45,
        0,
      ),
      color: back,
    },
  ];
  for (const side of [-1, 1]) {
    const eye = new IcosahedronGeometry(0.012, 0).translate(
      -height * 0.12,
      -length * 0.14,
      side * thick * 0.42,
    );
    parts.push({ geometry: eye, color: PALETTE.rubber });
    if (whiskers)
      parts.push({
        geometry: tube([0, -0.02, side * 0.02], [0.05, 0.05, side * 0.09], 0.006, 3),
        color: PALETTE.soil,
      });
  }
  return parts;
}

/** A prawn: a curl of ever smaller shells. */
function prawn(): ColoredPart[] {
  const parts: ColoredPart[] = [];
  for (let shell = 0; shell < 6; shell += 1) {
    const angle = shell * 0.42;
    const geometry = new IcosahedronGeometry(0.045 - shell * 0.005, 0).translate(
      0.12 * (1 - Math.cos(angle)),
      -0.03 - 0.12 * Math.sin(angle),
      0,
    );
    parts.push({ geometry, color: shell % 2 ? PALETTE.wallPink : PALETTE.warningOrange });
  }
  for (const side of [-1, 1]) {
    const feeler = tube([0, 0, 0], [-0.1, 0.12, side * 0.05], 0.004, 3);
    parts.push({ geometry: feeler, color: PALETTE.warningOrange });
  }
  return parts;
}

/** What hangs on the line, by what it is. */
export function createCatchGeometry(id: CatchId): BufferGeometry {
  if (id === 'sandal')
    return createSandalGeometry()
      .rotateX(Math.PI / 2)
      .translate(0, -0.15, 0);
  return mergeColoredParts(id === 'tom' ? prawn() : fish(FISH[id]));
}
