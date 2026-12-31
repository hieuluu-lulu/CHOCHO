// @vitest-environment jsdom
import { DataTexture, Mesh } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { HAND_DROP, HAT_RADIUS } from '../../src/game/entities/Player/PlayerCharacter';
import type { PlayerActions } from '../../src/game/input/PlayerActions';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import {
  buildPracticeYard,
  PRACTICE_YARD_BOUNDS,
  PRACTICE_YARD_SPAWN,
} from '../../src/game/world/buildPracticeYard';
import { VILLAGE_GATE_SOLIDS } from '../../src/game/world/VillageGate';
import { PracticeScene, type PracticeSceneOptions } from '../../src/scenes/PracticeScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets, createFakeMaterials } from './fakeAssets';

const DT = 1 / 60;

function setup(options: PracticeSceneOptions = {}) {
  const assets = createFakeAssets();
  const { paving } = assets;
  const scene = new PracticeScene(assets, options);
  const run = (seconds: number, actions: Partial<PlayerActions> = {}): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) scene.update(DT, actionsWith(actions));
  };
  const read = (key: string): number => Number(scene.debugInfo()[key]);
  return { scene, paving, run, read };
}

/**
 * Walks from the spawn towards the corner where Vàng lives, then waits until it gives chase.
 * Returns the states Vàng went through.
 */
function provokeVang(
  scene: PracticeScene,
  run: (seconds: number, actions?: Partial<PlayerActions>) => void,
): unknown[] {
  const states: unknown[] = [];
  for (let step = 0; step < 400 && states.at(-1) !== 'CHASE_PLAYER'; step += 1) {
    // Backwards and to the left, as seen from behind the player.
    run(DT, step < 84 ? { moveX: -0.75, moveY: -0.66 } : {});
    const state = scene.debugInfo()['vang.state'];
    if (state !== states.at(-1) && state !== 'IDLE' && state !== 'WANDER') states.push(state);
  }
  return states;
}

