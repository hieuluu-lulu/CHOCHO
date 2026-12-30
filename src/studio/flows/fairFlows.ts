import { CHOI_CARDS } from '../../data/choi';
import { CRAFTED_KINDS, FAIR_CONFIG, FAIR_HOURS, LANTERN_STEPS } from '../../data/fair';
import { CHOI_RULES, HAND_SIZE, HUT_COUNT } from '../../../shared/baiChoi';
import { viFair } from '../../ui/strings/viFair';
import { meters, number, points } from '../map/marker';
import { chain, fan, place, reward, rule, task, thing, when, type Flow } from './flow';

/** "từ phút thứ 10", in minutes of play since sunrise. */
const since = (seconds: number): string => `từ phút thứ ${number(Math.round(seconds / 60))}`;
const kinds = CRAFTED_KINDS.map((kind) => viFair.lanterns[kind].replace('Đèn ', '')).join(', ');
const { points: pays } = CHOI_RULES;

/** What there is to do at the fair, and how such an evening goes. */
export const FAIR_FLOWS: readonly Flow[] = [
  {
    id: 'game-choi',
    group: 'games',
    title: 'Bài chòi đêm hội',
    about: 'Anh Hiệu hát hai câu đố tên một con bài. Ai có thẻ đó thì gõ mõ, đủ ba cờ là tới.',
    nodes: [
      rule('evening', 'Tối có hội', { note: 'cách một tối một lần' }),
      place('hut', 'Chòi trống ở bãi hội', { place: 'game-choi', pastimes: ['choi'] }),
      task('gather', 'Lên chòi, đợi thêm người', {
        note: `đợi ${number(CHOI_RULES.gather)} giây`,
        facts: [['Thiếu người', `bà con ngồi cho đủ ${String(HUT_COUNT)} chòi`]],
      }),
      thing('hand', `${String(HAND_SIZE)} thẻ bài của mình`, {
        note: `${number(CHOI_RULES.ready)} giây để nhìn cho kỹ`,
        facts: [['Bộ bài', `${String(CHOI_CARDS.length)} con: pho văn, pho vạn, pho sách`]],
      }),
      task('verse', 'Nghe anh Hiệu hát', {
        note: 'hát xong mới hô tên',
        facts: [['Mỗi con bài', `${number(CHOI_RULES.call)} giây`]],
      }),
      task('strike', 'Đúng thẻ mình thì gõ mõ'),
      rule('wrong', 'Gõ lộn', { note: 'ngồi im tới hết con sau' }),
      reward('flag', 'Bé Cam chạy cờ tới', {
        note: `+${points(pays.flag)}`,
        facts: [['Gõ trước khi hô tên', `thêm ${points(pays.early)}`]],
      }),
      rule('three', `Đủ ${String(HAND_SIZE)} cờ?`),
      reward('won', 'Tới!', { note: `+${points(pays.won)}` }),
    ],
    edges: [
      ...chain('evening', 'hut', 'gather', 'hand', 'verse', 'strike', 'flag', 'three'),
      when('strike', 'không phải', 'wrong'),
      when('three', 'chưa', 'verse'),
      when('three', 'rồi', 'won'),
    ],
  },
  {
    id: 'game-lantern',
    group: 'games',
    title: 'Làm lồng đèn, rước đèn',
    about: 'Ngồi xuống chiếu tự làm một cây đèn, rồi xách đi quanh làng với cả xóm.',
    nodes: [
      rule('evening', 'Tối có hội', { note: 'cách một tối một lần' }),
      place('mat', 'Chiếu làm đèn ở bãi hội', { place: 'game-lantern', pastimes: ['lantern'] }),
      task('kind', 'Chọn kiểu đèn', { note: kinds }),
      task('make', 'Buộc khung, dán giấy, vẽ', {
        note: `${String(LANTERN_STEPS.length)} bước`,
        facts: [['Châm nến', 'người lớn châm giùm']],
      }),
      thing('lantern', 'Cây đèn của mình'),
      task('join', 'Đi theo đoàn rước đèn', {
        place: 'course-lanterns',
        note: since(FAIR_HOURS.parade[0]),
        facts: [['Đi cách đoàn', `không quá ${meters(FAIR_CONFIG.parade.beside)}`]],
      }),
      reward('walked', `Rước đèn được ${meters(FAIR_CONFIG.parade.counts)}`, {
        note: 'xong nhiệm vụ rước đèn',
      }),
      rule('without', 'Đi rước tay không', { note: 'cũng vui, mà chưa tính' }),
    ],
    edges: [
      ...chain('evening', 'mat', 'kind', 'make', 'lantern', 'join', 'walked'),
      when('mat', 'không làm đèn', 'without'),
    ],
  },
  {
    id: 'fair-evening',
    group: 'life',
    title: 'Một đêm hội',
    about: 'Cách một tối, cả xóm ra bãi cạnh sân đình chơi hội, tới khuya mới về.',
    nodes: [
      rule('day', 'Sáng ngày có hội', {
        facts: [
          ['Góc màn hình', 'có chữ “Tối nay có hội” cạnh ngày'],
          ['Ngày đó', 'chiều tối không có giông'],
        ],
      }),
      task('lamps', 'Lên đèn ở bãi hội', { place: 'game-choi', note: since(FAIR_HOURS.comes[0]) }),
      task('come', 'Bà con xách đèn kéo tới'),
      task('make', 'Ngồi chiếu làm đèn', { place: 'game-lantern' }),
      task('play', 'Chơi bài chòi, ăn hàng', { place: 'game-choi' }),
      task('parade', 'Rước đèn quanh làng', {
        place: 'course-lanterns',
        note: since(FAIR_HOURS.parade[0]),
      }),
      rule('end', 'Hội tan', { note: since(FAIR_HOURS.leaves[0]) }),
      task('home', 'Ai về nhà nấy, đi ngủ', { place: 'home-bed' }),
    ],
    edges: [
      ...chain('day', 'lamps', 'come'),
      ...fan('come', 'make', 'play'),
      ...chain('make', 'parade', 'end', 'home'),
      ...chain('play', 'end'),
    ],
  },
];
