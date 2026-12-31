import { APPETITE_CONFIG, DINNER } from '../../data/appetite';
import { CHANCE_CONFIG, HAT_CONFIG, ORANGE_CONFIG, TOFU_CONFIG } from '../../data/chances';
import { DAY_BEGINS, DAY_LENGTH } from '../../data/day';
import { SLIP_CONFIG } from '../../data/ditch';
import { FARM_ROOM, PATCH_COUNT, PLOT_CROPS, PLOT_IDS, type PlotId } from '../../data/farm';
import { HERD_CONFIG } from '../../data/herd';
import { PUPPY_STAGES, PUPPY_TRICKS } from '../../data/puppy';
import { MISCHIEF, MISCHIEF_MEMORY, SCOLD_CONFIG, TRAMPLE_CONFIG } from '../../data/scolding';
import { STORM_CONFIG } from '../../data/storm';
import { SWEEPING_CONFIG } from '../../data/sweeping';
import { TET_CONFIG } from '../../data/tet';
import { HOME_PLANS } from '../../game/world/neighborhood/homePlans';
import { stringsOf } from '../../ui/strings';
import { dong, meters, number } from '../map/marker';
import { DITCH_FLOW } from './ditchFlow';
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
import { STOCK_CHASES, STOCK_FLOW } from './stockFlow';

const { play } = stringsOf('vi');
const { about } = play.pastimes;

/** "từ phút thứ 4", in minutes of play since sunrise. */
const since = (seconds: number): string => `từ phút thứ ${number(Math.round(seconds / 60))}`;

/** "từ 45 đến 90 giây". */
const within = ({ least, spread }: { readonly least: number; readonly spread: number }): string =>
  `từ ${number(least)} đến ${number(least + spread)} giây`;

/** How much of an empty belly something fills. */
const fills = (share: number): string => `no thêm ${number(share * 100)}%`;

/** From how many times on somebody has something to say about a piece of mischief. */
const letPass = (what: keyof typeof MISCHIEF): string =>
  MISCHIEF[what].times === 1 ? 'bị la liền' : `lần thứ ${String(MISCHIEF[what].times)} là bị la`;
const FORGOTTEN = ['Đếm lại từ đầu', `sau ${number(MISCHIEF_MEMORY)} giây`] as const;

const PLOTS: Readonly<Record<PlotId, { readonly name: string; readonly plant: string }>> = {
  greens: { name: 'Luống rau', plant: 'Gieo rau' },
  rice: { name: 'Ruộng lúa', plant: 'Cấy lúa' },
  tea: { name: 'Hàng chè', plant: 'Trồng chè' },
};

const plot = (id: PlotId): FlowNode =>
  place(`plot-${id}`, PLOTS[id].name, {
    note: `${String(PATCH_COUNT)} ô`,
    place: `home-plot-${id}`,
    pastimes: ['farm'],
    facts: [
      ['Bắt đầu bằng', PLOTS[id].plant],
      ['Lâu', `${String(PLOT_CROPS[id].days)} ngày`],
      ['Bán', `${dong(PLOT_CROPS[id].price)} một ô`],
      [
        'Thu xong',
        PLOT_CROPS[id].regrows > 0
          ? `${String(PLOT_CROPS[id].regrows)} ngày sau hái tiếp`
          : 'cuốc đất trồng lại',
      ],
    ],
  });

