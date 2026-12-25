/**
 * What stands in the player's home, in the coordinates of its compound: the lane along X, the house
 * towards +Z, its door in the middle at x = 0. One comes in, and has the bed on the right hand at the
 * back; the wardrobe and the shelf are to the left of the altar; mother is at her tea by the window,
 * and sleeps in her hammock across from it.
 */
export const HOME = {
  /** The house, and the room in it from wall to wall. */
  house: { width: 7, depth: 4.6, middle: 7.7 },
  room: { minX: -3.34, maxX: 3.34, minZ: 5.4, maxZ: 9.84 },
  /** The hips of whoever sleeps lie this far from the middle of the bed. */
  bed: { x: 2.3, z: 9.3, hips: -0.24 },
  /** Friends who stay the night have a mat beside it. */
  mat: { x: 2.3, z: 7.72 },
  /** Where one gets up: past the foot of either. */
  beside: { x: 0.85, bed: 8.6, mat: 7.6 },
  altar: { x: 0, z: 9.55 },
  wardrobe: { x: -2.82, z: 9.57 },
  shelf: { x: -1.5, z: 9.66 },
  /** One stands here to get something from the wardrobe. */
  reach: { x: -2.6, z: 8.75 },
  table: { x: -2.35, z: 6.25 },
  mother: { x: -2.45, z: 7.05 },
  /** Her hammock, from the door to the wall under the other window. */
  hammock: { x: 2.1, z: 6.12 },
  lamp: { x: -1.2, z: 7.3 },
  /** Hats hang on the wall towards the village gate: so high, and one beside the other along Z. */
  hats: { x: 3.32, y: 1.72, z: [8.05, 7.2, 6.4, 5.95] },
} as const;
