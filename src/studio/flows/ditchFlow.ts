import {
  DITCH_CONFIG,
  HAUL_CONFIG,
  ONLOOKERS,
  SOAK_TIMES,
  TUMBLE_TIMES,
  TUMBLES,
} from '../../data/ditch';
import { PLAYER_CONFIG } from '../../data/playerConfig';
import { meters, number } from '../map/marker';
import { chain, fan, join, place, reward, rule, task, type Flow } from './flow';

const { teeter, drop, under, sit, climb, drip } = TUMBLE_TIMES;
/** From the slip of a foot until they may walk on, with nobody there to help. */
const ALL = teeter + drop + under + sit + climb + drip;
const DRIES = Object.values(SOAK_TIMES).reduce((sum, seconds) => sum + seconds, 0);

/** Té xuống mương: what leads into a ditch, and out of it again. */
export const DITCH_FLOW: Flow = {
  id: 'ditch',
  group: 'life',
  title: 'Té xuống mương',
  about: 'Chạy ẩu ra mép mương là ùm. Không ai đau: ướt, lấm bùn, ai thấy cũng cười.',
  nodes: [
    place('edge', 'Mương dọc đường, kênh ngoài đồng', { note: 'không phải ao, hồ, sông, biển' }),
    task('walk', 'Đi bộ xuống mương', { note: 'lội được, không té' }),
    task('run', 'Chạy ra mép mương', {
      facts: [
        ['Té khi nhanh hơn', `${number(DITCH_CONFIG.trip.speed)} m/giây`],
        [
          'Đi bộ, chạy',
          `${number(PLAYER_CONFIG.walkSpeed)} và ${number(PLAYER_CONFIG.sprintSpeed)}`,
        ],
        ['Nhảy kịp', 'qua được mương hẹp thì không té'],
      ],
    }),
    task('ride', 'Đạp xe lao xuống mương', {
      note: 'bay qua ghi đông',
      facts: [['Chiếc xe', 'nằm lại trên bờ, dựng lên đi tiếp']],
    }),
    rule('teeter', 'Quơ tay giữ thăng bằng', {
      note: `${number(teeter)} giây`,
      facts: [['Kiểu té', `${String(TUMBLES.length)} kiểu, mỗi lần một khác`]],
    }),
    rule('splash', 'Ùm! Nước văng tung toé', {
      facts: [
        ['Người đứng trong', meters(ONLOOKERS.reach)],
        ['Bà con', 'quay lại cười, có người la với'],
        ['Cò, vịt', 'giật mình bay lên'],
        ['Chó đang rượt', 'dừng ở mép, nghiêng đầu ngó rồi bỏ về'],
      ],
    }),
    rule('sit', 'Ngồi dưới nước, phun nước, lắc đầu', { note: `${number(sit)} giây` }),
    task('climb', 'Tự leo lên bờ', { note: 'bấm đi là lên liền' }),
    task('neighbour', 'Người lớn gần đó kéo lên', {
      facts: [['Đứng trong', meters(ONLOOKERS.help.far)]],
    }),
    task('friend', 'Bạn chung xóm kéo lên', {
      note: 'bấm nút Kéo lên',
      pastimes: ['rescue'],
      facts: [
        ['Chờ bạn', `${number(DITCH_CONFIG.wait)} giây`],
        ['Bạn cũng té theo', `${number(HAUL_CONFIG.slips * 100)}% số lần`],
      ],
    }),
    rule('drip', 'Nhỏ nước, vắt áo, tự cười mình', { note: `cả thảy ${number(ALL)} giây` }),
    rule('muddy', 'Ướt và lấm bùn một lúc', {
      note: `khô sau ${number(DRIES)} giây`,
      facts: [
        ['Khô liền khi', 'thay đồ hoặc đi bơi'],
        ['Về nhà còn bùn', 'mẹ la yêu một câu'],
      ],
    }),
    reward('laugh', 'Cả xóm cười một trận', { note: 'không có điểm' }),
  ],
  edges: [
    ...fan('edge', 'walk', 'run', 'ride'),
    ...chain('run', 'teeter'),
    ...chain('teeter', 'splash'),
    ...chain('ride', 'splash'),
    ...chain('splash', 'sit'),
    ...fan('sit', 'climb', 'neighbour', 'friend'),
    ...join('drip', 'climb', 'neighbour', 'friend'),
    ...chain('drip', 'muddy', 'laugh'),
  ],
};
