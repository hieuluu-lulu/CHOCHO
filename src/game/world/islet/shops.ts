import { CROSS_LANES, FEAST_GATE, SHOP_DEPTH, STREET } from '../countryside/isletLayout';
import type { ShophouseOptions } from '../kit/shophouse';
import type { ShopGoods } from '../kit/shopGoods';
import { FACING } from '../neighborhood/layout';

const LANE = CROSS_LANES.width / 2;
const GATE = FEAST_GATE.width / 2;
const { minX: WEST, maxX: EAST, minZ: NORTH, maxZ: SOUTH } = STREET;

type Sign = readonly [name: string, goods: ShopGoods];
type Side = 'north' | 'south' | 'square';
interface Row {
  readonly side: Side;
  readonly from: number;
  readonly to: number;
  readonly signs: readonly Sign[];
}

/** The rows of shops, between the lanes, and what is painted over each. From east to west. */
const ROWS: readonly Row[] = [
  {
    side: 'north',
    from: EAST - 1,
    to: CROSS_LANES.east + LANE,
    signs: [
      ['BÁNH MÌ', 'bread'],
      ['TẠP HÓA', 'groceries'],
    ],
  },
  {
    side: 'north',
    from: CROSS_LANES.east - LANE,
    to: FEAST_GATE.x + GATE,
    signs: [
      ['HOA TƯƠI', 'flowers'],
      ['PHỞ', 'noodles'],
      ['VẢI LỤA', 'cloth'],
    ],
  },
  {
    side: 'north',
    from: FEAST_GATE.x - GATE,
    to: CROSS_LANES.west + LANE,
    signs: [
      ['CHÈ', 'coffee'],
      ['GỐM SỨ', 'pottery'],
      ['HIỆU THUỐC', 'medicine'],
    ],
  },
  {
    side: 'north',
    from: CROSS_LANES.west - LANE,
    to: WEST + 1.2,
    signs: [
      ['NÓN LÁ', 'hats'],
      ['CÀ PHÊ', 'coffee'],
      ['GẠO NGON', 'groceries'],
      ['MAY ĐO', 'cloth'],
    ],
  },
  {
    // Round the corner, looking out over the square and the river: from south to north.
    side: 'square',
    from: NORTH - SHOP_DEPTH - 0.6,
    to: NORTH - SHOP_DEPTH - 13.8,
    signs: [
      ['TIỆM VÀNG', 'pottery'],
      ['KEM', 'coffee'],
      ['LỒNG ĐÈN', 'cloth'],
    ],
  },
  {
    side: 'south',
    from: EAST - 1,
    to: CROSS_LANES.east + LANE,
    signs: [
      ['CÀ PHÊ', 'coffee'],
      ['HỦ TIẾU', 'noodles'],
    ],
  },
  {
    side: 'south',
    from: CROSS_LANES.east - LANE,
    to: CROSS_LANES.west + LANE,
    signs: [
      ['TẠP HÓA', 'groceries'],
      ['BÁNH BÒ', 'bread'],
      ['THUỐC NAM', 'medicine'],
      ['BÚN CÁ', 'noodles'],
      ['HOA KIỂNG', 'flowers'],
      ['GỐM XƯA', 'pottery'],
      ['TƠ TẰM', 'cloth'],
    ],
  },
  {
    side: 'south',
    from: CROSS_LANES.west - LANE,
    to: WEST + 1.2,
    signs: [
      ['BÚN BÒ', 'noodles'],
      ['NÓN CỐI', 'hats'],
      ['TRÀ ĐÁ', 'coffee'],
      ['BÁNH TÉT', 'bread'],
    ],
  },
];

/** In such an order that no house looks like the next one in its row. */
const WALLS = [
  '#F1CE77',
  '#B7D3DE',
  '#F0D9A8',
  '#E5A98C',
  '#BFD8C2',
  '#F7E7C4',
  '#F2B8A0',
  '#A9CDBB',
];
const TRIMS = ['#F7F1E3', '#F7F1E3', '#C96A3B', '#F7F1E3', '#4D9A91', '#F7F1E3'];
const AWNINGS = ['#D8432F', '#2F9E8F', '#E89A2E', '#3F7FB5', '#C9486E', '#5B8C3E'];
const BOARDS = ['#A3302A', '#1F5F5A', '#7A2F4E', '#234E78', '#8A4B1E', '#2F5C34'];
const FLOORS = [2, 3, 2, 2, 1, 3, 2, 2, 3, 1, 2] as const;

export interface Shop extends ShophouseOptions {
  readonly x: number;
  readonly z: number;
  readonly side: Side;
}

const FACES = { north: FACING.south, south: FACING.north, square: FACING.east } as const;

/** Every shop on the street, with a house of its own. */
export const SHOPS: readonly Shop[] = ROWS.flatMap(({ side, from, to, signs }, order) => {
  const width = (from - to) / signs.length;
  return signs.map(([name, goods], index): Shop => {
    const number = order * 3 + index;
    const pick = <T>(list: readonly T[], step: number): T =>
      list[(number * step) % list.length] as T;
    const along = from - (index + 0.5) * width;
    // The first and the last of a row stand at a corner. Seen from the front, a row in the south
    // begins on the other hand than one in the north.
    const first = side === 'north' ? -1 : 1;
    const open = [
      ...(index === 0 ? [first] : []),
      ...(index === signs.length - 1 ? [-first] : []),
    ] as (-1 | 1)[];
    return {
      x: side === 'square' ? EAST - 1 - SHOP_DEPTH / 2 : along,
      z:
        side === 'square'
          ? along
          : side === 'north'
            ? NORTH - SHOP_DEPTH / 2
            : SOUTH + SHOP_DEPTH / 2,
      yaw: FACES[side],
      side,
      width: width - 0.04,
      depth: SHOP_DEPTH,
      floors: pick(FLOORS, 1),
      wall: pick(WALLS, 1),
      trim: pick(TRIMS, 1),
      awning: pick(AWNINGS, 5),
      board: pick(BOARDS, 1),
      name,
      goods,
      roof: number % 3 === 1 ? 'flat' : 'gable',
      open,
    };
  });
});

/** Low tables on the pavement in front of whoever sells something to sit down to. */
export const PAVEMENT_TABLES = SHOPS.filter(
  ({ goods, side }) => side !== 'square' && (goods === 'noodles' || goods === 'coffee'),
).flatMap(({ x, side, width }, shop) =>
  [-1, 1].map((aside, index) => ({
    x: x + aside * width * 0.25,
    z: side === 'north' ? NORTH + 1.5 : SOUTH - 1.5,
    color: (shop + index) % 2 ? '#D8432F' : '#4C82C4',
    side,
  })),
);
