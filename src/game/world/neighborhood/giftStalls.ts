import type { FolkGroup, FolkPlacement } from '../../../data/folk';
import { ISLET } from '../countryside/isletLayout';
import { addMarketStall, MARKET_STALL_FRONT } from '../kit/marketStall';
import type { WorldBuilder } from '../WorldBuilder';
import { FACING } from './layout';

interface GiftStall {
  readonly x: number;
  readonly z: number;
  readonly floor: number;
  readonly awning: string;
}

/**
 * Sạp bánh trái: where one gets something for the altar before going to a đám giỗ. One is at the
 * end of the dike road, for whoever is on their way to the ferry, and one on the square of the
 * cồn, for whoever has forgotten. Both look south, over the road that goes by.
 */
export const GIFT_STALLS = {
  village: { x: -69.4, z: 1.25, floor: 0, awning: '#C8402F' },
  islet: { x: -194.2, z: -3.4, floor: ISLET.height, awning: '#2F8F86' },
} as const satisfies Record<string, GiftStall>;

const { village, islet } = GIFT_STALLS;

/** Where one stands to choose: at the table. */
export const GIFT_SPOTS = [village, islet].map(({ x, z }) => ({
  x,
  z: z + MARKET_STALL_FRONT,
}));

export function buildGiftStall(world: WorldBuilder, { x, z, floor, awning }: GiftStall): void {
  addMarketStall(world, {
    x,
    y: floor,
    z,
    yaw: FACING.south,
    awning,
    goods: 'gifts',
    sign: 'BÁNH TRÁI',
  });
}

/** Behind the middle of the table, with an eye on the road. */
export const giftSeller = ({ x, z }: GiftStall, seed: number): FolkPlacement => ({
  task: 'sell',
  x,
  z: z - 0.42,
  yaw: FACING.south,
  seed,
  hat: 'none',
});

export const GIFT_STALL_FOLK: FolkGroup = {
  id: 'gift-stall',
  late: true,
  people: [giftSeller(village, 1393)],
};
