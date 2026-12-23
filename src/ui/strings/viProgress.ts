import type { ChallengeId, KeepsakeId, PlaceId } from '../../data/collectibles';
import type { LessonId, MissionId } from '../../data/missions';
import type { OutfitId } from '../../data/outfits';
import type { SaveHealth } from '../../game/ProgressView';

interface Find {
  readonly name: string;
  /** Where to look for it, for whoever has not found it yet. */
  readonly hint: string;
}

const KEEPSAKES = {
  'honeycomb-sandal': { name: 'Dép tổ ong', hint: 'Hình như Vàng tha về sân nhà nó.' },
  'spinning-top': { name: 'Con quay gỗ', hint: 'Góc sân đình, chỗ khuất gần ngã tư phía tây.' },
  marbles: { name: 'Bi ve', hint: 'Trong sân tạp hóa.' },
  'clay-pig': { name: 'Lợn đất', hint: 'Sân nhà đầu tiên bên trái cổng làng.' },
  pinwheel: { name: 'Chong chóng', hint: 'Vườn sau có cây rơm ở góc tây nam.' },
  'star-lantern': { name: 'Đèn ông sao', hint: 'Sân nhà ngói lớn nhìn ra ao sen.' },
  kite: { name: 'Diều giấy', hint: 'Cuối ngõ sau, phía đông, chỗ lộng gió.' },
  'dough-rooster': { name: 'Tò he gà trống', hint: 'Dọc ngõ phía tây.' },
  'paper-drum': { name: 'Trống bỏi', hint: 'Vườn sau ở góc đông nam.' },
  'bamboo-dragonfly': { name: 'Chuồn chuồn tre', hint: 'Cạnh ao sen, dưới rặng cau.' },
} as const satisfies Record<KeepsakeId, Find>;

const PLACES = {
  'village-gate': 'Cổng làng',
  'tea-stall': 'Quán nước đầu làng',
  shop: 'Tạp hóa',
  banyan: 'Cây đa giếng nước',
  'lotus-pond': 'Ao sen',
  'big-house': 'Nhà ngói lớn',
  'kitchen-garden': 'Vườn rau',
  'areca-grove': 'Rặng cau',
} as const satisfies Record<PlaceId, string>;

interface MissionText {
  readonly title: string;
  readonly hint: string;
}

const MISSIONS = {
  'first-steps': { title: 'Làm quen với xóm', hint: 'Thử từng nút điều khiển.' },
  'look-around': { title: 'Dạo một vòng', hint: 'Ghé thăm các địa điểm trong xóm.' },
  keepsakes: { title: 'Kỷ vật tuổi thơ', hint: 'Nhặt những món đồ lấp lánh trong sân vườn.' },
  'escape-vang': { title: 'Chạy đâu cho thoát', hint: 'Chọc Vàng rồi chạy thoát khỏi nó.' },
  'follow-muc': { title: 'Theo dấu Mực', hint: 'Đuổi theo Mực qua hết các dấu chân vàng.' },
  'every-corner': { title: 'Thuộc từng ngõ ngách', hint: 'Khám phá hết các địa điểm trong xóm.' },
  collector: { title: 'Nhà sưu tầm nhí', hint: 'Tìm đủ mọi kỷ vật.' },
} as const satisfies Record<MissionId, MissionText>;

/** The first mission says how, for the device in use. */
const LESSONS = {
  walk: { desktop: 'Đi vài bước bằng W A S D.', touch: 'Đẩy cần bên trái để đi vài bước.' },
  look: { desktop: 'Bấm chuột rồi rê để nhìn quanh.', touch: 'Kéo màn hình để nhìn quanh.' },
  sprint: { desktop: 'Giữ Shift và chạy thật nhanh.', touch: 'Bấm nút Chạy rồi đẩy cần.' },
  jump: { desktop: 'Bấm Space để nhảy.', touch: 'Bấm nút Nhảy.' },
  greet: { desktop: 'Bấm E để vẫy tay chào.', touch: 'Bấm nút Chào để vẫy tay.' },
} as const satisfies Record<LessonId, { desktop: string; touch: string }>;

const OUTFITS = {
  football: 'Áo số 10',
  festival: 'Áo đỏ ngày hội',
  lotus: 'Nón lá sen',
  harvest: 'Lúa chín',
  moonlight: 'Đêm trăng',
} as const satisfies Record<OutfitId, string>;

const RECORDS = {
  vang: 'Thoát khỏi Vàng',
  muc: 'Theo kịp Mực',
} as const satisfies Record<ChallengeId, string>;

const SAVING = {
  ok: 'Tiến trình được lưu trên trình duyệt này, không gửi đi đâu.',
  recovered: 'Bản lưu bị hỏng một phần. Trò chơi đã giữ lại những gì còn đọc được.',
  unavailable: 'Trình duyệt không cho lưu. Tiến trình sẽ mất khi đóng trang.',
  newer: 'Bản lưu thuộc phiên bản mới hơn nên được giữ nguyên. Lần chơi này không được lưu.',
} as const satisfies Record<SaveHealth, string>;

/** Vietnamese copy about missions, finds and the journal. */
export const viProgress = {
  keepsakes: KEEPSAKES,
  places: PLACES,
  missions: MISSIONS,
  lessons: LESSONS,
  outfits: OUTFITS,
  records: RECORDS,
  saving: SAVING,
  keepsakeCount: 'Kỷ vật: {found} trên {total}',
  objectiveLabel: 'Nhiệm vụ',
  count: '{done}/{total}',
  points: '+{points} điểm',
  news: {
    keepsake: 'Nhặt được {name}!',
    keepsakeDetail: 'Kỷ vật {found}/{total}',
    place: 'Khám phá: {name}',
    mission: 'Xong nhiệm vụ: {name}',
    outfit: 'Có đồ mới: {name}',
    outfitDetail: 'Mở Sổ tay khi tạm dừng để thay đồ.',
    save: 'Lưu ý về bản lưu',
  },
  journal: {
    open: 'Sổ tay',
    title: 'Sổ tay Xóm Nhỏ',
    back: 'Quay lại',
    score: 'Tổng điểm: {score}',
    missions: 'Nhiệm vụ',
    keepsakes: 'Kỷ vật ({found}/{total})',
    places: 'Địa điểm ({found}/{total})',
    records: 'Kỷ lục',
    outfits: 'Trang phục',
    state: { locked: 'Chưa mở', active: 'Đang làm', completed: 'Đã xong' },
    lockedMission: 'Làm xong nhiệm vụ trước để mở.',
    notFound: 'Chưa tìm thấy',
    noRecord: 'Chưa có',
    record: '{score} điểm',
    unlockBy: 'Xong “{name}” để mở',
    erase: 'Xóa tiến trình',
  },
  erase: {
    title: 'Xóa hết tiến trình?',
    body: 'Điểm, nhiệm vụ, kỷ vật, kỷ lục và trang phục sẽ mất hẳn, không lấy lại được.',
    confirm: 'Xóa và chơi lại từ đầu',
    cancel: 'Giữ lại',
  },
} as const;
