import type { WordBy, WordLine } from '../../data/words';
import { heistLines } from './heistWords';
import { viHeist } from './viHeist';
import { viStock } from './viStock';
import type { PastimeText } from './viPastimes';
import { viVisit } from './viVisit';

/** The pastimes that belong to everyday life, by their ids. */
export type LifePastimeId =
  'meal' | 'herd' | 'sweep' | 'hat' | 'oranges' | 'tofu' | 'cat' | 'hens' | 'rescue' | 'visit';

export interface LifeStrings {
  /**
   * Who calls out, and how they speak of themselves and to a child: {me} and {you} in a line; and
   * {child}, for the parents of a friend.
   */
  readonly who: Readonly<
    Record<WordBy, { readonly name: string; readonly me: string; readonly you: string }>
  >;
  readonly lines: Readonly<Record<WordLine, string>>;
  /** What a friend is called whose name nobody knows. */
  readonly friend: string;
  /** Beside the bowl that empties; the second is read out. */
  readonly hunger: { readonly low: string; readonly empty: string; readonly label: string };
}

/** What people call out in passing. {Me} and {You} begin a sentence. */
export const viLife: LifeStrings = {
  who: {
    co: { name: 'Cô hàng xóm', me: 'o', you: 'con' },
    chu: { name: 'Chú hàng xóm', me: 'chú', you: 'con' },
    ba: { name: 'Bà cụ', me: 'mệ', you: 'con' },
    ong: { name: 'Ông cụ', me: 'ôn', you: 'con' },
    thay: { name: 'Thầy ở chùa', me: 'thầy', you: 'con' },
    me: { name: 'Mẹ', me: 'mạ', you: 'con' },
    tieu: { name: 'Chú tiểu', me: 'mình', you: 'bạn' },
    hang: { name: 'Cô bán tàu hũ', me: 'o', you: 'con' },
    kid: { name: 'Cu Bi', me: 'tui', you: 'bạn' },
    kids: { name: 'Tụi nhỏ', me: 'tui', you: 'bạn' },
    belly: { name: 'Cái bụng', me: 'mình', you: 'mình' },
    self: { name: 'Ô kìa', me: 'mình', you: 'mình' },
    you: { name: 'Bạn', me: 'con', you: 'cô chú' },
    'cu-li': { name: 'Cu Lì', me: 'tau', you: 'mi' },
    'be-rom': { name: 'Bé Rơm', me: 'tau', you: 'mi' },
    'me-nay': { name: 'Mệ Nậy', me: 'mệ', you: 'con' },
    'o-lua': { name: 'O Lụa', me: 'o', you: 'con' },
    'duong-the': { name: 'Dượng Thể', me: 'dượng', you: 'con' },
    'o-lanh': { name: 'O Lành', me: 'o', you: 'con' },
    friend: { name: '{child}', me: 'tau', you: 'mi' },
    ...viVisit.who,
  },
  lines: {
    greens: 'Ê! Giẫm nát luống rau của {me} hết rồi tề! Ra ngoài lối mà đi!',
    rice: 'Trời đất ơi, lúa đang làm đòng mà {you} lội vô rứa hả? Lên bờ mau!',
    tea: 'Nì nì! Chè đang ra búp mà răng {you} cứ chạy băng băng qua rứa?',
    sandal: 'Ai ném dép bay vèo vèo rứa? Coi chừng trúng người ta đó {you}!',
    crash: 'Úi trời! Đạp xe kiểu chi mà đâm đầu vô đó rứa {you}? Chạy từ từ thôi!',
    bell: 'Bấm chuông chi mà bấm miết rứa? Điếc tai {me} rồi nì!',
    dog: 'Chọc chó miết, hắn rượt cho tuột dép chừ! Để yên cho hắn ngủ.',
    hens: 'Đừng có rượt gà của {me}! Hắn sợ là hắn không chịu đẻ trứng mô đó.',
    herd: 'Trời đất ơi, răng lại giỡn với trâu bò! Hắn húc một phát là bay luôn đó {you}!',
    again: 'Lại {you} nữa hả? {Me} nói rồi mà răng không nghe!',
    enough: 'Hết chịu nổi rồi! Tối ni {me} qua mách mạ {you} cho coi!',
    told: 'Hàng xóm qua mách {me} rồi đó nghe. Khoanh tay lại xin lỗi coi!',
    forgiven: 'Ừ, biết lỗi là được rồi. Lần sau chơi chỗ khác nghe {you}.',
    pardoned: 'Biết lỗi là ngoan. Lại đây, mai qua phụ người ta một tay nghe {you}.',
    hungry: 'Rột rột… Đói bụng rồi nì. Về nhà ăn cơm thôi!',
    starving: 'Đói hung, chạy hết nổi rồi… Phải về nhà ăn cơm đã.',
    dinner: 'Về rồi đó hả? Ngồi vô ăn cơm đi {you}, canh còn nóng hổi nì!',
    kept: 'Khuya rồi. Mạ để phần cơm trên bàn đó, ăn xong rồi đi ngủ nghe.',
    swept: 'A Di Đà Phật! Sân sạch bong rồi. Cảm ơn {you} quét giùm {me} hí!',
    hat: 'Ui chao, cái nón của {me}! Gió cuốn đi mất rồi, chụp giùm {me} với!',
    'hat-back': 'May quá, nón của {me} đây rồi! Cảm ơn {you} nhiều hí.',
    oranges: 'Trời đất ơi, đổ giỏ rồi! Cam lăn tùm lum tề, nhặt giùm {me} với {you} ơi!',
    'oranges-back': 'Đủ hết rồi! Giỏi hung, cho {you} một trái ăn cho ngọt nì.',
    tofu: 'Ai tàu hũ khôôông? Tàu hũ nước đường gừng nóng hổi đây {you} ơi!',
    'tofu-eaten': 'Ngon không {you}? Mai {me} gánh qua nữa hí!',
    clouds: 'Mây đen kéo tới tề… Trời sắp giông rồi!',
    storm: 'Mưa tới rồi bà con ơi! Chạy vô mái hiên mau, mau!',
    rain: 'Mưa chi mà hung rứa! Kiếm mái hiên mô trú cái đã.',
    thunder: 'Úi trời, sét! Nhớ đừng đứng dưới gốc cây.',
    rainbow: 'Tạnh rồi. Ngó tề, cầu vồng!',
    soaked: 'Trời đất, răng mà dắt xe người ta xuống nước rứa? Rỉ hết sên chừ!',
    'bike-ask': 'Cho {me} mượn xe chút hí!',
    'bike-ask-friend': '{name} ơi, cho mình mượn xe chút hí!',
    'bike-yes': 'Ừ, đi rồi nhớ trả nghe {you}!',
    'bike-sure': 'Lấy mà đi {you}! Chạy vòng xóm cho mát hí.',
    'bike-careful': 'Ừ, đi đi. Mà chạy từ từ thôi nghe, đường lắm ổ gà!',
    'bike-brakes': 'Được chơ răng không! Thắng xe hơi lờn, coi chừng nghe {you}.',
    'bike-nobody': 'Không thấy ai để hỏi hết. Thôi, bữa khác mượn hí.',
    'bike-first': 'Trả chiếc tê đã rồi hẵng mượn chiếc ni nghe {you}!',
    'bike-one': 'Bạn đang mượn một chiếc rồi. Trả chiếc đó trước đã.',
    'bike-late': '{name} mượn chiếc này trước mất rồi.',
    'bike-no-answer': '{name} chưa trả lời. Lát nữa hỏi lại xem sao.',
    'bike-thanks': 'Xe về rồi hỉ! {Me} cám ơn, {you} ngoan hung.',
    'bike-where': 'Ủa, xe tui mô rồi hè?',
    'bike-lent': '{name} mượn xe của bạn rồi, chạy một vòng là trả.',
    'bike-back': '{name} trả xe cho bạn rồi.',
    'bike-recalled': '{name} lấy xe lại rồi.',
    'bike-home': 'Xe của bạn đã về lại chỗ cũ.',
    slip: 'Ối ối ối…! Trượt chân rồi!',
    fell: 'Trời đất, răng mà té xuống mương rứa {you}!',
    giggle: 'Ha ha! Ngó tề, té xuống mương ướt nhẹp!',
    hand: 'Trời đất, té mương rồi tề! Đưa tay đây {me} kéo lên!',
    stuck: 'Hi hi, tui trượt chân. Kéo tui lên với!',
    pulled: 'Cám ơn {you} nghe! Ướt như chuột lột mà vui hung!',
    muddy: 'Trời đất, đi mô mà bùn đầy người rứa {you}? Vô thay áo quần mau!',
    ...heistLines(viHeist.words),
    ...viStock.words,
    ...viVisit.lines,
  },
  friend: 'bạn mình',
  hunger: { low: 'Đói bụng', empty: 'Đói lả', label: 'Còn no {percent}%' },
};

