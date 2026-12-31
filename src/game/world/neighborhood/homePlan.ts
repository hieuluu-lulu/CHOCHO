/**
 * What stands in the player's home, in the coordinates of its compound: the lane along X, the house
 * towards +Z, its door in the middle at x = 0. It has four rooms with walls between them:
 *
 *      z = 15.24  +--------+-door--+-------window---+
 *                 | hearth         |  THE PARENTS'  |
 *                 | water          |      bed       |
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
  /** The parents have their window at the back, the player's looks out at the side. */
  windows: { parents: 2.36, bedroom: 10.2 },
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
  /** Where one gets up: past its foot. */
  beside: { x: 0.98, z: 11.8 },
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
  /**
   * The kitchen: the stove under the rear wall, the water between it and what one eats from, and
   * beside it the way out to the yard.
   */
  hearth: { x: -2.5, z: 14.9 },
  waterJar: { x: -2.98, z: 13.86 },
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
  /**
   * The yard behind the house, ten meters deep. The back door is where the window of the kitchen
   * was, and there is a gate in the hedge at the far end:
   *
   *      z = 25.4   +------------gate---------------+
   *                 | coop                   pond   |
   *                 | ladder               ~~~~~~~  |
   *                 |                        hut    |
   *                 |g grain       mud      +-------+
   *                 |o                      |  sty  |
   *         16.8    |u bran                 +-------+
   *         15.4    +--------+back door+--pole------+
   *      x =     -3.7      -0.78                   3.7
   *
   * Gourds climb the fence on the right. A lamp hangs beside the door, and the ground there is paved
   * as far as `paved`.
   */
  back: {
    bounds: { minX: -3.7, maxX: 3.7, minZ: 15.4, maxZ: 25.4 },
    door: { x: -0.78, z: 16.05 },
    gate: { x: -0.6, z: 24.8 },
    /** The middle of the fence at the far end, in which the gate is. */
    fence: 25.72,
    paved: 16.7,
    sty: {
      floor: { minX: 1.45, maxX: 3.55, minZ: 17, maxZ: 19.7 },
      gap: { x: 1.1, z: 19.2 },
      trough: { x: 1.62, z: 17.7 },
      stand: { x: 0.92, z: 17.7 },
      beds: [
        { x: 2.9, z: 17.7 },
        { x: 2.9, z: 18.95 },
      ],
    },
    mud: { x: 0.1, z: 20.2, radius: 0.75 },
    coop: {
      hatch: { x: -2.7, z: 22.5 },
      nest: { x: -2.75, y: 0.6, z: 24.1 },
      stand: { x: -1.75, z: 23.9 },
    },
    pan: { x: -2.3, z: 20 },
    strew: { x: -1.3, z: 19 },
    pond: {
      x: 1.98,
      z: 23.4,
      halfX: 1.4,
      halfZ: 1.25,
      /** Its water stands this high over the ground, behind a bank. */
      level: 0.1,
      bank: { x: 0.46, z: 22.85 },
      /** On the side of the house: behind whoever stood across from the coop it would hide them. */
      stand: { x: 0.15, z: 21.95 },
    },
    hut: {
      hatch: { x: 2.3, z: 20.75 },
      nest: { x: 3, y: 0.12, z: 20.75 },
      stand: { x: 1.75, z: 21.15 },
    },
    bran: { x: -2.7, z: 16.6 },
    jar: { x: -3.26, z: 16.05 },
    pole: { x: 0.75, z: 16.1 },
    lamp: { x: 0.12, z: 15.4 },
    /** What climbs the fence, from one end to the other. */
    trellis: { x: -3.86, from: 17.4, to: 20.4 },
    bowl: { x: -3.12, z: 20.85 },
    banana: { x: 3.42, z: 25.1 },
    /** The sty, the coop, the hut of the ducks and the jar with the bran, by their outlines. */
    solid: [
      { minX: 1.35, maxX: 3.65, minZ: 16.9, maxZ: 19.8 },
      { minX: -3.55, maxX: -2.2, minZ: 23.4, maxZ: 24.9 },
      { minX: 2.5, maxX: 3.6, minZ: 20.2, maxZ: 21.3 },
      { minX: -3.7, maxX: -2.83, minZ: 15.62, maxZ: 16.48 },
    ],
  },
  /** The jar from which they are watered, between the palms by the hedge. */
  jar: { x: -2.35, z: 1.02 },
  /** The pegs on the wall by the bed: so high, and one beside the other along Z. */
  hats: { x: 3.42, y: 1.72, z: [12.17, 11.78, 11.39, 11] },
} as const;
