import { Box3, Mesh, Texture, Vector3, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { createGround, type GroundPlan } from '../../src/game/world/createGround';
import { createPaddies, type PaddyPlan } from '../../src/game/world/createPaddies';
import { cutPlots, putToWork, type PaddyPlot } from '../../src/game/world/paddy/paddyPlots';
import { RiceStand } from '../../src/game/world/paddy/RiceStand';
import { createRiceUniforms } from '../../src/game/world/paddy/riceShader';
import { CROPS } from '../../src/data/crops';
import { addScarecrow } from '../../src/game/world/kit/fieldProps';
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
    expect(scarecrow.solids).toHaveLength(0);
    expect(scarecrow.triangles).toBeLessThan(160);
    expect(scarecrow.bounds.max.y).toBeGreaterThan(1.7);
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
    world.build('barrier', createFakeMaterials(), { castShadow: false }).traverse((object) => {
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
  const REGION = { minX: -30, maxX: 30, minZ: 0, maxZ: 40, rows: 'z' } as const;
  const plots = cutPlots(REGION, createRandom(3));
  const meshOf = (plan: Partial<PaddyPlan>, id = 'test'): Mesh => {
    const paddies = createPaddies({ water: [], fields: [{ id: 'test', plots }], ...plan });
    return paddies.getObjectByName(`paddies-${id}`) as Mesh;
  };
  const vertices = verticesOf(meshOf({}));

  it('stay inside their region, from just above the grass to the height of the crop', () => {
    const bounds = new Box3().setFromPoints(vertices);
    expect(bounds.min.x).toBeGreaterThanOrEqual(-30);
    expect(bounds.max.x).toBeLessThanOrEqual(30);
    expect(bounds.min.z).toBeGreaterThanOrEqual(0);
    expect(bounds.max.z).toBeLessThanOrEqual(40);
    expect(bounds.min.y).toBeGreaterThan(0);
    expect(bounds.max.y).toBeLessThan(0.7);
  });

  it('are a patchwork of plots that do not overlap, cut the same way for the same seed', () => {
    expect(plots.length).toBeGreaterThan(9);
    expect(new Set(plots.map(({ crop }) => crop)).size).toBeGreaterThanOrEqual(3);
    expect(cutPlots(REGION, createRandom(3))).toEqual(plots);
    for (const plot of plots) {
      const others = plots.filter(
        (other) =>
          other !== plot &&
          other.minX < plot.maxX &&
          other.maxX > plot.minX &&
          other.minZ < plot.maxZ &&
          other.maxZ > plot.minZ,
      );
      expect(others).toEqual([]);
    }
    expect(vertices.length / 3).toBeLessThan(plots.length * 20);
  });

  it('are divided where work is going on into what is done and what is left', () => {
    const [first] = plots;
    if (!first) throw new Error('No plots');
    const spot = { x: first.minX + 1, z: first.minZ + 1 };
    const work = { ...spot, done: 'seedling', left: 'bare', share: 0.25 } as const;
    const divided = putToWork(plots, [work]);
    expect(divided).toHaveLength(plots.length + 1);
    const front = first.minX + (first.maxX - first.minX) * 0.25;
    expect(divided[0]).toEqual({ ...first, maxX: front, crop: 'seedling' });
    expect(divided[1]).toEqual({ ...first, minX: front, crop: 'bare' });
  });

  const CROSSED: PaddyPlot = { minX: 0, maxX: 10, minZ: 0, maxZ: 10, rows: 'z', crop: 'green' };
  const isOpen = (_x: number, z: number): boolean => z < 4 || z > 6;

  it('leave their crop out where something crosses a plot', () => {
    const field = meshOf({ fields: [{ id: 'crossed', plots: [CROSSED] }], isOpen }, 'crossed');
    const rice = verticesOf(field).filter(({ y }) => y > 0.1);
    expect(rice.some(({ z }) => z > 4.01 && z < 5.99)).toBe(false);
    expect(rice.some(({ z }) => z < 1)).toBe(true);
    expect(rice.some(({ z }) => z > 9)).toBe(true);
  });

  it('stand clump by clump round the player: in rows, not on the way, and only what is in view', () => {
    const wind = createRiceUniforms();
    const rice = new RiceStand([CROSSED], isOpen, wind);
    const camera = new PerspectiveCamera(60, 1.5, 0.1, 100);
    camera.position.set(5, 3, 18);
    camera.lookAt(5, 0, 4);
    for (let frame = 0; frame < 20; frame += 1) rice.tend(5, 5);
    rice.cull(camera);
    const { pitch } = CROPS.green;
    const expected = (10 / pitch) * (8 / pitch);
    expect(rice.count).toBeGreaterThan(expected * 0.9);
    expect(rice.count).toBeLessThan(expected * 1.1);
    const spots = rice.object.geometry.getAttribute('spot');
    for (let index = 0; index < rice.count; index += 1)
      expect(isOpen(spots.getX(index), spots.getZ(index))).toBe(true);
    camera.lookAt(5, 0, 40);
    rice.cull(camera);
    expect(rice.count).toBe(0);
    rice.dispose();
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
  const ground = createGround(new Texture(), createFakeMaterials(), plan);
  const soil = ground.getObjectByName('soil') as Mesh;
  /** Corners of bare earth: `lay` begins with how far in from its edge they are. */
  const bare = (): Vector3[] => {
    const lay = soil.geometry.getAttribute('lay');
    return verticesOf(soil).filter((_, index) => lay.getX(index) >= 0);
  };

  it('are painted on the ground exactly along the strips of the plan', () => {
    const vertices = bare();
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
    const heights = bare().map(({ y }) => y);
    expect(Math.min(...heights)).toBeGreaterThan(0);
    expect(Math.max(...heights)).toBeLessThan(0.03);
    expect(soil.receiveShadow).toBe(true);
  });
});
