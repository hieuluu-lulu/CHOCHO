import { Box3, BoxGeometry, DirectionalLight, InstancedMesh, Matrix4, Mesh, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { SIGNS } from '../../src/data/signs';
import {
  createSignRegions,
  layoutSignAtlas,
  SIGN_ATLAS_SIZE,
} from '../../src/game/assets/signAtlas';
import { PlayerAnimator } from '../../src/game/entities/Player/PlayerAnimator';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { createVegetation } from '../../src/game/world/createVegetation';
import { Daylight } from '../../src/game/world/Daylight';
import { LevelBuilder } from '../../src/game/world/Level';
import { applyBoxUv, applyRidgeUv } from '../../src/game/world/surfaces';
import { WorldBuilder } from '../../src/game/world/WorldBuilder';
import { createRandom } from '../../src/utils/createRandom';
import { disposeObject3D } from '../../src/utils/disposeObject3D';
import { createFakeMaterials } from './fakeAssets';

const meshesOf = (root: { children: unknown[] }): Mesh[] =>
  root.children.filter((child): child is Mesh => child instanceof Mesh);

describe('createRandom', () => {
  it('repeats for the same seed, differs for another and stays in [0, 1)', () => {
    const draw = (seed: number): number[] => {
      const random = createRandom(seed);
      return Array.from({ length: 200 }, random);
    };
    expect(draw(7)).toEqual(draw(7));
    expect(draw(7)).not.toEqual(draw(8));
    expect(draw(7).every((value) => value >= 0 && value < 1)).toBe(true);
  });
});

describe('WorldBuilder', () => {
  it('turns and moves a collider exactly like the shape it belongs to', () => {
    const world = new WorldBuilder();
    world.place({ x: 10, y: 1, z: 5, yaw: Math.PI / 2 }, (prop) => {
      prop.solidBox(2, 1, 0.5, { x: 1, y: 0.5 });
      prop.box('#ffffff', 2, 1, 0.5, { x: 1, y: 0.5 });
    });
    const [solid] = world.solids;
    if (solid?.kind !== 'box') throw new Error('Expected one box collider');
    const bounds = new Box3().setFromObject(world.build('test', createFakeMaterials()));

    // A quarter turn swaps the footprint's axes, so compare against the world-space extents.
    expect(solid.yaw).toBeCloseTo(Math.PI / 2);
    expect([bounds.min.x, bounds.max.x]).toEqual([
      expect.closeTo(solid.x - solid.halfZ),
      expect.closeTo(solid.x + solid.halfZ),
    ]);
    expect([bounds.min.z, bounds.max.z]).toEqual([
      expect.closeTo(solid.z - solid.halfX),
      expect.closeTo(solid.z + solid.halfX),
    ]);
    expect([bounds.min.y, bounds.max.y]).toEqual([
      expect.closeTo(solid.minY),
      expect.closeTo(solid.maxY),
    ]);
    expect([solid.x, solid.z]).toEqual([expect.closeTo(10), expect.closeTo(4)]);
  });

  it('carries shapes and colliders through props placed inside props', () => {
    const world = new WorldBuilder();
    world.place({ x: 10, z: 0, yaw: Math.PI / 2 }, (lot) => {
      lot.place({ x: 2, yaw: Math.PI / 2 }, (gate) => {
        gate.solidBox(1, 2, 0.1, { x: 0.5 });
      });
    });
    // Out along the lot's X, which points to -Z after a quarter turn; then half a turn in all.
    expect(world.solids).toEqual([
      {
        kind: 'box',
        x: expect.closeTo(9.5) as number,
        z: expect.closeTo(-2) as number,
        halfX: 0.5,
        halfZ: 0.05,
        yaw: Math.PI,
        minY: 0,
        maxY: 2,
      },
    ]);
  });

  it('bakes one mesh per surface, and trim without a shadow', () => {
    const world = new WorldBuilder();
    world.place({ x: 3, z: -2, yaw: 1 }, (prop) => {
      prop.solidCylinder(0.5, 2, { x: 1 });
      prop.cylinder('#ff0000', 0.5, 2, { x: 1 });
      prop.box('#ffffff', 4, 1, 0.3, {}, 'brick');
      prop.asTrim((detail) => {
        detail.box('#00ff00', 0.1, 1, 0.1);
        detail.box('#ffffff', 0.1, 1, 0.1, {}, 'wood');
      });
    });
    const materials = createFakeMaterials();
    const meshes = meshesOf(world.build('area', materials));

    expect(meshes.map((mesh) => [mesh.name, mesh.castShadow])).toEqual([
      ['area-plain', true],
      ['area-brick', true],
      ['area-trim', false],
      ['area-wood', true],
    ]);
    expect(meshes[2]?.material).toBe(materials.plain);
    for (const { geometry } of meshes) {
      expect(geometry.getAttribute('color').count).toBe(geometry.getAttribute('position').count);
    }
    expect(world.solids).toHaveLength(1);
    expect(world.solids[0]).toMatchObject({ kind: 'cylinder', radius: 0.5, minY: 0, maxY: 2 });
  });

  it('lays floors whose texture follows the world, so neighbours join seamlessly', () => {
    const world = new WorldBuilder();
    world.floor('#ffffff', 'paving', { minX: 0, maxX: 5, minZ: 0, maxZ: 2 });
    world.floor('#ffffff', 'paving', { minX: 5, maxX: 7.5, minZ: 0, maxZ: 2 });
    const [floor] = meshesOf(world.build('ground', createFakeMaterials()));
    const positions = floor?.geometry.getAttribute('position');
    const uvs = floor?.geometry.getAttribute('uv');
    if (!positions || !uvs) throw new Error('Expected a floor');
    for (let i = 0; i < positions.count; i += 1) {
      // One repeat of the paving is 2.5 m.
      expect(uvs.getX(i)).toBeCloseTo(positions.getX(i) / 2.5);
      expect(positions.getY(i)).toBeCloseTo(0.02);
    }
    expect(floor?.castShadow).toBe(false);
  });

  it('places signs upright, readable from the front, showing their part of the atlas', () => {
    const world = new WorldBuilder();
    const region = { u0: 0.25, v0: 0.5, u1: 0.75, v1: 0.6 };
    world.place({}, (prop) => prop.sign(region, 2, 0.5, { y: 1 }));
    const [sign] = meshesOf(world.build('signs', createFakeMaterials()));
    const positions = sign?.geometry.getAttribute('position');
    const uvs = sign?.geometry.getAttribute('uv');
    if (!positions || !uvs) throw new Error('Expected a sign');
    for (let i = 0; i < positions.count; i += 1) {
      // Seen from the front (-Z, looking towards +Z), the viewer's left is +X.
      expect(uvs.getX(i)).toBeCloseTo(positions.getX(i) > 0 ? region.u0 : region.u1);
      expect(uvs.getY(i)).toBeCloseTo(positions.getY(i) > 1.25 ? region.v1 : region.v0);
    }
  });
});

describe('LevelBuilder', () => {
  it('culls heavy surfaces by chunk and bakes light ones once for the level', () => {
    const level = new LevelBuilder();
    for (const [name, x] of [
      ['near', 0],
      ['far', 50],
    ] as const) {
      level.chunk(name).place({ x }, (prop) => {
        prop.solidBox(1, 1, 1);
        prop.box('#ffffff', 1, 1, 1, {}, 'plaster');
        prop.box('#ffffff', 1, 0.3, 1, { y: 1 }, 'roof');
      });
    }
    level.chunk('backdrop', { castShadow: false }).place({ x: 99 }, (prop) => {
      prop.box('#ffffff', 1, 1, 1, {}, 'plaster');
    });
    const { object, solids } = level.build(createFakeMaterials());
    expect(meshesOf(object).map((mesh) => [mesh.name, mesh.castShadow])).toEqual([
      ['near-plaster', true],
      ['far-plaster', true],
      ['backdrop-plaster', false],
      ['level-roof', true],
    ]);
    expect(solids).toHaveLength(2);
  });
});

describe('surface textures', () => {
  it('keep their real-world scale on walls of any size', () => {
    const uvSpan = (width: number): number => {
      const geometry = new BoxGeometry(width, 1, 0.3);
      applyBoxUv(geometry, 'brick');
      const uvs = geometry.getAttribute('uv');
      const normals = geometry.getAttribute('normal');
      const us = Array.from({ length: uvs.count }, (_, i) => i)
        .filter((i) => normals.getZ(i) > 0.5)
        .map((i) => uvs.getX(i));
      return Math.max(...us) - Math.min(...us);
    };
    // One repeat of the brick texture is 0.7 m wide.
    expect(uvSpan(7)).toBeCloseTo(10);
    expect(uvSpan(1.4)).toBeCloseTo(2);
  });

  it('lay roof tiles downhill on both slopes', () => {
    const slope = new BoxGeometry(4, 0.1, 6);
    applyRidgeUv(slope, 'x');
    const positions = slope.getAttribute('position');
    const uvs = slope.getAttribute('uv');
    for (let i = 0; i < positions.count; i += 1) {
      if (Math.abs(slope.getAttribute('normal').getY(i)) < 0.5) continue;
      expect(uvs.getY(i)).toBeCloseTo(Math.abs(positions.getZ(i)) / 1.3);
      expect(uvs.getX(i)).toBeCloseTo(positions.getX(i) / 1.3);
    }
  });
});

describe('sign atlas', () => {
  it('gives every sign its own place inside the atlas', () => {
    const rects = Object.values(layoutSignAtlas());
    expect(rects).toHaveLength(Object.keys(SIGNS).length);
    rects.forEach((a, index) => {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.y).toBeGreaterThanOrEqual(0);
      expect(a.x + a.width).toBeLessThanOrEqual(SIGN_ATLAS_SIZE);
      expect(a.y + a.height).toBeLessThanOrEqual(SIGN_ATLAS_SIZE);
      for (const b of rects.slice(index + 1)) {
        const apart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }
    });
  });

  it('keeps the proportions of each sign and maps it the right way up', () => {
    const layout = layoutSignAtlas();
    const regions = createSignRegions();
    for (const [id, sign] of Object.entries(SIGNS)) {
      const rect = layout[id];
      if (!rect) throw new Error(`No place for ${id}`);
      expect(rect.width / rect.height).toBeCloseTo(sign.width / sign.height, 0);
    }
    const { u0, u1, v0, v1 } = regions.gateName;
    expect(u1).toBeGreaterThan(u0);
    expect(v1).toBeGreaterThan(v0);
  });

  it('refuses a sign that does not fit', () => {
    const huge = { lines: ['X'], width: 20, height: 1, style: 'shop' } as const;
    expect(() => layoutSignAtlas({ huge })).toThrow(/does not fit/);
  });
});

