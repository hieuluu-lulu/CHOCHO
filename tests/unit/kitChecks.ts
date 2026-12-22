import { Box3, Color, Mesh, Vector3 } from 'three';
import type { Solid } from '../../src/game/physics/Solid';
import { WorldBuilder } from '../../src/game/world/WorldBuilder';
import { createFakeMaterials } from './fakeAssets';

/** A player can jump onto anything up to this height… */
export const STANDABLE = 1.16;
/** …and nothing lower than this keeps a player out, so no solid may end in between. */
export const BLOCKING = 2.4;
/** Below this height a body or the camera can touch what sticks out of a solid… */
export const REACH = 2.2;
/** …so nothing may stick out further than this. */
export const LIP = 0.12;
export const BOUNDS = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };

/** One piece of the kit, built on its own. */
export interface Built {
  readonly solids: readonly Solid[];
  readonly vertices: readonly Vector3[];
  readonly triangles: number;
  readonly bounds: Box3;
  /** Vertex colours per surface, as `r,g,b` in the renderer's working colour space. */
  readonly colors: ReadonlyMap<string, ReadonlySet<string>>;
}

export const colorKey = (r: number, g: number, b: number): string =>
  [r, g, b].map((value) => value.toFixed(3)).join(',');

/** A palette colour as it appears in `Built.colors`. */
export const keyOf = (hex: string): string => {
  const color = new Color(hex);
  return colorKey(color.r, color.g, color.b);
};

/** Places something in an empty world and bakes it, to look at its solids and its geometry. */
export function build(place: (world: WorldBuilder) => void): Built {
  const world = new WorldBuilder();
  place(world);
  const solids = [...world.solids];
  const vertices: Vector3[] = [];
  const colors = new Map<string, Set<string>>();
  world.build('piece', createFakeMaterials()).traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const { geometry, name } = object as Mesh;
    const positions = geometry.getAttribute('position');
    const tints = geometry.getAttribute('color');
    const seen = new Set<string>();
    for (let i = 0; i < positions.count; i += 1) {
      vertices.push(new Vector3().fromBufferAttribute(positions, i));
      seen.add(colorKey(tints.getX(i), tints.getY(i), tints.getZ(i)));
    }
    colors.set(name.replace('piece-', ''), seen);
  });
  const bounds = new Box3().setFromPoints(vertices);
  return { solids, vertices, triangles: vertices.length / 3, bounds, colors };
}

/** Horizontal distance from a spot to a solid's footprint; 0 inside it. */
export function distanceTo(solid: Solid, x: number, z: number): number {
  const [dx, dz] = [x - solid.x, z - solid.z];
  if (solid.kind === 'cylinder') return Math.max(Math.hypot(dx, dz) - solid.radius, 0);
  const [cos, sin] = [Math.cos(solid.yaw), Math.sin(solid.yaw)];
  const outX = Math.abs(dx * cos - dz * sin) - solid.halfX;
  const outZ = Math.abs(dx * sin + dz * cos) - solid.halfZ;
  return Math.hypot(Math.max(outX, 0), Math.max(outZ, 0));
}

/** How far anything visible within reach sticks out of the solids at its height. */
export function largestLip({ solids, vertices }: Pick<Built, 'solids' | 'vertices'>): number {
  let largest = 0;
  for (const { x, y, z } of vertices) {
    if (y >= REACH) continue;
    const level = solids.filter((solid) => solid.minY <= y + LIP && solid.maxY >= y - LIP);
    largest = Math.max(largest, Math.min(...level.map((solid) => distanceTo(solid, x, z))));
  }
  return largest;
}

export function boxes(solids: readonly Solid[]): Extract<Solid, { kind: 'box' }>[] {
  return solids.filter((solid) => solid.kind === 'box');
}

export function cylinders(solids: readonly Solid[]): Extract<Solid, { kind: 'cylinder' }>[] {
  return solids.filter((solid) => solid.kind === 'cylinder');
}
