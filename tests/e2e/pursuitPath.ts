/**
 * The way a player takes to play the round with Mực, as spots to head for one after the other.
 * It has no browser in it: the unit tests walk it in the scene with the same eight directions a
 * keyboard has, so that the end-to-end test does not have to find out whether it works.
 */
export interface Spot {
  readonly x: number;
  readonly z: number;
}

/** From the spawn into the village yard, where Mực hangs around: up the main lane, then west. */
export const WAY_TO_MUC: readonly Spot[] = [
  { x: 0, z: -3 },
  { x: 0, z: -30.6 },
  { x: -3.6, z: -30.4 },
];

/**
 * Round the hamlet behind Mực: through the passage, along the back lane, down the east lane, back
 * along the pond and into the yard. Corners are taken wide, clear of the houses.
 */
export const ROUND_WITH_MUC: readonly Spot[] = [
  { x: -11.3, z: -34.2 },
  { x: -11.3, z: -43.6 },
  { x: -5.6, z: -44.2 },
  { x: 5.6, z: -44.2 },
  { x: 20.2, z: -44.2 },
  { x: 20.2, z: -32.3 },
  { x: 8.4, z: -32.3 },
  { x: 0.4, z: -32.1 },
  { x: -4.4, z: -30.4 },
  // The finish: the last paw print is collected a little before it.
  { x: -4.5, z: -27.3 },
];

/**
 * The run over both shortcuts, from the post at the crossroads and back to it: across the yard, by
 * the passage to the back lane, down beside the big house, out through its gate and home.
 */
export const SHORTCUT_RUN: readonly Spot[] = [
  { x: -4.6, z: -24.6 },
  { x: -11.3, z: -31.6 },
  { x: -11.3, z: -42.4 },
  { x: -4, z: -44.2 },
  { x: 3.6, z: -43.6 },
  // In between the house and the wall.
  { x: 4.4, z: -41 },
  { x: 4.4, z: -36.4 },
  { x: 7, z: -34.6 },
  { x: 3.6, z: -32.3 },
  { x: 0, z: -29 },
  { x: 0, z: -20.6 },
];

/** Being this close to a spot on the way is having been there. */
export const WAY_REACH = 1.1;

/**
 * Which of the eight directions leads from here to there, as seen by the camera: each part is -1,
 * 0 or 1. The camera looks north unless `cameraYaw` turns it, as it does behind a bicycle.
 */
export function directionTo(from: Spot, to: Spot, cameraYaw = 0): Spot {
  const heading = Math.atan2(to.z - from.z, to.x - from.x) + cameraYaw;
  const octant = Math.round(heading / (Math.PI / 4));
  const angle = octant * (Math.PI / 4);
  return { x: Math.round(Math.cos(angle)), z: Math.round(Math.sin(angle)) };
}
