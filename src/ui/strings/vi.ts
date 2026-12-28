import { viMenu } from './viMenu';
import { viPastimes } from './viPastimes';
import { viProgress } from './viProgress';
import { viStory } from './viStory';
import { viTogether } from './viTogether';
import { viVillage } from './viVillage';

/**
 * Something to read, found by the id the game reports: the hamlet's board as a list of rules, a
 * note about something that was found, or a postcard, which has a picture and is signed.
 */
export interface NoticeText {
  readonly title: string;
  readonly lines: readonly string[];
  /** Who wrote it; that makes it a postcard. */
  readonly signed?: string;
  /** A few words about a find, and not a list of anything. */
  readonly find?: true;
}

const NOTICES: Readonly<Record<string, NoticeText | undefined>> = {
  'village-board': {
    title: 'Bảng tin Xóm Quẹo',
    lines: [
      'Chó trong xóm không cắn ai đau, nhưng khoái đớp quần người chạy chậm.',
      'Lại gần chó rồi bấm nút tương tác để chọc nó.',
      'Bị đuổi thì chạy ra khỏi cổng làng, trèo lên chỗ cao hoặc cắt đuôi nó.',
      'Thấy Mực bỏ chạy thì đuổi theo các dấu chân vàng trước khi hết giờ.',
      'Ném dép xuống đất cạnh chó để chọc nó. Dép chỉ rơi bên cạnh, không bao giờ trúng chó.',
      'Đang bị đuổi mà ném dép thì Vàng bỏ đuổi để ngửi dép. Mực thì tha luôn dép chạy mất!',
      'Xe đạp để ở cổng làng: lên xe rồi bấm chuông chọc chó. Chó đuổi xe hăng lắm đấy!',
      'Thấy cột cờ đuôi nheo thì đứng cạnh rồi bấm nút tương tác để chạy tính giờ.',
      'Chơi lại trò cũ chỉ được thêm điểm khi phá kỷ lục.',
      'Đò ông Lái chở cả người lẫn xe đạp sang cồn. Lần đầu nhớ cầm gáo tát nước!',
      'Bên cồn có phố chợ, và nhà bác Sáu đang có đám giỗ. Nhớ ghé sạp cạnh bến đò mua giỏ bánh trái cúng ông!',
      'Hết tiền thì đi làm: giao hàng ở cổng làng, bán cá câu được, cấy lúa thuê hay hái chè trên đồi.',
      'Ở cầu nào nhìn ra nước cũng ngồi câu được. Ngoài đồng có trâu hiền, ruộng chờ cấy, gió thả diều.',
    ],
  },
  postcard: {
    title: 'Xóm Quẹo, một chiều hè',
    lines: [
      'Gửi {name} của xóm,',
      'Danh sách đủ trang, ai cũng cười, và mấy bạn chó đã ngủ yên.',
      'Xóm mình có gì vui? Có bạn ghé chơi là vui nhất. Mai lại sang nhé!',
    ],
    signed: 'Bác Tư, Tí và Na',
  },
  'torn-photo': {
    title: 'Tấm ảnh cũ',
    lines: [
      'Bốn đứa trẻ khoác vai nhau dưới gốc đa, đứa bé nhất sún răng. Cả bốn góc ảnh đều bị xé mất.',
      'Mép ảnh còn dòng chữ mờ: “Hẹn lớn lên cùng mở”.',
    ],
    find: true,
  },
  'carving-pagoda': {
    title: 'Chữ khắc ở chùa Sen',
    lines: ['Phiến đá nhỏ nằm nép bên gốc bồ đề, chữ khắc xiêu vẹo:', '“DƯỚI…”'],
    find: true,
  },
  'carving-egrets': {
    title: 'Chữ khắc ở vườn cò',
    lines: ['Phiến đá kê trong chòi ngắm chim, có vẽ thêm một con cò rất xấu:', '“…GỐC ĐA…”'],
    find: true,
  },
  'carving-lighthouse': {
    title: 'Chữ khắc ở hải đăng',
    lines: ['Phiến đá bám đầy muối biển dưới chân hải đăng:', '“…GIỮA ĐỒNG”'],
    find: true,
  },
  'old-box': {
    title: 'Chiếc hộp bốn mươi năm',
    lines: [
      'Hộp gỗ bọc sắt, ổ khóa đồng vẫn sáng. Lắc nhẹ thì nghe lạch cạch.',
      'Trên nắp có mấy vết lõm tròn tròn, xếp thành hình vòng cung. Lạ nhỉ?',
    ],
    find: true,
  },
  'old-key': {
    title: 'Chìa khóa đồng',
    lines: [
      'Nằm dưới đáy kho báu của Mực, cạnh ba chiếc dép lẻ và một cục xương gặm dở.',
      'Đầu chìa buộc sợi dây đỏ, và cũng chi chít dấu răng y như trên nắp hộp.',
    ],
    find: true,
  },
  'mended-photo': {
    title: 'Bốn đứa trẻ dưới gốc đa',
    lines: [
      'Tấm ảnh đã đủ bốn góc, và bốn người trong ảnh lại ngồi chung một mâm.',
      'Trong hộp có con quay, bi ve và một danh sách mực nhòe: “Xóm Mình Có Gì Vui?”',
      'Còn trò nào chưa chơi, bọn bác để dành cho các cháu đấy.',
    ],
    signed: 'Bác Tư, ông Lái, bà Sáu và chú Bảy',
  },
};

