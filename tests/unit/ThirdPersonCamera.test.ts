import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CAMERA_CONFIG } from '../../src/data/cameraConfig';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { ThirdPersonCamera } from '../../src/game/camera/ThirdPersonCamera';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import { createRandom } from '../../src/utils/createRandom';

const DT = 1 / 60;
const BOUNDS = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
const ORIGIN = new Vector3();

function setup(solids: Solid[] = []) {
  const camera = new PerspectiveCamera();
  const rig = new ThirdPersonCamera(camera, new CollisionWorld(solids, BOUNDS));
  rig.snapTo(ORIGIN, 0);
  rig.apply(1);
  const step = (target = ORIGIN, lookX = 0, lookY = 0): void => {
    rig.look(lookX, lookY);
    rig.follow(DT, target);
    rig.apply(1);
  };
  return { camera, rig, step };
}

const wallBehind = (z: number): Solid => ({
  kind: 'box',
  x: 0,
  z: z + 0.15,
  halfX: 10,
  halfZ: 0.15,
  yaw: 0,
  minY: 0,
  maxY: 4,
});

describe('ThirdPersonCamera', () => {
  it('sits behind and above the target, looking at it', () => {
    const { camera } = setup();
    expect(camera.position.z).toBeGreaterThan(4);
    expect(camera.position.y).toBeGreaterThan(CAMERA_CONFIG.pivotHeight);
    camera.updateMatrixWorld();
    const pivot = new Vector3(0, CAMERA_CONFIG.pivotHeight, 0).project(camera);
    expect(pivot.x).toBeCloseTo(0);
    expect(pivot.y).toBeCloseTo(0);
  });

  it('turns right for a drag to the right and limits the pitch', () => {
    const { camera, rig, step } = setup();
    step(ORIGIN, 0.5, 0);
    expect(camera.getWorldDirection(new Vector3()).x).toBeGreaterThan(0.3);
    step(ORIGIN, 0, 10);
    expect(rig.pitch).toBe(CAMERA_CONFIG.maxPitch);
    step(ORIGIN, 0, -10);
    expect(rig.pitch).toBe(CAMERA_CONFIG.minPitch);
    expect(camera.position.y).toBeGreaterThan(0.3);
  });

  it('looks past the shoulder of its target when it is told to, but not from inside a wall', () => {
    const pivotOn = ({ camera, rig, step }: ReturnType<typeof setup>): number => {
      rig.shoulder = 0.5;
      for (let i = 0; i < 180; i += 1) step();
      camera.updateMatrixWorld();
      return new Vector3(0, CAMERA_CONFIG.pivotHeight, 0).project(camera).x;
    };
    const open = setup();
    expect(pivotOn(open)).toBeLessThan(-0.05);
    expect(open.camera.position.x).toBeCloseTo(0.5, 2);
    expect(open.camera.getWorldDirection(new Vector3()).x).toBeCloseTo(0);
    open.rig.shoulder = 0;
    for (let i = 0; i < 180; i += 1) open.step();
    expect(open.camera.position.x).toBeCloseTo(0, 2);

    const wall: Solid = {
      ...{ kind: 'box', x: 0.5, z: 0, halfX: 0.1, halfZ: 10, yaw: 0, minY: 0, maxY: 4 },
    };
    const tight = setup([wall]);
    pivotOn(tight);
    expect(tight.camera.position.x).toBeLessThan(0.4);
  });

  it('eases after a moving target and catches up', () => {
    const { camera, step } = setup();
    const target = new Vector3(2, 0, 0);
    step(target);
    expect(camera.position.x).toBeGreaterThan(0);
    expect(camera.position.x).toBeLessThan(1);
    for (let i = 0; i < 60; i += 1) step(target);
    expect(camera.position.x).toBeCloseTo(2);
  });

  it('never goes behind a wall, not even between two steps', () => {
    const { camera, rig, step } = setup([wallBehind(-2)]);
    expect(rig.distance).toBe(CAMERA_CONFIG.distance);
    // Swing around so that the wall ends up behind the target.
    for (let i = 0; i < 60; i += 1) {
      rig.look(Math.PI / 60, 0);
      rig.follow(DT, ORIGIN);
      for (const alpha of [0, 0.5, 1]) {
        rig.apply(alpha);
        expect(camera.position.z).toBeGreaterThan(-2);
      }
    }
    expect(rig.distance).toBeLessThan(2.2);

    for (let i = 0; i < 180; i += 1) step(ORIGIN, i < 60 ? Math.PI / 60 : 0);
    expect(rig.distance).toBeCloseTo(CAMERA_CONFIG.distance, 1);
  });

  it('keeps its distance while the player walks along a wall with a protruding lip', () => {
    const lip = 0.08;
    const face = PLAYER_CONFIG.radius;
    const side = { kind: 'box', z: 0, halfZ: 20, yaw: 0 } as const;
    const { rig } = setup([
      { ...side, x: face + 0.15, halfX: 0.15, minY: 0, maxY: 2.2 },
      { ...side, x: face + 0.15, halfX: 0.15 + lip, minY: 2.2, maxY: 2.32 },
    ]);
    expect(rig.distance).toBe(CAMERA_CONFIG.distance);
  });

  it('climbs up along the wall of a small room, and never tips over the top', () => {
    const { camera, rig, step } = setup([wallBehind(0.7)]);
    const low = camera.position.y;
    rig.indoors = true;
    for (let i = 0; i < 90; i += 1) step();
    expect(camera.position.y).toBeGreaterThan(low + 0.8);
    expect(rig.hasRoomForTarget).toBe(true);
    // Whoever pulls the view down as fast as they can still has it the right way up.
    for (const pull of [0.9, 0.3, 0.3, -0.2, 0.9]) {
      step(ORIGIN, 0, pull);
      expect(-camera.rotation.x).toBeLessThanOrEqual(CAMERA_CONFIG.indoors.steepest + 1e-9);
      expect(camera.position.z).toBeGreaterThan(0);
    }
  });

  it('draws in its arm little by little on the way into a room, and lets it out again', () => {
    const { rig, step } = setup();
    for (const inside of [true, false]) {
      rig.indoors = inside;
      for (let i = 0; i < 120; i += 1) {
        const before = rig.distance;
        step();
        expect(Math.abs(rig.distance - before)).toBeLessThan(0.2);
      }
      const { indoors, distance } = CAMERA_CONFIG;
      expect(rig.distance).toBeCloseTo(inside ? indoors.distance : distance, 1);
    }
  });

  it('hides the target only when squeezed right up to it', () => {
    expect(setup([wallBehind(3)]).rig.hasRoomForTarget).toBe(true);
    expect(setup([wallBehind(0.6)]).rig.hasRoomForTarget).toBe(false);
  });
});

