import { Box3, BoxGeometry, InstancedMesh, Matrix4, Mesh, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { PlayerAnimator, type PlayerPose } from '../../src/game/entities/Player/PlayerAnimator';
import { PRACTICE_YARD_BOUNDS } from '../../src/game/world/buildPracticeYard';
import { buildSurroundings } from '../../src/game/world/buildSurroundings';
import { createVegetation } from '../../src/game/world/createVegetation';
import { applyBoxUv, applyRidgeUv } from '../../src/game/world/surfaces';
import { WorldBuilder } from '../../src/game/world/WorldBuilder';
import { createRandom } from '../../src/utils/createRandom';
import { disposeObject3D } from '../../src/utils/disposeObject3D';
import { createFakeMaterials } from './fakeAssets';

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

  it('bakes an area into one mesh per surface and keeps cylinders round', () => {
    const world = new WorldBuilder();
    world.place({ x: 3, z: -2, yaw: 1 }, (prop) => {
      prop.solidCylinder(0.5, 2, { x: 1 });
      prop.cylinder('#ff0000', 0.5, 2, { x: 1 });
      prop.box('#00ff00', 1, 1, 1);
      prop.box('#ffffff', 4, 1, 0.3, {}, 'brick');
      prop.box('#ffffff', 4, 1, 0.3, { y: 1 }, 'brick');
    });
    const materials = createFakeMaterials();
    const area = world.build('area', materials, { castShadow: false });
    const meshes = area.children.filter((child): child is Mesh => child instanceof Mesh);

    expect(meshes.map((mesh) => mesh.name)).toEqual(['area-plain', 'area-brick']);
    expect(meshes.map((mesh) => mesh.material)).toEqual([materials.plain, materials.brick]);
    expect(meshes.every((mesh) => !mesh.castShadow && mesh.receiveShadow)).toBe(true);
    for (const { geometry } of meshes) {
      expect(geometry.getAttribute('color').count).toBe(geometry.getAttribute('position').count);
    }
    expect(world.solids).toEqual([
      {
        kind: 'cylinder',
        x: expect.closeTo(3 + Math.cos(1)) as number,
        z: expect.closeTo(-2 - Math.sin(1)) as number,
        radius: 0.5,
        minY: 0,
        maxY: 2,
      },
    ]);
  });
});

