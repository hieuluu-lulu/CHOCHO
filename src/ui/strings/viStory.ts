import type { ChapterId, DialogueLine, SpeakerId } from '../../data/story';

/**
 * Vietnamese copy of the story "Mùa hè náo loạn". Lines are found by the `textKey` of a
 * `DialogueLine`; keep each under 120 characters, so that it fits the box on a phone held
 * sideways. The friends call the player "cậu", which fits a girl as well as a boy.
 */

const SPEAKERS = {
  ti: 'Tí',
  na: 'Na',
  'bac-tu': 'Bác Tư',
} as const satisfies Record<SpeakerId, string>;

const LINES: Readonly<Record<DialogueLine['textKey'], string | undefined>> = {
  // The friends by the shop: the list, the deadline, and the gust of wind.
  'intro-1': 'A, cậu đây rồi! Nghỉ hè rồi đấy! Tớ viết hẳn một danh sách: “Xóm Mình Có Gì Vui?”',
  'intro-2':
    'Tìm cây đa, bấm chuông xe đạp, ngắm chú chó sủa to nhất… Toàn trò vui mà chẳng phiền ai.',
  'intro-3':
    'Xong hết trước khi loa xóm báo giờ cơm tối là vô địch! Hẹn nhau ở tạp hóa bác Tư nhé.',
  'intro-4': 'Khoan đã… gió to quá! Tí ơi, giữ chặt tờ giấy!',
  'intro-5': 'Á! Bay mất rồi! Có một trang bay sang phía cổng nhà Vàng kìa!',
  'intro-6':
    'Cậu nhặt giúp nhé. Đi nhẹ thôi: Vàng mà giật mình sủa thì cứ chạy ra cổng làng là yên.',
  'ti-waiting-1': 'Trang giấy rơi ngay trước cổng nhà Vàng, bên kia ngõ ấy. Cậu thấy chưa?',
  'na-waiting-1':
    'Trang giấy ở trước cổng nhà Vàng. Nhặt xong mà Vàng sủa thì chạy thẳng ra cổng làng nhé.',
  'page-back-1': 'Cậu nhặt được rồi! Tờ danh sách lại đủ trang.',
  'page-back-2':
    'Vàng sủa to thế mà cậu vẫn mang về được á? Tớ sẽ kể là nó đuổi cậu ba vòng quanh xóm!',
  'page-back-3':
    'Vàng chỉ giật mình thôi mà. Mai mình đi tiếp nhé: nghe nói ngõ này thông sang ngõ kia…',
  'ti-chatter-1': 'Lúc Vàng sủa, tớ nhảy cao ngang nóc tạp hóa luôn. Thật đấy!',
  'na-chatter-1': 'Chó nào cũng có chỗ riêng của nó. Mình đứng xa xa mà ngắm cũng vui rồi.',
  'bac-tu-hello-1': 'Ô, cháu nhà ai mà nhanh nhẹn thế! Bác Tư đây. Tạp hóa của bác cái gì cũng có.',
  'bac-tu-hello-2':
    'Chợ với sân đình ở phía đông, bờ sông ở phía tây. Cứ theo đường đê trước cổng làng mà đi.',
  'bac-tu-hello-3':
    'Chó trong xóm chỉ sủa dọa thôi. Mình để chúng nó yên là chúng nó quý. Chơi vui nhé cháu!',
  'bac-tu-again-1':
    'Lạc đường thì ra đường đê là thấy lối. Bao giờ loa xóm báo giờ cơm thì nhớ về nhé cháu.',
};

interface ChapterText {
  readonly title: string;
  readonly summary: string;
}

const CHAPTERS = {
  prologue: {
    title: 'Mở đầu — Nghỉ hè rồi!',
    summary: 'Gặp Tí và Na cạnh tạp hóa, nhận danh sách “Xóm Mình Có Gì Vui?”.',
  },
  'chapter-1': {
    title: 'Chương 1 — Cả xóm thức giấc',
    summary: 'Tìm trang giấy bị gió cuốn đi và làm quen với bác Tư.',
  },
  'chapter-2': {
    title: 'Chương 2 — Ngõ này thông ngõ kia',
    summary: 'Na chỉ lối tắt, còn Mực dẫn tới một góc sân bí mật.',
  },
  'chapter-3': {
    title: 'Chương 3 — Ai đuổi ai?',
    summary: 'Thi chạy với Bông theo con đường có đánh dấu.',
  },
  'chapter-4': {
    title: 'Chương 4 — Náo loạn sân đình',
    summary: 'Giao đồ, trả bóng và giúp sân đình yên ắng trở lại.',
  },
  'chapter-5': {
    title: 'Chương 5 — Trước giờ cơm tối',
    summary: 'Tìm trang cuối của danh sách và về tạp hóa trước giờ loa xóm.',
  },
} as const satisfies Record<ChapterId, ChapterText>;

export const viStory = {
  speakers: SPEAKERS,
  lines: LINES,
  chapters: CHAPTERS,
  /** The dialogue box. */
  next: 'Tiếp',
  done: 'Xong',
  skip: 'Bỏ qua',
  nextKey: 'E',
  skipKey: 'Q',
  /** Read out after the name of whoever speaks. */
  says: 'nói:',
  /** The journal. */
  title: 'Câu chuyện',
  planned: 'Sắp có',
} as const;
