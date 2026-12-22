import { ExtrudeGeometry, Shape, Vector2 } from 'three';
import { PALETTE } from '../../../data/palette';
import { applyRidgeUv } from '../surfaces';
import type { WorldBuilder } from '../WorldBuilder';

const BASE_HEIGHT = 0.42;
const TRIM_HEIGHT = 0.07;
/**
 * How far the tiled cap overhangs the wall face. Keep it below the player radius minus the camera
 * clearance, or the camera pulls in when walking along the wall.
 */
const CAP_LIP = 0.08;
const CAP_COLLIDER_HEIGHT = 0.12;
const CAP_PEAK = 0.24;

interface WallOptions {
  readonly x: number;
  readonly z: number;
  /** Extent along X and along Z; the longer one is the direction the wall runs in. */
  readonly sizeX: number;
  readonly sizeZ: number;
  readonly height: number;
}

/** Limewashed garden wall on a brick base with a tiled cap. */
export function addWall(world: WorldBuilder, { x, z, sizeX, sizeZ, height }: WallOptions): void {
  world.place({ x, z }, (prop) => {
    prop.solidBox(sizeX, height, sizeZ);
    prop.solidBox(sizeX + CAP_LIP * 2, CAP_COLLIDER_HEIGHT, sizeZ + CAP_LIP * 2, { y: height });

    const bodyHeight = height - BASE_HEIGHT - TRIM_HEIGHT;
    prop.box(PALETTE.white, sizeX, BASE_HEIGHT, sizeZ, {}, 'brick');
    prop.box(PALETTE.limewash, sizeX, bodyHeight, sizeZ, { y: BASE_HEIGHT }, 'plaster');
    const trim = { y: height - TRIM_HEIGHT };
    prop.box(PALETTE.sunlitCream, sizeX + 0.04, TRIM_HEIGHT, sizeZ + 0.04, trim, 'plaster');

    const alongX = sizeX >= sizeZ;
    const length = Math.max(sizeX, sizeZ) + CAP_LIP * 2;
    const halfWidth = Math.min(sizeX, sizeZ) / 2 + CAP_LIP;
    const cap = { y: height, yaw: alongX ? Math.PI / 2 : 0 };
    prop.shape(createCap(length, halfWidth), PALETTE.white, cap, 'roof');
  });
}

/** Ridge-shaped tiled cap running along Z, resting on y = 0. */
function createCap(length: number, halfWidth: number): ExtrudeGeometry {
  const profile = new Shape([
    new Vector2(-halfWidth, 0),
    new Vector2(halfWidth, 0),
    new Vector2(halfWidth, 0.06),
    new Vector2(0, CAP_PEAK),
    new Vector2(-halfWidth, 0.06),
  ]);
  const geometry = new ExtrudeGeometry(profile, { depth: length, bevelEnabled: false });
  geometry.translate(0, 0, -length / 2);
  applyRidgeUv(geometry, 'z');
  return geometry;
}