describe('CollisionWorld.castSphere', () => {
  const cast = (solid: Solid, origin: [number, number, number], direction: Vector3): number =>
    new CollisionWorld([solid], BOUNDS).castSphere(new Vector3(...origin), direction, 10, 0.25);
  const post: Solid = { kind: 'cylinder', x: 0, z: 5, radius: 0.5, minY: 0, maxY: 2 };
  const backwards = new Vector3(0, 0, 1);

  it('keeps clear of posts and passes above them', () => {
    expect(cast(post, [0, 1, 0], backwards)).toBeCloseTo(4.25);
    expect(cast(post, [0, 3, 0], backwards)).toBe(10);
    expect(cast(post, [2, 1, 0], backwards)).toBe(10);
    expect(cast(post, [0, 5, 5], new Vector3(0, -1, 0))).toBeCloseTo(2.75);
  });

  it('honours the rotation of boxes', () => {
    const plank: Solid = {
      kind: 'box',
      x: 0,
      z: 5,
      halfX: 3,
      halfZ: 0.1,
      yaw: Math.PI / 2,
      minY: 0,
      maxY: 2,
    };
    expect(cast(plank, [0, 1, 0], backwards)).toBeCloseTo(1.75);
    expect(cast(plank, [1, 1, 0], backwards)).toBe(10);
  });

  it('when already touching a wall, only blocks movement into it', () => {
    const wall = wallBehind(0.2);
    expect(cast(wall, [0, 1, 0], backwards)).toBe(0);
    expect(cast(wall, [0, 1, 0], new Vector3(0, 0, -1))).toBe(10);
  });

  it('backs into a hollow room, but not out through its far wall unless it began in there', () => {
    const wall: Solid = { ...wallBehind(4), unseen: true, hollow: true };
    const room = { ...wall, minY: 0, maxY: 3 };
    const far = room.kind === 'box' ? room.z + room.halfZ : 0;
    expect(cast(room, [0, 1, 0], backwards)).toBeCloseTo(far - 0.25);
    expect(cast(room, [0, 1, room.z], backwards)).toBe(10);
    expect(cast(room, [0, 4, 0], backwards)).toBe(10);
  });

  it('leaves out only what is too far off to matter', () => {
    const random = createRandom(3);
    const spread = (size: number): number => (random() - 0.5) * size;
    const solids = Array.from({ length: 400 }, (_, index): Solid => {
      const place = { x: spread(60), z: spread(60), minY: 0, maxY: 1 + random() * 3 };
      if (index % 3 === 0) return { kind: 'cylinder', ...place, radius: 0.05 + random() };
      const [halfX, halfZ, yaw] = [random() ** 3 * 4, random() ** 3 * 4, spread(6)];
      const hut = index % 20 === 1 ? { unseen: true, hollow: true } : {};
      return { kind: 'box', ...place, halfX, halfZ, yaw, ...hut };
    });
    const world = new CollisionWorld(solids, BOUNDS);
    for (let ray = 0; ray < 3000; ray += 1) {
      const from = new Vector3(spread(60), random() * 3, spread(60));
      const way = new Vector3(spread(1), spread(0.6), spread(1)).normalize();
      const [reach, clearance] = [random() * 5, random() * 0.3];
      // From one end of the world to the other nothing is too far off.
      const whole = world.castSphere(from, way, 500, clearance);
      expect(world.castSphere(from, way, reach, clearance)).toBe(Math.min(whole, reach));
    }
  });

  it('passes through invisible barriers, which still stop whoever walks into them', () => {
    const barrier: Solid = { ...post, unseen: true };
    const world = new CollisionWorld([barrier], BOUNDS);
    expect(cast(barrier, [0, 1, 0], backwards)).toBe(10);
    expect(world.hasLineOfSight({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 9 })).toBe(true);
    expect(world.isCircleFree(0, 5, 0.3, 0, 1.5)).toBe(false);
    expect(
      new CollisionWorld([post], BOUNDS).hasLineOfSight({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 9 }),
    ).toBe(false);
  });
});
