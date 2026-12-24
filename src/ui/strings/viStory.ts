import type { DialogueLine } from '../../data/dialogues';
import type { ChapterId, SpeakerId } from '../../data/story';

/**
 * Vietnamese copy of the story "Mùa hè náo loạn". Lines are found by the `textKey` of a
 * `DialogueLine`; keep each under 120 characters, so that it fits the box on a phone held
 * sideways. The friends call the player "cậu", which fits a girl as well as a boy.
 */

const SPEAKERS = {
  ti: 'Tí',
  na: 'Na',
  'bac-tu': 'Bác Tư',
  'co-hanh': 'Cô Hạnh',
  'chu-bay': 'Chú Bảy',
  'ba-sau': 'Bà Sáu',
  'ong-lai': 'Ông Lái',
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
  // The friends at the crossroads: the shortcuts, and where Mực hides things.
  'shortcuts-1': 'Tớ biết hai lối tắt hay lắm! Một lối sau sân giếng, một lối cạnh nhà ngói lớn.',
  'shortcuts-2': 'Tớ vẽ mũi tên phấn giữa mỗi lối. Cậu đi qua cả hai là thuộc đường ngay.',
  'shortcuts-3': 'Nhớ để ý dấu chân của Mực nữa nhé! Nó hay tha đồ đi giấu ở đâu ấy.',
  'ti-shortcuts-1': 'Dấu chân Mực bắt đầu từ gốc đa ấy. Tớ thề là to bằng cái nón!',
  'na-shortcuts-1':
    'Mũi tên đầu ở lối đi sau sân giếng, mũi tên thứ hai ở ngay bên hông nhà ngói lớn.',
  'na-run-1':
    'Thuộc đường rồi thì chạy một mạch xem! Xuất phát ở cột cờ đuôi nheo ngay ngã tư nhé.',
  'na-ran-1': 'Cậu thuộc đường như người trong xóm rồi! Tí đang nghĩ ra trò thách cậu kìa.',
  // Tí dares the player to keep up with Bông.
  'dare-1': 'Cậu thuộc hết lối tắt rồi á? Vậy tớ thách: đố cậu theo kịp Bông ở bờ sông!',
  'dare-2': 'Bông mê chạy lắm. Nó dẫn trước, mình theo các dấu chân vàng, đừng chặn đường nó nhé.',
  'dare-3': 'Theo đường đê về phía tây là tới sân bóng. Về kể tớ nghe đấy!',
  'ti-race-1': 'Bông ở cạnh chòi câu cá ven sông. Cậu cứ lại gần là nó chạy trước dẫn đường.',
  'na-race-1': 'Đừng dồn Bông vào góc. Cứ chạy theo sau, nó khắc dừng lại đợi cậu.',
  'race-done-1': 'Một vòng sân luôn á? Thế là Bông đuổi cậu hay cậu đuổi Bông?',
  'race-done-2': 'Chẳng ai đuổi ai cả. Hai bạn chạy cùng nhau thôi!',
  'race-done-3': 'Vậy để tớ kể là cậu chạy nhanh hơn cả xe đạp. À, bác Tư đang tìm người giúp đấy.',
  'ti-parcel-1': 'Bác Tư gọi cậu nãy giờ kìa. Chắc có việc gì hay lắm!',
  'na-parcel-1': 'Chợ với sân đình ở phía đông. Ra đường đê rồi rẽ trái là thấy cổng chợ.',
  // The parcel, and the uproar at the communal house.
  'parcel-1': 'Cháu đây rồi! Giúp bác mang gói chè này sang sân đình cho cô Hạnh nhé.',
  'parcel-2': 'Ra đường đê, rẽ trái, qua cổng chợ là thấy đình. Đi chậm thôi kẻo rơi.',
  'ti-yard-1': 'Sân đình lộng gió lắm đấy. Giúp cô Hạnh xong thì về kể tớ nghe với nhé!',
  'bac-tu-parcel-1': 'Cô Hạnh ở sân đình, ngay sau chợ. Ra đường đê rồi rẽ trái nhé cháu.',
  'bac-tu-thanks-1': 'Cô Hạnh khen cháu mãi. Có gì vui cháu cứ kể bác nghe với nhé.',
  'hanh-hello-1':
    'Chào cháu. Sân đình là của chung, cháu chơi thoải mái nhưng nhớ giữ trật tự nhé.',
  'delivery-1': 'Gói chè bác Tư gửi đây à? Cảm ơn cháu, đặt xuống ghế giúp cô.',
  'delivery-2': 'Ối! Gió to quá! Nón bay hết rồi, quả bóng của bọn trẻ cũng lăn ra chợ kìa!',
  'delivery-3': 'Cháu nhặt giúp cô ba cái nón với. Bóng lăn gần chỗ Ú, cứ đi vòng, đừng chạy nhé.',
  'hanh-tidy-1':
    'Ba cái nón trong sân, quả bóng ngoài chợ. Ú mà sủa thì cháu cứ lùi lại là nó thôi.',
  'calm-1': 'Nón đủ, bóng cũng về rồi. Sân đình lại gọn như chưa có gì xảy ra!',
  'calm-2': 'Cháu biết giúp một tay thế này, lần sau có lỡ ồn ào cô cũng bỏ qua.',
  'hanh-calm-1': 'Ú sủa to thế thôi chứ nhát lắm. Đứng yên một lúc là nó quen hơi cháu.',
  // The last page, and who saw Tí with it.
  'missing-1': 'Nguy rồi! Trang cuối của danh sách biến đâu mất. Sắp tới giờ loa xóm rồi!',
  'missing-2': 'Tớ… tớ nhớ là để đâu đó mà. Hay là để quên ở chỗ mọi người?',
  'missing-3': 'Cậu hỏi bác Tư, chú Bảy sửa xe và cô Hạnh giúp bọn tớ nhé.',
  'ti-missing-1': 'Ba lô tớ à? Tớ lục rồi… chắc thế. Toàn vỏ kẹo thôi.',
  'na-missing-1': 'Bác Tư ở quầy, chú Bảy cuối chợ, cô Hạnh ở sân đình. Ai cũng tinh mắt lắm.',
  'clue-shop-1': 'Trang giấy à? Bác thấy Tí cầm nó lúc mua kẹo, rồi chạy vù sang phía chợ.',
  'bac-tu-clue-1': 'Cháu hỏi thêm chú Bảy với cô Hạnh xem. Cả xóm ai cũng để ý Tí cả.',
  'clue-repair-1': 'Tí có ghé đây bơm xe. Tay cầm kẹo, nách kẹp tờ giấy, chạy tiếp vào sân đình.',
  'clue-yard-1': 'Cô thấy Tí gấp tờ giấy lại cho khỏi bay, rồi nhét vào đâu đó trên lưng ấy.',
  'bac-tu-backpack-1':
    'Trên lưng Tí à? Thế thì cháu ra ngã tư hỏi thẳng nó xem. Nó đứng ngay kia kìa.',
  'backpack-1': 'Trên lưng? Tí ơi, cậu xem lại ba lô chưa?',
  'backpack-2': 'Đã bảo tớ lục rồi mà! Trong này làm gì có—',
  'fallen-1': 'Ú sủa tận ngoài chợ mà Tí nhảy dựng! Kìa, trang giấy rơi ra từ ba lô!',
  'reunion-1': 'Hóa ra nó ở trong ba lô tớ suốt! Thôi, cái này đừng kể cho ai nhé.',
  'reunion-2': 'Muộn rồi, tớ kể rồi! Nào là ba vòng quanh xóm, nào là nhảy cao bằng nóc nhà…',
  'reunion-3': 'Đủ trang, đủ trò! Mang ra quầy nhờ bác Tư ghim lên cho cả xóm xem đi!',
  'pin-it-1': 'Mang danh sách ra quầy bác Tư đi cậu. Nhanh kẻo loa xóm gọi giờ cơm!',
  // The ending, and the days after it.
  'ending-1': '“Xóm Mình Có Gì Vui?” Khá lắm! Bác ghim ngay cạnh quầy cho ai cũng thấy.',
  'ending-2': 'Cả xóm cười suốt chiều nay đấy. Tặng cháu tấm bưu thiếp làm kỷ niệm này.',
  'ending-3': 'Loa xóm gọi giờ cơm rồi! Về thôi không mẹ tớ ra tận đây mất!',
  'ending-4': 'Mai chơi tiếp nhé. Nhưng nhớ… đừng làm phiền mấy bạn chó!',
  'bac-tu-after-1': 'Danh sách vẫn ghim ở đây này. Ai vào mua hàng cũng đứng đọc rồi cười.',
  'ti-after-1': 'Mai mình viết danh sách mới nhé! Trang đầu tiên: thi xem ai dậy sớm nhất.',
  'na-after-1': 'Mấy bạn chó về chỗ ngủ cả rồi. Mình cứ dạo quanh xóm, còn khối thứ chưa xem.',
  // Beside the story: the bell, and the snack for the ferryman.
  'bay-hello-1': 'Chú Bảy sửa xe đây. Xe kêu cọt kẹt, chuông không reo, cứ mang ra cho chú.',
  'bay-hello-2':
    'Chú vừa lắp chuông mới. Cháu đạp thử dọc đường đê, tới dấu nào thì bấm chuông nhé.',
  'bay-thanks-1': 'Chuông kêu giòn quá! Đứng tận cuối chợ mà chú nghe rõ mồn một.',
  'snack-1': 'Mua bánh rán đi cháu! À mà, cháu mang hộ bà gói này ra bến đò cho ông Lái với.',
  'snack-2': 'Ông ấy chờ khách từ sáng, chắc đói lắm rồi. Đi hết đường đê về phía tây là tới.',
  'sau-waiting-1': 'Bánh còn nóng đấy, mang ra bến đò cho ông Lái nhanh kẻo nguội nhé cháu.',
  'sau-thanks-1': 'Ông Lái khen bánh bà ngon à? Thế thì mai bà rán thêm!',
  'lai-hello-1': 'Đò qua sông còn lâu mới chạy. Cháu cứ ngồi đây ngắm nước cho mát.',
  'lai-snack-1': 'Bánh rán của bà Sáu! Còn nóng nguyên. Cháu đi nhanh thật đấy.',
  'lai-snack-2': 'Cháu ghé đây lúc nào cũng được. Hoàng hôn trên sông là đẹp nhất xóm.',
  'lai-after-1': 'Bông hay chạy quanh sân bóng kia kìa. Nó chỉ thích có người chạy cùng thôi.',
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
  epilogue: {
    title: 'Kết — Chuyện kể đầu ngõ',
    summary: 'Danh sách ghim cạnh quầy, loa xóm gọi cơm, và cả làng vẫn mở cửa cho bạn dạo chơi.',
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
} as const;
