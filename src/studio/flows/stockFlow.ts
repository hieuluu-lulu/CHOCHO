import {
  BREEDS,
  BROOD_NIGHTS,
  BROOD_ROOM,
  CAGE_ROOM,
  EGG_ROOM,
  FOWL_IDS,
  NEST_ROOM,
  STOCK_CONFIG,
  STOCK_IDS,
  type StockId,
} from '../../data/livestock';
import { between } from '../map/jobs';
import { dong, meters, number, type Fact } from '../map/marker';
import { chain, fan, join, place, reward, rule, task, thing, when, type Flow } from './flow';
import { anyOf } from './spots';

/** Nuôi gà, vịt, heo, from o Lành's stall to the day on which they go back to her. */

const NAMES: Readonly<Record<StockId, string>> = { chicken: 'Gà', duck: 'Vịt', pig: 'Heo' };
const KINDS: readonly StockId[] = STOCK_IDS;
const about = (tell: (id: StockId) => string): readonly Fact[] =>
  KINDS.map((id): Fact => [NAMES[id], tell(id)]);
const { chase, escape, bored, lure } = STOCK_CONFIG;
const BACK = 'home-backyard';

export const STOCK_FLOW: Flow = {
  id: 'life-stock',
  group: 'life',
  title: 'Nuôi gà, vịt, heo sau nhà',
  about:
    'Mua con giống của o Lành, thả ra sân sau, cho ăn mỗi ngày. Quên cho ăn thì chỉ đói, chậm lớn. Không con nào bị làm thịt.',
  nodes: [
    place('stall', 'Hàng con giống của o Lành', {
      note: 'góc chợ, tối o về nhà',
      place: 'job-stock',
      pastimes: ['stock-shop'],
      facts: about((id) => dong(BREEDS[id].price)),
    }),
    rule('room', 'Sân nhà còn chỗ, lồng cùng một giống?', {
      facts: [
        ...about((id) => `tối đa ${String(BREEDS[id].room)} con`),
        ['Lồng chứa', `${String(CAGE_ROOM.young)} con nhỏ, ${String(CAGE_ROOM.fowl)} con lớn`],
      ],
    }),
    thing('cage', 'Lồng tre xách về', { note: 'xách tay, hoặc bỏ giỏ xe đạp' }),
    place('yard', 'Mở lồng ở sân sau', { place: BACK, pastimes: ['yard'] }),
    task('feed', 'Rải lúa, đổ cám', {
      note: 'mỗi ngày một lần',
      place: BACK,
      facts: [
        ['Gà, vịt', 'rải lúa một nắm'],
        ['Heo', 'múc xô cám trong lu, xách lại máng đổ'],
        ['Ngủ rồi', 'mai hẵng cho ăn'],
      ],
    }),
    task('groom', 'Tắm heo, gãi bụng', {
      note: 'heo giũ nước ướt hết người',
      place: BACK,
    }),
    rule('nights', 'Qua đêm, đã ăn thì lớn', {
      facts: about(
        (id) => `choai sau ${String(BREEDS[id].half)}, lớn sau ${String(BREEDS[id].grown)} ngày`,
      ),
    }),
    thing('eggs', 'Trứng trong ổ rơm', {
      note: 'mỗi con mái một trứng một đêm',
      place: BACK,
      facts: [['Ổ chứa', `${String(NEST_ROOM)} trứng, đầy thì thôi đẻ`]],
    }),
    task('brood', 'Để trứng lại cho gà ấp', {
      note: `${String(BROOD_NIGHTS)} đêm là nở, tối đa ${String(BROOD_ROOM)} con`,
      place: BACK,
    }),
    task('eggs-sold', 'Bán trứng ở sạp rau', {
      ...anyOf('produce-buyer-'),
      pastimes: ['produce'],
      facts: [
        ...FOWL_IDS.map((id): Fact => [`Trứng ${NAMES[id].toLowerCase()}`, dong(BREEDS[id].egg)]),
        ['Giỏ chứa', `${String(EGG_ROOM)} trứng`],
      ],
    }),
    task('back', 'Giao con lớn cho o Lành', {
      note: 'o đem qua nhà khác nuôi tiếp',
      place: 'job-stock',
      facts: [
        ...about((id) => dong(BREEDS[id].worth)),
        ['Gà, vịt', 'bắt bỏ vô lồng xách đi'],
        ['Heo', 'buộc dây dắt đi, lâu lâu hắn ghì lại'],
      ],
    }),
    reward('money', 'Tiền', { note: between(KINDS.map((id) => BREEDS[id].worth)) }),
  ],
  edges: [
    ...chain('stall', 'room'),
    when('room', 'còn', 'cage'),
    ...chain('cage', 'yard', 'feed', 'nights'),
    ...chain('yard', 'groom'),
    ...fan('nights', 'eggs', 'back'),
    ...fan('eggs', 'brood', 'eggs-sold'),
    ...join('money', 'eggs-sold', 'back'),
  ],
};

