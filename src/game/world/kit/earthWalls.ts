import { Vector3, type BufferGeometry } from 'three';
import { applyBoxUv } from '../surfaces';
import { blend, mottle, type Tone } from '../weathering';
import { shaded, skin } from './loft';

const CORNER = 0.17;
const CORNER_STEPS = 3;
/** A corner of the skin about this often along a wall. */
const COLUMN = 0.6;
/** Rain has washed the clay in by as much as this here and there. */
const WASHED = 0.05;
const PLINTH = { height: 0.2, out: 0.035 } as const;
const DAMP: Tone = [0.36, 0.28, 0.2];

/** Corners round a rectangle whose own corners are rounded off, the first one again at the end. */
function outline(width: number, depth: number): readonly { at: Vector3; out: Vector3 }[] {
  const [halfX, halfZ] = [width / 2 - CORNER, depth / 2 - CORNER];
  const points: { at: Vector3; out: Vector3 }[] = [];
  const quarters = [
    [halfX, halfZ],
    [-halfX, halfZ],
    [-halfX, -halfZ],
    [halfX, -halfZ],
  ] as const;
  quarters.forEach(([x, z], quarter) => {
    for (let step = 0; step <= CORNER_STEPS; step += 1) {
      const angle = ((quarter + step / CORNER_STEPS) * Math.PI) / 2;
      const out = new Vector3(Math.cos(angle), 0, Math.sin(angle));
      points.push({ at: new Vector3(x, 0, z).addScaledVector(out, CORNER), out });
    }
    // Along the straight wall to the next corner.
    const last = points.at(-1);
    const [nextX, nextZ] = quarters[(quarter + 1) % 4] ?? [x, z];
    if (!last) return;
    const next = new Vector3(nextX, 0, nextZ).addScaledVector(last.out, CORNER);
    const pieces = Math.max(Math.round(last.at.distanceTo(next) / COLUMN), 1);
    for (let piece = 1; piece < pieces; piece += 1)
      points.push({ at: last.at.clone().lerp(next, piece / pieces), out: last.out });
  });
  const [first] = points;
  return first ? [...points, first] : points;
}

/**
 * Vách đất: the walls of a hut, of clay on a wattle of bamboo. Rounded at the corners, uneven where
 * the rain has washed them, dark with damp at the foot. They stay within `width` and `depth`, but
 * for a low plinth.
 */
export function createEarthWalls(width: number, height: number, depth: number): BufferGeometry {
  const around = outline(width, depth);
  const rows = [0, PLINTH.height * 0.8, PLINTH.height * 1.25, 0.6, 1.1, height * 0.72, height];
  const seed = width * 2.3 + depth * 5.1;
  const grid = rows.map((y) =>
    around.map(({ at, out }) => {
      const washed = mottle((at.x + at.z * 1.4) * 1.3 + seed, y * 1.6) * WASHED;
      const reach = y < PLINTH.height ? PLINTH.out : -washed * Math.min((height - y) / 0.6, 1);
      return at.clone().addScaledVector(out, reach).setY(y);
    }),
  );
  const walls = skin(
    grid,
    rows.map((y) => y / height),
  );
  applyBoxUv(walls, 'plaster');
  return shaded(walls, ({ x, y, z }) => {
    const along = x + z * 1.4 + seed;
    const patch = 0.78 + mottle(along * 1.2, y * 1.5) * 0.42;
    // Straw and wattle show through in level bands.
    const band = 1 - Math.max(Math.sin(y * 9.4 + mottle(along, 2) * 2), 0) * 0.05;
    const tone = patch * band * (y > height - 0.3 ? 0.88 : 1);
    const damp = 1 - y / (0.5 + mottle(along * 1.6, 5) * 0.7);
    return blend([tone, tone, tone], DAMP, damp * 0.9);
  });
}
