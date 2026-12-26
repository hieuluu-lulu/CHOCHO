import type { FolkGroup, FolkPlacement } from '../../../data/folk';
import type { Customer, DeliveryPlaces } from '../../pastimes/Delivery';
import type { TeaPlaces } from '../../pastimes/TeaPicking';
import type { Spot } from '../../navigation/Spot';
import { onLand } from '../countryside/onLand';
import { addMarketStall, MARKET_STALL_FRONT as FRONT, type StallGoods } from '../kit/marketStall';
import { addStreetVendor } from '../kit/streetLife';
import type { WorldBuilder } from '../WorldBuilder';
import { sellerAt } from './crowds';
import { GIFT_SPOTS } from './giftStalls';
import { FACING } from './layout';

/** From the middle of a vendor's mat to where one stands before it. */
const MAT_FRONT = 0.95;

interface WorkStall extends Spot {
  readonly yaw: number;
  readonly awning: string;
  readonly goods: StallGoods;
  readonly sign: string;
}

/** Điểm gửi hàng: by the village gate, looking out on the road that every parcel sets out on. */
export const DEPOT = {
  x: 14.2,
  z: 1.2,
  yaw: FACING.south,
  awning: '#3E7FA8',
  goods: 'parcels',
  sign: 'GỬI HÀNG',
} as const satisfies WorkStall;

/** Trạm cân chè: where the way from the pagoda gets to the tea hill. */
export const TEA_STAND = {
  x: 163.4,
  z: -52.5,
  yaw: FACING.west,
  awning: '#4F8A3C',
  goods: 'tea',
  sign: 'CÂN CHÈ',
} as const satisfies WorkStall;
/** In front of the scales, and up the way where the first rows of hedges begin. */
export const TEA_PLACES = {
  stand: { x: TEA_STAND.x - FRONT, z: TEA_STAND.z },
  hedges: { x: 163.3, z: -74.4 },
} as const satisfies Omit<TeaPlaces, 'hedgeAt'>;

/** By the landing somebody buys fish straight off the jetty. */
export const LANDING_FISH = {
  x: -65.2,
  z: 1.6,
  yaw: FACING.south,
  goods: 'fish',
  color: '#2F9E8F',
} as const;

/**
 * Where fish are bought: at the landing, at two places in the market, and on the cồn. In the market
 * one squeezes in at the table between those who stand there already.
 */
export const FISH_BUYERS: readonly Spot[] = [
  { x: LANDING_FISH.x, z: LANDING_FISH.z + MAT_FRONT },
  { x: 81.75, z: -13.4 + FRONT },
  { x: 69 - MAT_FRONT, z: -12.3 },
  { x: -190.6, z: -4.8 + MAT_FRONT },
];

/**
 * Where what grows in the garden at home is bought: at the two stalls of the market that sell
 * greens, and by whoever sells them from a mat on the main aisle.
 */
export const PRODUCE_BUYERS: readonly Spot[] = [
  { x: 53.1, z: -13.4 + FRONT },
  { x: 49.8, z: -6.4 - FRONT },
  { x: 61 + MAT_FRONT, z: -7.6 },
];

export function buildWorkStall(world: WorldBuilder, { x, z, ...stall }: WorkStall): void {
  onLand(world, { x, z }, () => {
    addMarketStall(world, { x, z, ...stall });
  });
}

export function buildLandingFish(world: WorldBuilder): void {
  addStreetVendor(world, LANDING_FISH);
}

/** Chủ ruộng: at the edge of the middle path, with an eye on the plot that is planted for wages. */
const FARMER = { x: 2.5, z: -54.8, yaw: -1.05 } as const;
export const WAGES_SPOT: Spot = {
  x: FARMER.x - Math.sin(FARMER.yaw),
  z: FARMER.z - Math.cos(FARMER.yaw),
};

/** Whoever waits for a parcel, unless they stand there anyway: who they are, and where they stand. */
interface Waiting {
  readonly customer: Customer;
  readonly person: FolkPlacement | null;
}

const waiting = (
  id: string,
  { x, z }: Spot,
  person: Spot,
  seed: number,
  look: Partial<FolkPlacement> = {},
): Waiting => ({
  customer: { id, x, z },
  person: {
    // They stand there and look out for it.
    task: 'stroll',
    ...person,
    yaw: Math.atan2(person.x - x, person.z - z),
    seed,
    ...look,
  },
});
const standing = (id: string, { x, z }: Spot): Waiting => ({
  customer: { id, x, z },
  person: null,
});

/**
 * From the market to the far side of the fields: nobody has a parcel to fetch themselves. They wait
 * where no dog is at home, or whoever brings it would be run out of the yard every time.
 */
const WAITING: readonly Waiting[] = [
  standing('chu-bay', { x: 79.6, z: -2.9 }),
  standing('co-hanh', { x: -26.2, z: 18 }),
  standing('landing', GIFT_SPOTS[0] ?? { x: -69.4, z: 3 }),
  waiting('fisherman', { x: -74.8, z: -11.2 }, { x: -75.3, z: -12.6 }, 1601, { hat: 'leaf' }),
  waiting('hall', { x: 33.4, z: -7.3 }, { x: 33.4, z: -8.8 }, 1602, { hat: 'none' }),
  waiting('school', { x: 134.6, z: -7.2 }, { x: 134.6, z: -8.7 }, 1603, { hat: 'none' }),
  waiting('pagoda', { x: 155, z: -55 }, { x: 153.9, z: -56 }, 1604, {
    task: 'sweep',
    robe: 'monk',
    child: true,
    hat: 'none',
  }),
  waiting('kiln', { x: -28.2, z: -151.6 }, { x: -28.2, z: -153.1 }, 1605, { hat: 'scarf' }),
  waiting('pasture', { x: 80, z: -113 }, { x: 78.6, z: -113.6 }, 1606, { hat: 'leaf', old: true }),
  waiting('xom-dong', { x: 102, z: -76 }, { x: 100.5, z: -76 }, 1607, { hat: 'none' }),
  waiting('field-hut', { x: 146, z: -82.4 }, { x: 144.6, z: -82.9 }, 1608, {
    hat: 'leaf',
    old: true,
  }),
];

export const DELIVERY_PLACES: DeliveryPlaces = {
  depot: { x: DEPOT.x, z: DEPOT.z + FRONT },
  customers: WAITING.map(({ customer }) => customer),
};

/** Behind the middle of the table of a stall, beside the stool. */
const keeper = ({ x, z, yaw }: WorkStall, seed: number): FolkPlacement => ({
  task: 'sell',
  x: x + Math.sin(yaw) * 0.42,
  z: z + Math.cos(yaw) * 0.42,
  yaw,
  seed,
  hat: 'none',
});

/** Those who hand out work, those who buy, and those who wait: each a group, far from the others. */
const AT_WORK: readonly FolkGroup[] = [
  { id: 'depot', people: [keeper(DEPOT, 1611)] },
  { id: 'tea-stand', people: [{ ...keeper(TEA_STAND, 1612), hat: 'scarf' }] },
  { id: 'landing-fish', people: [sellerAt(LANDING_FISH, 1613)] },
  { id: 'landowner', people: [{ task: 'stroll', ...FARMER, seed: 1614, old: true, hat: 'leaf' }] },
  ...WAITING.flatMap(({ customer, person }) =>
    person ? [{ id: `waiting-${customer.id}`, people: [person] }] : [],
  ),
];
/** As long as there may be work in the evening, they are there for whoever does it. */
export const WORK_FOLK: readonly FolkGroup[] = AT_WORK.map((group) => ({ ...group, late: true }));
