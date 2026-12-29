import type { HostId, VisitLine } from '../../data/visit';
import type { PastimeText } from './viPastimes';

interface VisitStrings {
  /** The parents of a friend, by the friend's name; and how they speak to a child who is not theirs. */
  readonly who: Readonly<
    Record<HostId, { readonly name: string; readonly me: string; readonly you: string }>
  >;
  readonly lines: Readonly<Record<VisitLine, string>>;
  readonly pastime: PastimeText;
}

/**
 * At a friend's. To the friend's parents the player is "cháu", never "con": they have a mother and a
 * father of their own at home.
 */
export const viVisit: VisitStrings = {
  who: {
    'host-mother': { name: 'Mạ của {child}', me: 'bác', you: 'cháu' },
    'host-father': { name: 'Ba của {child}', me: 'bác', you: 'cháu' },
  },
  lines: {
    'visit-morning': '{You} qua chơi sớm rứa? Vô nhà đi, {me} mới hãm ấm nước chè đây!',
    'visit-noon': 'Trưa nắng rứa mà {you} cũng đi chơi à? Vô đây cho mát, kẻo say nắng hí.',
    'visit-afternoon': 'A, bạn của {child} đó hả? Vô chơi đi {you}, cứ tự nhiên nghe!',
    'visit-evening': 'Tối rồi mà {you} còn qua à? Chơi một chút rồi về, kẻo mạ {you} trông hí.',
    'visit-tea': 'Uống chén nước chè đi {you}. Nóng đó, thổi phù phù rồi hẵng uống!',
    'visit-sandals': '{You} để dép ngoài thềm chưa rứa? {Me} mới lau nhà xong đó hí!',
    'visit-child': '{child} nhà {me} ham chơi hung, kêu ba lần mới về ăn cơm. {You} có rứa không?',
    'visit-dogs': 'Nghe nói {you} chạy nhanh nhất xóm, chó dí cũng không kịp. Thiệt không đó?',
    'visit-fish': 'Hồi xưa {me} câu được một chú cá to bằng chiếc ghe. Thiệt! Tiếc là nó sẩy mất.',
    'visit-chess': 'Khi mô rảnh qua đây đánh cờ với {me}. {Me} chấp {you} hẳn một quân xe đó!',
    'visit-fields': 'Mần ruộng về mỏi lưng ghê. {You} cứ chơi đi, {me} duỗi chân một chút hí.',
    'visit-dinner': 'Nhà {me} đang ăn cơm. Mạ {you} cũng đợi cơm bên nhà tề, về ăn cho nóng!',
    'visit-asleep':
      '{child} đang ngủ, {you} nói nhỏ thôi hí. Dậy rồi {me} biểu qua chơi với {you}.',
    'visit-table': 'Mạ {you} đang đợi cơm bên nhà tề! Ăn no rồi qua đây chơi tiếp hí.',
    'visit-night': 'Cả nhà bạn ngủ hết rồi. Đi nhè nhẹ thôi, kẻo người ta thức giấc…',
    moved: 'Chừ mình có nhà riêng ở Ngõ Mới rồi! Cứ theo hình ngôi nhà trên la bàn mà về.',
    'moved-back': 'Chừ mình về lại ngôi nhà cạnh cổng làng.',
    vacant: 'Nhà ni để dành cho bạn. Rủ bạn vô phòng chơi chung là có người tới ở liền!',
  },
  pastime: {
    title: 'Qua nhà bạn chơi',
    lines: { visit: 'Ba mạ của {name} đó. Khoanh tay chào một tiếng cho lễ phép nào!' },
  },
};
