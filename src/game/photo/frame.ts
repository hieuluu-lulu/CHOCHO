import type { CameraPose } from '../../../shared/photo';
import { PHOTO_CONFIG } from '../../data/photo';
import type { Point3 } from '../physics/CollisionWorld';

const { width, height } = PHOTO_CONFIG.picture;
/** How much wider than high a picture is. */
export const PICTURE_ASPECT = width / height;
/** Closer to the lens than this there is only a blur. */
const NEAREST = 0.5;

/** Whether a spot is on the picture; with a `margin` above 1 also if it is a little beside it. */
export function isFramed(pose: CameraPose, { x, y, z }: Point3, margin = 1): boolean {
  const [dx, dy, dz] = [x - pose.x, y - pose.y - PHOTO_CONFIG.lens, z - pose.z];
  const [sin, cos] = [Math.sin(pose.yaw), Math.cos(pose.yaw)];
  const aside = dx * cos - dz * sin;
  const ahead = -dx * sin - dz * cos;
  const depth = ahead * Math.cos(pose.pitch) + dy * Math.sin(pose.pitch);
  if (depth < NEAREST || depth > PHOTO_CONFIG.seen) return false;
  const up = dy * Math.cos(pose.pitch) - ahead * Math.sin(pose.pitch);
  const half = Math.tan(pose.view / 2) * depth * margin;
  return Math.abs(up) <= half && Math.abs(aside) <= half * PICTURE_ASPECT;
}

/**
 * How wide the window has to see, from top to bottom in radians, for the picture to lie within it
 * with some room around. `aspect` is that of the window.
 */
export function viewAround(view: number, aspect: number): number {
  const share = shareOfWindow(aspect);
  return 2 * Math.atan(Math.tan(view / 2) / share);
}

/** Of the height of the window the picture takes at most so much, and of its width. */
const MOST = { height: 0.8, width: 0.94 } as const;

/** How much of the height of the window the frame of the picture takes. */
export function shareOfWindow(aspect: number): number {
  return Math.min(MOST.height, (MOST.width * aspect) / PICTURE_ASPECT);
}
