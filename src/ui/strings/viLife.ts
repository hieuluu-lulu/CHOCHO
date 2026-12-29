import type { WordBy, WordLine } from '../../data/words';
import type { PastimeText } from './viPastimes';

/** The pastimes that belong to everyday life, by their ids. */
export type LifePastimeId = 'meal' | 'herd' | 'sweep' | 'hat' | 'oranges' | 'tofu' | 'cat' | 'hens';

export interface LifeStrings {
  /** Who calls out, and how they speak of themselves and to a child: {me} and {you} in a line. */
  readonly who: Readonly<
    Record<WordBy, { readonly name: string; readonly me: string; readonly you: string }>
  >;
  readonly lines: Readonly<Record<WordLine, string>>;
  /** Beside the bowl that empties; the second is read out. */
  readonly hunger: { readonly low: string; readonly empty: string; readonly label: string };
}

/** What people call out in passing. {Me} and {You} begin a sentence. */
export const viLife: LifeStrings = {
  who: {
    co: { name: 'Cô hàng xóm', me: 'cô', you: 'con' },
    chu: { name: 'Chú hàng xóm', me: 'chú', you: 'con' },
    ba: { name: 'Bà cụ', me: 'bà', you: 'con' },
    ong: { name: 'Ông cụ', me: 'ông', you: 'con' },
    thay: { name: 'Thầy ở chùa', me: 'thầy', you: 'con' },
    me: { name: 'Mẹ', me: 'mẹ', you: 'con' },
    tieu: { name: 'Chú tiểu', me: 'mình', you: 'bạn' },
    hang: { name: 'Cô bán tàu hũ', me: 'cô', you: 'con' },
    belly: { name: 'Cái bụng', me: 'mình', you: 'mình' },
    self: { name: 'Ô kìa', me: 'mình', you: 'mình' },
  },
  lines: {
    greens: 'Ê! Giẫm nát luống rau của {me} hết rồi! Đi ra lối đi coi!',
    rice: 'Trời đất ơi, lúa đang làm đòng mà {you} lội vô vậy hả? Lên bờ mau!',
    tea: 'Nè nè! Chè đang ra búp mà {you} cứ chạy băng băng qua là sao?',
    sandal: 'Ai ném dép bay vèo vèo vậy? Coi chừng trúng người ta đó {you}!',
    crash: 'Úi trời! Đạp xe kiểu gì mà đâm đầu vô đó vậy {you}? Chạy từ từ thôi!',
    bell: 'Bấm chuông gì mà bấm hoài vậy? Điếc tai {me} rồi nè!',
    dog: 'Chọc chó hoài, nó dí cho chạy tuột dép bây giờ! Để yên cho nó ngủ.',
    hens: 'Đừng có rượt gà của {me}! Nó sợ là nó hổng chịu đẻ trứng đâu đó.',
    herd: 'Trời ơi, giỡn mặt với trâu bò hả? Nó húc cho một phát bay luôn đó {you}!',
    again: 'Lại {you} nữa hả? {Me} nói rồi mà hổng nghe!',
    enough: 'Hết chịu nổi rồi! Tối nay {me} qua mách mẹ cho coi!',
    told: 'Hàng xóm qua méc {me} rồi đó nghen. Khoanh tay lại xin lỗi coi!',
    forgiven: 'Ừ, biết lỗi là được rồi. Lần sau chơi chỗ khác nghe {you}.',
    pardoned: 'Biết lỗi là ngoan. Lại đây, mai qua phụ người ta một tay nha {you}.',
    hungry: 'Rột rột… Đói bụng rồi. Về nhà ăn cơm thôi!',
    starving: 'Đói lả, chạy hết nổi rồi… Phải về nhà ăn cơm đã.',
    dinner: 'Về rồi đó hả? Ngồi vô ăn cơm đi {you}, canh còn nóng hổi nè!',
    kept: 'Khuya rồi. Mẹ để phần cơm trên bàn đó, ăn xong rồi đi ngủ.',
    swept: 'A Di Đà Phật! Sân sạch bong luôn. Cảm ơn {you} quét giúp {me} nghen!',
    hat: 'Ối, cái nón của {me}! Gió cuốn đi mất rồi, chụp giùm {me} với!',
    'hat-back': 'May quá, nón của {me} đây rồi! Cảm ơn {you} nhiều nghen.',
    oranges: 'Trời ơi, đổ giỏ rồi! Cam lăn tùm lum, nhặt giùm {me} với {you} ơi!',
    'oranges-back': 'Đủ hết rồi! Giỏi quá, cho {you} một trái ăn cho ngọt nè.',
    tofu: 'Tàu hũ đâyyy! Tàu hũ nước đường gừng nóng hổi đây {you} ơi!',
    'tofu-eaten': 'Ngon hông {you}? Mai {me} gánh qua nữa nghen!',
    clouds: 'Mây đen kéo tới kìa… Trời sắp giông rồi!',
    storm: 'Mưa tới rồi bà con ơi! Chạy vô mái hiên mau, mau!',
    rain: 'Mưa như trút nước! Kiếm mái hiên nào trú cái đã.',
    thunder: 'Úi trời, sét! Nhớ đừng đứng dưới gốc cây.',
    rainbow: 'Tạnh rồi. Ô kìa, cầu vồng!',
  },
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
      salad: 'Rau luộc chấm nước thịt. Ăn hết rau mới lớn nha!',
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
      strayed: 'Đi xa quá rồi, chổi để lại chùa nha.',
    },
    count: 'Lá đã gom: {count}/{total}',
    gauge: 'Lá đã gom',
  },
  hat: {
    title: 'Nón bay',
    lines: {
      chase: 'Đuổi theo cái nón! Tới gần là nhặt được.',
      bring: 'Nhặt được rồi! Đem nón lại trả cho người ta đi.',
      back: 'Trả nón rồi. Người ta mừng quá trời!',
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
      eaten: 'Ngon hết sẩy! Ấm cả bụng.',
      poor: 'Chưa đủ tiền rồi. Đi làm kiếm chút tiền đã nghen.',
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
};
