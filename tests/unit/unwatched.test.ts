import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { Unwatched } from '../../src/scenes/fair/Unwatched';

const GROUND = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };

function lookingFrom(z: number, at: number): boolean {
  const camera = new PerspectiveCamera(60, 16 / 9, 0.1, 400);
  camera.position.set(0, 2, z);
  camera.lookAt(0, 2, at);
  camera.updateMatrixWorld();
  const ground = new Unwatched(GROUND);
  expect(ground.now).toBe(true);
  ground.look(camera);
  return ground.now;
}

describe('a piece of ground on which something is put up while nobody looks', () => {
  it('is seen by whoever looks at it, unless they are far away', () => {
    expect(lookingFrom(40, 0)).toBe(false);
    expect(lookingFrom(300, 0)).toBe(true);
  });

  it('is not seen by whoever turns their back on it, as long as they do not stand on it', () => {
    expect(lookingFrom(40, 80)).toBe(true);
    expect(lookingFrom(8, 80)).toBe(false);
    expect(lookingFrom(0, 80)).toBe(false);
  });
});
