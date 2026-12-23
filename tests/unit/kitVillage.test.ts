import { Box3, Mesh, Texture, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { createGround, type GroundPlan } from '../../src/game/world/createGround';
import { createPaddies, type PaddyPlan } from '../../src/game/world/createPaddies';
import { addEgret, addScarecrow } from '../../src/game/world/kit/fieldProps';
import { addNoticeBoard, NOTICE_BOARD_WIDTH } from '../../src/game/world/kit/noticeBoard';
import { addPoleBarrier } from '../../src/game/world/kit/poleBarrier';
import { WorldBuilder } from '../../src/game/world/WorldBuilder';
import { createRandom } from '../../src/utils/createRandom';
import { createFakeMaterials } from './fakeAssets';
import { BOUNDS, boxes, build, largestLip, LIP, STANDABLE } from './kitChecks';

/** The corners of every triangle of a mesh. */
function verticesOf(mesh: Mesh): Vector3[] {
  const positions = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.getIndex();
  const count = index ? index.count : positions.count;
  return Array.from({ length: count }, (_, i) =>
    new Vector3().fromBufferAttribute(positions, index ? index.getX(i) : i),
  );
}

/** The mesh of the farmland that nobody walks into. */
function farPaddies(plan: PaddyPlan): Mesh {
  const far = createPaddies(createRandom(3), plan).getObjectByName('paddies-far');
  if (!(far instanceof Mesh)) throw new Error('no paddies');
  return far as Mesh;
}

describe('pole barrier', () => {
  const barrier = build((world) => {
    addPoleBarrier(world, { x: 0, z: 0, width: 5 });
  });

  it('closes the whole width of a road and can be jumped onto', () => {
    const [box, ...others] = boxes(barrier.solids);
    expect(others).toHaveLength(0);
    expect(box?.halfX).toBeCloseTo(2.5, 5);
    expect(box?.maxY).toBeLessThanOrEqual(STANDABLE);
    expect(box?.unseen).toBeUndefined();
  });

  it('keeps its poles and stakes inside what stops the player', () => {
    expect(largestLip(barrier)).toBeLessThanOrEqual(LIP);
    expect(barrier.triangles).toBeLessThan(200);
  });
});

describe('notice board', () => {
  const board = build((world) => {
    addNoticeBoard(world, { x: 0, z: 0 });
  });

  it('blocks as one thin box, too tall to get onto', () => {
    expect(board.solids).toHaveLength(1);
    expect(boxes(board.solids)[0]).toMatchObject({
      x: 0,
      z: 0,
      halfX: NOTICE_BOARD_WIDTH / 2,
      halfZ: 0.15,
      minY: 0,
    });
    expect(board.solids[0]?.maxY).toBeGreaterThanOrEqual(2.4);
  });

  it('keeps everything within reach inside what blocks, under a small tiled roof', () => {
    expect(largestLip(board)).toBeLessThanOrEqual(LIP);
    expect(board.colors.has('roof')).toBe(true);
    expect(board.bounds.max.y).toBeGreaterThan(2.3);
    expect(board.bounds.max.y).toBeLessThan(2.8);
    expect(board.triangles).toBeLessThan(400);
  });

  it('shows its sheets on the side it faces', () => {
    // Between the posts and the two rails nothing but sheets and pins stands proud of the
    // board, whose faces are 0.03 m either side of the middle.
    const onTheBoard = board.vertices.filter(({ x, y }) => Math.abs(x) < 0.66 && y > 1 && y < 1.85);
    const front = onTheBoard.filter(({ z }) => z < -0.035);
    const back = onTheBoard.filter(({ z }) => z > 0.035);
    // Five sheets, each with at least the four corners of its face.
    expect(front.length).toBeGreaterThanOrEqual(5 * 4);
    expect(new Set(front.map(({ x }) => Math.round(x * 100))).size).toBeGreaterThanOrEqual(10);
    expect(back).toEqual([]);
  });
});

describe('field scenery', () => {
  it('has no collision and costs few triangles', () => {
    const scarecrow = build((world) => {
      addScarecrow(world, { x: 0, z: 0 });
    });
    const egret = build((world) => {
      addEgret(world, { x: 0, z: 0 });
    });
    expect(scarecrow.solids).toHaveLength(0);
    expect(egret.solids).toHaveLength(0);
    expect(scarecrow.triangles).toBeLessThan(160);
    expect(egret.triangles).toBeLessThan(120);
    expect(scarecrow.bounds.max.y).toBeGreaterThan(1.7);
    expect(egret.bounds.max.y).toBeLessThan(1.1);
  });
});

describe('invisible barriers', () => {
  const world = new WorldBuilder();
  world.place({ x: 0, z: -3 }, (prop) => {
    prop.barrierBox(4, 3, 0.4);
  });
  const collision = new CollisionWorld(world.solids, BOUNDS);

  it('add no geometry', () => {
    let triangles = 0;
    world.build('barrier', createFakeMaterials()).traverse((object) => {
      if (object instanceof Mesh) triangles += verticesOf(object as Mesh).length / 3;
    });
    expect(triangles).toBe(0);
  });

  it('stop whoever walks into them, but not a line of sight', () => {
    expect(collision.isCircleFree(0, -3, 0.3, 0, 1.5)).toBe(false);
    expect(collision.hasLineOfSight({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: -6 })).toBe(true);
  });
});

describe('paddies', () => {
  const plan: PaddyPlan = {
    regions: [
      { minX: -30, maxX: 30, minZ: 0, maxZ: 40, rows: 'z' },
      { minX: 40, maxX: 80, minZ: 0, maxZ: 40, rows: 'x' },
    ],
    detailed: { minX: -30, maxX: 30, minZ: 0, maxZ: 12 },
    water: [{ minX: -30, maxX: 80, minZ: -2, maxZ: -1 }],
  };
  const paddies = farPaddies(plan);
  const vertices = verticesOf(paddies);

  it('stay inside their regions, just above the grass', () => {
    const bounds = new Box3().setFromPoints(vertices);
    expect(bounds.min.x).toBeGreaterThanOrEqual(-30);
    expect(bounds.max.x).toBeLessThanOrEqual(80);
    expect(bounds.min.z).toBeGreaterThanOrEqual(-2);
    expect(bounds.max.z).toBeLessThanOrEqual(40);
    expect(bounds.min.y).toBeGreaterThan(0);
    // Nothing lies between the two regions: the grass shows there.
    expect(vertices.some(({ x }) => x > 30.01 && x < 39.99)).toBe(false);
  });

  it('comb only the plots near the onlooker with rows of rice', () => {
    const raised = vertices.filter(({ y }) => y > 0.1);
    expect(raised.length).toBeGreaterThan(0);
    expect(raised.every(({ x }) => x <= 30)).toBe(true);
    expect(Math.max(...raised.map(({ y }) => y))).toBeLessThan(0.5);
  });

  it('are the same every time for the same seed, within a budget', () => {
    const again = verticesOf(farPaddies(plan));
    expect(again).toHaveLength(vertices.length);
    expect(again[again.length - 1]).toEqual(vertices[vertices.length - 1]);
    expect(vertices.length / 3).toBeLessThan(6000);
  });

  it('leave their rows out where something crosses a plot', () => {
    const plot = { minX: 0, maxX: 10, minZ: 0, maxZ: 10, rows: 'z', crop: '#00ff00' } as const;
    const field = createPaddies(createRandom(3), {
      ...plan,
      fields: [{ id: 'crossed', plots: [plot] }],
      isOpen: (_x, z) => z < 4 || z > 6,
    }).getObjectByName('paddies-crossed');
    const rice = verticesOf(field as Mesh).filter(({ y }) => y > 0.1);
    expect(rice.some(({ z }) => z > 4.01 && z < 5.99)).toBe(false);
    expect(rice.some(({ z }) => z < 1)).toBe(true);
    expect(rice.some(({ z }) => z > 9)).toBe(true);
  });
});

describe('earth lanes', () => {
  const plan: GroundPlan = {
    grass: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 },
    paved: [{ minX: -2, maxX: 2, minZ: -10, maxZ: 10 }],
    earth: [
      { minX: 2, maxX: 12, minZ: -1.5, maxZ: 1.5 },
      { minX: -20, maxX: -2, minZ: 4, maxZ: 6 },
    ],
    curbs: [],
    dirt: [],
  };
  const ground = createGround(new Texture(), createRandom(5), createFakeMaterials(), plan);
  const earth = ground.getObjectByName('earth');

  it('are one mesh that covers exactly the strips of the plan', () => {
    expect(earth).toBeInstanceOf(Mesh);
    const vertices = verticesOf(earth as Mesh);
    const inside = ({ x, z }: Vector3): boolean =>
      plan.earth.some(
        (strip) =>
          x >= strip.minX - 1e-6 &&
          x <= strip.maxX + 1e-6 &&
          z >= strip.minZ - 1e-6 &&
          z <= strip.maxZ + 1e-6,
      );
    expect(vertices.length).toBeGreaterThan(0);
    expect(vertices.every(inside)).toBe(true);
    const bounds = new Box3().setFromPoints(vertices);
    expect(bounds.min.x).toBeCloseTo(-20, 5);
    expect(bounds.max.x).toBeCloseTo(12, 5);
  });

  it('lie between the grass and the paving, flat enough to walk over unnoticed', () => {
    const heights = verticesOf(earth as Mesh).map(({ y }) => y);
    expect(Math.min(...heights)).toBeGreaterThan(0);
    expect(Math.max(...heights)).toBeLessThan(0.03);
    expect((earth as Mesh).receiveShadow).toBe(true);
  });
});