describe('surface textures', () => {
  it('keep their real-world scale on walls of any size', () => {
    const uvSpan = (width: number): number => {
      const geometry = new BoxGeometry(width, 1, 0.3);
      applyBoxUv(geometry, 'brick');
      const uvs = geometry.getAttribute('uv');
      const normals = geometry.getAttribute('normal');
      const front = Array.from({ length: uvs.count }, (_, i) => i).filter(
        (i) => normals.getZ(i) > 0.5,
      );
      const us = front.map((i) => uvs.getX(i));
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

describe('surroundings', () => {
  it('have nothing where the player can be, because none of it has collision', () => {
    const { minX, maxX, minZ, maxZ } = PRACTICE_YARD_BOUNDS;
    const headroom = 2;
    let vertices = 0;
    let withinReach = 0;
    buildSurroundings(createFakeMaterials()).traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const positions = (object as Mesh).geometry.getAttribute('position');
      vertices += positions.count;
      for (let i = 0; i < positions.count; i += 1) {
        const [x, y, z] = [positions.getX(i), positions.getY(i), positions.getZ(i)];
        if (x > minX && x < maxX && z > minZ && z < maxZ && y < headroom) withinReach += 1;
      }
    });
    expect(vertices).toBeGreaterThan(5000);
    expect(withinReach).toBe(0);
  });
});

describe('createVegetation', () => {
  const BEDS = [
    { minX: -13, maxX: 13, minZ: -11, maxZ: 24, attempts: 400 },
    { minX: 20, maxX: 22, minZ: 0, maxZ: 10, attempts: 120 },
  ];
  const scatter = (isFree: (x: number, z: number) => boolean): InstancedMesh[] =>
    createVegetation(createRandom(1), BEDS, isFree).object.children.filter(
      (child): child is InstancedMesh => child instanceof InstancedMesh,
    );
  const positionsOf = (mesh: InstancedMesh): Vector3[] =>
    Array.from({ length: mesh.count }, (_, index) => {
      const matrix = new Matrix4();
      mesh.getMatrixAt(index, matrix);
      return new Vector3().setFromMatrixPosition(matrix);
    });

  it('keeps to its beds and off occupied ground', () => {
    const plots = scatter((x) => x < 6 || x > 21);
    const of = (kind: string) => plots.filter(({ name }) => name === `vegetation-${kind}`);
    const places = of('tufts').flatMap(positionsOf);
    const flowers = of('flowers').flatMap(positionsOf);
    expect(places.length).toBeGreaterThan(150);
    expect(places.every(({ x }) => (x >= -13 && x < 6) || (x > 21 && x <= 22))).toBe(true);
    expect(places.filter(({ x }) => x > 21).length).toBeGreaterThan(20);
    expect(places.every(({ z }) => z >= -11 && z <= 24)).toBe(true);
    expect(flowers.length).toBeGreaterThan(10);
    expect(flowers.length).toBeLessThan(places.length);
  });

  it('is the same meadow every time', () => {
    const [first] = scatter(() => true);
    const [second] = scatter(() => true);
    if (!first || !second) throw new Error('Expected tufts');
    expect(positionsOf(first)).toEqual(positionsOf(second));
  });

  it('is thinned out evenly, and drawn only where it is near', () => {
    const vegetation = createVegetation(createRandom(1), BEDS, () => true);
    const plots = vegetation.object.children.filter(
      (child): child is InstancedMesh => child instanceof InstancedMesh,
    );
    const drawn = (): number =>
      plots.reduce((sum, { visible, count }) => sum + (visible ? count : 0), 0);
    const all = drawn();
    vegetation.setDensity(0.4);
    expect(drawn() / all).toBeCloseTo(0.4, 1);
    // What is left of a plot reaches over nearly all of it.
    const [largest] = [...plots].sort((a, b) => b.count - a.count);
    if (!largest) throw new Error('Nothing grows');
    const xs = positionsOf(largest).map(({ x }) => x);
    vegetation.setDensity(1);
    const before = positionsOf(largest).map(({ x }) => x);
    const width = (values: number[]): number => Math.max(...values) - Math.min(...values);
    expect(width(xs)).toBeGreaterThan(width(before) * 0.85);
    vegetation.cull(0, 0, 200);
    expect(drawn()).toBe(all);
    vegetation.cull(300, 0, 40);
    expect(drawn()).toBe(0);
  });

  it('releases instance buffers on disposal', () => {
    const vegetation = createVegetation(createRandom(1), BEDS, () => true);
    const dispose = vi.spyOn(InstancedMesh.prototype, 'dispose');
    const meshes = vegetation.object.children.length;
    disposeObject3D(vegetation.object);
    expect(dispose).toHaveBeenCalledTimes(meshes);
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

  describe('blending', () => {
    // The bicycle keeps its cranks and its handlebar where they were left, ridden or not.
    const bicycle = { crank: 2, steering: 0.6 };
    const MOTIONS = {
      standing: { horizontalSpeed: 0, grounded: true, ...bicycle },
      walking: { horizontalSpeed: 3, grounded: true, ...bicycle },
      sprinting: { horizontalSpeed: 6, grounded: true, ...bicycle },
      'in the air': { horizontalSpeed: 4, grounded: false, ...bicycle },
      riding: { horizontalSpeed: 8, grounded: true, riding: true, ...bicycle },
    } as const;
    type Motion = keyof typeof MOTIONS;
    const names = Object.keys(MOTIONS) as Motion[];
    const pairs = names.flatMap((from) =>
      names.filter((to) => to !== from).map((to) => [from, to] as const),
    );

    it.each(pairs)('eases from %s into %s without a snap', (from, to) => {
      const animator = new PlayerAnimator();
      const poses: PlayerPose[] = [];
      const play = (motion: Motion, seconds: number): void => {
        for (let i = 0; i < Math.round(seconds / DT); i += 1) {
          animator.step(DT, MOTIONS[motion]);
          poses.push({ ...animator.pose });
        }
      };
      play(from, 1);
      const settled = poses.length - 1;
      // The worst case: what the head looks at changes sides in the same step.
      animator.lookAt(-1);
      play(to, 1);
      for (let i = settled + 1; i < poses.length; i += 1) {
        const [previous, current] = [poses[i - 1], poses[i]];
        if (!previous || !current) throw new Error('Missing pose');
        for (const key of Object.keys(current) as (keyof PlayerPose)[]) {
          // Meters for where the body is; radians otherwise, of which a sprint's legs take 0.4
          // a step by themselves.
          const limit = key === 'bob' || key === 'offsetZ' ? 0.05 : 0.6;
          expect(Math.abs(current[key] - previous[key]), key).toBeLessThan(limit);
        }
      }
    });
  });

  it('raises the right arm to wave and lowers it again', () => {
    const animator = new PlayerAnimator();
    animator.startWave();
    expect(animate(0, true, 0.4, animator).poses.at(-1)?.rightArmSpread).toBeGreaterThan(1.5);
    expect(animate(0, true, 1.5, animator).poses.at(-1)?.rightArmSpread).toBeLessThan(0.3);
  });
});
