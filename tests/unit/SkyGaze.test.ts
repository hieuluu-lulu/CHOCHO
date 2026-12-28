import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CAMERA_CONFIG } from '../../src/data/cameraConfig';
import { ThirdPersonCamera } from '../../src/game/camera/ThirdPersonCamera';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { SkyGaze } from '../../src/scenes/SkyGaze';

const DT = 1 / 60;
const EYE = new Vector3();

function setup() {
  const camera = new PerspectiveCamera(60, 16 / 9);
  const bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
  const rig = new ThirdPersonCamera(camera, new CollisionWorld([], bounds));
  rig.snapTo(EYE, 0);
  const gaze = new SkyGaze(rig);
  const watch = (
    seconds: number,
    flying: Vector3 | null,
    show: Vector3 | null = null,
    busy = false,
  ): void => {
    for (let step = 0; step < seconds / DT; step += 1) {
      gaze.step(DT, EYE, flying, show, busy);
      rig.follow(DT, EYE);
      rig.apply(1);
    }
    camera.updateMatrixWorld();
  };
  return { camera, rig, watch };
}

describe('looking at what flies', () => {
  it.each([
    ['ahead', 0],
    ['to the left', 2],
    ['almost behind', 2.9],
  ])('brings a kite into view that is %s, with the player still in it', (_where, turn) => {
    const { camera, watch } = setup();
    const kite = new Vector3(-Math.sin(turn) * 28, 17, -Math.cos(turn) * 28);
    watch(6, kite);
    const seen = kite.clone().project(camera);
    expect(Math.abs(seen.x)).toBeLessThan(0.8);
    expect(Math.abs(seen.y)).toBeLessThan(0.9);
    expect(seen.z).toBeLessThan(1);
    const head = new Vector3(0, 1.2, 0).project(camera);
    expect(Math.abs(head.x)).toBeLessThan(0.9);
    expect(Math.abs(head.y)).toBeLessThan(1);
    // It looks up from above the ground, not from under it.
    expect(camera.position.y).toBeGreaterThan(0.2);
  });

  it('comes back down when the kite does, and then leaves the camera alone', () => {
    const { rig, watch } = setup();
    watch(5, new Vector3(0, 17, -28));
    expect(rig.pitch).toBeLessThan(0);
    watch(4, null);
    expect(rig.pitch).toBeCloseTo(CAMERA_CONFIG.initialPitch, 1);
    rig.look(0, -0.3);
    const own = rig.pitch;
    watch(2, null);
    expect(rig.pitch).toBeCloseTo(own);
  });

  it('looks up at fireworks only for whoever stands still, and not from far away', () => {
    const show = new Vector3(20, 26, 72);
    const walking = setup();
    walking.watch(5, null, show, true);
    expect(walking.rig.pitch).toBeCloseTo(CAMERA_CONFIG.initialPitch);
    const standing = setup();
    standing.watch(1, null, show);
    expect(standing.rig.pitch).toBeCloseTo(CAMERA_CONFIG.initialPitch);
    standing.watch(6, null, show);
    const seen = show.clone().project(standing.camera);
    expect(Math.abs(seen.x)).toBeLessThan(0.8);
    expect(Math.abs(seen.y)).toBeLessThan(0.9);
    const away = setup();
    away.watch(6, null, new Vector3(20, 26, 400));
    expect(away.rig.pitch).toBeCloseTo(CAMERA_CONFIG.initialPitch);
  });

  it('does not lift its eyes for a kite in the hand', () => {
    const { rig, watch } = setup();
    watch(3, new Vector3(1, 1.4, -1));
    expect(rig.pitch).toBeCloseTo(CAMERA_CONFIG.initialPitch);
  });
});