describe('CollisionWorld.overlapsCircle', () => {
  const world = new CollisionWorld(
    [
      { kind: 'box', x: 0, z: 0, halfX: 1, halfZ: 0.5, yaw: Math.PI / 2, minY: 0, maxY: 2 },
      { kind: 'cylinder', x: 5, z: 0, radius: 0.5, minY: 1, maxY: 3 },
    ],
    { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
  );

  it('honours the turn of a box', () => {
    // Turned by a quarter, the box is 1 m wide along X and 2 m long along Z.
    expect(world.overlapsCircle(0.7, 0, 0.3, 0, 1)).toBe(true);
    expect(world.overlapsCircle(0.9, 0, 0.3, 0, 1)).toBe(false);
    expect(world.overlapsCircle(0, 1.2, 0.3, 0, 1)).toBe(true);
    expect(world.overlapsCircle(0, 1.4, 0.3, 0, 1)).toBe(false);
  });

  it('only counts solids within the height range', () => {
    expect(world.overlapsCircle(5.6, 0, 0.3, 0, 0.9)).toBe(false);
    expect(world.overlapsCircle(5.6, 0, 0.3, 0.5, 1.5)).toBe(true);
    expect(world.overlapsCircle(5.9, 0, 0.3, 0.5, 1.5)).toBe(false);
  });
});

describe('Daylight', () => {
  it('moves its shadows in whole texels, so they do not shimmer while walking', () => {
    const daylight = new Daylight();
    const sun = daylight.object.children.find((child) => child instanceof DirectionalLight);
    if (!sun) throw new Error('Expected a sun');
    daylight.follow(10, -20);
    const rays = sun.position.clone().sub(sun.target.position).normalize();
    let previous = daylight.center.clone();
    let moves = 0;
    // Creep along in millimeter steps. Seen along the sun's rays, which is how the shadow map
    // sees it, the shadowed square either stays put or jumps by a whole texel.
    for (let step = 1; step <= 300; step += 1) {
      daylight.follow(10 + step * 0.001, -20 - step * 0.0007);
      const shift = daylight.center.clone().sub(previous);
      const acrossRays = shift.addScaledVector(rays, -shift.dot(rays)).length();
      previous = daylight.center.clone();
      if (acrossRays < 1e-9) continue;
      expect(acrossRays).toBeGreaterThan(0.02);
      moves += 1;
    }
    expect(moves).toBeGreaterThan(5);
    expect(moves).toBeLessThan(40);
    // And it does follow: never further from the player than a texel or two.
    expect(daylight.center.distanceTo(new Vector3(10.3, 0, -20.21))).toBeLessThan(0.06);
  });
});

describe('createVegetation', () => {
  const field = { minX: -10, maxX: 10, minZ: -10, maxZ: 10, density: 0.5 };
  const scatter = (
    meadows: Parameters<typeof createVegetation>[1],
    isFree: Parameters<typeof createVegetation>[2],
  ): InstancedMesh[] =>
    createVegetation(createRandom(1), meadows, isFree).children.filter(
      (child): child is InstancedMesh => child instanceof InstancedMesh,
    );
  const positionsOf = (mesh: InstancedMesh): Vector3[] =>
    Array.from({ length: mesh.count }, (_, index) => {
      const matrix = new Matrix4();
      mesh.getMatrixAt(index, matrix);
      return new Vector3().setFromMatrixPosition(matrix);
    });

  it('grows inside its meadows, at their density, where there is room', () => {
    const [tufts, flowers] = scatter([field], (x) => x < 0);
    if (!tufts || !flowers) throw new Error('Expected tufts and flowers');
    const places = positionsOf(tufts);
    // 400 m² at 0.5 per m² makes 200 attempts; about half land on free ground.
    expect(places.length).toBeGreaterThan(70);
    expect(places.length).toBeLessThan(130);
    expect(places.every(({ x, z }) => x < 0 && x >= -10 && Math.abs(z) <= 10)).toBe(true);
    expect(flowers.count).toBeGreaterThan(5);
    expect(flowers.count).toBeLessThan(tufts.count);
  });

  it('keeps to the edges of things where asked to', () => {
    // A wall along x = 0: free ground is anything further than the probe's radius from it.
    const [tufts] = scatter(
      [{ ...field, edgesOnly: true }],
      (x, _z, radius) => Math.abs(x) > radius,
    );
    if (!tufts) throw new Error('Expected tufts');
    const places = positionsOf(tufts);
    expect(places.length).toBeGreaterThan(0);
    expect(places.every(({ x }) => Math.abs(x) > 0.12 && Math.abs(x) <= 0.5)).toBe(true);
  });

  it('is the same meadow every time', () => {
    const [first] = scatter([field], () => true);
    const [second] = scatter([field], () => true);
    if (!first || !second) throw new Error('Expected tufts');
    expect(positionsOf(first)).toEqual(positionsOf(second));
  });

  it('releases instance buffers on disposal', () => {
    const vegetation = createVegetation(createRandom(1), [field], () => true);
    const dispose = vi.spyOn(InstancedMesh.prototype, 'dispose');
    disposeObject3D(vegetation);
    expect(dispose).toHaveBeenCalledTimes(2);
  });
});

describe('PlayerAnimator', () => {
  const DT = 1 / 60;
  const animate = (
    speed: number,
    grounded: boolean,
    seconds: number,
    animator = new PlayerAnimator(),
  ) => {
    const player = { horizontalSpeed: speed, grounded };
    const poses = [];
    for (let i = 0; i < Math.round(seconds / DT); i += 1) {
      animator.step(DT, player);
      poses.push({ ...animator.pose });
    }
    return { animator, poses };
  };

  it('stands still with straight legs', () => {
    const { poses } = animate(0, true, 1);
    const last = poses.at(-1);
    expect(last?.leftLeg).toBeCloseTo(0);
    expect(last?.leftKnee).toBeCloseTo(0);
    expect(last?.twist).toBeCloseTo(0);
    expect(last?.leftArmSpread).toBeCloseTo(last?.rightArmSpread ?? NaN);
  });

  it('runs with alternating legs and knees that only bend backwards', () => {
    const { poses } = animate(6, true, 2);
    const running = poses.slice(60);
    expect(running.every((pose) => pose.leftKnee >= 0 && pose.rightKnee >= 0)).toBe(true);
    expect(running.every((pose) => pose.leftLeg * pose.rightLeg <= 0)).toBe(true);
    expect(Math.max(...running.map((pose) => pose.leftKnee))).toBeGreaterThan(1);
    expect(Math.max(...running.map((pose) => pose.leftLeg))).toBeGreaterThan(0.8);
    // The arm swings against the leg on its own side.
    expect(running.every((pose) => pose.leftArm * pose.leftLeg <= 0)).toBe(true);
    expect(running.at(-1)?.lean).toBeGreaterThan(0.15);
  });

  it('tucks the legs in the air and squashes on landing', () => {
    const { animator, poses } = animate(3, false, 0.5);
    expect(poses.at(-1)?.leftKnee).toBeGreaterThan(1);
    expect(poses.at(-1)?.lean).toBeCloseTo(0, 1);
    const landing = animate(3, true, DT, animator);
    expect(landing.poses[0]?.squash).toBeGreaterThan(0.1);
  });

  it('raises the right arm to wave and lowers it again', () => {
    const animator = new PlayerAnimator();
    animator.startWave();
    expect(animate(0, true, 0.4, animator).poses.at(-1)?.rightArmSpread).toBeGreaterThan(1.5);
    expect(animate(0, true, 1.5, animator).poses.at(-1)?.rightArmSpread).toBeLessThan(0.4);
  });
});
