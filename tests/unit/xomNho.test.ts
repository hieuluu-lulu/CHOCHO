import { Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { ROUTE_LINKS, ROUTE_NODES, type RouteNodeId } from '../../src/data/xomNho';
import { PlayerController } from '../../src/game/entities/Player/PlayerController';
import { actionsWith } from './actionsWith';
import { CELL, cellKey, probeXomNho } from './levelProbe';

const DT = 1 / 60;
const nodeIds = Object.keys(ROUTE_NODES) as RouteNodeId[];
const length = (from: RouteNodeId, to: RouteNodeId): number =>
  Math.hypot(ROUTE_NODES[to].x - ROUTE_NODES[from].x, ROUTE_NODES[to].z - ROUTE_NODES[from].z);

/** Length of the shortest way between two junctions along the given links. */
function shortestPath(links: typeof ROUTE_LINKS, from: RouteNodeId, to: RouteNodeId): number {
  const distance = new Map<RouteNodeId, number>(nodeIds.map((id) => [id, Infinity]));
  distance.set(from, 0);
  const open = new Set(nodeIds);
  while (open.size > 0) {
    const [current] = [...open].sort((a, b) => (distance.get(a) ?? 0) - (distance.get(b) ?? 0));
    if (current === undefined) break;
    open.delete(current);
    for (const link of links) {
      if (link.from !== current && link.to !== current) continue;
      const other = link.from === current ? link.to : link.from;
      const through = (distance.get(current) ?? Infinity) + length(link.from, link.to);
      if (through < (distance.get(other) ?? Infinity)) distance.set(other, through);
    }
  }
  return distance.get(to) ?? Infinity;
}

describe('Xóm Nhỏ: boundaries', () => {
  it('is sealed: no walkable ground touches the edge of the bounds', () => {
    const { level, reachable } = probeXomNho();
    const { minX, maxX, minZ, maxZ } = level.bounds;
    const margin = 1;
    const escaped = [...reachable].filter((key) => {
      const [x = 0, z = 0] = key.split(',').map((part) => Number(part) * CELL);
      return x < minX + margin || x > maxX - margin || z < minZ + margin || z > maxZ - margin;
    });
    expect(escaped).toEqual([]);
    // Alleys, forecourt, courtyard, empty plot and the open yards together.
    const area = reachable.size * CELL * CELL;
    expect(area).toBeGreaterThan(1100);
    expect(area).toBeLessThan(2000);
  });

  it('cannot be climbed out of: everything solid is low enough to jump on, or a barrier', () => {
    const { level } = probeXomNho();
    // Feet rise 1.11 m in a jump. From anything that can be jumped on they reach 2.23 m, so no
    // solid may end between the two: it would be a second step up and over the walls.
    const inBetween = level.solids.filter(({ maxY }) => maxY > 1.12 && maxY < 2.35);
    expect(inBetween).toEqual([]);
  });

  it('has no opening too narrow to walk but wide enough to get wedged in', () => {
    const { fits, reachable } = probeXomNho();
    // A reachable cell whose four neighbours are all blocked would be a pocket to get stuck in.
    const pockets = [...reachable].filter((key) => {
      const [x = 0, z = 0] = key.split(',').map((part) => Number(part) * CELL);
      return [
        [CELL, 0],
        [-CELL, 0],
        [0, CELL],
        [0, -CELL],
      ].every(([dx = 0, dz = 0]) => !fits(x + dx, z + dz));
    });
    expect(pockets).toEqual([]);
  });
});

describe('Xóm Nhỏ: routes', () => {
  it.each(nodeIds)('junction %s lies on walkable ground', (id) => {
    const { reachable, level } = probeXomNho();
    const { x, z } = ROUTE_NODES[id];
    expect(reachable.has(cellKey(x, z))).toBe(true);
    expect(level.spawns[id]).toMatchObject({ x, z });
  });

  it.each(ROUTE_LINKS)('can be walked straight from $from to $to', ({ from, to }) => {
    const { world } = probeXomNho();
    const target = ROUTE_NODES[to];
    const player = new PlayerController(world, { ...ROUTE_NODES[from], y: 0, yaw: 0 });
    const allowed = length(from, to) / PLAYER_CONFIG.walkSpeed + 1.5;
    let elapsed = 0;
    for (; elapsed < allowed; elapsed += DT) {
      const [dx, dz] = [target.x - player.position.x, target.z - player.position.z];
      const distance = Math.hypot(dx, dz);
      if (distance < 0.3) break;
      // With the camera looking north, "forward" is -Z.
      player.step(DT, actionsWith({ moveX: dx / distance, moveY: -dz / distance }), 0);
    }
    expect(elapsed).toBeLessThan(allowed);
    expect(player.position.y).toBe(0);
  });

  it('connect every junction and form several loops', () => {
    for (const id of nodeIds) expect(shortestPath(ROUTE_LINKS, 'plaza', id)).toBeLessThan(200);
    // Independent loops of a connected graph: links - junctions + 1.
    expect(ROUTE_LINKS.length - nodeIds.length + 1).toBeGreaterThanOrEqual(2);
  });

  it('have shortcuts that save at least a third of the way around', () => {
    const shortcuts = ROUTE_LINKS.filter((link) => link.shortcut);
    expect(shortcuts.length).toBeGreaterThanOrEqual(1);
    const alleysOnly = ROUTE_LINKS.filter((link) => !link.shortcut);
    for (const [from, to] of [
      ['mainAtPassage', 'westAtPassage'],
      ['mainAtLot', 'eastAtLot'],
    ] as const) {
      const direct = shortestPath(ROUTE_LINKS, from, to);
      expect(direct).toBeLessThan(shortestPath(alleysOnly, from, to) * 0.67);
    }
  });
});

describe('Xóm Nhỏ: what is seen is solid', () => {
  it('has nothing in walkable space that the player would walk through', () => {
    const { level, world, isWithinReach } = probeXomNho();
    // Body height while walking. Lower things are stepped over, higher ones are overhead.
    const [low, high] = [PLAYER_CONFIG.stepHeight + 0.02, 1.5];
    const ghosts = new Map<string, string>();
    const check = (mesh: string, { x, y, z }: Vector3): void => {
      if (y < low || y > high || !isWithinReach(x, z)) return;
      // Something solid has to be within a hand's breadth at this very height.
      if (world.overlapsCircle(x, z, 0.2, y - 0.02, y + 0.02)) return;
      ghosts.set(`${mesh} near ${x.toFixed(1)}, ${z.toFixed(1)}`, y.toFixed(2));
    };

    const [a, b, c, point] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    level.object.updateMatrixWorld(true);
    level.object.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const mesh = object as Mesh;
      const positions = mesh.geometry.getAttribute('position');
      const index = mesh.geometry.index;
      const corners = index ? index.count : positions.count;
      for (let i = 0; i < corners; i += 3) {
        const at = (corner: number, target: Vector3): Vector3 =>
          target
            .fromBufferAttribute(positions, index ? index.getX(i + corner) : i + corner)
            .applyMatrix4(mesh.matrixWorld);
        at(0, a);
        at(1, b);
        at(2, c);
        // Corners alone would miss a long rail between two posts, so sample across large faces.
        const steps = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.3);
        for (let u = 0; u <= steps; u += 1) {
          for (let v = 0; v <= steps - u; v += 1) {
            point
              .copy(a)
              .addScaledVector(b.clone().sub(a), u / Math.max(steps, 1))
              .addScaledVector(c.clone().sub(a), v / Math.max(steps, 1));
            check(mesh.name, point);
          }
        }
      }
    });
    expect([...ghosts].slice(0, 40)).toEqual([]);
  });
});

describe('Xóm Nhỏ: cost', () => {
  it('stays within its budget of meshes and triangles', () => {
    const { level } = probeXomNho();
    let meshes = 0;
    let triangles = 0;
    level.object.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const { geometry } = object as Mesh;
      meshes += 1;
      triangles += (geometry.index?.count ?? geometry.getAttribute('position').count) / 3;
    });
    // Each mesh is a draw call, and again in the shadow pass if it casts one.
    expect(meshes).toBeLessThanOrEqual(55);
    expect(triangles).toBeLessThan(100_000);
    expect(level.solids.length).toBeLessThan(400);
  });
});
