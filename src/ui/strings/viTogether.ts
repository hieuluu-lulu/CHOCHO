import type { CompanyProblem } from '../../net/CompanyView';

/** Vietnamese copy of playing together: the room, who is in it, and what can go wrong. */

const PROBLEMS = {
  'no-room': 'Không có phòng nào mang mã này. Bạn xem lại mã nhé.',
  full: 'Phòng này đã đủ người rồi.',
  outdated: 'Trang này là bản cũ. Tải lại trang rồi vào phòng nhé.',
  busy: 'Đông quá, chưa có chỗ. Đợi một chút rồi thử lại nhé.',
  unreachable: 'Không tìm được ai qua mạng cả. Kiểm tra mạng rồi thử lại nhé.',
  blocked:
    'Có phòng này nhưng hai máy không nối được với nhau, có khi do mạng chặn. Thử đổi mạng, hoặc để bạn mở phòng nhé.',
  lost: 'Mất kết nối với phòng.',
} as const satisfies Record<CompanyProblem, string>;

export const viTogether = {
  /** The button on the main menu, and the title of the screen it opens. */
  open: 'Chơi cùng bạn',
  intro: 'Rủ bạn vào chung Xóm Quẹo, bao nhiêu người cũng được. Ai cũng thấy nhau trong xóm.',
  own: 'Mỗi người có một căn nhà riêng, và qua chơi nhà nhau được. Chó thì chọc chung, lại chở nhau bằng xe đạp. Ai tìm ra đồ trong truyện thì cả nhóm cùng được tính.',
  /** There is no server in between, which has this price: nobody should find out by chance. */
  direct:
    'Máy của mọi người nối thẳng với máy người mở phòng, nên hai bên có thể biết địa chỉ IP của nhau.',
  name: 'Tên của bạn',
  create: 'Tạo phòng mới',
  or: 'hoặc vào phòng có sẵn',
  code: 'Mã phòng',
  join: 'Vào phòng',
  badCode: 'Mã phòng gồm {count} chữ cái và số.',
  knocking: 'Đang vào phòng…',
  /** Said after a while: two networks may have to be tried out before there is a way. */
  searching: 'Đang tìm đường nối hai máy với nhau, chờ thêm chút nhé…',
  back: 'Quay lại',
  problems: PROBLEMS,
  lobby: 'Phòng của bạn',
  invite: 'Đọc mã này cho bạn bè, hoặc gửi luôn đường dẫn.',
  copy: 'Sao chép đường dẫn',
  copied: 'Đã sao chép!',
  /** Said where the browser gives no access to the clipboard. */
  copyByHand: 'Đường dẫn mời bạn bè',
  /** The address of the page is one that only this computer knows. */
  localOnly: 'Đường dẫn này chỉ mở được trên máy của bạn, ở một cửa sổ khác.',
  members: 'Ai đang trong phòng',
  me: '{name} (bạn)',
  enter: 'Vào chơi',
  leave: 'Rời phòng',
  /** While playing. */
  room: 'Phòng {code}',
  waiting: 'Đang đợi bạn vào…',
  away: 'tạm nghỉ',
  meters: '{distance} m',
  came: '{name} vừa vào xóm!',
  left: '{name} về nhà rồi.',
  /** What a dog is up to with a friend. */
  chased: '{dog} đang dí {name}!',
  bitten: '{dog} ngoạm quần {name} rồi!',
  /** Talking to the room, while playing. */
  chat: {
    label: 'Trò chuyện với cả phòng',
    hint: 'trò chuyện',
    placeholder: 'Nói gì với cả phòng…',
    said: '{name}:',
    unsent: 'Chưa gửi được. Nói chậm lại một chút nhé.',
  },
  astray: 'Mất kết nối, đang nối lại…',
  lost: 'Mất kết nối với phòng. Bạn vẫn chơi tiếp một mình được.',
} as const;
