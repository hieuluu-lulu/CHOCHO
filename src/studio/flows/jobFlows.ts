import { CROPS } from '../../data/garden';
import { FURNISHINGS } from '../../data/furnishings';
import { FISH_PRICES, CREEL_ROOM, GIFT_PRICES, TEA_PICKING_CONFIG } from '../../data/work';
import { DELIVERY_CONFIG, PLANTING_WAGE } from '../../data/work';
import { PLOT_CROPS } from '../../data/farm';
import { NEIGHBORHOOD_PASTIMES } from '../../game/world/neighborhood/neighborhoodPastimes';
import { stringsOf } from '../../ui/strings';
import { between, fareTo } from '../map/jobs';
import { capital, dong, type Fact } from '../map/marker';
import { chain, fan, join, place, reward, rule, task, thing, when, type Flow } from './flow';
import { anyOf } from './spots';

const { pastimes } = stringsOf('vi').play;
const customers = NEIGHBORHOOD_PASTIMES.delivery?.customers ?? [];
const fares = customers.map((customer) => fareTo(customer));
const priceOfFish = Object.values(FISH_PRICES);
const TEA_WAGE = TEA_PICKING_CONFIG.handfuls * TEA_PICKING_CONFIG.pay;

const FISH_NAMES: Readonly<Record<keyof typeof FISH_PRICES, string>> = {
  ro: 'Cá rô',
  tre: 'Cá trê',
  chep: 'Cá chép',
  loc: 'Cá lóc',
  tom: 'Tôm càng',
};

