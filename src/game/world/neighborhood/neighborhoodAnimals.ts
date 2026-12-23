import type { AnimalPlacement } from '../../../data/animals';
import { FARMS, KILN_YARD, PASTURE } from '../countryside/layout';
import { SCHOOL_PAVING } from '../countryside/civicLayout';
import { area, EDGE } from './layout';
import { POND } from './buildPondBlock';
import { VILLAGE_YARD } from './buildVillageYard';

/**
 * Who goes about the village besides people and dogs. Buffaloes graze by the canal, hens scratch
 * in the yards, ducks file across the way of xóm Đồng and swim on the pond and the lake, and
 * egrets stand in the paddies until somebody comes too close.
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

  // The hamlet: the village yard, and the gardens beside the communal house at the market.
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
      [POND.x - 1.6, POND.z - 2.4],
      [POND.x + 2.8, POND.z - 2.3],
      [POND.x + 3.6, POND.z],
      [POND.x + 2.8, POND.z + 2.3],
      [POND.x - 1.4, POND.z + 2.4],
      [POND.x - 0.6, POND.z],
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
  // And over the football field by the river to the water's edge.
  {
    kind: 'duck',
    route: [
      [-72.4, -31],
      [-71.6, -20],
      [-72.2, -11],
      [-66.6, -10.6],
      [-66.2, -20],
      [-67, -31.4],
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
  {
    kind: 'egret',
    spots: [
      [-50, -80],
      [-24, -78],
      [-44, -112],
    ],
  },
  {
    kind: 'egret',
    spots: [
      [-51.4, -84],
      [-30, -104],
      [-46, -132],
    ],
  },
  {
    kind: 'egret',
    spots: [
      [-24.6, -124],
      [14, -126],
      [-14, -70],
    ],
  },
  {
    kind: 'egret',
    spots: [
      [20.6, -98],
      [44, -86],
      [12, -60],
    ],
  },
  {
    kind: 'egret',
    spots: [
      [22, -94],
      [48, -70],
      [30, -130],
    ],
  },
  {
    kind: 'egret',
    spots: [
      [44, -112],
      [16, -112],
      [44, -152],
    ],
  },
  {
    kind: 'egret',
    spots: [
      [93, -26],
      [104, -40],
      [92, -10],
    ],
  },
  {
    kind: 'egret',
    spots: [
      [31, -34],
      [34, -58],
      [27, -42],
    ],
  },
  {
    kind: 'egret',
    spots: [
      [-30, EDGE.north + 2],
      [-38, -22],
      [-27, -14],
    ],
  },
  {
    kind: 'egret',
    spots: [
      [126, -86],
      [134, -100],
      [122, -140],
    ],
  },
  {
    kind: 'egret',
    spots: [
      [174, -40],
      [226, -42],
      [184, -24],
    ],
  },
  {
    kind: 'egret',
    spots: [
      [244, -40],
      [244, -80],
      [236, -100],
    ],
  },
  {
    kind: 'egret',
    spots: [
      [186, -8],
      [212, -6],
      [168, -10],
    ],
  },
];