/** Deterministic random numbers in [0, 1). */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe('PracticeScene', () => {
  it('spawns the player in free space inside the bounds', () => {
    const { run, read } = setup();
    run(0.5);
    expect([read('x'), read('y'), read('z')]).toEqual([
      PRACTICE_YARD_SPAWN.x,
      0,
      PRACTICE_YARD_SPAWN.z,
    ]);
  });

  it('moves relative to where the camera has been turned', () => {
    const { run, read } = setup();
    run(DT, { lookX: Math.PI / 2 });
    run(1, { moveY: 1 });
    expect(read('x')).toBeGreaterThan(2);
    expect(read('z')).toBeCloseTo(PRACTICE_YARD_SPAWN.z, 1);
  });

  it('brings the player back after leaving through the gate', () => {
    const { run, read } = setup();
    let farthest = Infinity;
    for (let i = 0; i < 300; i += 1) {
      run(DT, { moveY: 1, sprint: true });
      farthest = Math.min(farthest, read('z'));
    }
    expect(farthest).toBeLessThan(PRACTICE_YARD_BOUNDS.minZ + 0.2);
    expect(farthest).toBeGreaterThan(PRACTICE_YARD_BOUNDS.minZ - 0.2);
    expect(read('z')).toBeGreaterThan(0);
  });

  it('resets on request with a cooldown, and always from the menu', () => {
    const { scene, run, read } = setup();
    run(1, { moveX: 1 });
    run(DT, { resetPressed: true });
    expect(read('x')).toBe(0);
    run(1, { moveX: 1 });
    run(DT, { resetPressed: true });
    expect(read('x')).toBeGreaterThan(1);
    scene.respawnPlayer();
    expect(read('x')).toBe(0);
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
      const hand = forearm.localToWorld(scene.camera.position.clone().set(0, -HAND_DROP, 0));
      expect(hand.x - PRACTICE_YARD_SPAWN.x).toBeGreaterThan(HAT_RADIUS);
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

  it('is home to two dogs that mind their own business while the player stays away', () => {
    const { scene, run, read } = setup();
    expect(scene.scene.getObjectByName('dog-vang')).toBeDefined();
    expect(scene.scene.getObjectByName('dog-muc')).toBeDefined();
    expect(scene.scene.getObjectByName('dog-debug')).toBeUndefined();
    run(20);
    const info = scene.debugInfo();
    expect(['IDLE', 'WANDER']).toContain(info['vang.state']);
    expect(['IDLE', 'WANDER']).toContain(info['muc.state']);
    // From the spawn the player is in view of Vàng, but too far away to matter.
    expect(read('vang.distance')).toBeGreaterThan(7);
    expect(read('muc.distance')).toBeGreaterThan(7);
  });

  it('has a dog chase a player who comes close, and lets go when the player respawns', () => {
    const { scene, run, read } = setup();
    const vang = scene.scene.getObjectByName('dog-vang');
    if (!vang) throw new Error('Dog model has changed');
    expect(provokeVang(scene, run)).toEqual(['NOTICE_PLAYER', 'BARK_REACT', 'CHASE_PLAYER']);
    expect(read('vang.distance')).toBeLessThan(4.2);

    // The model moves with the simulation.
    run(0.3);
    scene.interpolate(1);
    expect(vang.position.x).toBe(read('vang.x'));
    expect(vang.position.z).toBe(read('vang.z'));
    expect(read('vang.speed')).toBeGreaterThan(1);

    scene.respawnPlayer();
    expect(scene.debugInfo()).toMatchObject({
      'vang.state': 'RETURN_HOME',
      'vang.reason': 'player-safe',
    });
  });

  it('lets go as well when the player resets to the spawn', () => {
    const { scene, run } = setup();
    provokeVang(scene, run);
    run(DT, { resetPressed: true });
    expect(scene.debugInfo()['vang.reason']).toBe('player-safe');
  });

  it('draws what the dogs are up to when debugging', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { scene, run } = setup({ debug: true });
    const follower = scene.scene.getObjectByName('dog-debug-muc');
    expect(scene.scene.getObjectByName('dog-debug-links')).toBeDefined();
    run(12);
    scene.interpolate(1);
    expect(follower?.position.x).toBe(Number(scene.debugInfo()['muc.x']));
    scene.dispose();
    expect(scene.scene.children).toHaveLength(0);
    vi.restoreAllMocks();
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
    const { scene, paving } = setup();
    const disposeTexture = vi.spyOn(paving, 'dispose');
    const disposals: { mock: { calls: unknown[] } }[] = [];
    scene.scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const mesh = object as Mesh;
      disposals.push(vi.spyOn(mesh.geometry, 'dispose'));
      for (const material of [mesh.material].flat()) disposals.push(vi.spyOn(material, 'dispose'));
    });

    const disposeRamp = vi.spyOn(DataTexture.prototype, 'dispose');
    scene.dispose();
    // The shading ramps of the player and of their patches, the dogs, the cloth between the two,
    // the keepsakes, the sandals, the crowd and the story's people and things, the tools in the
    // hand, the seller of tàu hũ and the child on the bank, the haze of the incense, the halo of a lantern in the hand,
    // the cage that is carried, and what rain falls on, are the scene's own textures and go with it.
    expect(disposeRamp).toHaveBeenCalledTimes(15);
    expect(disposals.length).toBeGreaterThan(0);
    expect(disposals.every((spy) => spy.mock.calls.length > 0)).toBe(true);
    expect(disposeTexture).not.toHaveBeenCalled();
    expect(scene.scene.children).toHaveLength(0);
  });

  it.each([1, 2, 3, 4])('survives five minutes of random play (seed %i)', (seed) => {
    const { scene, run, read } = setup();
    const random = createRandom(seed);
    const solids = [...buildPracticeYard(createFakeMaterials()).solids, ...VILLAGE_GATE_SOLIDS];
    const world = new CollisionWorld(solids, PRACTICE_YARD_BOUNDS);
    const { position: camera } = scene.camera;
    const visited = new Set<string>();

    for (let second = 0; second < 300; second += 0.5) {
      const angle = random() * Math.PI * 2;
      const actions = {
        moveX: Math.cos(angle),
        moveY: Math.sin(angle),
        lookX: (random() - 0.5) * 0.1,
        lookY: (random() - 0.5) * 0.05,
        sprint: random() < 0.5,
      };
      run(DT, { ...actions, jumpPressed: random() < 0.4 });
      for (let i = 0; i < 29; i += 1) {
        run(DT, actions);
        const [x, y, z] = [read('x'), read('y'), read('z')];
        const feet = { x, y, z };
        const probe = scene.camera.position.clone().set(x, y, z);
        const before = probe.clone();
        // Nothing solid may overlap the body above step height, with a hair of tolerance.
        world.resolveCircle(
          probe,
          before.clone(),
          PLAYER_CONFIG.radius - 0.01,
          y + PLAYER_CONFIG.stepHeight,
          y + PLAYER_CONFIG.height,
        );
        if (probe.distanceTo(before) > 0)
          throw new Error(`inside a solid: ${JSON.stringify(feet)}`);
        if (!(y >= 0) || y > 4) throw new Error(`bad height: ${JSON.stringify(feet)}`);

        scene.interpolate(1);
        const eye = camera.clone();
        world.resolveCircle(eye, eye.clone(), 0.1, camera.y, camera.y + 0.001);
        if (eye.distanceTo(camera) > 0)
          throw new Error(`camera in a solid: ${JSON.stringify(camera)}`);
        visited.add(`${String(Math.round(x / 3))},${String(Math.round(z / 3))}`);
      }
    }
    // Random walking that got stuck somewhere would only see a few cells.
    expect(visited.size).toBeGreaterThan(25);
  });
});
