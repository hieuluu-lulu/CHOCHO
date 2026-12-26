import { BufferGeometry, Float32BufferAttribute } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { tube } from './shapes';

/** The colours of the kites on the stand. */
const KITES = [
  [-0.85, PALETTE.plasticRed, PALETTE.gold],
  [0, PALETTE.plasticBlue, PALETTE.sunlitCream],
  [0.85, PALETTE.mango, PALETTE.leafGreen],
] as const;

/** A flat diamond with its point down, seen from both sides: `half` wide, from `low` to `high`. */
export function paperDiamond(half: number, low: number, high: number): BufferGeometry {
  const waist = low + (high - low) * 0.62;
  const corners = [
    [0, high, 0],
    [-half, waist, 0],
    [0, low, 0],
    [half, waist, 0],
  ] as const;
  const [top, left, bottom, right] = corners;
  const positions = [top, left, bottom, top, bottom, right, top, bottom, left, top, right, bottom];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions.flat(), 3));
  geometry.setAttribute(
    'uv',
    new Float32BufferAttribute(new Array(positions.length * 2).fill(0), 2),
  );
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A rail of bamboo with paper kites hung up on it, their tails nearly on the ground, facing -Z.
 * Whoever wants to fly one takes it from here.
 */
export function addKiteStand(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    // Solid a little higher than it looks: it is not for climbing on.
    prop.solidBox(2.9, 2.5, 0.4);
    for (const side of [-1, 1]) {
      for (const lean of [-1, 1]) {
        prop.shape(
          tube([side * 1.4, 0, lean * 0.3], [side * 1.36, 1.76, 0], 0.035, 5),
          PALETTE.bambooOld,
        );
      }
    }
    prop.shape(tube([-1.5, 1.66, 0], [1.5, 1.66, 0], 0.035, 5), PALETTE.bamboo);
    for (const [x, paper, trim] of KITES) {
      prop.shape(paperDiamond(0.36, 0.66, 1.62), paper, { x, z: -0.08 });
      prop.shape(paperDiamond(0.15, 0.94, 1.36), trim, { x, z: -0.1 });
      prop.shape(tube([x, 0.66, -0.08], [x + 0.08, 0.16, -0.06], 0.022, 3), trim);
      for (const y of [0.5, 0.3])
        prop.shape(paperDiamond(0.08, y - 0.05, y + 0.05), paper, { x: x + 0.05, z: -0.1 });
    }
  });
}
