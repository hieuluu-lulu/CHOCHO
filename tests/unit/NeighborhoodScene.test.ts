import { DataTexture, Group, Mesh, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { ROUTE_NODES } from '../../src/data/xomNho';
import { HAND_DROP, HAT_RADIUS } from '../../src/game/entities/Player/PlayerCharacter';
import type { PlayerActions } from '../../src/game/input/PlayerActions';
import type { Level } from '../../src/game/world/Level';
import { NeighborhoodScene, type SceneOptions } from '../../src/scenes/NeighborhoodScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';
import { probeXomNho } from './levelProbe';

const DT = 1 / 60;
const START = ROUTE_NODES.plaza;

function setup(options: SceneOptions = {}) {
  const assets = createFakeAssets();
  const scene = new NeighborhoodScene(assets, options);
  const run = (seconds: number, actions: Partial<PlayerActions> = {}): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) scene.update(DT, actionsWith(actions));
  };
  const read = (key: string): number => Number(scene.debugInfo()[key]);
  return { scene, assets, run, read };
}

/** An open field with nothing in it, small enough to walk out of. */
function createOpenField(): Level {
  return {
    object: new Group(),
    solids: [],
    bounds: { minX: -4, maxX: 4, minZ: -4, maxZ: 4 },
    spawns: { middle: { x: 0, y: 0, z: 0, yaw: 0 }, corner: { x: 3, y: 0, z: 3, yaw: 0 } },
    defaultSpawn: 'middle',
    meadows: [],
    pose: () => undefined,
  };
}

