import type { AnimalPlacement } from '../../../data/animals';
import { FARMS, KILN_YARD, PASTURE } from '../countryside/layout';
import { HAMLET_SITES } from '../countryside/hamletLayout';
import { SCHOOL_PAVING } from '../countryside/civicLayout';
import { acrossPond, GROVE_POND, ROOST_ISLET, ROOST_TREES } from '../countryside/groveLayout';
import { perchesOf } from '../kit/roostTree';
import { area, EDGE } from './layout';
import { POND } from './buildPondBlock';
import { VILLAGE_YARD } from './buildVillageYard';

type Flock = readonly [count: number, ...spots: (readonly [x: number, z: number])[]];

/** Egrets in the paddies one can walk among: how many, and the places they go between. */
const FLOCKS: readonly Flock[] = [
  [5, [-50, -80], [-24, -78], [-44, -112]],
  [3, [-51.4, -84], [-30, -104], [-46, -132]],
  [4, [-24.6, -124], [14, -126], [-14, -70]],
  [5, [20.6, -98], [44, -86], [12, -60]],
  [4, [22, -94], [48, -70], [30, -130]],
  [3, [44, -112], [16, -112], [44, -152]],
  [4, [93, -26], [104, -40], [92, -10]],
  [5, [19.6, -60], [48, -58], [20, -88]],
  [4, [-30, EDGE.north + 2], [-38, -22], [-27, -14]],
  [3, [126, -86], [134, -100], [122, -140]],
  [4, [174, -40], [226, -42], [184, -24]],
  [3, [244, -40], [244, -80], [236, -100]],
  [4, [186, -8], [212, -6], [168, -10]],
];

/** And in those beyond the ditch along the dike road. */
const SOUTHERN_FLOCKS: readonly Flock[] = [
  [6, [9, 30], [-4, 31], [12, 26]],
  [4, [-44, 38], [-53, 37.6], [-31, 38]],
  [5, [92, 28], [116, 20], [104, 28]],
  [4, [136, 18], [148, 30], [156, 26]],
  [3, [194, 18], [214, 23], [200, 30]],
];

/** Spots all round the edge of the islet, and along the shore of the pond where nobody walks. */
const ROOST_SHORE: readonly (readonly [x: number, z: number])[] = [
  ...Array.from({ length: 9 }, (_, index) => {
    const angle = (index / 9) * Math.PI * 2 + 0.3;
    const { x, z, halfX, halfZ } = ROOST_ISLET;
    return [x + Math.cos(angle) * halfX * 0.97, z + Math.sin(angle) * halfZ * 0.97] as const;
  }),
  ...[0.4, 1.2, 2.2, 2.9, 3.6, 5.8].map((angle) => {
    const { minX, maxX, minZ, maxZ } = GROVE_POND;
    const [halfX, halfZ] = [(maxX - minX) / 2 - 0.5, (maxZ - minZ) / 2 - 0.5];
    return [
      (minX + maxX) / 2 + Math.cos(angle) * halfX,
      (minZ + maxZ) / 2 + Math.sin(angle) * halfZ,
    ] as const;
  }),
].filter(([x, z]) => acrossPond(x, z) < 1);

/**
 * Who goes about the village besides people and dogs. Buffaloes graze by the canal, cattle at the
 * foot of the dyke and beyond the canal, cats sleep on verandas and beside the fish, hens scratch
 * in the yards, ducks file across the way of xóm Đồng and swim on the pond and the lake, and
 * flocks of egrets wade in the paddies, move on together, and cross the sky in a V. Where the dyke
 * ends they have their trees.
 */
