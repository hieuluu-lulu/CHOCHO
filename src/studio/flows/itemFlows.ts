import { BORROW_CONFIG } from '../../data/borrowing';
import { BASKET_ROOM, CROPS } from '../../data/garden';
import { FURNISHINGS, FURNISHING_SPOTS } from '../../data/furnishings';
import { OUTFITS } from '../../data/outfits';
import { KEEPSAKE_IDS } from '../../data/collectibles';
import { GIFT_PRICES } from '../../data/work';
import { SANDAL_CONFIG } from '../../data/sandals';
import { stringsOf } from '../../ui/strings';
import { capital, dong, type Fact } from '../map/marker';
import {
  chain,
  fan,
  join,
  place,
  reward,
  rule,
  task,
  thing,
  when,
  type Flow,
  type FlowNode,
} from './flow';
import { anyOf, eachOf } from './spots';
import { titleOf } from './missionNodes';

const { play, progress } = stringsOf('vi');
const { pastimes } = play;

const outfits: readonly FlowNode[] = OUTFITS.map((outfit) =>
  thing(`outfit-${outfit.id}`, progress.outfits[outfit.id], {
    note: 'mission' in outfit ? `xong “${titleOf(outfit.mission)}”` : 'có sẵn từ đầu',
  }),
);

export const ITEM_FLOWS: readonly Flow[] = [
  {
    id: 'item-bicycle',
    group: 'items',
    title: 'Xe đạp',
    about:
      'Xe của mình để trước cổng làng; xe dựng quanh làng thì hỏi mượn, đi xong nhớ trả. Đi nhanh hơn, bấm chuông được, chở được bạn.',
    nodes: [
      place('gate', 'Trước cổng làng', { place: 'game-bicycle' }),
      place('stand', 'Xe dựng quanh làng', { ...anyOf('game-borrow-') }),
      rule('anybody', 'Có ai gần đó không?', { note: 'khuya hay mưa giông thì không' }),
      task('ask', 'Hỏi mượn xe', { note: 'miễn phí, mỗi lần một chiếc' }),
      rule('nobody', 'Không ai để hỏi', { note: 'bữa khác mượn' }),
      task('friend', 'Mượn xe của bạn', { note: 'cần chơi chung, không có ở xóm chung' }),
      thing('bicycle', 'Xe đạp'),
      task('back', 'Đem xe trả về chỗ cũ', { note: 'được cám ơn' }),
      rule('left', 'Bỏ xe giữa đường', {
        facts: [
          ['Chủ xe hỏi', `sau ${String(BORROW_CONFIG.left.missed)} giây`],
          ['Xe về chỗ cũ', `sau ${String(BORROW_CONFIG.left.fetched)} giây, lúc không ai nhìn`],
          ['Để dưới nước', 'bị la một câu'],
        ],
      }),
      task('bell', 'Bấm chuông', { note: 'người ta né đường' }),
      task('pillion', 'Chở bạn ngồi sau', { note: 'cần chơi chung' }),
      task('ferry', 'Dắt lên đò sang cồn', { place: 'game-ferry-village', pastimes: ['ferry'] }),
      task('course', 'Đua quanh làng', { place: 'course-village-loop' }),
      rule('dogs', 'Lu, Đốm, Mít nghe tiếng xe là rượt', {
        ...eachOf('dog-lu', 'dog-dom', 'dog-mit'),
      }),
      rule('crash', 'Đâm vào người ta', { note: 'bị la' }),
    ],
    edges: [
      ...chain('gate', 'bicycle'),
      ...chain('stand', 'anybody'),
      when('anybody', 'có', 'ask'),
      when('anybody', 'không', 'nobody'),
      ...join('bicycle', 'ask', 'friend'),
      ...fan('bicycle', 'back', 'left'),
      ...fan('bicycle', 'bell', 'pillion', 'ferry', 'course'),
      ...chain('course', 'dogs'),
      ...chain('bell', 'crash'),
    ],
  },
  {
    id: 'item-sandals',
    group: 'items',
    title: 'Dép tổ ong',
    about: 'Mang sẵn dưới chân. Ném ra để dụ chó, xong nhớ nhặt lại.',
    nodes: [
      thing('sandals', 'Đôi dép dưới chân', { note: `${String(SANDAL_CONFIG.count)} chiếc` }),
      task('throw', 'Ném'),
      rule('chased', 'Đang bị chó rượt?'),
      task('sniff', 'Vàng, Ú… dừng lại ngửi dép', { ...eachOf('dog-vang', 'dog-u') }),
      task('steal', 'Mực tha luôn dép', { place: 'dog-muc' }),
      task('pick-up', 'Nhặt lại'),
      place('den', 'Kho báu của Mực', { place: 'story-den-found' }),
      rule('hit', 'Ném giữa chỗ đông người', { note: 'bị la' }),
    ],
    edges: [
      ...chain('sandals', 'throw', 'chased'),
      when('chased', 'có', 'sniff'),
      when('chased', 'Mực', 'steal'),
      ...chain('sniff', 'pick-up'),
      ...chain('steal', 'den', 'pick-up'),
      ...chain('throw', 'hit'),
    ],
  },
  {
    id: 'item-gift',
    group: 'items',
    title: 'Giỏ quà đám giỗ',
    about: 'Mua ở sạp bánh trái, xách qua cồn đặt lên bàn thờ nhà bác Sáu.',
    nodes: [
      rule('money', 'Đủ tiền'),
      place('stall', 'Sạp bánh trái', { ...anyOf('gift-stall-'), pastimes: ['shop'] }),
      thing('gift', 'Giỏ quà trên tay', {
        facts: Object.entries(GIFT_PRICES).map(([gift, price]): Fact => [
          capital(pastimes.gifts[gift] ?? gift),
          dong(price),
        ]),
      }),
      task('cross', 'Đi đò sang cồn', { place: 'game-ferry-village', pastimes: ['ferry'] }),
      task('altar', 'Dâng lên bàn thờ, xá ba xá', { place: 'game-altar', pastimes: ['gift'] }),
      reward('feast', 'Ngồi mâm ăn giỗ', {
        note: 'nếm đủ 6 món',
        place: 'game-feast',
        pastimes: ['feast'],
      }),
    ],
    edges: chain('money', 'stall', 'gift', 'cross', 'altar', 'feast'),
  },
  {
    id: 'item-vegetables',
    group: 'items',
    title: 'Rau vườn nhà',
    about: 'Sáu luống trong sân. Mỗi ngày tưới một lần thì cây mới lớn.',
    nodes: [
      place('beds', 'Vườn rau trong sân', { place: 'home-garden', pastimes: ['garden'] }),
      ...CROPS.map(({ id, days, seed, price }) =>
        thing(`seed-${id}`, `Hạt ${pastimes.crops[id] ?? id}`, {
          note: seed === 0 ? 'cho không' : dong(seed),
          facts: [
            ['Lớn trong', `${String(days)} ngày`],
            ['Bán được', dong(price)],
          ],
        }),
      ),
      task('water', 'Tưới mỗi ngày, ngủ qua đêm'),
      thing('basket', 'Rổ rau', { note: `chứa ${String(BASKET_ROOM)}` }),
      place('market', 'Sạp mua rau ở chợ', { ...anyOf('produce-buyer-'), pastimes: ['produce'] }),
      reward('pay', 'Tiền bán rau'),
    ],
    edges: [
      ...fan('beds', ...CROPS.map(({ id }) => `seed-${id}`)),
      ...join('water', ...CROPS.map(({ id }) => `seed-${id}`)),
      ...chain('water', 'basket', 'market', 'pay'),
    ],
  },
  {
    id: 'item-outfits',
    group: 'items',
    title: 'Trang phục',
    about: 'Mỗi bộ mở ra khi xong một nhiệm vụ. Thay ở tủ áo trong phòng mình.',
    nodes: [
      ...outfits,
      place('wardrobe', 'Tủ áo ở nhà', { place: 'home-wardrobe', pastimes: ['wardrobe'] }),
    ],
    edges: join('wardrobe', ...outfits.map(({ id }) => id)),
  },
  {
    id: 'item-furnishings',
    group: 'items',
    title: 'Đồ trang trí nhà',
    about: 'Mỗi chỗ trong nhà bày được một món; mua rồi thì đổi qua lại thoải mái.',
    nodes: [
      rule('money', 'Đủ tiền'),
      place('home', 'Đứng cạnh chỗ muốn bày', { place: 'home-furnish', pastimes: ['furnish'] }),
      ...FURNISHING_SPOTS.map((spot) => {
        const things = FURNISHINGS.filter((each) => each.spot === spot);
        return thing(`at-${spot}`, capital(pastimes.spots[spot] ?? spot), {
          note: `${String(things.length)} món`,
          facts: things.map(({ id, price }): Fact => {
            const line: string = Object.hasOwn(pastimes.about.furnish.lines, id)
              ? (pastimes.about.furnish.lines[id] ?? id)
              : id;
            return [dong(price), line];
          }),
        });
      }),
    ],
    edges: [
      ...chain('money', 'home'),
      ...fan('home', ...FURNISHING_SPOTS.map((spot) => `at-${spot}`)),
    ],
  },
  {
    id: 'item-keepsakes',
    group: 'items',
    title: 'Kỷ vật',
    about: 'Đồ chơi ngày xưa nằm rải rác. Bật lớp “Kỷ vật” trên bản đồ để thấy hết.',
    nodes: [
      thing('all', `${String(KEEPSAKE_IDS.length)} món rải rác trong làng`, {
        ...anyOf('keepsake-'),
        facts: KEEPSAKE_IDS.map((id): Fact => [
          progress.keepsakes[id].name,
          progress.keepsakes[id].hint,
        ]),
      }),
      place('shelf', 'Kệ kỷ vật trong nhà', { place: 'home-yard' }),
      rule('three', 'Đủ 3 món', { note: 'chương 2' }),
      rule('five', 'Đủ 5 món'),
      rule('sixteen', 'Đủ 16 món'),
      reward('lotus', `Trang phục “${progress.outfits.lotus}”`, { place: 'home-wardrobe' }),
      reward('moonlight', `Trang phục “${progress.outfits.moonlight}”`, { place: 'home-wardrobe' }),
    ],
    edges: [
      ...fan('all', 'shelf', 'three', 'five', 'sixteen'),
      ...chain('five', 'lotus'),
      ...chain('sixteen', 'moonlight'),
    ],
  },
];
