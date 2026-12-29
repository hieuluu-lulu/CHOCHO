import { BoxGeometry, Vector3, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import { mottle } from '../weathering';
import { Facets } from './facets';
import { shaded } from './loft';
import { tube, type Point } from './shapes';

const RIDGE_TILE = { long: 0.34, radius: 0.1 } as const;
/** Along the eaves the last tiles show their round ends, this far apart and this large. */
const TILE_WIDTH = 0.27;
const TILE_END = { half: 0.12, drop: 0.085, corners: 5 } as const;

/**
 * The round ends of the lowest row of tiles, hanging along an eave from one end to the other, to
 * be seen from outside: away from the `heart` of the roof, the middle of the prop unless told.
 */
export function addTileEnds(
  prop: PropBuilder,
  from: Point,
  to: Point,
  {
    color = PALETTE.roofTerracotta,
    heart = [0, 0, 0],
  }: { readonly color?: string; readonly heart?: Point } = {},
): void {
  const [start, end] = [new Vector3(...from), new Vector3(...to)];
  const length = start.distanceTo(end);
  const count = Math.max(Math.round(length / TILE_WIDTH), 1);
  const along = end.clone().sub(start).normalize();
  const middle = start.clone().lerp(end, 0.5);
  const out = new Vector3(-along.z, 0, along.x);
  if (out.dot(middle.clone().sub(new Vector3(...heart))) < 0) out.negate();
  const behind = middle.clone().addScaledVector(out, -20).toArray() as Point;
  const facets = new Facets();
  for (let index = 0; index < count; index += 1) {
    const at = start
      .clone()
      .lerp(end, (index + 0.5) / count)
      .addScaledVector(out, 0.012);
    const rim = Array.from({ length: TILE_END.corners + 1 }, (_, corner): Point => {
      const angle = (corner / TILE_END.corners) * Math.PI;
      return at
        .clone()
        .addScaledVector(along, Math.cos(angle) * TILE_END.half)
        .setY(at.y - Math.sin(angle) * TILE_END.drop + 0.03)
        .toArray() as Point;
    });
    facets.fan([at.x, at.y + 0.03, at.z], rim, behind, false);
  }
  const tone = ({ x, z }: Vector3): number => 0.86 + mottle(x * 3.1, z * 3.1) * 0.4;
  prop.shape(shaded(facets.build(), tone), color);
}

/** Half-round tiles that cover a ridge or a hip, each pushed a little way under the next. */
export function addRidgeTiles(prop: PropBuilder, from: Point, to: Point): void {
  const [start, end] = [new Vector3(...from), new Vector3(...to)];
  const count = Math.max(Math.round(start.distanceTo(end) / RIDGE_TILE.long), 1);
  const spot = (share: number): Point => start.clone().lerp(end, share).toArray();
  for (let index = 0; index < count; index += 1) {
    const cap = tube(
      spot(index / count),
      spot((index + 1.12) / count),
      RIDGE_TILE.radius,
      8,
      RIDGE_TILE.radius * 0.8,
    );
    const tone = 0.7 + mottle(index * 1.9 + start.x, start.z) * 0.6;
    prop.shape(
      shaded(cap, () => tone),
      PALETTE.roofTerracotta,
    );
  }
}

/** Old roofs hang through between their gables, by this at the ridge. */
const ROOF_SAG = 0.07;

/** How far a roof hangs through at a share of its length, from -1 at one gable to 1 at the other. */
function sagAt(share: number): number {
  return ROOF_SAG * (1 - Math.min(share * share, 1));
}

/** A slab that can be bent: like a box, with corners every meter or so along X and down the slope. */
export function createSlab(length: number, thick: number, run: number): BoxGeometry {
  return new BoxGeometry(length, thick, run, Math.max(Math.round(length), 2), 1, 4);
}

/**
 * Lets the ridge of a roof sag between its gables, and shows where the rain runs and the moss grows on it: darker
 * towards the eaves. `length` is its length along X, `eave` how far from the ridge it ends.
 */
export function age(roof: BufferGeometry, length: number, eave: number): BufferGeometry {
  const positions = roof.getAttribute('position');
  for (let corner = 0; corner < positions.count; corner += 1) {
    const share = (positions.getX(corner) / length) * 2;
    const up = Math.max(1 - Math.abs(positions.getZ(corner)) / eave, 0);
    positions.setY(corner, positions.getY(corner) - sagAt(share) * up);
  }
  return shaded(roof, ({ x, z }) => {
    const down = Math.min(Math.abs(z) / eave, 1);
    const moss = Math.max(mottle(x * 0.7 + length, z * 0.9 + eave) - 0.45, 0) * down;
    const tone = 1.06 - down * 0.16 + (mottle(x * 1.6, z * 0.6) - 0.5) * 0.2;
    return [tone * (1 - moss * 0.75), tone * (1 - moss * 0.35), tone * (1 - moss * 0.6)];
  });
}
