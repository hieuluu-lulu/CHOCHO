import type { PhotoRefusal } from '../../data/photo';
import type { ControlHint } from './vi';

/** Chụp hình chung: the camera on its tripod, the postcards that come of it, and the album. */
export interface PhotoStrings {
  /** The button that takes the camera out, where there are no keys. */
  readonly open: string;
  readonly finder: {
    /** What a screen reader calls it. */
    readonly label: string;
    readonly setting: string;
    readonly framing: string;
    readonly taken: string;
    readonly folding: string;
    readonly heads: string;
    readonly nobody: string;
    readonly zoom: string;
    readonly keys: readonly ControlHint[];
  };
  /** The four buttons of a touch screen. */
  readonly touch: {
    readonly snap: string;
    readonly away: string;
    readonly nearer: string;
    readonly wider: string;
    readonly joystick: string;
  };
  /** What is called out with so many seconds left, from one on. */
  readonly counts: readonly string[];
  /** Before the camera of a friend. */
  readonly friend: {
    readonly counting: string;
    readonly beside: string;
    readonly waiting: string;
    readonly ready: string;
  };
  readonly refusals: Readonly<Record<PhotoRefusal, string>>;
  /** What is written on a postcard. */
  readonly card: {
    readonly title: string;
    readonly village: string;
    /** In the player's own house, and in one of the others. */
    readonly home: string;
    readonly house: string;
    readonly people: string;
    readonly and: string;
    readonly more: string;
    readonly nobody: string;
    readonly when: string;
    readonly postmark: string;
    readonly postmarkDay: string;
    readonly stamp: string;
    /** The beginning of the name of its file. */
    readonly file: string;
    /** What a screen reader says of it. */
    readonly alt: string;
  };
  readonly dialog: {
    readonly title: string;
    readonly titleFrom: string;
    readonly developing: string;
    readonly ruined: string;
    readonly save: string;
    readonly copy: string;
    readonly copied: string;
    readonly copyFailed: string;
    readonly share: string;
    readonly shareFailed: string;
    readonly another: string;
    readonly close: string;
    readonly back: string;
    readonly note: string;
  };
  readonly news: { readonly line: string; readonly open: string; readonly dismiss: string };
  readonly album: { readonly title: string; readonly empty: string; readonly note: string };
}

export const viPhoto: PhotoStrings = {
  open: 'Chụp hình',
  finder: {
    label: 'Ống ngắm máy ảnh',
    setting: 'Đang dựng máy ảnh…',
    framing: 'Rủ mọi người đứng vào khung rồi bấm máy',
    taken: 'Tách! Đẹp rồi!',
    folding: 'Đang cất máy ảnh…',
    heads: '{count} người trong hình',
    nobody: 'Chưa có ai trong hình',
    zoom: 'Độ gần: {step}/{steps}',
    keys: [
      [['E'], 'bấm máy'],
      [['W', 'A', 'S', 'D'], 'đi lại'],
      [['G'], 'tạo dáng'],
      [['Shift', 'W', 'A', 'S', 'D'], 'xoay máy'],
      [['Q', 'R'], 'lùi xa, lại gần'],
      [['F'], 'cất máy'],
    ],
  },
  touch: {
    snap: 'Bấm máy',
    away: 'Cất máy',
    nearer: 'Lại gần',
    wider: 'Lùi xa',
    joystick: 'Cần di chuyển',
  },
  counts: ['Cười!', 'Ba…', 'Hai…', 'Một…'],
  friend: {
    counting: '{name} chụp hình tề, tạo dáng đi!',
    beside: '{name} chụp hình tề, chạy vô đứng chung đi!',
    waiting: '{name} dựng máy ảnh tề, vô đứng chung hỉ!',
    ready: 'Đứng rứa là có trong hình rồi, chờ {name} bấm máy hỉ.',
  },
  refusals: {
    chase: 'Đang bị dí tề, chạy cái đã rồi hãy chụp!',
    riding: 'Xuống xe cái đã rồi dựng máy ảnh hỉ.',
    afloat: 'Dưới nước ri thì dựng máy răng được, lên bờ đã.',
    game: 'Chơi cho xong ván ni rồi chụp hỉ.',
    asleep: 'Đang ngủ mà, dậy rồi hãy chụp.',
    busy: 'Tay đang dở việc, xong rồi hãy chụp hỉ.',
    storm: 'Mưa gió ri thì ướt hết máy ảnh. Tạnh rồi chụp hỉ.',
    cramped: 'Chỗ ni chật quá, ra chỗ rộng hơn rồi dựng máy hỉ.',
  },
  card: {
    title: '{place}, Xóm Quẹo',
    village: 'Xóm Quẹo',
    home: 'Ở nhà',
    house: 'Nhà bạn',
    people: 'Trong hình: {names}',
    and: 'và',
    more: '{count} bạn nữa',
    nobody: 'Kỷ niệm một ngày ở Xóm Quẹo',
    when: '{part}, ngày thứ {day}',
    postmark: 'BƯU ĐIỆN XÓM QUẸO',
    postmarkDay: 'NGÀY {day}',
    stamp: 'TEM THƯ',
    file: 'chup hinh',
    alt: 'Bưu ảnh: {title}. {people}. {when}.',
  },
  dialog: {
    title: 'Hình rửa xong rồi!',
    titleFrom: 'Hình {name} chụp',
    developing: 'Đang rửa ảnh…',
    ruined: 'Tấm này bị cháy phim mất rồi. Chụp lại tấm khác nhé!',
    save: 'Lưu ảnh',
    copy: 'Chép ảnh',
    copied: 'Đã chép',
    copyFailed: 'Trình duyệt không cho chép ảnh. Hãy bấm “Lưu ảnh”.',
    share: 'Gửi bạn',
    shareFailed: 'Chưa gửi được. Hãy bấm “Lưu ảnh” rồi gửi sau.',
    another: 'Chụp tấm khác',
    close: 'Đóng',
    back: 'Về sổ tay',
    note: 'Ảnh chỉ nằm trong máy của bạn, không gửi đi đâu cả.',
  },
  news: {
    line: 'Có hình chụp chung với {name}!',
    open: 'Xem hình',
    dismiss: 'Để sau, hình có trong sổ tay',
  },
  album: {
    title: 'Hình chụp',
    empty: 'Chưa có tấm nào. Dựng máy ảnh (phím P, hoặc nút Chụp hình) rồi rủ mọi người vào chụp.',
    note: 'Sổ giữ {count} tấm mới nhất cho tới khi đóng trang. Muốn giữ luôn thì bấm vào hình rồi lưu về máy.',
  },
};
