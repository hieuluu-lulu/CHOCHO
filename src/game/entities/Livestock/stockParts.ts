import type { BufferGeometry } from 'three';
import type { Point } from '../../world/kit/shapes';
import { chicken, duck } from '../Fauna/poultryModels';
import { COATS } from '../Fauna/faunaModels';
import type { AnimalPart, PartRole } from '../Fauna/animalShapes';
import { birdLids } from './birdBits';
import { chick, duckling } from './chickModels';
import { pullet, youngDuck } from './halfGrownFowls';
import { pig, piglet, shoat } from './pigModel';
import type { StockShape } from './StockBody';

/** One rigid part of somebody who lives behind a house; see `AnimalPart`. */
export interface StockPart {
  readonly role: PartRole | 'ear' | 'stub';
  /** In the part's own coordinates, its joint at the origin. */
  readonly geometry: BufferGeometry;
  /** Where the joints are on the animal; those of an ear are on the head. */
  readonly joints: readonly Point[];
  /** The joint of the head that it goes along with. */
  readonly hangs?: Point;
  /** Only animals with a coat of this number have it, like a cock his tail. */
  readonly only?: number;
}

export interface StockModel {
  readonly parts: () => readonly StockPart[];
  /** What their feathers are dyed with, by the number of their coat. */
  readonly coats: readonly string[];
  /** How wide the dark line round them is, in meters. */
  readonly line: number;
  /** Farther off than this they are too small to be seen; and how far a sphere round one reaches. */
  readonly seen: number;
  readonly girth: number;
}

/** The coat of a cock; see `COATS`. */
export const COCK = 4;

/**
 * The neck of a grown one is open where it goes into the body, which nobody in the village has ever
 * come close enough to see. Here it is drawn together to a point: it can bow, and look behind itself.
 */
function closed(geometry: BufferGeometry, from: number): BufferGeometry {
  const at = geometry.getAttribute('position');
  for (let corner = 0; corner < at.count; corner += 1)
    if (at.getZ(corner) > from) at.setXYZ(corner, 0, -0.04, from + 0.004);
  return geometry;
}

/** A grown one as in the village, but for its neck, and for lids: it is seen from close by here. */
function tame(parts: readonly AnimalPart[], eye: Point, size: number, neck: number): StockPart[] {
  const head = parts.find(({ role }) => role === 'head');
  return [
    ...parts.map((part) =>
      part === head ? { ...part, geometry: closed(part.geometry, neck) } : part,
    ),
    { role: 'lid', geometry: birdLids(eye, size, '#FFFFFF'), joints: head?.joints ?? [] },
  ];
}
const hen = (): readonly StockPart[] => tame(chicken(), [0.028, 0.152, -0.074], 0.0105, 0.06);
const drake = (): readonly StockPart[] => tame(duck(), [0.036, 0.205, -0.098], 0.0115, 0.05);

const PIG = { coats: ['#FFFFFF'], line: 0.0062, seen: 60, girth: 0.8 } as const;

export const STOCK_MODELS: Readonly<Record<StockShape, StockModel>> = {
  chick: {
    parts: chick,
    coats: ['#FFFFFF', '#FFF3D0', '#E8C08A'],
    line: 0.0032,
    seen: 26,
    girth: 0.3,
  },
  pullet: { parts: pullet, coats: COATS.chicken, line: 0.004, seen: 38, girth: 0.5 },
  hen: { parts: hen, coats: COATS.chicken, line: 0.0048, seen: 48, girth: 0.6 },
  duckling: {
    parts: duckling,
    coats: ['#FFFFFF', '#FFFFFF', '#94703F'],
    line: 0.0032,
    seen: 26,
    girth: 0.3,
  },
  youngDuck: {
    parts: youngDuck,
    coats: ['#FFFFFF', '#FFF6D8', '#EFE0B8'],
    line: 0.004,
    seen: 40,
    girth: 0.5,
  },
  duck: { parts: drake, coats: COATS.duck, line: 0.0048, seen: 50, girth: 0.6 },
  piglet: { parts: piglet, ...PIG, line: 0.0045, seen: 40 },
  shoat: { parts: shoat, ...PIG },
  pig: { parts: pig, ...PIG },
};