/** And what there is to do of an ordinary day. */
export const viLifePastimes: Readonly<Record<LifePastimeId, PastimeText>> = {
  meal: {
    title: 'Cơm nhà',
    lines: {
      welcome: 'Mẹ dọn cơm rồi. Ngồi xuống ăn thôi!',
      more: 'Mẹ gắp thêm cho kìa…',
      pork: 'Thịt kho tàu, thơm lừng cả nhà!',
      soup: 'Canh rau nấu tôm, húp một miếng mát ruột.',
      salad: 'Rau luộc chấm nước thịt. Ăn hết rau mới lớn nghe!',
      full: 'No căng bụng rồi! Có sức chạy tiếp rồi đó. Bước đi là đứng dậy.',
    },
    count: 'Món {count}/{total}',
    gauge: 'Còn trong chén',
  },
  herd: {
    title: 'Chọc trâu, chọc bò',
    lines: {
      warning: 'Nó cúi đầu, cào chân xuống đất kìa… Chuẩn bị chạy!',
      charge: 'Nó dí tới kìa! Chạy ra khỏi bãi cỏ, trèo lên cao, hoặc né sang bên!',
      outrun: 'Phù! Bỏ xa nó rồi. Nó thở phì phì, quay lại gặm cỏ.',
      safe: 'Thoát rồi! Nó đứng ngó một hồi rồi quay lại gặm cỏ.',
      tired: 'Nó mệt, thôi không thèm dí nữa.',
      tossed: 'Úi da! Bị hất một phát bay lên bãi cỏ. Chỉ ê mông chút thôi!',
    },
    gauge: 'Nó còn hăng',
  },
  sweep: {
    title: 'Quét lá đa',
    lines: {
      sweep: 'Đi chầm chậm, đưa chổi đẩy lá về đống lá của chú tiểu.',
      done: 'Sạch sân rồi! Quét tiếp cũng được, hoặc đem trả chổi về gốc đa.',
      strayed: 'Đi xa quá rồi, chổi để lại chùa nghe.',
    },
    count: 'Lá đã gom: {count}/{total}',
    gauge: 'Lá đã gom',
  },
  hat: {
    title: 'Nón bay',
    lines: {
      chase: 'Đuổi theo cái nón! Tới gần là nhặt được.',
      bring: 'Nhặt được rồi! Đem nón lại trả cho người ta đi.',
      back: 'Trả nón rồi. Người ta mừng quá chừng!',
      gone: 'Người ta tự chạy đi nhặt nón rồi.',
    },
  },
  oranges: {
    title: 'Cam lăn',
    lines: {
      gather: 'Cam lăn khắp đường. Nhặt từng trái ôm vào lòng nào!',
      bring: 'Nhặt đủ rồi! Đem lại bỏ vô giỏ cho người ta.',
      back: 'Được cho một trái cam ngọt lịm!',
      gone: 'Người ta tự nhặt hết cam rồi.',
    },
    count: 'Cam: {count}/{total}',
  },
  tofu: {
    title: 'Gánh tàu hũ',
    lines: {
      call: 'Gánh tàu hũ vừa ghé. Lại gần mua một chén đi!',
      wait: 'Cô đang múc tàu hũ, chan nước đường gừng…',
      eat: 'Mềm mịn, ngọt ngọt, cay cay mùi gừng. Ăn từ từ kẻo nóng!',
      eaten: 'Ngon quá chừng! Ấm cả bụng.',
      poor: 'Chưa đủ tiền rồi. Đi làm kiếm chút tiền đã nghe.',
    },
    gauge: 'Còn trong chén',
  },
  cat: {
    title: 'Vuốt mèo',
    lines: {
      pet: 'Vuốt nhè nhẹ thôi… Nó lim dim mắt kìa.',
      purr: 'Gừ gừ… Nó khoái lắm!',
    },
  },
  hens: {
    title: 'Cho gà ăn',
    lines: {
      strew: 'Cúc cúc cúc! Rải nắm thóc ra nào.',
      peck: 'Cả bầy chạy lại mổ lia lịa. Đứng yên coi tụi nó ăn.',
    },
  },
  rescue: {
    title: 'Kéo lên bờ',
    lines: { pull: 'Nắm chặt tay, một, hai, ba… kéo!' },
  },
  visit: viVisit.pastime,
};
