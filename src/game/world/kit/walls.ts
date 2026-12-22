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
const CAP_EDGE = 0.06;
const COPING_HEIGHT = 0.07;
const COPING_LIP = 0.04;

/** Where something that runs along X or Z stands, like a wall or a fence. */
export interface WallFootprint {
  readonly x: number;
  readonly z: number;
  /** Extent along X and along Z; the longer one is the direction the wall runs in. */
  readonly sizeX: number;
  readonly sizeZ: number;
}

interface WallOptions extends WallFootprint {
  readonly height: number;
  /** Tint of the plastered body. */
  readonly color?: string;
}

/** Plastered garden wall on a brick base with a tiled cap; limewashed unless given a colour. */
export function addWall(
  world: WorldBuilder,
  { x, z, sizeX, sizeZ, height, color = PALETTE.limewash }: WallOptions,
): void {
  world.place({ x, z }, (prop) => {
    prop.solidBox(sizeX, height, sizeZ);
    prop.solidBox(sizeX + CAP_LIP * 2, CAP_COLLIDER_HEIGHT, sizeZ + CAP_LIP * 2, { y: height });

    const bodyHeight = height - BASE_HEIGHT - TRIM_HEIGHT;
    prop.box(PALETTE.white, sizeX, BASE_HEIGHT, sizeZ, {}, 'brick');
    prop.box(color, sizeX, bodyHeight, sizeZ, { y: BASE_HEIGHT }, 'plaster');
    const trim = { y: height - TRIM_HEIGHT };
    prop.box(PALETTE.sunlitCream, sizeX + 0.04, TRIM_HEIGHT, sizeZ + 0.04, trim, 'plaster');

    const alongX = sizeX >= sizeZ;
    const length = Math.max(sizeX, sizeZ) + CAP_LIP * 2;
    const halfWidth = Math.min(sizeX, sizeZ) / 2 + CAP_LIP;
    const cap = { y: height, yaw: alongX ? Math.PI / 2 : 0 };
    prop.shape(createRidgeCap(length, halfWidth), PALETTE.white, cap, 'roof');
  });
}

/**
 * Brick wall to sit on, with a flat stone coping. Low enough to jump onto: its top is a place to
 * stand, out of a dog's reach.
 */
export function addLowWall(
  world: WorldBuilder,
  { x, z, sizeX, sizeZ, height = 0.55 }: WallFootprint & { readonly height?: number },
): void {
  world.place({ x, z }, (prop) => {
    prop.solidBox(sizeX, height, sizeZ);
    prop.box(PALETTE.white, sizeX, height - COPING_HEIGHT, sizeZ, {}, 'brick');
    const coping = { y: height - COPING_HEIGHT };
    const [copingX, copingZ] = [sizeX + COPING_LIP * 2, sizeZ + COPING_LIP * 2];
    prop.box(PALETTE.stone, copingX, COPING_HEIGHT, copingZ, coping, 'plaster');
  });
}

/** Ridge-shaped tiled cap running along Z, resting on y = 0 and rising to `peak`. */
export function createRidgeCap(
  length: number,
  halfWidth: number,
  peak = CAP_PEAK,
): ExtrudeGeometry {
  const profile = new Shape([
    new Vector2(-halfWidth, 0),
    new Vector2(halfWidth, 0),
    new Vector2(halfWidth, CAP_EDGE),
    new Vector2(0, peak),
    new Vector2(-halfWidth, CAP_EDGE),
  ]);
  const geometry = new ExtrudeGeometry(profile, { depth: length, bevelEnabled: false });
  geometry.translate(0, 0, -length / 2);
  applyRidgeUv(geometry, 'z');
  return geometry;
}
