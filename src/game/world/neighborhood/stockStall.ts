import type { FolkGroup } from '../../../data/folk';
import type { StockPlace } from '../../pastimes/stock/StockPlace';
import { addBreederStall, BREEDER_STALL } from '../kit/breederStall';
import type { WorldBuilder } from '../WorldBuilder';
import { FACING } from './layout';

/** O Lành: in the corner of the market by its western fence, with her cages before her. */
export const STOCK_SELLER = { x: 43.6, z: -12.2, yaw: FACING.east } as const;

/** A spot at her stall in the world: so far to her right, and behind her. */
function spot({ x, z }: { readonly x: number; readonly z: number }) {
  const [sin, cos] = [Math.sin(STOCK_SELLER.yaw), Math.cos(STOCK_SELLER.yaw)];
  return { x: STOCK_SELLER.x + x * cos + z * sin, z: STOCK_SELLER.z - x * sin + z * cos };
}

export const STOCK_PLACE: StockPlace = {
  stall: spot({ x: 0, z: -1.5 }),
  rest: spot(BREEDER_STALL.rest),
  seller: STOCK_SELLER,
};

export const buildStockStall = (world: WorldBuilder): void => {
  addBreederStall(world, STOCK_SELLER);
};

/** On her stool, in a blouse of the village and under a leaf hat; she goes home in the evening. */
export const STOCK_STALL_FOLK: FolkGroup = {
  id: 'stock-stall',
  people: [
    {
      ...{ task: 'sit', x: STOCK_SELLER.x, z: STOCK_SELLER.z, yaw: STOCK_SELLER.yaw, seed: 1950 },
      ...{ seat: BREEDER_STALL.seat, hold: 'none', hat: 'leaf' },
    },
  ],
};
