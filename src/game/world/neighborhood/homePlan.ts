/**
 * What stands in the player's home, in the coordinates of its compound: the lane along X, the house
 * towards +Z, its door in the middle at x = 0. It has four rooms with walls between them:
 *
 *      z = 15.24  +--window--------+-------window---+
 *                 | water  hearth  |  THE PARENTS'  |
 *                 |                |      bed       |
 *                 | dishes        door      mirror  |
 *         12.46   |  KITCHEN       +----------------+
 *                 |                | bed        hats|
 *                 | table          |  THE PLAYER'S  |
 *                 |                | wardrobe  desk window
 *         9.5     +-----door--+altar+--door---------+
 *                 | cupboard              shelf     |
 *                 |        LIVING ROOM              |
 *                 | tea table          table settee |
 *         5.4     +--window------+ door +--window---+
 *      x =     -3.44             0                3.44
 *
 * One comes into the living room, with the altar straight ahead. Mother is at her tea by the window
 * on the right (-X), and guests sit down on the settee on the left. Nobody sleeps in there: the
 * player's room opens from it, and that of the parents from the kitchen.
 */
export const HOME = {
  /** The house, how far from the lane its middle is, and what is within its walls. */
  house: { width: 7.2, depth: 10, middle: 10.4 },
  room: { minX: -3.44, maxX: 3.44, minZ: 5.4, maxZ: 15.24 },
  walls: {
    /** Behind the living room: where it is, and where its doors are. */
    cross: 9.5,
    /** Between the kitchen and the two bedrooms, and between those. */
    between: 0,
    bedrooms: 12.46,
    /** The parents' is in the wall towards the kitchen. */
    doors: { kitchen: -2, bedroom: 1.5, parents: 13.3 },
  },
  /** Two rooms have their window at the back, the player's looks out at the side. */
  windows: { kitchen: -0.78, parents: 2.36, bedroom: 10.2 },
  altar: { x: 0, z: 9.17 },
  table: { x: -2.35, z: 6.25 },
  mother: { x: -2.45, z: 7.05 },
  /** Trường kỷ, against the wall on the left, with its low table in front of it. */
  settee: { x: 3.13, z: 7.08 },
  /** Father comes in along here, and sits down at the end of it that is farther from the door. */
  father: {
    x: 2.62,
    z: 7.66,
    way: [
      { x: 1.2, z: 6.42 },
      { x: 1.72, z: 7.72 },
      { x: 2.62, z: 7.66 },
    ],
  },
  /** A low cupboard against the wall on the right. */
  sideboard: { x: -3.21, z: 8.1 },
  shelf: { x: 3.27, z: 8.72 },
  /** The hammock hangs outside, in the shade of the veranda. */
  hammock: { x: 2.2, z: 4.72 },
  /** The hips of whoever sleeps lie this far from the middle of the bed. */
  bed: { x: 2.4, z: 11.95, hips: -0.24 },
  /** Friends who stay the night have a mat beside it. */
  mat: { x: 2.4, z: 11 },
  /** Where one gets up: past the foot of either. */
  beside: { x: 0.98, bed: 11.8, mat: 11.25 },
  /** Behind the door, against the wall of the kitchen, and where one stands to get something. */
  wardrobe: { x: 0.3, z: 10.32 },
  reach: { x: 1.08, z: 10.32 },
  /** Bàn học: the player's desk, beside the window. */
  desk: { x: 2.76, z: 9.82 },
  /** The parents' bed, where he lies at the wall and she in front, and what else is hers. */
  parents: {
    bed: { x: 2.42, z: 14.58, hips: -0.24, apart: 0.29 },
    vanity: { x: 2.5, z: 12.74 },
    /** On the wall between their room and the player's. */
    photo: { x: 1.1, y: 1.38, z: 12.54 },
  },
  /** The kitchen: the stove under the rear wall with the water beside it, and what one eats from. */
  hearth: { x: -2.5, z: 14.9 },
  waterJar: { x: -0.62, z: 14.72 },
  dishes: { x: -3.2, z: 12.75 },
  meal: { x: -1.12, z: 11.1 },
  lamps: [
    { x: -1.2, z: 7.3 },
    { x: 1.75, z: 11 },
    { x: 1.6, z: 13.7 },
    { x: -1.75, z: 12.6 },
  ],
  /**
   * What the home can be furnished with: where each thing goes, how high, and where one stands to
   * set about it. A picture hangs over the low cupboard, where the gable is high, and one steps
   * back to look at it; a lantern hangs between the door and the settee. Nobody stands at one of them
   * who wants a word with mother, by her table, or has only just come in.
   */
  furnish: {
    wall: { x: -3.43, y: 2.08, z: 8.1, stand: { x: -1.4, z: 8.15 } },
    sideboard: { stand: { x: -2.35, z: 8.3 } },
    bed: { stand: { x: 2.6, z: 11.15 } },
    floor: { x: 0.1, y: 0, z: 7.5, stand: { x: 0, z: 8.2 } },
    ceiling: { x: 1.2, y: 2.95, z: 7.1, stand: { x: 1.2, z: 7.1 } },
  },
  /**
   * The vegetable beds, on the grass to the right of the way in: two rows of three, with room to
   * walk between them, and for what lies there to be found.
   */
  beds: { x: [-3.1, -2.25, -1.4], z: [2, 3.4] },
  /** The basket of the puppies, and their bowl, before the house to the left of its door. */
  puppy: { nest: { x: 2.72, z: 3.42 }, bowl: { x: 1.9, z: 3.5 } },
  /** The jar from which they are watered, between the palms by the hedge. */
  jar: { x: -2.35, z: 1.02 },
  /** Hats hang on the wall by the bed: so high, and one beside the other along Z. */
  hats: { x: 3.42, y: 1.72, z: [12.17, 11.78, 11.39, 11] },
} as const;
