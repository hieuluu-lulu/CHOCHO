import type { ChoiCard } from '../../data/choi';
import type { LanternKind } from '../../data/fair';

/** A card of bài chòi: what it is called, and the verse that anh Hiệu sings before he says so. */
export interface CardWords {
  readonly name: string;
  /** A line of six syllables, and one of eight. */
  readonly verse: readonly [string, string];
}

/** The verses were made for Xóm Quẹo: none of them has been taken from anywhere. */
const cards: Readonly<Record<ChoiCard, CardWords>> = {
  am: {
    name: 'Ông Ầm',
    verse: ['Trời trong mà sấm ở mô,', 'Mực nghe một tiếng chạy vô gậm giường.'],
  },
  hai: {
    name: 'Bánh Hai',
    verse: ['Bánh xèo Ngoại đổ thơm ghê,', 'Một phần đem biếu, phần về cho tui.'],
  },
  bung: {
    name: 'Ba Bụng',
    verse: ['Ăn xong đám giỗ ba mâm,', 'Ghé nhà chú Bảy hỏi thầm: chè đâu?'],
  },
  tuong: {
    name: 'Tứ Tượng',
    verse: ['Bốn ông ngồi ngó ra sân,', 'Mưa sa nắng táp chẳng lần nào than.'],
  },
  ruot: {
    name: 'Ngũ Ruột',
    verse: ['Con đi chơi tối chưa về,', 'Mạ nghe năm khúc nặng nề nóng ran.'],
  },
  ghe: {
    name: 'Sáu Ghe',
    verse: ['Ngoài sông ai hát hò khoan,', 'Nối đuôi sáu chiếc chở toàn dưa gang.'],
  },
  lieu: {
    name: 'Bảy Liễu',
    verse: ['Bờ ao rủ tóc soi gương,', 'Bảy cô đứng đó, gió thường ghé thăm.'],
  },
  mieng: {
    name: 'Tám Miểng',
    verse: ['Tay bưng, mắt ngó chó vàng,', 'Cái tô tám mảnh nằm ngang giữa nhà.'],
  },
  goi: {
    name: 'Chín Gối',
    verse: ['Nằm nghe Ngoại kể chuyện ma,', 'Đầu kê chín cái vẫn là tỉnh queo.'],
  },
  tro: {
    name: 'Nhứt Trò',
    verse: ['Cả trường chỉ một đứa thôi,', 'Thầy chưa kịp hỏi, trả lời đã xong.'],
  },
  bi: { name: 'Nhì Bí', verse: ['Giàn sau hai trái tròn vo,', 'Chưa ai dám hái, bà ho bên hè.'] },
  quang: {
    name: 'Tam Quăng',
    verse: ['Cây me trái chín đung đưa,', 'Ba lần dép thảy vẫn chưa trúng cành.'],
  },
  moc: {
    name: 'Tứ Móc',
    verse: ['Cần câu bốn lưỡi thả xuôi,', 'Kéo lên toàn dép, cá cười dưới ao.'],
  },
  trot: {
    name: 'Ngũ Trợt',
    verse: ['Đường trơn năm bước năm nhào,', 'Xuống mương tắm sớm, khỏi vào giếng chi.'],
  },
  chang: {
    name: 'Lục Chạng',
    verse: ['Sáu anh đứng tấn kéo co,', 'Dây chưa kịp giật, đứa bò đứa lăn.'],
  },
  vung: {
    name: 'Thất Vung',
    verse: ['Bảy nồi kiếm nắp không ra,', 'Mới hay tụi nhỏ đem qua gõ phèng.'],
  },
  bong: {
    name: 'Bát Bồng',
    verse: ['Ra đường tay ẵm tay mang,', 'Cả bầy tám đứa xếp hàng đòi theo.'],
  },
  dieu: {
    name: 'Cửu Điều',
    verse: ['Chín câu Mạ dặn còn nguyên,', 'Vừa ra khỏi ngõ là quên mười phần.'],
  },
  tu: {
    name: 'Thái Tử',
    verse: ['Con vua mà cũng đi chơi,', 'Quên mang đôi dép, bị mời về cung.'],
  },
  ngheo: {
    name: 'Nhì Nghèo',
    verse: ['Hai anh lộn túi ra coi,', 'Được hai cái lỗ với ngòi bút tre.'],
  },
  ga: { name: 'Ba Gà', verse: ['Trời chưa hửng sáng đã ồn,', 'Ba ông mào đỏ gáy dồn một hơi.'] },
  sach: {
    name: 'Tứ Sách',
    verse: ['Đầu giường bốn cuốn chất cao,', 'Hè qua còn mới, chữ nào cũng nguyên.'],
  },
  dum: {
    name: 'Năm Dụm',
    verse: ['Mưa rào trú dưới hiên nhà,', 'Cả năm chụm lại, té ra ấm liền.'],
  },
  buong: {
    name: 'Sáu Bưởng',
    verse: ['Sáu người khiêng kiệu đình ta,', 'Trống chưa kịp đánh, đã ra tới đồng.'],
  },
  thua: {
    name: 'Bảy Thưa',
    verse: ['Khoanh tay gặp Ngoại đầu đường,', 'Bảy lần dạ dạ, Ngoại thương cho quà.'],
  },
  dung: {
    name: 'Tám Dừng',
    verse: ['Đạp xe mà ngó trời mây,', 'Tám lần thắng gấp trước bầy vịt con.'],
  },
  chua: {
    name: 'Cửu Chùa',
    verse: ['Chuông ngân chín tiếng xa xa,', 'Tiểu còn quét lá gốc đa chưa rồi.'],
  },
};

