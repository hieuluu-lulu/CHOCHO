import { FOOTBALL_CONFIG } from '../../data/football';
import { KITE_CONFIG } from '../../data/pastimes';
import { RAID_RULES } from '../../../shared/gardenRaid';
import { HIDE_RULES } from '../../../shared/hideAndSeek';
import { TUG_RULES } from '../../../shared/tugOfWar';
import { points } from '../map/marker';
import { chain, fan, place, reward, rule, task, thing, when, type Flow } from './flow';
import { anyOf } from './spots';

export const GAME_FLOWS: readonly Flow[] = [
  {
    id: 'game-hide',
    group: 'games',
    title: 'Trốn tìm giữa chợ',
    about: 'Người trốn hóa trang thành người đi chợ, đứng lẫn vào đám đông.',
    nodes: [
      place('meet', 'Cổng chợ, chỗ tụi nhỏ đứng', { place: 'game-hide', pastimes: ['hide'] }),
      task('gather', 'Rủ thêm người', { note: `đợi ${String(HIDE_RULES.gather)} giây` }),
      task('hide', 'Hóa trang, đứng yên'),
      task('toot', 'Thổi tò he chọc người tìm', { note: `+${points(HIDE_RULES.points.whistle)}` }),
      task('seek', 'Đi tìm, chỉ mặt', { note: `${String(HIDE_RULES.seek.person)} giây` }),
      rule('wrong', 'Chỉ nhầm người đi chợ', { note: `mất ${String(HIDE_RULES.miss)} giây` }),
      reward('found', 'Mỗi người tìm ra', { note: `+${points(HIDE_RULES.points.found)}` }),
      reward('safe', 'Trốn tới hết giờ', { note: `+${points(HIDE_RULES.points.safe)}` }),
    ],
    edges: [
      ...chain('meet', 'gather'),
      when('gather', 'đi trốn', 'hide'),
      when('gather', 'đi tìm', 'seek'),
      ...chain('hide', 'toot'),
      ...chain('hide', 'safe'),
      ...chain('seek', 'found'),
      ...chain('seek', 'wrong'),
    ],
  },
  {
    id: 'game-raid',
    group: 'games',
    title: 'Hái trộm rau bà Tám',
    about: 'Bà Tám ngủ gật thì lẻn vô, bà mở mắt thì đứng im hoặc chạy.',
    nodes: [
      place('meet', 'Đầu vườn rau, cạnh đường đê', { place: 'game-raid', pastimes: ['raid'] }),
      task('gather', 'Rủ thêm người', { note: `đợi ${String(RAID_RULES.gather)} giây` }),
      task('pick', 'Nhổ rau, ôm tối đa 3', { note: `cả ván ${String(RAID_RULES.raid)} giây` }),
      thing('basket', 'Giỏ chung của cả nhóm', {
        note: `mỗi người góp ${String(RAID_RULES.share.person)}`,
      }),
      rule('caught', 'Bị tóm', { note: 'rơi hết rau trên tay' }),
      task('guard', 'Làm người canh vườn'),
      reward('won', 'Đủ giỏ: phe hái thắng', { note: 'mỗi thứ mang về 1 điểm' }),
      reward('kept', 'Hết giờ: phe canh thắng', { note: `+${points(RAID_RULES.points.kept)}` }),
    ],
    edges: [
      ...chain('meet', 'gather'),
      when('gather', 'hái', 'pick'),
      when('gather', 'canh', 'guard'),
      ...chain('pick', 'basket', 'won'),
      ...chain('guard', 'caught'),
      ...chain('guard', 'kept'),
    ],
  },
  {
    id: 'game-tug',
    group: 'games',
    title: 'Kéo co sân đình',
    about: 'Kéo đúng nhịp trống “hò dô ta” thì dây nhích về phe mình.',
    nodes: [
      place('yard', 'Giữa sân đình', { place: 'game-tug', pastimes: ['tug'] }),
      task('side', 'Chọn bên, thiếu người thì tụi nhỏ vô', {
        note: `mỗi bên ít nhất ${String(TUG_RULES.side)}`,
      }),
      task('heave', 'Kéo đúng nhịp trống', { note: `tối đa ${String(TUG_RULES.beats)} nhịp` }),
      rule('meters', `Kéo qua ${String(TUG_RULES.win).replace('.', ',')} m`),
      reward('won', 'Phe thắng', { note: `+${points(TUG_RULES.points)}` }),
    ],
    edges: chain('yard', 'side', 'heave', 'meters', 'won'),
  },
  {
    id: 'game-mandarin',
    group: 'games',
    title: 'Ô ăn quan',
    about: 'Chơi với Bin hoặc với bạn, luật như ngoài đời.',
    nodes: [
      place('board', 'Dưới gốc đa sân đình', { place: 'game-mandarin', pastimes: ['mandarin'] }),
      task('sow', 'Chọn ô, rải trái hoặc rải phải'),
      rule('win', 'Ô kế trống, ô sau có quân', { note: 'thì được ăn' }),
      rule('over', 'Hết hai quan'),
      reward('result', 'Ai nhiều quân hơn thì thắng'),
    ],
    edges: [
      ...chain('board', 'sow', 'win', 'over'),
      when('over', 'chưa', 'sow'),
      when('over', 'rồi', 'result'),
    ],
  },
  {
    id: 'game-football',
    group: 'games',
    title: 'Đá banh',
    about: 'Mình với Nô đá với Tèo, Bờm giữ gôn bên kia. Trời tối tụi nhỏ về nhà.',
    nodes: [
      place('field', 'Sân bóng bờ sông', { place: 'game-football', pastimes: ['football'] }),
      task('dribble', 'Chạy vào banh để dẫn'),
      task('kick', 'Sút'),
      rule('goal', 'Vào lưới Bờm?'),
      reward('won', `Ghi ${String(FOOTBALL_CONFIG.goals)} bàn trước là thắng`),
    ],
    edges: [
      ...chain('field', 'dribble', 'kick', 'goal'),
      when('goal', 'chưa', 'dribble'),
      when('goal', 'vào', 'won'),
    ],
  },
  {
    id: 'game-outdoors',
    group: 'games',
    title: 'Trò ngoài trời',
    about: 'Mấy trò chơi một mình cũng vui, không tính thắng thua.',
    nodes: [
      rule('any', 'Ban ngày, rảnh rỗi'),
      task('kite', 'Thả diều', {
        note: `giữ trên ${String(KITE_CONFIG.goal.height)} m`,
        ...anyOf('game-kite-'),
        pastimes: ['kite'],
      }),
      task('drum', 'Đánh trống trường', { place: 'game-drum', pastimes: ['drum'] }),
      task('buffalo', 'Cưỡi trâu, nghe sáo', { place: 'game-buffalo', pastimes: ['buffalo'] }),
      task('swim', 'Tắm biển, nằm phao', { place: 'game-rings', pastimes: ['swim-ring'] }),
      task('jump', 'Nhảy cầu xuống biển', { place: 'game-jetty' }),
    ],
    edges: fan('any', 'kite', 'drum', 'buffalo', 'swim', 'jump'),
  },
  {
    id: 'game-river',
    group: 'games',
    title: 'Qua sông',
    about: 'Hai cách qua cồn: đò ông Lái, hoặc xin quá giang ghe hàng.',
    nodes: [
      rule('which', 'Muốn qua cồn'),
      place('landing', 'Bến đò ông Lái', { place: 'game-ferry-village', pastimes: ['ferry'] }),
      place('wharf', 'Bến ghe hàng', { place: 'game-wharf-village', pastimes: ['lift'] }),
      task('bail', 'Tát nước ra khỏi đò', { note: 'lần đầu đò bị rỉ' }),
      task('paddle', 'Cầm dầm chèo phụ', { note: 'ghe chạy nhanh hơn' }),
      place('islet', 'Cồn bên kia sông', { place: 'place-river-islet' }),
      rule('night', 'Tối thì đò nghỉ, sáng mai chạy lại'),
    ],
    edges: [
      ...fan('which', 'landing', 'wharf'),
      ...chain('landing', 'bail', 'islet'),
      ...chain('wharf', 'paddle', 'islet'),
      ...chain('landing', 'night'),
    ],
  },
];