export const LIFE_FLOWS: readonly Flow[] = [
  {
    id: 'day',
    group: 'life',
    title: 'Một ngày trong xóm',
    about: `Một ngày trong game dài ${number(DAY_LENGTH / 60)} phút. Ngủ thì qua nhanh.`,
    nodes: [
      rule('dawn', 'Gà gáy, trời hửng sáng', { note: since(DAY_BEGINS.dawn) }),
      rule('morning', 'Buổi sáng', { note: 'mặt trời mọc' }),
      task('work', 'Người ra đồng, chợ họp, trường học hè', { place: 'crowd-field-1' }),
      rule('noon', 'Buổi trưa', { note: since(DAY_BEGINS.noon) }),
      task('nap', 'Ngủ trưa được', { place: 'home-bed', pastimes: ['sleep'] }),
      rule('afternoon', 'Buổi chiều', { note: since(DAY_BEGINS.afternoon) }),
      task('play', 'Tụi nhỏ ra sân đá banh', { place: 'game-football' }),
      rule('evening', 'Chiều tối', { note: since(DAY_BEGINS.evening) }),
      task('dinner', 'Mọi người về nhà ăn cơm', { place: 'home-meal', pastimes: ['meal'] }),
      task('fair', 'Cách một tối có hội', { place: 'game-choi', note: 'bài chòi, rước đèn' }),
      rule('night', 'Đêm', { note: since(DAY_BEGINS.night) }),
      task('sleep', 'Ngủ tới sáng', { place: 'home-bed', pastimes: ['sleep'] }),
    ],
    edges: [
      ...chain('dawn', 'morning', 'noon', 'afternoon', 'evening', 'night'),
      ...chain('morning', 'work'),
      ...chain('noon', 'nap'),
      ...chain('afternoon', 'play'),
      ...chain('evening', 'dinner'),
      ...chain('evening', 'fair'),
      ...chain('night', 'sleep'),
    ],
  },
  {
    id: 'own-house',
    group: 'life',
    title: 'Mỗi người một căn nhà',
    about: 'Chơi cùng bạn thì ai cũng có nhà riêng, có ba mẹ riêng. Qua nhà bạn thì mình là khách.',
    nodes: [
      rule('alone', 'Chơi một mình, hoặc ở xóm chung', { note: 'ở căn nhà cạnh cổng làng' }),
      task('room', 'Vào phòng cùng bạn', { note: 'mỗi chỗ trong phòng là một căn nhà' }),
      place('gate-house', 'Nhà của người mở phòng', { note: 'cạnh cổng làng', place: 'home-yard' }),
      place('lane-house', 'Nhà ở Ngõ Mới', {
        note: 'cho từng người vào sau',
        place: 'home-kept-1',
        facts: [
          ['Dọn theo', 'ba mẹ, vườn rau, chó con, đồ trong nhà, la bàn'],
          [
            'Hết nhà',
            `từ người thứ ${String(HOME_PLANS.length + 1)}: ở căn cạnh cổng, không ai khác thấy`,
          ],
        ],
      }),
      task('visit', about.visit.title, {
        note: 'chào ba mẹ của bạn, coi nhà bạn',
        pastimes: ['visit'],
        facts: [
          ['Không được', 'ăn cơm, ngủ, thay đồ, mua đồ, hái rau ở nhà bạn'],
          ['Ba mẹ bạn', 'gọi mình là cháu, nhắc mình về nhà ăn cơm'],
        ],
      }),
      rule('left', 'Có người rời phòng', { note: 'nhà họ đóng cửa, chờ bạn khác' }),
    ],
    edges: [
      ...chain('alone', 'room'),
      ...fan('room', 'gate-house', 'lane-house'),
      ...chain('gate-house', 'visit'),
      ...chain('lane-house', 'visit'),
      ...chain('lane-house', 'left'),
    ],
  },
  {
    id: 'hunger',
    group: 'life',
    title: 'Đói bụng thì về ăn cơm',
    about: 'Chơi hoài thì đói. Đói lả thì không chạy nổi, ăn vào là khỏe lại.',
    nodes: [
      rule('full', 'Bụng no', {
        note: `đi bộ thì được ${number(APPETITE_CONFIG.lasts / 60)} phút`,
        facts: [['Chạy, đạp xe', `mau đói gấp ${number(APPETITE_CONFIG.running.times)} lần`]],
      }),
      rule('hungry', 'Bụng kêu rột rột', {
        note: `còn ${number(APPETITE_CONFIG.hungry * 100)}%`,
      }),
      rule('starving', 'Đói lả', { note: 'chỉ đi bộ được' }),
      task('dinner', 'Ăn cơm nhà với ba mẹ', {
        note: `${String(DINNER.dishes.length)} món`,
        place: 'home-meal',
        pastimes: ['meal'],
        facts: [['Về khuya', 'mẹ để phần trên bàn']],
      }),
      task('feast', 'Ăn giỗ nhà bác Sáu', { place: 'game-feast', pastimes: ['feast'] }),
      task('tofu', 'Mua chén tàu hũ', {
        note: 'khi gánh hàng ghé',
        facts: [
          ['Giá', dong(TOFU_CONFIG.price)],
          ['Ăn xong', fills(APPETITE_CONFIG.tofu)],
        ],
        pastimes: ['tofu'],
      }),
      task('orange', 'Ăn trái cam được cho', {
        note: fills(APPETITE_CONFIG.orange),
        pastimes: ['oranges'],
      }),
      reward('strong', 'No bụng, chạy tiếp'),
    ],
    edges: [
      ...chain('full', 'hungry', 'starving'),
      ...fan('starving', 'dinner', 'feast', 'tofu', 'orange'),
      ...join('strong', 'dinner', 'feast', 'tofu', 'orange'),
    ],
  },
  {
    id: 'scolding',
    group: 'life',
    title: 'Phá làng phá xóm thì bị la',
    about: 'Không ai đánh ai: người ta la, nhiều quá thì mách mẹ, xin lỗi là huề.',
    nodes: [
      task('trample', 'Giẫm lên rau, lúa, chè', {
        ...eachOf('crowd-garden-front', 'crowd-field-1', 'crowd-tea-south'),
        facts: [
          ['Đi vài bước', 'chưa sao, băng qua cả luống mới bị la'],
          ['Chạy', `mau bị la gấp ${number(TRAMPLE_CONFIG.run)} lần`],
          ['Đạp xe', `mau bị la gấp ${number(TRAMPLE_CONFIG.ride)} lần`],
          ['Người ta thấy từ', meters(TRAMPLE_CONFIG.seen)],
        ],
      }),
      task('mischief', 'Ném dép, đâm xe, bấm chuông hoài', {
        place: 'place-market',
        facts: [
          ['Ném dép chỗ đông người', letPass('sandal')],
          ['Đâm xe vào người ta', letPass('crash')],
          ['Để xe mượn dưới nước', letPass('soaked')],
          ['Bấm chuông', letPass('bell')],
          FORGOTTEN,
        ],
      }),
      task('animals', 'Rượt gà, chọc chó, chọc trâu', {
        ...eachOf('game-buffalo', 'animal-chicken-1', 'dog-vang'),
        facts: [
          ['Rượt gà', letPass('hens')],
          ['Chọc chó', letPass('dog')],
          ['Chọc trâu, bò', letPass('herd')],
          FORGOTTEN,
        ],
      }),
      rule('first', 'Lần đầu: đứng xa la', {
        note: 'giật mình một cái',
        facts: [['Thấy', 'mặt giận, giơ nắm tay, dấu ! trên đầu và câu la bằng chữ']],
      }),
      rule('second', 'Lần nữa: chạy lại gần la'),
      rule('third', `Lần thứ ${String(SCOLD_CONFIG.telling)}: mách mẹ`),
      task('sorry', 'Khoanh tay xin lỗi', { note: 'đứng gần người ta', pastimes: ['sorry'] }),
      task('mother', 'Về nhà bị mẹ nhắc', { place: 'person-mother' }),
      reward('forgiven', 'Được tha, coi như xong'),
      rule('forgets', 'Ngoan một lúc', {
        note: `${number(SCOLD_CONFIG.forgets)} giây là quên hết`,
      }),
    ],
    edges: [
      ...join('first', 'trample', 'mischief', 'animals'),
      ...chain('first', 'second', 'third', 'mother', 'sorry', 'forgiven'),
      ...chain('first', 'forgets', 'forgiven'),
      ...chain('second', 'sorry'),
    ],
  },
  {
    id: 'farming',
    group: 'life',
    title: 'Trồng rau, trồng lúa, trồng chè',
    about: 'Ba mảnh ruộng có bảng tên mình. Làm mỗi ngày thì cây mới lớn.',
    nodes: [
      ...PLOT_IDS.map(plot),
      task('dig', 'Cuốc đất'),
      task('plant', 'Gieo rau, cấy lúa, trồng chè'),
      task('tend', 'Mỗi ngày tưới hoặc nhổ cỏ'),
      rule('days', 'Ngủ qua đêm, cây lớn thêm', { place: 'home-bed' }),
      task('reap', 'Tới kỳ thì hái, gặt'),
      thing('basket', 'Giỏ đem đi bán', { note: `chứa ${String(FARM_ROOM)}` }),
      place('market', 'Sạp mua rau ở chợ', { ...anyOf('produce-buyer-'), pastimes: ['produce'] }),
    ],
    edges: [
      ...join('dig', ...PLOT_IDS.map((id) => `plot-${id}`)),
      ...chain('dig', 'plant', 'tend', 'days'),
      when('days', 'chưa tới kỳ', 'tend'),
      when('days', 'chín', 'reap'),
      ...chain('reap', 'basket', 'market'),
    ],
  },
  {
    id: 'herd',
    group: 'life',
    title: 'Chọc trâu, chọc bò',
    about: 'Vẫy khăn đỏ thì nó dí. Trâu chậm hơn mình nhưng đừng để nó tới sát.',
    nodes: [
      place('pasture', 'Bãi chăn trâu, bãi bò', {
        ...eachOf('game-buffalo', 'animal-cow-1', 'animal-cow-2'),
        pastimes: ['herd'],
      }),
      task('taunt', 'Vẫy khăn đỏ', {
        note: `đứng cách ${meters(HERD_CONFIG.reach.least)} đến ${meters(HERD_CONFIG.reach.most)}`,
      }),
      rule('warns', 'Nó cúi đầu, cào chân', { note: `${number(HERD_CONFIG.warns)} giây` }),
      task('run', 'Chạy!', { note: `nó dí tối đa ${number(HERD_CONFIG.lasts)} giây` }),
      reward('away', 'Bỏ xa, trèo cao, xuống nước', {
        note: 'thoát',
        facts: [
          ['Bỏ xa', meters(HERD_CONFIG.lost)],
          ['Trèo cao hơn', meters(HERD_CONFIG.high)],
        ],
      }),
      rule('tossed', 'Bị hất lên bãi cỏ', { note: 'ê mông chút thôi' }),
      rule('scolded', 'Người ta thấy thì la'),
    ],
    edges: [
      ...chain('pasture', 'taunt', 'warns', 'run'),
      when('run', 'kịp', 'away'),
      when('run', 'chậm', 'tossed'),
      ...chain('taunt', 'scolded'),
    ],
  },
  {
    id: 'sweeping',
    group: 'life',
    title: 'Quét lá đa ở chùa',
    about: 'Cầm chổi phụ chú tiểu gom lá về giữa sân.',
    nodes: [
      place('banyan', 'Gốc đa trong sân chùa', { place: 'game-broom' }),
      thing('broom', 'Cây chổi tre', { pastimes: ['sweep'] }),
      task('sweep', 'Đi chầm chậm, đẩy lá về đống', {
        facts: [['Đi xa quá', `${meters(SWEEPING_CONFIG.strays)} thì chổi để lại chùa`]],
      }),
      rule('clean', 'Gom đủ lá', { note: `${String(SWEEPING_CONFIG.leaves)} chiếc` }),
      reward('thanks', 'Thầy cảm ơn', { note: 'A Di Đà Phật' }),
      task('put-back', 'Trả chổi về gốc đa', { place: 'game-broom' }),
    ],
    edges: chain('banyan', 'broom', 'sweep', 'clean', 'thanks', 'put-back'),
  },
  {
    id: 'surprises',
    group: 'life',
    title: 'Chuyện bất ngờ trên đường',
    about: 'Lâu lâu tự xảy ra quanh chỗ mình đi, giúp hay không cũng được.',
    nodes: [
      rule('chance', 'Đang dạo chơi ban ngày', {
        facts: [
          ['Lần đầu', `sau ${within(CHANCE_CONFIG.first)}`],
          ['Lần sau cách lần trước', within(CHANCE_CONFIG.next)],
          ['Không bao giờ', 'hai lần liền giống nhau'],
        ],
      }),
      thing('hat', about.hat.title, { note: 'gió cuốn nón', pastimes: ['hat'] }),
      task('hat-back', 'Đuổi theo, nhặt đem trả', {
        facts: [['Vừa cúi nhặt', `nón còn bay thêm ${String(HAT_CONFIG.teases.times)} lần nữa`]],
      }),
      thing('oranges', about.oranges.title, { note: 'đứt quai giỏ', pastimes: ['oranges'] }),
      task('oranges-back', 'Nhặt đủ, bỏ lại vô giỏ', {
        note: `${String(ORANGE_CONFIG.count)} trái`,
      }),
      thing('tofu', about.tofu.title, { note: 'gánh hàng ghé ngang', pastimes: ['tofu'] }),
      task('tofu-eat', 'Mua một chén, ngồi ăn', { note: dong(TOFU_CONFIG.price) }),
      thing('slip', 'Cu Bi trượt chân xuống mương', {
        note: 'đang đi thăng bằng trên bờ',
        pastimes: ['rescue'],
      }),
      task('slip-pull', 'Nắm tay kéo lên', {
        facts: [['Không ai kéo', `${number(SLIP_CONFIG.patience)} giây thì tự leo lên`]],
      }),
      rule('clouds', 'Mây đen, chớp, gió', {
        note: `${number(STORM_CONFIG.rain.from)} giây thì đổ mưa`,
      }),
      rule('rain', 'Mưa giông', {
        note: `${number(STORM_CONFIG.rain.until - STORM_CONFIG.rain.from)} giây`,
        facts: [
          ['Bà con', 'bỏ việc, che đầu chạy vô mái hiên'],
          ['Giờ nào', 'chỉ ban ngày, không mưa ngày Tết'],
        ],
      }),
      reward('thanks', 'Lời cảm ơn'),
      reward('orange', 'Một trái cam ngọt', { note: fills(APPETITE_CONFIG.orange) }),
      reward('full', 'Ấm bụng', { note: fills(APPETITE_CONFIG.tofu) }),
      reward('rainbow', 'Cầu vồng'),
    ],
    edges: [
      ...fan('chance', 'hat', 'oranges', 'tofu', 'slip', 'clouds'),
      ...chain('hat', 'hat-back', 'thanks'),
      ...chain('oranges', 'oranges-back', 'orange'),
      ...chain('tofu', 'tofu-eat', 'full'),
      ...chain('slip', 'slip-pull', 'thanks'),
      ...chain('clouds', 'rain', 'rainbow'),
    ],
  },
  STOCK_FLOW,
  STOCK_CHASES,
  DITCH_FLOW,
  {
    id: 'pets',
    group: 'life',
    title: 'Chó con, mèo, gà',
    about: 'Nhận nuôi một bé trong ổ ở sân nhà; mèo thì vuốt, gà thì rải thóc.',
    nodes: [
      place('litter', 'Ổ chó con trong sân', { place: 'home-puppies', pastimes: ['litter'] }),
      task('name', 'Chọn một bé, đặt tên', { note: 'đổi tên lúc nào cũng được' }),
      task('feed', 'Cho ăn mỗi ngày', { pastimes: ['puppy'] }),
      rule('grows', 'Lớn dần', {
        note: `qua ${String(PUPPY_STAGES.length)} cỡ`,
        facts: PUPPY_STAGES.map(({ days }, index) => [
          `Cỡ ${String(index + 1)}`,
          days === 0 ? 'lúc mới nhận' : `sau ${String(days)} ngày`,
        ]),
      }),
      task('tricks', 'Dạy trò', { note: `${String(PUPPY_TRICKS.length)} trò` }),
      reward('walk', 'Đi theo mình khắp xóm'),
      task('cat', about.cat.title, { ...anyOf('animal-cat-'), pastimes: ['cat'] }),
      task('hens', about.hens.title, { ...anyOf('animal-chicken-'), pastimes: ['hens'] }),
    ],
    edges: [
      ...chain('litter', 'name', 'feed', 'grows', 'tricks'),
      ...chain('name', 'walk'),
      ...fan('litter', 'cat', 'hens'),
    ],
  },
  {
    id: 'pagoda',
    group: 'life',
    title: 'Đi chùa',
    about: 'Làm chậm rãi, có tiếng tụng kinh và tiếng mõ.',
    nodes: [
      place('gate', 'Chùa Sen', { place: 'place-pagoda' }),
      task('incense', 'Thắp ba nén hương', { place: 'game-rite-incense', pastimes: ['worship'] }),
      task('prayer', 'Quỳ lạy Phật ba lạy', { place: 'game-rite-prayer' }),
      task('offering', 'Dâng mâm hoa quả', { place: 'game-rite-offering' }),
      reward('blessed', 'Lòng nhẹ tênh', { note: 'sư thầy mỉm cười' }),
    ],
    edges: chain('gate', 'incense', 'prayer', 'offering', 'blessed'),
  },
  {
    id: 'tet-days',
    group: 'life',
    title: 'Mấy ngày Tết',
    about: 'Cả xóm treo đèn, nấu bánh, múa lân, tối bắn pháo hoa.',
    nodes: [
      rule('season', 'Đang dịp Tết', { note: 'bật được trong Cài đặt' }),
      task('wish', about.wish.title, { place: 'tet-pot', pastimes: ['wish'] }),
      reward('lixi', 'Bao lì xì', {
        note: `${dong(Math.min(...TET_CONFIG.wish.notes))} đến ${dong(Math.max(...TET_CONFIG.wish.notes))}`,
      }),
      task('cake', about.cake.title, { place: 'tet-mat', pastimes: ['cake'] }),
      thing('pot', 'Nồi bánh sôi sùng sục', { place: 'tet-pot' }),
      task('lion', about.lion.title, { place: 'tet-lion', pastimes: ['lion'] }),
      task('treat', 'Lì xì cho lân', { note: dong(TET_CONFIG.lion.price) }),
      reward('fireworks', 'Pháo hoa ban đêm'),
    ],
    edges: [
      ...fan('season', 'wish', 'cake', 'lion', 'fireworks'),
      ...chain('wish', 'lixi', 'treat'),
      ...chain('cake', 'pot'),
      ...chain('lion', 'treat'),
    ],
  },
];