/** Title and explanation of how an encounter ended. */
interface ResultText {
  readonly title: string;
  readonly detail: string;
}

const RESULTS = {
  'escaped-tired': { title: 'Thoát rồi!', detail: '{name} chạy hết hơi, đành quay về.' },
  'escaped-lost': { title: 'Cắt đuôi thành công!', detail: '{name} tìm mãi không thấy bạn đâu.' },
  'escaped-outran': { title: 'Chạy nhanh quá!', detail: '{name} không dám đuổi xa nhà hơn nữa.' },
  'escaped-safe': { title: 'An toàn rồi!', detail: '{name} không đuổi ra khỏi cổng làng.' },
  'escaped-distracted': {
    title: 'Dép bay cứu nguy!',
    detail: '{name} mải ngửi chiếc dép, quên cả đuổi.',
  },
  caught: {
    title: 'Bị {name} đớp rách quần rồi!',
    detail: 'La oai oái thế thôi chứ nó chỉ đớp cái quần. Lần sau chạy nhanh hơn nhé!',
  },
  'pursuit-complete': { title: 'Theo kịp {name} rồi!', detail: 'Bạn đã chạy hết đường dấu chân.' },
  'pursuit-timeout': {
    title: 'Hết giờ mất rồi!',
    detail: '{name} nhanh quá. Lát nữa thử lại nhé!',
  },
  'pursuit-left': {
    title: 'Bỏ cuộc giữa chừng',
    detail: 'Bạn ra khỏi làng nên {name} thôi không chơi nữa.',
  },
  'run-complete': { title: 'Về đích rồi!', detail: '{name}: qua đủ mọi dấu, còn dư thời gian.' },
  'run-timeout': { title: 'Hết giờ mất rồi!', detail: 'Về lại cột cờ là chạy được lượt nữa.' },
  forfeit: { title: 'Về điểm an toàn', detail: 'Lần này không tính điểm.' },
} as const satisfies Record<string, ResultText>;

/**
 * Vietnamese UI copy. Every other locale provides the same shape (`UiStrings`); `en.ts` is one.
 * Words in braces, such as `{name}`, are filled in with `fill`.
 */
