import { FOOTBALL_CONFIG } from '../../data/football';
import { KITE_CONFIG } from '../../data/pastimes';
import { ALBUM_SIZE } from '../../data/photo';
import { MATCH_RULES } from '../../../shared/footballMatch';
import { RAID_RULES } from '../../../shared/gardenRaid';
import { HIDE_RULES } from '../../../shared/hideAndSeek';
import { PHOTO_COUNTDOWN } from '../../../shared/photo';
import { BOAT_SEATS, RACE_RULES } from '../../../shared/boatRace';
import { TUG_RULES } from '../../../shared/tugOfWar';
import { BIKE_RULES } from '../../../shared/bikeRace';
import { HEIST_RULES } from '../../../shared/sandalHeist';
import { heistGoal } from '../map/fun';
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
    id: 'game-heist',
    group: 'games',
    title: 'Lấy lại dép nhà ông Cửu',
    about:
      'Vện, Khoang và Cộc tha dép của nửa làng về nằm lên. Người nhử cá trước cổng, người canh trên đống gạch, người chui rào vô lấy.',
    nodes: [
      place('meet', 'Trước cổng nhà ông Cửu', { place: 'game-heist', pastimes: ['heist'] }),
      task('gather', 'Rủ thêm người, chia chỗ đứng', {
        note: `đợi ${String(HEIST_RULES.gather)} giây, thiếu thì Cu Lì với Bé Rơm giúp`,
      }),
      task('lure', 'Nhử cá khô trước cổng'),
      rule('appetite', 'Giữ cơn thèm vừa vừa', { note: 'ít quá thì không ra' }),
      rule('bolted', 'Nhử dữ quá', { note: 'chó giật cá, hết thèm' }),
      task('watch', 'Đứng trên đống gạch canh ba con chó'),
      task('whistle', 'Huýt sáo cho chó ngoái lại', {
        note: `${String(HEIST_RULES.whistle)} giây mới lấy lại hơi`,
      }),
      task('sneak', 'Chui lỗ rào, nhón chân tới đống dép'),
      thing('sandals', 'Ôm dép ra', { note: `mỗi lần tối đa ${String(HEIST_RULES.arms)} đôi` }),
      thing('basket', 'Thúng dép ngoài đường', { note: heistGoal }),
      rule('spotted', 'Chó nghe thấy, sủa rượt'),
      task('run', 'Bỏ chạy ra khỏi sân'),
      rule('bitten', 'Bị ngoạm rách quần', { note: 'dép trên tay văng về đống' }),
      reward('won', 'Đủ thúng: ai cũng có dép mang', {
        note: `mỗi đôi mang về +${points(HEIST_RULES.points.brought)}, con cá để lại cho chó`,
      }),
      reward('helped', 'Nhử hay canh cũng có phần', {
        note: `mỗi đôi +${points(HEIST_RULES.points.helped)}`,
      }),
    ],
    edges: [
      ...chain('meet', 'gather'),
      when('gather', 'nhử', 'lure'),
      when('gather', 'canh', 'watch'),
      when('gather', 'lẻn', 'sneak'),
      ...chain('lure', 'appetite', 'helped'),
      when('appetite', 'quá tay', 'bolted'),
      ...chain('watch', 'whistle', 'helped'),
      ...chain('sneak', 'sandals', 'basket', 'won'),
      when('sandals', 'bị phát hiện', 'spotted'),
      ...chain('spotted', 'run'),
      when('run', 'thoát', 'basket'),
      when('run', 'không kịp', 'bitten'),
      when('bitten', 'vô lại', 'sneak'),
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
    id: 'game-race',
    group: 'games',
    title: 'Đua ghe bãi sông',
    about:
      'Hai ghe rồng, trống giục mỗi lúc một nhanh. Chèo trúng tiếng trống thì ghe lướt xa hơn.',
    nodes: [
      place('raft', 'Bến bè tre, bãi sông', { place: 'game-race', pastimes: ['race'] }),
      task('board', 'Lên ghe, thiếu người thì cả xóm vô', {
        note: `mỗi ghe ${String(BOAT_SEATS)} tay dầm`,
      }),
      task('up', 'Dựng dầm chờ trống', { note: `${String(RACE_RULES.ready)} giây` }),
      task('row', 'Chèo đúng tiếng trống'),
      rule('turn', 'Vòng quanh tiêu', { note: 'trống dồn từ đây' }),
      rule('line', 'Mũi ghe qua dây cờ trước', { note: `${String(RACE_RULES.distance)} m` }),
      reward('won', 'Ghe thắng', { note: `+${points(RACE_RULES.points)}` }),
      task('greet', 'Hai ghe chào nhau, chèo về bến'),
    ],
    edges: chain('raft', 'board', 'up', 'row', 'turn', 'line', 'won', 'greet'),
  },
  {
    id: 'game-bikes',
    group: 'games',
    title: 'Đua xe đạp',
    about: 'Đua với chú Bảy, Tí, Na, Bờm và bạn bè. Mỗi người đạp xe của mình.',
    nodes: [
      place('board', 'Bảng ghi tên cạnh vạch đua', { place: 'game-bikes', pastimes: ['bikes'] }),
      task('gather', 'Chọn đường, đợi thêm người', {
        note: `đợi ${String(BIKE_RULES.gather)} giây`,
      }),
      task('push', 'Đạp đúng lúc cờ phất xuống'),
      rule('early', 'Đạp sớm', { note: 'loạng choạng, chậm một nhịp' }),
      task('ride', 'Theo cờ, núp gió, để dành hơi'),
      rule('lost', 'Ra khỏi đường lâu quá', { note: 'được dắt về chặng vừa qua' }),
      rule('close', 'Người đầu tới đích', { note: `còn ${String(BIKE_RULES.close)} giây` }),
      reward('podium', 'Bục nhận giải, vòng lá dừa', {
        note: `+${BIKE_RULES.points.join(', +')} điểm`,
      }),
      reward('juice', 'Ai về cũng có ly nước mía'),
      rule('storm', 'Trời sấm chớp', { note: 'hoãn đua' }),
    ],
    edges: [
      ...chain('board', 'gather', 'push', 'ride', 'close', 'podium', 'juice'),
      when('push', 'sớm quá', 'early'),
      ...chain('early', 'ride'),
      ...chain('ride', 'lost'),
      when('gather', 'có giông', 'storm'),
    ],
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
    title: 'Đá banh một mình',
    about: 'Mình với Nô đá với Tèo, Bờm giữ gôn bên kia. Trời tối tụi nhỏ về nhà.',
    nodes: [
      place('field', 'Sân bóng bờ sông', { place: 'game-football', pastimes: ['football'] }),
      task('dribble', 'Chạy vào banh để dẫn'),
      task('pass', 'Chuyền cho Nô', { note: 'lúc bị Tèo kèm' }),
      task('kick', 'Sút'),
      rule('goal', 'Vào lưới Bờm?'),
      reward('won', `Ghi ${String(FOOTBALL_CONFIG.goals)} bàn trước là thắng`),
    ],
    edges: [
      ...chain('field', 'dribble', 'kick', 'goal'),
      ...chain('dribble', 'pass'),
      when('goal', 'chưa', 'dribble'),
      when('goal', 'vào', 'won'),
    ],
  },
  {
    id: 'game-football-room',
    group: 'games',
    title: 'Đá banh với bạn trong phòng',
    about: 'Đội đỏ với đội xanh. Bờm với Nô giữ gôn, thiếu người thì Tèo vô đá.',
    nodes: [
      place('field', 'Sân bóng bờ sông', { place: 'game-football', pastimes: ['football'] }),
      task('gather', 'Rủ cả phòng, đổi bên được', {
        note: `đợi ${String(MATCH_RULES.gather)} giây`,
      }),
      rule('room', 'Còn chỗ trong đội?', { note: `mỗi bên ${String(MATCH_RULES.side)} người` }),
      task('wait', 'Đứng ngoài đợi trận sau'),
      thing('bib', 'Mặc áo lưới đỏ hoặc xanh'),
      task('play', 'Dẫn, chuyền, giơ tay gọi banh'),
      rule('goal', `Đủ ${String(MATCH_RULES.goals)} bàn hoặc hết giờ?`, {
        note: `mỗi trận ${String(MATCH_RULES.time / 60)} phút`,
      }),
      reward('won', 'Đội thắng nhảy ăn mừng', { note: `+${points(MATCH_RULES.points)}` }),
      reward('draw', 'Hòa', { note: `+${points(MATCH_RULES.draw)}` }),
    ],
    edges: [
      ...chain('field', 'gather', 'room'),
      when('room', 'hết', 'wait'),
      when('room', 'còn', 'bib'),
      ...chain('bib', 'play', 'goal'),
      when('goal', 'chưa', 'play'),
      when('goal', 'hơn bàn', 'won'),
      when('goal', 'bằng bàn', 'draw'),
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
    id: 'game-photo',
    group: 'games',
    title: 'Chụp hình chung',
    about: 'Đang đi bộ ở đâu cũng chụp được, một mình hay cả phòng.',
    nodes: [
      rule('free', 'Đang rảnh tay, đứng trên đất khô', {
        facts: [['Không chụp được', 'lúc bị chó dí, đạp xe, đi ghe, đang chơi, mưa giông']],
      }),
      thing('camera', 'Máy ảnh thùng trên chân gỗ', { note: 'dựng bằng hai tay' }),
      task('frame', 'Ngắm khung, rủ mọi người vô', { note: 'xoay máy, lại gần, lùi xa' }),
      task('count', 'Một… hai… ba… cười!', {
        note: `đếm ${String(PHOTO_COUNTDOWN)} giây`,
        facts: [
          ['Ai không làm gì', 'tự giơ hai ngón tay'],
          ['Bà con, chó, cún', 'ngó vô máy'],
        ],
      }),
      reward('card', 'Bưu thiếp có tên từng người', { note: 'lưu, chép, gửi bạn' }),
      thing('friends', 'Bạn có trong hình cũng được một tấm'),
      thing('album', 'Sổ tay', { note: `giữ ${String(ALBUM_SIZE)} tấm mới nhất` }),
      task('again', 'Chụp tấm khác, hoặc cất máy'),
    ],
    edges: [
      ...chain('free', 'camera', 'frame', 'count', 'card', 'album'),
      ...chain('count', 'friends', 'album'),
      ...chain('card', 'again'),
    ],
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