/** Deterministic random numbers in [0, 1). */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe('NeighborhoodScene', () => {
  it('starts on the forecourt, facing the village gate', () => {
    const { run, read } = setup();
    run(0.5);
    expect([read('x'), read('y'), read('z')]).toEqual([START.x, 0, START.z]);
    expect(read('facing')).toBe(0);
    // The camera has room behind the player; it is not squeezed against the hedge.
    expect(read('cameraDistance')).toBeGreaterThan(4);
  });

  it('starts at another junction on request, and at the default if that is unknown', () => {
    expect(setup({ spawn: 'courtSouth' }).read('z')).toBe(ROUTE_NODES.courtSouth.z);
    expect(setup({ spawn: 'nowhere' }).read('z')).toBe(START.z);
  });

  it('moves relative to where the camera has been turned', () => {
    const { run, read } = setup();
    run(DT, { lookX: Math.PI / 2 });
    run(1, { moveY: 1 });
    expect(read('x')).toBeGreaterThan(2);
    expect(read('z')).toBeCloseTo(START.z, 1);
  });

  it('walks through the village gate into the neighborhood', () => {
    const { run, read } = setup();
    run(4, { moveY: 1, sprint: true });
    expect(read('z')).toBeLessThan(-8);
    expect(Math.abs(read('x'))).toBeLessThan(0.01);
  });

  it('is stopped by the hedge behind the forecourt', () => {
    const { run, read } = setup();
    run(4, { moveY: -1, sprint: true });
    expect(read('speed')).toBe(0);
    expect(read('z')).toBeLessThan(11.5);
  });

  it('brings the player back to the spawn after leaving the bounds', () => {
    const { run, read } = setup({ createLevel: createOpenField, spawn: 'corner' });
    let farthest = 0;
    for (let i = 0; i < 120; i += 1) {
      run(DT, { moveY: -1, sprint: true });
      farthest = Math.max(farthest, read('z'));
    }
    expect(farthest).toBeGreaterThan(3.9);
    expect(farthest).toBeLessThan(4.2);
    expect([read('x'), read('z')]).not.toEqual([3, farthest]);
    expect(read('z')).toBeLessThan(3.9);
  });

  it('resets on request with a cooldown, and always from the menu', () => {
    const { scene, run, read } = setup();
    run(1, { moveX: 1 });
    run(DT, { resetPressed: true });
    expect(read('x')).toBe(START.x);
    run(1, { moveX: 1 });
    run(DT, { resetPressed: true });
    expect(read('x')).toBeGreaterThan(1);
    scene.respawnPlayer();
    expect(read('x')).toBe(START.x);
  });

  it('waves when interacting', () => {
    const { scene, run } = setup();
    expect(scene.debugInfo().waving).toBe(false);
    run(DT, { interactPressed: true });
    expect(scene.debugInfo().waving).toBe(true);
    run(2);
    expect(scene.debugInfo().waving).toBe(false);
  });

  it('waves where the camera behind the player can see it, past the hat', () => {
    const { scene, run } = setup();
    const forearm = scene.scene.getObjectByName('player-right-forearm');
    if (!forearm) throw new Error('Player model has changed');
    run(DT, { interactPressed: true });
    run(0.35);
    // Through a full swing of the wave the hand stays clear of the brim.
    for (let step = 0; step < 24; step += 1) {
      run(DT);
      scene.interpolate(1);
      scene.scene.updateMatrixWorld();
      const hand = forearm.localToWorld(new Vector3(0, -HAND_DROP, 0));
      expect(hand.x - START.x).toBeGreaterThan(HAT_RADIUS);
    }
  });

  it('interpolates the player between steps', () => {
    const { scene, run } = setup();
    run(0.5, { moveY: 1 });
    const player = scene.scene.getObjectByName('player');
    const zAt = (alpha: number): number => {
      scene.interpolate(alpha);
      return player?.position.z ?? NaN;
    };
    expect(zAt(0.5)).toBeCloseTo((zAt(0) + zAt(1)) / 2);
    expect(zAt(1)).toBeLessThan(zAt(0));
  });

  it('looks from a fixed camera when asked to, for inspecting the world', () => {
    const view = { x: 0, y: 80, z: -20, yaw: 0, pitch: Math.PI / 2 };
    const { scene, run } = setup({ view });
    run(0.5, { moveY: 1 });
    scene.interpolate(1);
    expect(scene.camera.position.toArray()).toEqual([0, 80, -20]);
    expect(scene.camera.getWorldDirection(new Vector3()).y).toBeCloseTo(-1);
    expect(scene.scene.fog).toBeNull();
  });

  it('widens the camera for portrait screens', () => {
    const { scene } = setup();
    scene.resize(2);
    const landscapeFov = scene.camera.fov;
    scene.resize(0.5);
    expect(scene.camera.aspect).toBe(0.5);
    expect(scene.camera.fov).toBeGreaterThan(landscapeFov);
  });

  it('disposes its geometries and materials but not borrowed textures', () => {
    const { scene, assets } = setup();
    const borrowed = [assets.paving, assets.plaster, assets.signs.texture].map((texture) =>
      vi.spyOn(texture, 'dispose'),
    );
    const disposals: { mock: { calls: unknown[] } }[] = [];
    scene.scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const mesh = object as Mesh;
      disposals.push(vi.spyOn(mesh.geometry, 'dispose'));
      for (const material of [mesh.material].flat()) disposals.push(vi.spyOn(material, 'dispose'));
    });

    const disposeRamp = vi.spyOn(DataTexture.prototype, 'dispose');
    scene.dispose();
    // The character's shading ramp is the scene's own texture and goes with it.
    expect(disposeRamp).toHaveBeenCalledOnce();
    expect(disposals.length).toBeGreaterThan(40);
    expect(disposals.every((spy) => spy.mock.calls.length > 0)).toBe(true);
    expect(borrowed.every((spy) => spy.mock.calls.length === 0)).toBe(true);
    expect(scene.scene.children).toHaveLength(0);
  });

  it.each([1, 2, 3, 4])('survives five minutes of random play (seed %i)', (seed) => {
    const { scene, run, read } = setup();
    const random = createRandom(seed);
    const { world } = probeXomNho();
    const { position: camera } = scene.camera;
    const { radius, stepHeight, height } = PLAYER_CONFIG;
    const visited = new Set<string>();
    const feet = new Vector3();
    let previous = new Vector3(read('x'), read('y'), read('z'));

    for (let second = 0; second < 300; second += 1.5) {
      // Mostly long straight runs, as a player makes along an alley, with turns and jumps.
      const angle = Math.round(random() * 8) * (Math.PI / 4);
      const actions = {
        moveX: Math.cos(angle),
        moveY: Math.sin(angle),
        lookX: (random() - 0.5) * 0.06,
        lookY: (random() - 0.5) * 0.03,
        sprint: random() < 0.6,
      };
      for (let i = 0; i < 90; i += 1) {
        run(DT, { ...actions, jumpPressed: random() < 0.02 });
        feet.set(read('x'), read('y'), read('z'));
        const where = JSON.stringify(feet.toArray().map((value) => Number(value.toFixed(2))));
        // A jump of several meters in one step means the safety net caught an escape.
        if (feet.distanceTo(previous) > 1) throw new Error(`left the level near ${where}`);
        previous = feet.clone();
        // Nothing solid may overlap the body above step height, with a hair of tolerance.
        if (
          world.overlapsCircle(feet.x, feet.z, radius - 0.01, feet.y + stepHeight, feet.y + height)
        ) {
          throw new Error(`inside a solid at ${where}`);
        }
        // The highest a jump can lift the feet is from the tallest thing that can be climbed.
        if (!(feet.y >= 0) || feet.y > 2.25) throw new Error(`bad height at ${where}`);

        scene.interpolate(1);
        if (world.overlapsCircle(camera.x, camera.z, 0.1, camera.y, camera.y + 0.001)) {
          throw new Error(`camera in a solid near ${where}`);
        }
        visited.add(`${String(Math.round(feet.x / 3))},${String(Math.round(feet.z / 3))}`);
      }
    }
    // Random walking that got stuck somewhere would only see a few places.
    expect(visited.size).toBeGreaterThan(30);
  });
});
