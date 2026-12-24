import { Group, Mesh } from 'three';
import { PALETTE } from '../../../data/palette';
import { createBushMaterial } from '../foliage/bushMaterial';
import { Patches, type Spot } from '../terrain/Patches';
import type { Landscape } from '../terrain/Landscape';
import { HILL_TOP, TEA_HILL } from './eastLayout';

/** Rows of tea run round the hill, from this share of its size to that, so far apart. */
const ROWS = { from: 0.2, to: 0.9, step: 0.043 } as const;
/** A row is made of bushes about this long, and is open here and there to let pickers through. */
const BUSH = 1.7;
const OPENING = 0.05;
/** Outline of a row: `[across, height]`. */
const OUTLINE = [
  [-0.6, -0.1],
  [-0.46, 0.5],
  [0, 0.66],
  [0.46, 0.5],
  [0.6, -0.1],
] as const;
/** No tea grows this near to a way, or round the stand at the top. */
const WAY_ROOM = 1;
const TOP_ROOM = 8.5;

/** Đồi chè: clipped rows of tea along the curves of the hill, a mesh for every quarter of it. */
export function createTea(landscape: Landscape, random: () => number): Group {
  const { x: middleX, z: middleZ, halfX, halfZ } = TEA_HILL;
  const quarters = Array.from({ length: 4 }, () => new Patches(random));

  for (let share: number = ROWS.from; share < ROWS.to; share += ROWS.step) {
    const around = Math.PI * 2 * share * Math.sqrt((halfX * halfX + halfZ * halfZ) / 2);
    const bushes = Math.round(around / BUSH);
    const turn = random();
    const corners = Array.from({ length: bushes }, (_, index): readonly Spot[] => {
      const angle = ((index + turn) / bushes) * Math.PI * 2;
      const [outX, outZ] = [Math.cos(angle), Math.sin(angle)];
      const [x, z] = [middleX + outX * halfX * share, middleZ + outZ * halfZ * share];
      const swell = 0.88 + random() * 0.24;
      return OUTLINE.map(([across, height]) => {
        const [atX, atZ] = [x + outX * across * swell, z + outZ * across * swell];
        return [atX, landscape.heightAt(atX, atZ) + height * swell, atZ];
      });
    });
    const isFree = (corner: readonly Spot[] | undefined): boolean => {
      const [x, , z] = corner?.[2] ?? [0, 0, 0];
      return (
        landscape.distanceToWay(x, z) > WAY_ROOM &&
        Math.hypot(x - HILL_TOP.x, z - HILL_TOP.z) > TOP_ROOM
      );
    };
    corners.forEach((from, index) => {
      const to = corners[(index + 1) % bushes];
      if (!to || !isFree(from) || !isFree(to) || random() < OPENING) return;
      const [x, , z] = from[2] ?? [0, 0, 0];
      const patches = quarters[(x < middleX ? 0 : 1) + (z < middleZ ? 0 : 2)];
      const [dark, light] = [PALETTE.deepFoliage, PALETTE.leafGreen];
      for (let side = 0; side + 1 < OUTLINE.length; side += 1) {
        const [a, b, c, d] = [from[side], from[side + 1], to[side + 1], to[side]];
        if (a && b && c && d) patches?.quad(a, b, c, d, dark, light);
      }
      // Its ends show wherever the row is open.
      for (const [end, flip] of [
        [from, false],
        [to, true],
      ] as const) {
        const [p, q, r, s, t] = end;
        if (p && q && r && s && t)
          patches?.wall(flip ? [t, s, r, q, p] : [p, q, r, s, t], dark, light);
      }
    });
  }

  const group = new Group();
  group.name = 'tea';
  const material = createBushMaterial();
  quarters.forEach((patches, index) => {
    const mesh = new Mesh(patches.build(), material);
    mesh.name = `tea-${String(index)}`;
    mesh.receiveShadow = true;
    group.add(mesh);
  });
  return group;
}
