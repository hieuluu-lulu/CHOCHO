import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Bounds } from '../../physics/CollisionWorld';
import { bankFor, waterlineOf } from '../terrain/Channel';

/** A canal or a ditch: water that runs along its longer side. */
export interface Canal extends Bounds {
  /** Meters per second towards +X or +Z, whichever way it lies; negative the other way. */
  readonly current: number;
}

/** A stretch of water inland, flat between its banks. */
export interface InlandWater extends Canal {
  readonly id: string;
  /** An oval that fills its bounds. */
  readonly round?: boolean;
  /** Height of its surface. */
  readonly level: number;
  /** What its edge is; mud, unless told otherwise. */
  readonly edge?: WaterEdge;
}

/**
 * Mud that runs out into it with a ragged line, brick that it is set in, or the bank of a canal,
 * which falls off into it.
 */
export type WaterEdge = 'mud' | 'brick' | 'bank';
/** As the shader knows them. */
const EDGES: Record<WaterEdge, number> = { mud: 0, brick: 1, bank: 2 };

/** Where a canal opens into another one there is no bank, and it counts as this wide. */
const OPEN = 4;
/** Whatever lies so far beyond an edge says what the edge is. */
const BEYOND = 0.3;
/** Rows across a canal stand this far apart, closer at its ends, and have a corner at these shares. */
const ROW = 1.6;
const ENDS = [0, 0.35, 0.8] as const;
const ACROSS = [-1, -0.5, 0, 0.5, 1] as const;
const SIDES = 64;
const RINGS = [0, 0.55, 0.82, 0.93, 1] as const;

/**
 * The surface of a stretch of water. Every corner knows which way the water runs there, and how far
 * it is to the bank. `others` are the waters that it may open into; `isOpen` tells where it opens
 * into something else, like a river.
 */
export function layWater(
  water: InlandWater,
  others: readonly InlandWater[],
  isOpen: (x: number, z: number) => boolean = () => false,
): BufferGeometry {
  const [positions, streams, index]: number[][] = [[], [], []];
  const { level, current, round = false, edge = 'mud' } = water;
  // Under its banks the sheet goes on, out of sight.
  const hidden = edge === 'bank' ? waterlineOf(bankFor(water)) : 0;
  const alongX = water.maxX - water.minX >= water.maxZ - water.minZ;
  const add = (x: number, z: number, shore: number): void => {
    positions?.push(x, level, z);
    streams?.push(alongX ? current : 0, alongX ? 0 : current, shore - hidden, EDGES[edge]);
  };
  const quad = (a: number, b: number, c: number, d: number): void => {
    index?.push(a, b, c, a, c, d);
  };
  if (round) {
    const [x, z] = [(water.minX + water.maxX) / 2, (water.minZ + water.maxZ) / 2];
    const [halfX, halfZ] = [(water.maxX - water.minX) / 2, (water.maxZ - water.minZ) / 2];
    for (const ring of RINGS)
      for (let side = 0; side < SIDES; side += 1) {
        const angle = (side / SIDES) * Math.PI * 2;
        const shore = (1 - ring) * Math.min(halfX, halfZ);
        add(x + Math.cos(angle) * halfX * ring, z + Math.sin(angle) * halfZ * ring, shore);
      }
    for (let ring = 0; ring + 1 < RINGS.length; ring += 1)
      for (let side = 0; side < SIDES; side += 1) {
        const next = (side + 1) % SIDES;
        const [inner, outer] = [ring * SIDES, (ring + 1) * SIDES];
        quad(inner + side, inner + next, outer + next, outer + side);
      }
  } else {
    const [from, to] = alongX ? [water.minX, water.maxX] : [water.minZ, water.maxZ];
    const [low, high] = alongX ? [water.minZ, water.maxZ] : [water.minX, water.maxX];
    const half = (high - low) / 2;
    /** Whether it goes on as water at a spot, given along and across. */
    const goesOn = (along: number, across: number): boolean => {
      const [x, z] = alongX ? [along, across] : [across, along];
      if (isOpen(x, z)) return true;
      return others.some(
        (other) =>
          other !== water &&
          other.round !== true &&
          x > other.minX &&
          x < other.maxX &&
          z > other.minZ &&
          z < other.maxZ,
      );
    };
    const middle = (low + high) / 2;
    const [openStart, openEnd] = [goesOn(from - BEYOND, middle), goesOn(to + BEYOND, middle)];
    const rows = rowsOf(to - from);
    for (const row of rows) {
      const along = from + row;
      const [below, above] = [goesOn(along, low - BEYOND), goesOn(along, high + BEYOND)];
      // A canal ends at the wall of a culvert, not at a bank.
      const end =
        edge === 'bank' ? OPEN : Math.min(openStart ? OPEN : row, openEnd ? OPEN : to - along);
      for (const share of ACROSS) {
        const shore = Math.min(
          below ? OPEN : half * (1 + share),
          above ? OPEN : half * (1 - share),
          end,
        );
        const across = middle + share * half;
        if (alongX) add(along, across, shore);
        else add(across, along, shore);
      }
    }
    const width = ACROSS.length;
    for (let row = 0; row + 1 < rows.length; row += 1)
      for (let column = 0; column + 1 < width; column += 1) {
        const [near, far] = [row * width + column, (row + 1) * width + column];
        // The corners run round so that the sheet is seen from above.
        if (alongX) quad(near, near + 1, far + 1, far);
        else quad(near, far, far + 1, near + 1);
      }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions ?? [], 3));
  geometry.setAttribute('stream', new Float32BufferAttribute(streams ?? [], 4));
  const up = new Float32Array((positions ?? []).length);
  for (let corner = 1; corner < up.length; corner += 3) up[corner] = 1;
  geometry.setAttribute('normal', new Float32BufferAttribute(up, 3));
  geometry.setIndex(index ?? []);
  return geometry;
}

/** How far along a canal its rows stand. */
function rowsOf(length: number): number[] {
  const last = ENDS.at(-1) ?? 0;
  const inner = Math.max(length - last * 2, 0.01);
  const count = Math.max(Math.round(inner / ROW), 1);
  return [
    ...ENDS,
    ...Array.from({ length: count - 1 }, (_, row) => last + ((row + 1) / count) * inner),
    ...[...ENDS].reverse().map((end) => length - end),
  ];
}