/** What comes of it by itself: a pig that is out, and a flock that will not go to bed. */
export const STOCK_CHASES: Flow = {
  id: 'life-runaway',
  group: 'life',
  title: 'Heo sổng chuồng, lùa gà vịt về ngủ',
  about: 'Chuyện xảy ra ở sân sau. Rượt heo thì té bùn chứ không ai đau, heo cũng không sao.',
  nodes: [
    rule('restless', 'Heo choai, heo lớn buồn chân', {
      place: BACK,
      facts: [
        ['Nhiều nhất', `${String(escape.every)} ngày một lần`],
        ['Khi nào', 'ban ngày, trời tạnh, có mình ở nhà'],
      ],
    }),
    task('chase', 'Rượt cho heo mệt', {
      pastimes: ['runaway'],
      facts: [
        ['Mệt sau', `${number(escape.tires)} giây bị rượt`],
        ['Heo chạy', `${number(escape.speed)} m/giây, mệt còn ${number(escape.tired)}`],
      ],
    }),
    task('grab', 'Nhào vô ôm', { note: `từ ${meters(chase.near)} trở lại` }),
    rule('got', 'Ôm trúng chưa?', { facts: [['Heo chưa mệt', 'dễ tuột tay']] }),
    rule('mud', 'Té sấp xuống bùn', {
      note: `nằm ${number(chase.sprawl)} giây rồi cười`,
      facts: [['Áo quần', 'lấm bùn một lúc rồi khô']],
    }),
    task('carry', 'Ẵm về bỏ vô chuồng', {
      note: `giữ được ${number(chase.grip)} giây`,
      facts: [['Vừa ẵm vừa chạy', 'heo giãy ra mau hơn']],
    }),
    task('bait', 'Xách xô cám đi trước', {
      note: `heo nghe mùi từ ${meters(lure.from)}`,
      facts: [['Mất mùi khi', `xa hơn ${meters(lure.to)}`]],
    }),
    rule('bored', 'Bỏ mặc thì hắn chơi chán tự về', { note: `sau ${number(bored.alone)} giây` }),
    reward('penned', 'Heo vô chuồng', { note: 'không mất con nào' }),
    rule('evening', 'Chiều tối, gà vịt chưa vô chuồng', { place: BACK }),
    task('drive', 'Lấy sào, đi vòng sau lưng lùa về', { pastimes: ['flock'] }),
    reward('asleep', 'Vô chuồng ngủ hết', { note: 'không lùa thì lát nữa cũng tự về' }),
  ],
  edges: [
    ...fan('restless', 'chase', 'bait', 'bored'),
    ...chain('chase', 'grab', 'got'),
    when('got', 'tuột', 'mud'),
    ...chain('mud', 'chase'),
    when('got', 'trúng', 'carry'),
    ...join('penned', 'carry', 'bait', 'bored'),
    ...chain('evening', 'drive', 'asleep'),
  ],
};
