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
  /** A low cupboard against the wall across from the bed, between mother and the wardrobe. */
  sideboard: { x: -3.11, z: 7.9 },
  /**
   * What the room can be furnished with: where each thing goes, how high, and where one stands to
   * set about it. A picture hangs over the low cupboard, where the gable is high, and one steps
   * back to look at it; a lantern hangs from the ridge, between the door and the bed. Nobody
   * stands at one of them who wants a word with mother, by her table or at her hammock, or has
   * only just come in.
   */
  furnish: {
    wall: { x: -3.33, y: 2.08, z: 7.9, stand: { x: -1.35, z: 7.95 } },
    sideboard: { stand: { x: -2.25, z: 8.1 } },
    bed: { stand: { x: 2.45, z: 8.45 } },
    floor: { x: 0.1, y: 0, z: 7.3, stand: { x: 0, z: 7.95 } },
    ceiling: { x: 1.7, y: 2.95, z: 7.6, stand: { x: 1.7, z: 7.6 } },
  },
  /**
   * The vegetable beds, on the grass to the right of the way in: two rows of three, with room to
   * walk between them, and for what lies there to be found.
   */
  beds: { x: [-3.1, -2.25, -1.4], z: [2, 3.4] },
  /** The basket of the puppies, and their bowl, before the house to the right of its door. */
  puppy: { nest: { x: 2.72, z: 3.42 }, bowl: { x: 1.9, z: 3.5 } },
  /** The jar from which they are watered, between the palms by the hedge. */
  jar: { x: -2.35, z: 1.02 },
  /** Hats hang on the wall towards the village gate: so high, and one beside the other along Z. */
  hats: { x: 3.32, y: 1.72, z: [8.05, 7.2, 6.4, 5.95] },
} as const;