export const vi = {
  gameTitle: 'CHỌC CHÓ',
  gameSubtitle: 'THE GREAT CHASE',
  /** What the canvas is called for whoever cannot see it. */
  canvasLabel: 'Khung cảnh 3D của trò chơi',
  loading: {
    booting: 'Đang khởi động…',
    assets: 'Đang dọn đường vào xóm…',
  },
  paused: {
    title: 'Tạm dừng',
    resume: 'Tiếp tục',
    respawn: 'Về điểm an toàn',
    controls: 'Điều khiển',
  },
  hud: {
    pause: 'Tạm dừng',
    joystick: 'Cần di chuyển',
    jump: 'Nhảy',
    sprint: 'Chạy',
    interact: 'Chào',
    /** What the same buttons do from the saddle of the bicycle. */
    bell: 'Chuông',
    dismount: 'Xuống xe',
    throw: 'Ném',
    /** Read out with the throw button: how many sandals are left to throw. */
    throwCount: 'Ném dép, còn {count} chiếc',
    /** The keys that interact, throw and get off the bicycle, as the HUD shows them. */
    interactKey: 'E',
    throwKey: 'F',
    dismountKey: 'Space',
    /** What the interact button says while there is something to interact with. */
    interactShort: {
      tease: 'Chọc',
      read: 'Đọc',
      close: 'Đóng',
      mount: 'Lên xe',
      ring: 'Chuông',
      talk: 'Nói',
      wake: 'Gọi dậy',
      knock: 'Gõ cửa',
      run: 'Xuất phát',
      bell: 'Chuông',
      hop: 'Ngồi sau',
      ferry: 'Đi đò',
      call: 'Gọi đò',
      bail: 'Tát nước',
      lift: 'Quá giang',
      hail: 'Gọi ghe',
      paddle: 'Chèo phụ',
      cast: 'Thả câu',
      pull: 'Giật cần',
      launch: 'Thả diều',
      tug: 'Giật dây',
      stow: 'Cất diều',
      reel: 'Thu diều',
      beat: 'Đánh trống',
      plant: 'Cấy lúa',
      perch: 'Cưỡi trâu',
      getOff: 'Xuống',
      join: 'Đá banh',
      kick: 'Sút',
      shop: 'Xem quà',
      browse: 'Giỏ khác',
      gift: 'Mua quà',
      swap: 'Đổi quà',
      present: 'Dâng quà',
      feast: 'Vào mâm',
      eat: 'Gắp ăn',
      incense: 'Thắp hương',
      kneel: 'Quỳ lạy',
      bow: 'Lạy',
      offer: 'Cúng dường',
      ask: 'Hỏi việc',
      sell: 'Bán cá',
      shoulder: 'Đeo gùi',
      pluck: 'Hái chè',
      weigh: 'Cân chè',
      unshoulder: 'Trả gùi',
      collect: 'Nhận hàng',
      deliver: 'Giao hàng',
      giveBack: 'Trả hàng',
      borrowRing: 'Mượn phao',
      returnRing: 'Trả phao',
      wages: 'Lấy công',
      sleep: 'Đi ngủ',
      nap: 'Ngủ trưa',
      getUp: 'Dậy',
      dress: 'Thay đồ',
      furnish: 'Trang trí',
      rearrange: 'Món khác',
      buy: 'Mua',
      seeds: 'Hạt giống',
      nextSeed: 'Hạt khác',
      sow: 'Gieo',
      water: 'Tưới',
      harvest: 'Hái',
      sellProduce: 'Bán rau',
      seePuppies: 'Xem chó con',
      nextPuppy: 'Bé khác',
      takePuppy: 'Nhận nuôi',
      nextName: 'Tên khác',
      callPuppy: 'Gọi vậy nha',
      feed: 'Cho ăn',
      playPuppy: 'Chơi',
      petPuppy: 'Vuốt ve',
      nextTrick: 'Trò khác',
      doTrick: 'Làm nào',
      sitDown: 'Ngồi chơi',
      sowLeft: 'Rải trái',
      sowRight: 'Rải phải',
      playAgain: 'Ván nữa',
      callHide: 'Rủ trốn tìm',
      joinHide: 'Chơi chung',
      callRaid: 'Rủ hái trộm',
      joinRaid: 'Vô hái chung',
      startRaid: 'Vô luôn',
      againRaid: 'Ván nữa',
      leaveRaid: 'Nghỉ chơi',
      snatch: 'Nhổ',
      nab: 'Tóm!',
      callTug: 'Rủ kéo co',
      joinTug: 'Vô kéo chung',
      startTug: 'Kéo luôn',
      againTug: 'Hiệp nữa',
      leaveTug: 'Nghỉ kéo',
      changeSide: 'Đổi bên',
      heave: 'Kéo!',
      wish: 'Chúc Tết',
      sitAtMat: 'Gói bánh',
      wrapCake: 'Gói tiếp',
      treatLion: 'Lì xì lân',
      startHide: 'Bắt đầu',
      againHide: 'Ván nữa',
      leaveHide: 'Nghỉ chơi',
      disguise: 'Hóa trang',
      nextGuise: 'Đổi bộ',
      toot: 'Thổi tò he',
      point: 'Chỉ mặt',
    },
    /** What the keys do, for the corner of the screen. */
    kit: { throw: 'Ném dép', sandals: '×{count}', dismount: 'Xuống xe', bell: 'Chuông' },
    compass: {
      /** The letter that marks north on the dial. */
      north: 'B',
      meters: '{distance} m',
      /** Read out, since the dial itself says nothing to a screen reader. */
      target: 'La bàn: mục tiêu ở {way}, cách {distance} mét',
      none: 'La bàn',
      home: '. Nhà mình ở {way}, cách {distance} mét',
      ways: {
        ahead: 'phía trước',
        aheadLeft: 'phía trước bên trái',
        left: 'bên trái',
        behindLeft: 'phía sau bên trái',
        behind: 'phía sau',
        behindRight: 'phía sau bên phải',
        right: 'bên phải',
        aheadRight: 'phía trước bên phải',
      },
    },
    desktopHint: [
      [['Bấm chuột'], 'xoay camera'],
      [['W', 'A', 'S', 'D'], 'di chuyển'],
      [['1', '…', '6'], 'cử chỉ'],
      [['Esc'], 'tạm dừng'],
    ],
  },
  controls: {
    desktop: [
      [['W', 'A', 'S', 'D'], 'Di chuyển'],
      [['Chuột'], 'Xoay camera'],
      [['Shift'], 'Chạy nhanh'],
      [['Space'], 'Nhảy; trên xe đạp là xuống xe'],
      [
        ['E'],
        'Nói chuyện, chọc chó, đọc bảng tin, lên xe đạp, bấm chuông, vẫy tay chào; đi đò, câu cá, thả diều, đánh trống, cấy lúa, hái chè, giao hàng, mua bán, làm vườn, cưỡi trâu, lễ chùa',
      ],
      [['F'], 'Ném dép'],
      [['1', '…', '6'], 'Cử chỉ: vẫy tay, vỗ tay, reo hò, khoanh tay chào, cười, nhảy múa'],
      [['Enter'], 'Trò chuyện với bạn cùng phòng'],
      [['Q'], 'Bỏ qua lời thoại'],
      [['R'], 'Về điểm an toàn'],
      [['Esc'], 'Tạm dừng'],
    ],
    touch: [
      [['Cần trái'], 'Di chuyển'],
      [['Kéo màn hình'], 'Xoay camera'],
      [['Chạy'], 'Bật hoặc tắt chạy nhanh'],
      [['Nhảy'], 'Nhảy; trên xe đạp là xuống xe'],
      [
        ['Chào'],
        'Nói chuyện, chọc chó, đọc bảng tin, chạy tính giờ, lên xe đạp, bấm chuông, vẫy tay chào',
      ],
      [['Ném'], 'Ném dép'],
    ],
  },
  play: {
    scoreLabel: 'Điểm: {score}',
    prompt: {
      tease: 'Chọc {name}',
      read: 'Đọc bảng tin',
      close: 'Đóng bảng tin',
      mount: 'Lên xe đạp',
      ring: 'Bấm chuông chọc {name}',
      talk: 'Nói chuyện với {name}',
      wake: 'Gọi {name} dậy',
      knock: 'Gõ cửa nhà {name}',
      run: 'Xuất phát: {name}',
      bell: 'Bấm chuông!',
      hop: 'Lên xe {name} chở',
      ferry: 'Đi đò {name}',
      call: 'Gọi đò: “Đò ơi!”',
      bail: 'Tát nước ra!',
      lift: 'Xin quá giang ghe {name}',
      hail: 'Gọi ghe: “Ghe ơi, cho quá giang!”',
      paddle: 'Chèo phụ một mái!',
      cast: 'Thả câu',
      pull: 'Giật cần',
      launch: 'Lấy diều ra thả',
      tug: 'Giật dây diều',
      stow: 'Cất diều',
      reel: 'Cuốn dây thu diều về',
      beat: 'Đánh trống trường',
      plant: 'Cấy một nắm mạ',
      perch: 'Leo lên lưng trâu',
      getOff: 'Xuống đất',
      join: 'Vào đá banh',
      kick: 'Sút!',
      shop: 'Ghé sạp mua quà',
      browse: 'Xem giỏ khác',
      gift: 'Mua {name} ({amount})',
      swap: 'Đổi lấy {name} ({amount})',
      present: 'Đặt giỏ quà lên bàn thờ',
      feast: 'Ngồi vào mâm giỗ',
      eat: 'Gắp ăn',
      incense: 'Thắp hương',
      kneel: 'Quỳ lạy Phật',
      bow: 'Lạy',
      offer: 'Dâng mâm cúng dường',
      ask: 'Hỏi chỗ kiếm tiền (giỏ rẻ nhất {amount})',
      sell: 'Bán hết cá trong giỏ ({amount})',
      shoulder: 'Đeo gùi đi hái chè',
      pluck: 'Hái một nắm chè',
      weigh: 'Cân chè lấy tiền ({amount})',
      unshoulder: 'Trả lại gùi',
      collect: 'Nhận một thùng hàng đi giao',
      deliver: 'Giao hàng cho {name} ({amount})',
      giveBack: 'Trả lại thùng hàng',
      borrowRing: 'Mượn một cái phao bơi',
      returnRing: 'Trả lại phao bơi',
      wages: 'Nhận tiền công cấy lúa ({amount})',
      sleep: 'Đi ngủ tới sáng',
      nap: 'Ngủ một giấc tới chiều',
      getUp: 'Dậy, không ngủ nữa',
      dress: 'Mở tủ thay đồ',
      furnish: 'Trang trí {name}',
      rearrange: 'Xem món khác',
      buy: 'Mua món này',
      seeds: 'Chọn hạt giống',
      nextSeed: 'Xem hạt khác',
      sow: 'Gieo hạt này',
      water: 'Tưới {name}',
      harvest: 'Hái {name}',
      sellProduce: 'Bán hết rau quả trong rổ ({amount})',
      seePuppies: 'Xem mấy bé chó con',
      nextPuppy: 'Xem bé khác',
      takePuppy: 'Nhận nuôi bé này',
      nextName: 'Thử tên khác',
      callPuppy: 'Đặt tên này',
      feed: 'Cho {name} ăn',
      playPuppy: 'Chơi với {name}',
      petPuppy: 'Vuốt ve {name}',
      nextTrick: 'Nghĩ trò khác',
      doTrick: 'Làm nào!',
      sitDown: 'Chơi ô ăn quan',
      sowLeft: 'Rải sang trái',
      sowRight: 'Rải sang phải',
      playAgain: 'Chơi ván nữa',
      callHide: 'Rủ tụi nhỏ chơi trốn tìm',
      joinHide: 'Vào chơi trốn tìm chung',
      callRaid: 'Theo tụi nhỏ vô vườn hái trộm rau',
      joinRaid: 'Vào hái trộm rau chung',
      startRaid: 'Vô vườn luôn, khỏi đợi',
      againRaid: 'Vô vườn ván nữa',
      leaveRaid: 'Thôi, không hái trộm nữa',
      snatch: 'Nhổ lên, ôm vào lòng',
      nab: 'Tóm lấy, hết đường chạy',
      callTug: 'Rủ tụi nhỏ kéo co',
      joinTug: 'Vào kéo co chung',
      startTug: 'Kéo luôn, khỏi đợi',
      againTug: 'Kéo thêm hiệp nữa',
      leaveTug: 'Thôi, không kéo nữa',
      changeSide: 'Qua phe bên kia',
      heave: 'Kéo theo nhịp hò dô ta',
      wish: 'Khoanh tay chúc Tết',
      sitAtMat: 'Ngồi xuống gói bánh chưng',
      wrapCake: 'Gói tiếp',
      treatLion: 'Lì xì cho lân ({amount})',
      startHide: 'Đủ người rồi, bắt đầu!',
      againHide: 'Chơi ván nữa',
      leaveHide: 'Nghỉ chơi',
      disguise: 'Hóa trang thành người đi chợ',
      nextGuise: 'Đổi bộ khác',
      toot: 'Thổi tò he trêu người tìm (+1)',
      point: 'Chỉ mặt: “Thấy rồi nha!”',
    },
    /** When a basket is swapped for another: what is paid on top, or handed back. */
    change: { more: 'bù {amount}', less: 'thối lại {amount}' },
    /** An amount of money, with its thousands already apart. */
    money: '{amount}\u00a0đ',
    /** The part of the day beside the sun or the moon, and which day it is. */
    /** The game of trốn tìm: its parts, who does what in it, and how one counts. */
    games: {
      seconds: '{seconds} giây',
      me: 'Mình',
      points: '{points} điểm',
      more: 'và {count} bạn nữa',
      hide: {
        label: 'Trốn tìm: ai đang chơi',
        phases: { gather: 'Chờ vào ván', count: 'Đang đếm', seek: 'Còn lại' },
        roles: {
          waits: 'Đợi ván',
          ready: 'Sẵn sàng',
          seeks: 'Đi tìm',
          hides: 'Đang trốn',
          found: 'Bị thấy',
        },
        counts: [
          ...['Năm', 'Mười', 'Mười lăm', 'Hai mươi', 'Hai lăm', 'Ba mươi', 'Ba lăm'],
          ...['Bốn mươi', 'Bốn lăm', 'Năm mươi', 'Năm lăm', 'Sáu mươi', 'Sáu lăm'],
          ...['Bảy mươi', 'Bảy lăm', 'Tám mươi', 'Tám lăm', 'Chín mươi', 'Chín lăm', 'Một trăm'],
        ],
        ready: 'Úp mặt vô cột, đếm tới một trăm rồi đi tìm!',
      },
      raid: {
        label: 'Hái trộm rau: ai đang chơi',
        phases: { gather: 'Chờ vào ván', doze: 'Sắp vào vườn', raid: 'Còn lại' },
        roles: {
          waits: 'Đợi ván',
          ready: 'Sẵn sàng',
          guards: 'Canh vườn',
          picks: 'Hái rau',
          sorry: 'Bị tóm',
        },
        counts: ['Khò', 'Khò khò', 'Phì phò', 'Khò khò khò', 'Ưm', 'Ủa, ai đó'],
        ready: 'Ngồi canh vườn mà ngủ gật mất rồi. Mở mắt ra là đi tóm tụi nó!',
      },
      tug: {
        label: 'Kéo co: ai đang chơi',
        phases: { gather: 'Chờ vào hiệp', ready: 'Cầm dây lên', pull: 'Còn lại' },
        roles: { waits: 'Đợi hiệp', ready: 'Sẵn sàng', pulls: 'Đang kéo' },
        rope: 'Dây kéo co: bên mình đang {lead}',
        leads: { ahead: 'thắng thế', even: 'giằng co', behind: 'bị kéo đi' },
        calls: ['Hò', 'dô', 'ta'],
        efforts: { great: 'Trúng nhịp!', good: 'Được lắm', poor: 'Lệch nhịp', none: 'Kéo đi!' },
      },
    },
    time: {
      morning: 'Sáng',
      noon: 'Trưa',
      afternoon: 'Chiều',
      evening: 'Chập tối',
      night: 'Đêm',
      dawn: 'Gần sáng',
    },
    day: 'Ngày {day}',
    /** Read out for the purse beside the points. */
    purse: 'Tiền trong túi: {amount}',
    creel: 'Cá trong giỏ: {count} con',
    basket: 'Rau quả trong rổ: {count}',
    /** Instead of "close" for something that was handed over and is kept. */
    keep: 'Cất vào sổ tay',
    warning: {
      title: '{name} đang gầm gừ…',
      hint: 'Lùi ra xa kẻo bị đuổi!',
      /** After a tease, backing off no longer helps. */
      teasedHint: 'Nó sắp đuổi đấy, chạy ngay đi!',
      /** To somebody on the bicycle. */
      ridingHint: 'Nó mê đuổi xe đạp lắm. Đạp nhanh qua thôi!',
      /** To somebody who sits behind a friend. */
      pillionHint: 'Giục bạn đạp lẹ lên, nó nhắm cái quần bạn đó!',
    },
    escape: {
      title: '{name} đuổi kìa! Chạy đi!',
      hint: 'Ra khỏi cổng làng, trèo lên chỗ cao hoặc cắt đuôi nó.',
      ridingHint: 'Giữ Shift đạp hết sức, đừng để nó bắt kịp!',
      pillionHint: 'Bám cho chắc, ném dép cho nó phân tâm!',
    },
    pursuit: {
      title: 'Đuổi theo {name}!',
      hint: 'Chạy qua các dấu chân vàng theo thứ tự.',
      markers: 'Dấu chân {collected}/{total}',
    },
    /** The runs against the clock, with what to do on each. */
    runs: {
      'shortcut-run': {
        title: 'Chạy đường tắt!',
        hint: 'Chạy qua các lá cờ vàng theo thứ tự.',
        markers: 'Cờ {collected}/{total}',
      },
      'bell-ride': {
        title: 'Thử chuông xe đạp!',
        hint: 'Đạp tới từng chiếc chuông vàng rồi bấm chuông.',
        markers: 'Chuông {collected}/{total}',
      },
      'village-loop': {
        title: 'Đạp xe quanh làng!',
        hint: 'Đạp qua các lá cờ vàng. Nghe chó sủa thì giữ Shift mà phóng!',
        markers: 'Cờ {collected}/{total}',
      },
    },
    secondsLeft: 'Còn {seconds} giây',
    results: RESULTS,
    points: '+{points} điểm',
    newRecord: 'Kỷ lục mới: {score} điểm!',
    noRecord: 'Được {score} điểm. Kỷ lục của bạn vẫn là {best}.',
    notices: NOTICES,
    pastimes: viPastimes,
  },
  progress: viProgress,
  story: viStory,
  menu: viMenu,
  together: viTogether,
  village: viVillage,
  recovering: {
    title: 'Đang khôi phục đồ họa…',
    body: 'Trình duyệt vừa ngắt kết nối với card đồ họa. Nếu chờ quá lâu, hãy tải lại trang.',
  },
  error: {
    title: 'Ôi, có trục trặc!',
    webgl:
      'Trình duyệt này chưa bật WebGL 2. Hãy cập nhật trình duyệt hoặc bật tăng tốc phần cứng rồi thử lại.',
    asset: 'Không tải được dữ liệu trò chơi. Hãy kiểm tra kết nối mạng rồi thử lại.',
    unexpected: 'Đã xảy ra lỗi không mong muốn.',
    detail: 'Chi tiết',
  },
  retry: 'Thử lại',
  reload: 'Tải lại trang',
} as const;

/** Keys or on-screen controls, and what they do. */
export type ControlHint = readonly [inputs: readonly string[], effect: string];

type Widen<T> = T extends string
  ? string
  : T extends readonly ControlHint[]
    ? readonly ControlHint[]
    : T extends readonly string[]
      ? readonly string[]
      : { readonly [K in keyof T]: Widen<T[K]> };

export type UiStrings = Widen<typeof vi>;
