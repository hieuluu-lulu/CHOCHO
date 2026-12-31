import { PLOT_CROPS } from '../../data/farm';
import type { Gift } from '../../data/feast';
import { CROPS } from '../../data/garden';
import { BREEDS } from '../../data/livestock';
import {
  CREEL_ROOM,
  DELIVERY_CONFIG,
  FISH_PRICES,
  GIFT_PRICES,
  PLANTING_WAGE,
  TEA_PICKING_CONFIG,
} from '../../data/work';
import { NEIGHBORHOOD_PASTIMES } from '../../game/world/neighborhood/neighborhoodPastimes';
import { DEPOT, TEA_PLACES, WAGES_SPOT } from '../../game/world/neighborhood/workPlaces';
import { STOCK_SELLER } from '../../game/world/neighborhood/stockStall';
import { stringsOf } from '../../ui/strings';
import { capital, dong, type Fact, type Marker } from './marker';

const { pastimes } = stringsOf('vi').play;
const { delivery, fishBuyers, fishing, gifts, planting, produceBuyers } = NEIGHBORHOOD_PASTIMES;

/** "từ 8.000 đ đến 25.000 đ". */
export function between(prices: readonly number[]): string {
  const [least, most] = [Math.min(...prices), Math.max(...prices)];
  return least === most ? dong(least) : `từ ${dong(least)} đến ${dong(most)}`;
}

/** What a parcel pays for the way from the stand to whoever waits for it. */
export function fareTo({ x, z }: { readonly x: number; readonly z: number }): number {
  const { least, perMeter, step } = DELIVERY_CONFIG.pay;
  const from = delivery?.depot ?? DEPOT;
  const away = Math.hypot(x - from.x, z - from.z);
  return Math.round((least + away * perMeter) / step) * step;
}

const TEA_WAGE = TEA_PICKING_CONFIG.handfuls * TEA_PICKING_CONFIG.pay;

const work = (id: string, name: string, x: number, z: number, facts: readonly Fact[]): Marker => ({
  ...{ id, layer: 'jobs', name, x, z, facts },
});

const FISHING_WATERS = ['sông, cầu câu bên làng', 'sông, bến đò bên cồn'] as const;
/** The first two are on the river; the rest round the village pond, and in the east on the lake. */
const fishingAt = (index: number, x: number): string =>
  FISHING_WATERS[index] ?? (x > 150 ? 'hồ sen lớn' : 'ao làng');

const FISH_STALLS = ['ở bến đò', 'ở chợ, sạp cá', 'ở chợ, lối đi chính', 'bên cồn'] as const;

/** Where money is earned, and where it is spent. */
export const JOBS: readonly Marker[] = [
  work('job-depot', 'Sạp Gửi hàng', DEPOT.x, DEPOT.z, [
    ['Việc', 'nhận thùng hàng, đem tới chỗ có dấu vàng'],
    ['Tiền công', between((delivery?.customers ?? []).map(fareTo))],
    ['Đúng giờ, hàng còn nguyên', `thưởng thêm ${String(DELIVERY_CONFIG.tip * 100)}%`],
  ]),
  ...(delivery?.customers ?? []).map((customer) => {
    const name = pastimes.customers[customer.id] ?? customer.id;
    return {
      ...work(`customer-${customer.id}`, `Chỗ giao hàng: ${name}`, customer.x, customer.z, [
        ['Tiền công', dong(fareTo(customer))],
      ]),
      short: capital(name),
    };
  }),
  work('job-tea', 'Trạm cân chè', TEA_PLACES.stand.x, TEA_PLACES.stand.z, [
    ['Việc', `đeo gùi, hái đủ ${String(TEA_PICKING_CONFIG.handfuls)} nắm rồi đem về cân`],
    ['Tiền công', `${dong(TEA_WAGE)} một gùi đầy`],
  ]),
  work('job-hedges', 'Luống chè để hái', TEA_PLACES.hedges.x, TEA_PLACES.hedges.z, [
    ['Hái ở', 'bất kỳ luống chè nào trên đồi'],
  ]),
  work('job-wages', 'Chủ ruộng trả công cấy', WAGES_SPOT.x, WAGES_SPOT.z, [
    ['Tiền công', `${dong(PLANTING_WAGE.pay)} một thửa cấy xong`],
  ]),
  ...(planting
    ? [
        work(
          'job-planting',
          'Thửa ruộng cấy thuê',
          (planting.plot.minX + planting.plot.maxX) / 2,
          (planting.plot.minZ + planting.plot.maxZ) / 2,
          [['Việc', 'cấy kín thửa, rồi tới chủ ruộng lấy công']],
        ),
      ]
    : []),
  ...fishing.map(({ x, z }, index) =>
    work(`fishing-${String(index + 1)}`, `Chỗ câu cá: ${fishingAt(index, x)}`, x, z, [
      ['Giỏ chứa', `${String(CREEL_ROOM)} con`],
      ['Bán được', between(Object.values(FISH_PRICES))],
    ]),
  ),
  ...fishBuyers.map(({ x, z }, index) =>
    work(`fish-buyer-${String(index + 1)}`, `Chỗ mua cá ${FISH_STALLS[index] ?? ''}`, x, z, [
      ['Mỗi con', between(Object.values(FISH_PRICES))],
    ]),
  ),
  ...produceBuyers.map(({ x, z }, index) =>
    work(`produce-buyer-${String(index + 1)}`, `Sạp mua rau, số ${String(index + 1)}`, x, z, [
      ['Rau vườn nhà', between(CROPS.map(({ price }) => price))],
      ['Đồ ở ruộng mình', between(Object.values(PLOT_CROPS).map(({ price }) => price))],
    ]),
  ),
  work('job-stock', 'Hàng con giống của o Lành', STOCK_SELLER.x, STOCK_SELLER.z, [
    ['Bán', 'gà con, vịt con, heo con'],
    ['Giá', between(Object.values(BREEDS).map(({ price }) => price))],
    ['Nhận lại con lớn', between(Object.values(BREEDS).map(({ worth }) => worth))],
    ['Giờ', 'ban ngày; tối o về nhà'],
  ]),
  ...gifts.stalls.map(({ x, z }, index) =>
    work(
      `gift-stall-${String(index + 1)}`,
      `Sạp bánh trái ${index === 0 ? 'ở bến đò làng' : 'bên cồn'}`,
      x,
      z,
      Object.entries(GIFT_PRICES).map(([gift, price]): Fact => [
        capital(pastimes.gifts[gift as Gift] ?? gift),
        dong(price),
      ]),
    ),
  ),
];
