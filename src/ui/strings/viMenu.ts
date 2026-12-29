import type { GraphicsQuality, JoystickSize, QualityLevel } from '../../data/settings';

/** Vietnamese copy of the main menu, the settings, the credits and the rest of the pause menu. */

const QUALITY = {
  auto: 'Tự động',
  low: 'Thấp',
  medium: 'Vừa',
  high: 'Cao',
} as const satisfies Record<GraphicsQuality, string>;

/** What each level looks like, for whoever chooses one. */
const QUALITY_NOTES = {
  low: 'Không có bóng đổ, hình thô hơn. Dành cho máy yếu.',
  medium: 'Bóng đổ vừa phải, hình khá nét.',
  high: 'Bóng đổ mịn, hình sắc nét nhất.',
} as const satisfies Record<QualityLevel, string>;

const JOYSTICK = {
  small: 'Nhỏ',
  medium: 'Vừa',
  large: 'Lớn',
} as const satisfies Record<JoystickSize, string>;

export const viMenu = {
  title: {
    /** The first press of a new player, and the first of one who comes back. */
    play: 'Chơi ngay',
    continue: 'Tiếp tục',
    /** Why "continue" cannot be pressed yet. */
    nothingSaved: 'Chưa có lần chơi nào được lưu.',
    newGame: 'Chơi mới',
    collection: 'Bộ sưu tập',
    settings: 'Cài đặt',
    credits: 'Giới thiệu',
    menu: 'Màn hình chính',
    tagline: 'Một ngày hè ở Xóm Quẹo',
    newGameTitle: 'Chơi lại từ đầu?',
    newGameConfirm: 'Xóa và chơi mới',
  },
  /** What the village calls the player, asked before the first game. */
  name: {
    title: 'Bạn tên là gì?',
    intro: 'Cả xóm sẽ gọi bạn bằng tên này. Đổi lại lúc nào cũng được trong Cài đặt.',
    label: 'Tên của bạn',
    ideasLabel: 'Gợi ý tên',
    ideas: ['Bi', 'Bống', 'Tèo', 'Nấm', 'Sóc', 'Cà Rốt'],
    done: 'Vào xóm chơi',
    back: 'Quay lại',
    /** For whoever has no name yet. */
    someone: 'Bạn nhỏ',
  },
  puppyName: {
    title: 'Đổi tên cho {name}',
    intro: 'Bạn chơi cùng lại gần cũng sẽ thấy tên này.',
    label: 'Tên mới của bé',
    ideasLabel: 'Gợi ý tên cho chó con',
    done: 'Gọi vậy nha',
    back: 'Thôi, giữ tên cũ',
  },
  paused: {
    settings: 'Cài đặt',
    toTitle: 'Về màn hình chính',
    /** With friends: it is also the way out of the room. */
    toTitleFromRoom: 'Rời phòng, về màn hình chính',
    /** Asked when a game, with a dog or against the clock, is on and would be given up. */
    leaveTitle: 'Bỏ cuộc chơi đang dở?',
    leaveBody: 'Cuộc chơi sẽ dừng lại giữa chừng và lần này không được tính điểm.',
    leaveConfirm: 'Bỏ cuộc',
    leaveCancel: 'Chơi tiếp',
  },
  settings: {
    title: 'Cài đặt',
    done: 'Xong',
    saved: 'Cài đặt được lưu trên trình duyệt này và có hiệu lực ngay.',
    percent: '{value}%',
    player: 'Nhân vật',
    name: 'Tên',
    nameNote: 'Đang ở trong phòng thì bạn bè thấy tên mới từ lần vào phòng sau.',
    audio: 'Âm thanh',
    masterVolume: 'Âm lượng chung',
    musicVolume: 'Nhạc',
    sfxVolume: 'Hiệu ứng',
    controls: 'Điều khiển',
    sensitivity: 'Độ nhạy camera',
    invertY: 'Đảo chiều lên xuống của camera',
    controlHints: 'Hiện gợi ý phím khi chơi',
    joystickSize: 'Cỡ cần di chuyển',
    joystick: JOYSTICK,
    graphics: 'Đồ họa',
    quality: 'Chất lượng hình ảnh',
    qualities: QUALITY,
    qualityNotes: QUALITY_NOTES,
    /** With `auto`: the level it has settled on. */
    autoNow:
      'Đang dùng mức {level}. Máy chạy chậm thì trò chơi tự hạ xuống, lát sau lại thử nâng lên.',
    tet: 'Tết xóm Quẹo',
    tetWhen: 'Khi nào ăn Tết',
    tetModes: { auto: 'Theo lịch', on: 'Luôn có', off: 'Tắt' },
    tetNotes: {
      auto: 'Từ 23 tháng Chạp tới mùng 7, cả xóm treo đèn, gói bánh, múa lân, bắn pháo hoa.',
      on: 'Ngày nào cũng là Tết.',
      off: 'Xóm Quẹo như ngày thường.',
    },
    language: 'Ngôn ngữ',
    languages: { vi: 'Tiếng Việt', en: 'English' },
    /** Said under the select: the words are chosen when the page loads. */
    languageNote: 'Đổi ngôn ngữ sẽ tải lại trang.',
    data: 'Dữ liệu',
    eraseNote: 'Xóa điểm, nhiệm vụ, kỷ vật, kỷ lục và trang phục. Tên và cài đặt được giữ nguyên.',
  },
  credits: {
    title: 'Giới thiệu',
    back: 'Quay lại',
    lines: [
      'CHỌC CHÓ: THE GREAT CHASE là một ngày hè ở Xóm Quẹo: dạo quanh xóm, làm quen với mấy bạn chó, chạy cho nhanh và tìm lại kỷ vật tuổi thơ.',
      'Ngày đầu tiên nghỉ hè, Tí và Na khoe tờ danh sách “Xóm Mình Có Gì Vui?”: toàn trò hay, phải xong hết trước khi loa xóm báo giờ cơm tối.',
      'Chưa kịp bắt đầu thì một cơn gió cuốn tờ giấy bay mất. Có trang rơi ngay trước cổng nhà Vàng, chú chó giữ nhà hễ giật mình là sủa vang cả xóm.',
      'Bạn nhặt trang giấy ấy về giúp Tí và Na nhé. Nhẹ chân thôi, mà lỡ Vàng có đuổi thì cứ chạy thẳng ra cổng làng!',
    ],
    reminder: 'Trong game thôi nhé — ngoài đời hãy để các bạn chó yên bình!',
  },
  /** Shown one after the other while the game loads. The reminder comes first. */
  tips: [
    'Trong game thôi nhé — ngoài đời hãy để các bạn chó yên bình!',
    'Bị chó đuổi thì chạy ra cổng làng: ngoài đường đê không chú chó nào theo.',
    'Tí và Na đang đợi cạnh tạp hóa với một danh sách trò vui.',
    'Chiếc xe đạp ở cổng làng chạy nhanh hơn đôi chân, nhưng không nhảy qua rào được.',
    'Mở Sổ tay khi tạm dừng để xem nhiệm vụ, kỷ vật và thay đồ.',
  ],
} as const;