export const JOB_FLOWS: readonly Flow[] = [
  {
    id: 'money',
    group: 'jobs',
    title: 'Tiền từ đâu ra, tiêu vào đâu',
    about: 'Tất cả chỗ kiếm được tiền và tất cả thứ mua được, với giá thật trong game.',
    nodes: [
      task('delivery', 'Giao hàng', {
        note: between(fares),
        place: 'job-depot',
        pastimes: ['delivery'],
      }),
      task('fish', 'Câu cá đem bán', {
        note: `${between(priceOfFish)} một con`,
        ...anyOf('fishing-'),
        pastimes: ['fishing', 'trade'],
      }),
      task('planting', 'Cấy lúa thuê', {
        note: dong(PLANTING_WAGE.pay),
        place: 'job-planting',
        pastimes: ['planting'],
      }),
      task('tea', 'Hái chè thuê', {
        note: `${dong(TEA_WAGE)} một gùi`,
        place: 'job-tea',
        pastimes: ['tea'],
      }),
      task('garden', 'Bán rau vườn nhà', {
        note: between(CROPS.map(({ price }) => price)),
        place: 'home-garden',
        pastimes: ['garden', 'produce'],
      }),
      task('farm', 'Bán rau, lúa, chè tự trồng', {
        note: between(Object.values(PLOT_CROPS).map(({ price }) => price)),
        place: 'home-plot-rice',
        pastimes: ['farm'],
      }),
      thing('purse', 'Tiền trong túi', { note: 'lưu theo bản chơi' }),
      thing('gifts', 'Giỏ quà đi đám giỗ', {
        note: between(Object.values(GIFT_PRICES)),
        ...anyOf('gift-stall-'),
        pastimes: ['shop'],
      }),
      thing('furnishings', 'Đồ trang trí nhà', {
        note: between(FURNISHINGS.map(({ price }) => price)),
        place: 'home-furnish',
        pastimes: ['furnish'],
      }),
      thing('seeds', 'Hạt giống', {
        note: between(CROPS.map(({ seed }) => seed).filter((seed) => seed > 0)),
        place: 'home-garden',
      }),
    ],
    edges: [
      ...join('purse', 'delivery', 'fish', 'planting', 'tea', 'garden', 'farm'),
      ...fan('purse', 'gifts', 'furnishings', 'seeds'),
    ],
  },
  {
    id: 'job-delivery',
    group: 'jobs',
    title: 'Giao hàng',
    about: 'Nhận thùng ở sạp Gửi hàng, đi càng xa công càng cao. Bị chó ngoạm thì thùng móp.',
    nodes: [
      place('depot', 'Sạp Gửi hàng cạnh cổng làng', { place: 'job-depot', pastimes: ['delivery'] }),
      thing('parcel', 'Thùng hàng trên lưng', { note: 'có dấu vàng chỉ chỗ' }),
      task('carry', 'Đem tới người nhận', {
        note: `${String(customers.length)} chỗ khác nhau`,
        ...anyOf('customer-'),
        facts: customers.map((customer): Fact => [
          capital(pastimes.customers[customer.id] ?? customer.id),
          dong(fareTo(customer)),
        ]),
      }),
      rule('in-time', 'Đúng giờ, thùng còn nguyên?', {
        facts: [
          [
            'Giờ cho phép',
            `${String(DELIVERY_CONFIG.time.start)} giây, cộng thêm theo quãng đường`,
          ],
          ['Thùng móp khi', 'bị chó ngoạm lúc đang mang hàng'],
        ],
      }),
      reward('tip', 'Tiền công và tiền thưởng', {
        note: `thêm ${String(DELIVERY_CONFIG.tip * 100)}%`,
      }),
      reward('pay', 'Tiền công', { note: between(fares) }),
    ],
    edges: [
      ...chain('depot', 'parcel', 'carry', 'in-time'),
      when('in-time', 'đúng', 'tip'),
      when('in-time', 'trễ, móp', 'pay'),
    ],
  },
  {
    id: 'job-fish',
    group: 'jobs',
    title: 'Câu cá rồi bán',
    about: 'Câu ở sông, ao làng hoặc hồ sen lớn. Phao chìm hẳn mới giật.',
    nodes: [
      place('spot', 'Ngồi xuống chỗ câu', { note: '12 chỗ trong làng', ...anyOf('fishing-') }),
      task('cast', 'Thả câu, chờ cá cắn', { pastimes: ['fishing'] }),
      rule('pull', 'Giật đúng lúc?', { facts: [['Phao nhấp nháy', 'chưa giật vội, đợi chìm']] }),
      thing('sandal', 'Chiếc dép của ai đó', { note: 'không bán được' }),
      thing('creel', 'Cá vào giỏ', {
        note: `chứa ${String(CREEL_ROOM)} con`,
        facts: (Object.keys(FISH_PRICES) as (keyof typeof FISH_PRICES)[]).map((fish): Fact => [
          FISH_NAMES[fish],
          dong(FISH_PRICES[fish]),
        ]),
      }),
      place('buyer', 'Chỗ mua cá', {
        note: 'bến đò, chợ, bên cồn',
        ...anyOf('fish-buyer-'),
        pastimes: ['trade'],
      }),
      reward('pay', 'Tiền bán cá', { note: `${between(priceOfFish)} một con` }),
    ],
    edges: [
      ...chain('spot', 'cast', 'pull'),
      when('pull', 'dính cá', 'creel'),
      when('pull', 'xui', 'sandal'),
      when('pull', 'hụt', 'cast'),
      ...chain('creel', 'buyer', 'pay'),
    ],
  },
  {
    id: 'job-tea',
    group: 'jobs',
    title: 'Hái chè thuê',
    about: 'Hái chè của người ta, có đeo gùi thì không ai la.',
    nodes: [
      place('stand', 'Trạm cân chè', { place: 'job-tea', pastimes: ['tea'] }),
      thing('basket', 'Gùi trên lưng', { note: 'mượn ở trạm' }),
      task('pluck', `Hái đủ ${String(TEA_PICKING_CONFIG.handfuls)} nắm`, {
        place: 'job-hedges',
        facts: [
          ['Chỗ vừa hái', `${String(TEA_PICKING_CONFIG.regrow)} giây sau mới mọc lại`],
          ['Đi xa quá', `${String(TEA_PICKING_CONFIG.leave)} m thì coi như trả gùi`],
        ],
      }),
      task('weigh', 'Đem về cân', { place: 'job-tea' }),
      reward('pay', 'Tiền công', { note: `${dong(TEA_WAGE)} một gùi đầy` }),
    ],
    edges: chain('stand', 'basket', 'pluck', 'weigh', 'pay'),
  },
  {
    id: 'job-planting',
    group: 'jobs',
    title: 'Cấy lúa thuê',
    about: 'Cấy kín một thửa rồi tới chủ ruộng lấy công.',
    nodes: [
      place('plot', 'Thửa ruộng còn trống', { place: 'job-planting', pastimes: ['planting'] }),
      task('plant', 'Cấy từng nắm mạ, đi lùi dần', { note: 'mỗi nắm 3 khóm' }),
      rule('whole', 'Kín cả thửa'),
      place('owner', 'Chủ ruộng ở đầu bờ', { place: 'job-wages' }),
      reward('pay', 'Tiền công', { note: dong(PLANTING_WAGE.pay) }),
      rule('away', 'Đi xa rồi quay lại', {
        note: `${String(PLANTING_WAGE.away)} m là có thửa mới`,
      }),
    ],
    edges: chain('plot', 'plant', 'whole', 'owner', 'pay', 'away'),
  },
];