const lanterns: Readonly<Record<LanternKind, string>> = {
  round: 'Đèn tròn',
  star: 'Đèn ông sao',
  carp: 'Đèn cá chép',
  rabbit: 'Đèn con thỏ',
  dog: 'Đèn con cún',
};

/** Đêm hội Xóm Quẹo: bài chòi, and the lanterns. */
export const viFair = {
  cards,
  lanterns,
  /** On the board by the road, before the ground of the fair. */
  board: {
    title: 'Đêm hội Xóm Quẹo',
    lines: [
      'Cách một ngày có một đêm hội, từ lúc lên đèn tới khuya. Nghe loa xóm báo là ra!',
      'Bài chòi: lên chòi ngồi, giữ ba thẻ. Anh Hiệu hô trúng thẻ mình thì gõ mõ, đủ ba cờ là tới.',
      'Làm lồng đèn: ngồi xuống chiếu cạnh cổng, có người chỉ cho.',
      'Rước đèn: ai có lồng đèn thì đi theo đoàn quanh làng, rồi về lại bãi.',
      'Tan hội nhớ dắt mấy đứa nhỏ về tận nhà.',
    ],
  },
  /** Bài chòi on the panel of the games that are played together. */
  game: {
    label: 'Bài chòi: ai đang chơi',
    phases: { gather: 'Ván sau còn', ready: 'Phát thẻ', call: 'Lá kế' },
    roles: { waits: 'Đợi ván', ready: 'Sẵn sàng', plays: 'Trong chòi' },
    /** The whole game, for whoever has never played it; it stands where the verses are sung later. */
    rules: [
      'Anh Hiệu hát đố một con bài. Trúng thẻ mình thì gõ mõ.',
      'Trúng một con được một cờ. Ai đủ ba cờ trước là tới!',
    ],
    /** Whose words the verses are, and what he says after them. */
    calling: 'Anh Hiệu đang hô',
    named: 'Con {name}!',
    hand: 'Thẻ của mình',
    held: '{name}, chưa có cờ',
    flagged: '{name}, có cờ rồi',
    flags: '{count} cờ',
    struck: { me: 'Mình trúng!', other: '{name} trúng', early: 'đoán trước khi hô tên' },
    barred: 'Gõ lộn, ngồi im đã',
  },
  choi: {
    title: 'Bài chòi',
    lines: {
      called: '{name} rủ chơi bài chòi ở bãi hội. Lên chòi chơi chung!',
      waiting: 'Lên chòi rồi, đợi thêm người vào ván.',
      full: 'Tám chòi đủ người rồi. Đứng coi, có ai xuống thì mình lên.',
      late: 'Khuya rồi, ván chót đủ người rồi. Đêm hội sau ra sớm hí!',
      ready: 'Ba thẻ của mình đó, nhớ mặt cho kỹ. Anh Hiệu sắp hô!',
      listen: 'Câu hát đố tên một con bài. Có thẻ đó thì gõ mõ liền!',
      mine: 'Con đó của mình! Gõ mõ mau!',
      flag: 'Trúng rồi! Bé Cam chạy cờ tới chòi mình.',
      early: 'Chưa hô tên đã đoán ra! Được thêm điểm.',
      wrong: 'Gõ lộn rồi! Cả bãi cười ồ, ngồi im một lát nghe.',
      theirs: '{name} trúng con đó. Nghe tiếp con sau!',
      nobody: 'Con đó không ai có. Hô tiếp!',
      missed: 'Con đó của mình mà! Thẻ bỏ vô ống lại rồi, ráng nghe hí.',
      last: 'Hai cờ rồi! Thêm một cờ nữa là tới, là thắng.',
      nextRound: 'Ván này đang hô dở, đợi ván sau mình vô hí.',
      won: 'TỚI! Đủ ba cờ, mõ gõ liên hồi, cả bãi vỗ tay.',
      lost: '{name} đủ ba cờ trước rồi. Ván sau gỡ!',
      brokenOff: 'Ván này không ai đủ ba cờ. Chơi lại hí!',
    },
  },
  lantern: {
    title: 'Lồng đèn',
    lines: {
      choosing: '{name}. Chọn kiểu khác cũng được, ưng thì làm.',
      frame: 'Vót tre, buộc khung cho chắc đã.',
      paper: 'Phết hồ, dán giấy kiếng lên khung.',
      paint: 'Chấm màu, vẽ mắt vẽ vảy cho có hồn.',
      handle: 'Buộc dây, gắn cán mà xách.',
      candle: 'Còn cây nến nữa thôi, nhờ người lớn châm giùm.',
      made: 'Sáng rồi! Xách đèn đi rước với cả xóm.',
      soon: 'Lát nữa rước đèn quanh làng. Có đèn thì ra đứng chờ.',
      join: 'Đoàn rước đèn đi rồi! Xách đèn chạy theo.',
      walking: 'Đi theo đoàn rước, chung quanh toàn là đèn.',
      walked: 'Rước đèn với cả xóm rồi đó, nhớ tối nay lâu luôn.',
      without: 'Đi tay không hả? Ghé chiếu ở bãi hội, tự làm một cái đèn mà xách.',
    },
    count: 'Xong {count}/{total}',
  },
};
export type FairStrings = typeof viFair;