export const NEIGHBORHOOD_ANIMALS: readonly AnimalPlacement[] = [
  {
    kind: 'buffalo',
    range: area(PASTURE.minX + 1.5, PASTURE.minZ + 1.5, PASTURE.maxX - 2, PASTURE.maxZ - 1.5),
    members: [
      { x: 77, z: -115.4, scale: 1 },
      { x: 84.6, z: -119.2, scale: 1.06 },
      { x: 80.6, z: -107.4, scale: 0.98 },
      { x: 79.2, z: -118.6, scale: 0.62 },
    ],
  },

  // Cattle: on the grass between the dyke, the river and the football field, and in the east.
  {
    kind: 'cow',
    range: area(-75, -61, -61, -45),
    members: [
      { x: -71, z: -49, scale: 1 },
      { x: -65, z: -57, scale: 0.95 },
      { x: -68, z: -53, scale: 0.6 },
    ],
  },
  {
    kind: 'cow',
    range: area(119.5, -167, 130, -146),
    members: [
      { x: 122, z: -150, scale: 1.02 },
      { x: 127, z: -160, scale: 0.94 },
    ],
  },

  // Cats: at the player's home and at Tí's, by the fish at the market, in the village yard, before
  // the communal house, and one with her kitten in xóm Đồng.
  { kind: 'cat', home: [-7, -9.2], range: area(-7.6, -9.5, -3.2, -2.6), coat: 1 },
  { kind: 'cat', home: [-20.8, -22.6], range: area(-21.4, -24.4, -16, -18.4), coat: 0 },
  { kind: 'cat', home: [67.4, -11.6], range: area(64.4, -15.6, 70.8, -9), coat: 3 },
  { kind: 'cat', home: [-13.2, -30.8], range: area(-13.6, -34, -4, -25), coat: 2 },
  { kind: 'cat', home: [-25, 21.6], range: area(-33, 14.6, -15, 22), coat: 0 },
  { kind: 'cat', home: [91, -83.2], range: area(90.6, -88, 97, -77.6), coat: 2 },
  { kind: 'cat', home: [91, -82], range: area(90.6, -88, 97, -77.6), coat: 1, scale: 0.6 },

  // The hamlet: the village yard, and the garden beside the market's orchard.
  {
    kind: 'chicken',
    range: area(VILLAGE_YARD.minX + 0.6, -33.6, -3.4, VILLAGE_YARD.maxZ - 1),
    count: 6,
    rooster: true,
  },
  { kind: 'chicken', range: area(43.2, -38.6, 49.2, -21), count: 4 },
  { kind: 'chicken', range: area(43.4, -18, 49, -8), count: 3 },
  // The yards of xóm Đồng, open to the way, and the kiln.
  { kind: 'chicken', range: area(88.6, -76, 97.4, -65.4), count: 5, rooster: true },
  { kind: 'chicken', range: area(88.6, -88, 97.4, -77), count: 5 },
  { kind: 'chicken', range: area(103.4, FARMS.minZ + 2, 111, -66), count: 5 },
  {
    kind: 'chicken',
    range: area(KILN_YARD.minX + 2, -161, KILN_YARD.maxX - 2, KILN_YARD.maxZ - 0.6),
    count: 5,
    rooster: true,
  },
  // Up and down the lanes of the three hamlets in the south.
  ...HAMLET_SITES.map(({ lane: { x } }): AnimalPlacement => ({
    kind: 'chicken',
    range: area(x - 1.2, 14, x + 1.2, 32),
    count: 4,
    rooster: true,
  })),
  // Two that got into the school again.
  {
    kind: 'chicken',
    range: area(SCHOOL_PAVING.minX, -15, SCHOOL_PAVING.maxX, 0.4),
    count: 2,
  },

  // On the village pond, round and round.
  {
    kind: 'duck',
    route: [
      [POND.x - 2.4, POND.z - 2.9],
      [POND.x + 3.6, POND.z - 2.8],
      [POND.x + 5.2, POND.z],
      [POND.x + 3.8, POND.z + 2.8],
      [POND.x - 2, POND.z + 2.9],
      [POND.x - 1.6, POND.z],
    ],
    count: 5,
    water: 0.1,
    afloat: true,
  },
  // Out of the yard of xóm Đồng, across the way, through the paddies and home again.
  {
    kind: 'duck',
    route: [
      [106.4, -78.6],
      [103, -78.8],
      [99.8, -78.4],
      [99.6, -62.4],
      [98.2, -58.4],
      [94, -56.4],
      [88, -57.6],
      [86, -52.4],
      [91, -48.6],
      [97.8, -50.6],
      [102.6, -52.6],
      [105.6, -58],
      [105.2, -68.4],
    ],
    count: 9,
  },
  // On the lake, between the lotus and the walk.
  {
    kind: 'duck',
    route: [
      [203.4, -21],
      [209, -23],
      [214, -30],
      [212, -38],
      [205.6, -40],
      [203.4, -33],
    ],
    count: 6,
    water: 0.02,
    afloat: true,
  },
  // And between the football field and the river, clear of whoever plays there.
  {
    kind: 'duck',
    route: [
      [-72.4, -31],
      [-71.6, -20],
      [-72.2, -11],
      [-69.4, -10.6],
      [-69, -20],
      [-69.4, -31.4],
    ],
    count: 6,
  },

  // Two egrets on the backs of buffaloes, and others wherever there is something to catch.
  {
    kind: 'egret',
    riding: 1,
    spots: [
      [74, -96],
      [52, -118],
      [110, -132],
    ],
  },
  {
    kind: 'egret',
    riding: 2,
    spots: [
      [68, -90],
      [84, -140],
      [40, -100],
    ],
  },
  ...FLOCKS.map(([count, ...spots]) => ({ kind: 'egret' as const, count, spots })),
  // South of the dike road: always in sight from the gate.
  ...SOUTHERN_FLOCKS.map(([count, ...spots]) => ({
    kind: 'egret' as const,
    count,
    spots,
  })),
  // At home in the trees on the islet in the north, and on the way there and back.
  {
    kind: 'roost',
    count: 52,
    perches: ROOST_TREES.flatMap((tree) => perchesOf(tree, ROOST_ISLET.height)),
    shore: ROOST_SHORE,
  },
  {
    kind: 'skein',
    count: 8,
    height: 15,
    route: [
      [-13, -238],
      [14, -226],
      [22, -204],
      [6, -178],
      [-26, -166],
      [-52, -184],
      [-50, -222],
    ],
  },
  // High over the hamlet, the river and the fields; and over the eastern land.
  {
    kind: 'skein',
    count: 9,
    height: 17,
    route: [
      [-30, 26],
      [34, 22],
      [66, -30],
      [30, -84],
      [-26, -92],
      [-74, -58],
      [-92, -8],
    ],
  },
  {
    kind: 'skein',
    count: 7,
    height: 21,
    route: [
      [104, 24],
      [190, 18],
      [240, -34],
      [206, -78],
      [132, -90],
      [84, -128],
      [70, -60],
    ],
  },
  // Terns, white as the egrets, up and down the shore.
  {
    kind: 'skein',
    count: 6,
    height: 12,
    route: [
      [284, -84],
      [304, -40],
      [296, 4],
      [306, 40],
      [330, 20],
      [326, -36],
      [312, -80],
    ],
  },
];
