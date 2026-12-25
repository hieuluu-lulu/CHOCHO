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
  'spinning-top': { name: 'Con quay gỗ', hint: 'Góc sân giếng, chỗ khuất gần ngã tư phía tây.' },
  marbles: { name: 'Bi ve', hint: 'Trong sân tạp hóa.' },
  'clay-pig': { name: 'Lợn đất', hint: 'Sân nhà đầu tiên bên trái cổng làng.' },
  pinwheel: { name: 'Chong chóng', hint: 'Vườn sau có cây rơm ở góc tây nam.' },
  'star-lantern': { name: 'Đèn ông sao', hint: 'Sân nhà ngói lớn nhìn ra ao sen.' },
  kite: { name: 'Diều giấy', hint: 'Cuối ngõ sau, phía đông, chỗ lộng gió.' },
  'dough-rooster': { name: 'Tò he gà trống', hint: 'Dọc ngõ phía tây.' },
  'paper-drum': { name: 'Trống bỏi', hint: 'Vườn sau ở góc đông nam.' },
  'bamboo-dragonfly': { name: 'Chuồn chuồn tre', hint: 'Cạnh ao sen, dưới rặng cau.' },
  'paper-mask': { name: 'Mặt nạ giấy bồi', hint: 'Sân đình, phía sau tấm bia đá.' },
  'tin-boat': { name: 'Tàu thủy sắt tây', hint: 'Ở chợ, phía sau sạp đồ chơi.' },
  'bamboo-flute': { name: 'Sáo trúc', hint: 'Vườn phía đông chợ, bên ngoài tường đình.' },
  shuttlecock: { name: 'Quả cầu đá', hint: 'Bên sân bóng, gần gốc cây to cạnh đường đê.' },
  'paper-boat': { name: 'Thuyền giấy', hint: 'Cuối cầu tre của bác câu cá, trên mặt sông.' },
  'festival-ball': { name: 'Quả còn', hint: 'Góc xa của bãi sông, gần đống rơm.' },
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
  market: 'Chợ quê',
  'communal-house': 'Sân đình',
  'football-field': 'Sân bóng bờ sông',
  'river-landing': 'Bến đò',
  'bike-repair': 'Tiệm sửa xe chú Bảy',
  'village-hall': 'Hội trường thôn',
  school: 'Trường làng',
  'brick-kiln': 'Lò gạch cũ',
  'lonely-banyan': 'Cây đa giữa đồng',
  'bamboo-bridge': 'Cầu tre',
  pasture: 'Bãi chăn trâu',
  'dong-hamlet': 'Xóm Đồng',
  'tea-hill': 'Đồi chè',
  'lotus-lake': 'Hồ sen',
  pagoda: 'Chùa Sen',
  'river-islet': 'Phố chợ cồn',
  beach: 'Bãi biển',
  'salt-fields': 'Ruộng muối',
  lighthouse: 'Hải đăng',
  'egret-garden': 'Vườn cò',
} as const satisfies Record<PlaceId, string>;

interface MissionText {
  readonly title: string;
  readonly hint: string;
}

const MISSIONS = {
  'first-steps': { title: 'Làm quen với xóm', hint: 'Thử từng nút điều khiển.' },
  'story-meet-friends': { title: 'Nghỉ hè rồi!', hint: 'Vào xóm gặp Tí và Na cạnh tạp hóa.' },
  'story-find-page': {
    title: 'Trang giấy bay mất',
    hint: 'Nhặt trang giấy trước cổng nhà Vàng. Vàng sủa thì chạy ra cổng làng.',
  },
  'story-return-page': { title: 'Đủ trang rồi nhé', hint: 'Mang trang giấy về cho Tí và Na.' },
  'story-meet-bac-tu': { title: 'Tạp hóa bác Tư', hint: 'Chào bác Tư ở quầy tạp hóa.' },
  'story-plan': { title: 'Kế hoạch của Na', hint: 'Hỏi Na về mấy lối tắt trong xóm.' },
  'story-shortcuts': {
    title: 'Hai lối tắt',
    hint: 'Đi qua hai mũi tên phấn: sau sân giếng và bên hông nhà ngói lớn.',
  },
  'story-den': {
    title: 'Kho báu của Mực',
    hint: 'Lần theo dấu chân từ gốc đa vào vườn rau.',
  },
  'story-keepsakes': { title: 'Ba món kỷ vật', hint: 'Nhặt đủ ba món đồ lấp lánh bất kỳ.' },
  'story-run': {
    title: 'Chạy một mạch',
    hint: 'Ra cột cờ đuôi nheo ở ngã tư, chạy hết đường tắt trước khi hết giờ.',
  },
  'story-dare': { title: 'Lời thách của Tí', hint: 'Về gặp Tí ở ngã tư.' },
  'story-follow-bong': {
    title: 'Ai đuổi ai?',
    hint: 'Ra bờ sông phía tây, chạy theo Bông hết một vòng sân bóng.',
  },
  'story-race-told': { title: 'Kể cho Tí nghe', hint: 'Về ngã tư kể lại cuộc chạy với Bông.' },
  'story-parcel': { title: 'Bác Tư nhờ việc', hint: 'Ghé quầy tạp hóa gặp bác Tư.' },
  'story-deliver': {
    title: 'Gói chè cho cô Hạnh',
    hint: 'Theo đường đê về phía đông, qua chợ, vào sân đình.',
  },
  'story-hats': { title: 'Ba cái nón bay', hint: 'Nhặt ba cái nón trong sân đình.' },
  'story-ball': {
    title: 'Quả bóng lăn ra chợ',
    hint: 'Nhặt quả bóng giữa hai dãy sạp. Đi vòng, đừng làm Ú giật mình.',
  },
  'story-yard-calm': { title: 'Sân đình lại yên', hint: 'Mang nón và bóng về cho cô Hạnh.' },
  'story-missing': { title: 'Thiếu một trang!', hint: 'Na đang tìm bạn ở ngã tư.' },
  'story-clues': {
    title: 'Lần theo dấu Tí',
    hint: 'Hỏi cô Hạnh ở sân đình, chú Bảy cuối chợ và bác Tư ở tạp hóa.',
  },
  'story-last-page': { title: 'Trang cuối cùng', hint: 'Bảo Tí xem lại ba lô ở ngã tư.' },
  'story-reunion': { title: 'Đủ trang, đủ trò', hint: 'Nói chuyện với Tí và Na.' },
  'story-ending': {
    title: 'Trước giờ loa xóm',
    hint: 'Mang danh sách ra quầy nhờ bác Tư ghim lên.',
  },
  'bike-and-sandals': { title: 'Xe đạp và dép tổ ong', hint: 'Thử đạp xe và ném dép.' },
  'over-the-river': {
    title: 'Sang sông',
    hint: 'Ra bến đò cuối đường đê phía tây, đi đò ông Lái sang cồn.',
  },
  'village-day': {
    title: 'Một ngày ở quê',
    hint: 'Câu cá, thả diều, đánh trống trường, cấy lúa và cưỡi trâu.',
  },
  'village-jobs': {
    title: 'Kiếm tiền mua quà',
    hint: 'Giao hàng, bán cá câu được và hái chè. Việc nào cũng có tiền công.',
  },
  'beach-day': {
    title: 'Một ngày ở biển',
    hint: 'Theo đường đê về hướng đông ra biển: bơi, nằm phao và nhảy cầu.',
  },
  'family-feast': {
    title: 'Qua cồn ăn giỗ',
    hint: 'Mua giỏ bánh trái ở sạp cạnh bến đò, qua cồn đặt lên bàn thờ nhà bác Sáu rồi ngồi vào mâm.',
  },
  football: {
    title: 'Đá banh với tụi Tèo',
    hint: 'Ra sân banh cạnh bờ sông và ghi một bàn vào lưới của Bờm.',
  },
  'village-loop': {
    title: 'Đạp xe quanh làng',
    hint: 'Ở cột cờ phía tây cổng làng: đạp một vòng qua đê, lò gạch, cầu tre và xóm Đồng.',
  },
  'look-around': { title: 'Dạo một vòng', hint: 'Ghé thăm các địa điểm trong xóm.' },
  keepsakes: { title: 'Kỷ vật tuổi thơ', hint: 'Nhặt những món đồ lấp lánh trong sân vườn.' },
  'bell-ride': {
    title: 'Thử chuông cho chú Bảy',
    hint: 'Ở cột cờ trước cổng chợ: đạp dọc đường đê, tới dấu nào bấm chuông dấu ấy.',
  },
  'snack-delivery': {
    title: 'Bữa quà vặt',
    hint: 'Mang bánh rán của bà Sáu ở chợ ra bến đò cho ông Lái.',
  },
  'escape-vang': { title: 'Chạy đâu cho thoát', hint: 'Chọc Vàng rồi chạy thoát khỏi nó.' },
  'pagoda-visit': {
    title: 'Viếng chùa Sen',
    hint: 'Sang bên kia kênh phía đông: thắp hương, lạy Phật và cúng dường.',
  },
  'follow-muc': { title: 'Theo dấu Mực', hint: 'Đuổi theo Mực qua hết các dấu chân vàng.' },
  'escape-u': { title: 'Náo loạn chợ quê', hint: 'Ra chợ phía đông, để Ú đuổi rồi chạy thoát.' },
  'follow-bong': {
    title: 'Vòng quanh sân bóng',
    hint: 'Ra bờ sông phía tây, chạy theo Bông hết một vòng.',
  },
  mischief: {
    title: 'Nhất quỷ nhì ma',
    hint: 'Bấm chuông xe chọc chó, rồi ném dép dụ Vàng khi bị nó đuổi.',
  },
  'every-corner': { title: 'Thuộc từng ngõ ngách', hint: 'Khám phá hết các địa điểm trong làng.' },
  collector: { title: 'Nhà sưu tầm nhí', hint: 'Tìm đủ mọi kỷ vật.' },
  'best-friend': {
    title: 'Bạn thân của xóm',
    hint: 'Giúp hết mọi người, tìm đủ kỷ vật và đi khắp các địa điểm.',
  },
} as const satisfies Record<MissionId, MissionText>;

/** The first mission says how, for the device in use. */
const LESSONS = {
  walk: { desktop: 'Đi vài bước bằng W A S D.', touch: 'Đẩy cần bên trái để đi vài bước.' },
  look: { desktop: 'Bấm chuột rồi rê để nhìn quanh.', touch: 'Kéo màn hình để nhìn quanh.' },
  sprint: { desktop: 'Giữ Shift và chạy thật nhanh.', touch: 'Bấm nút Chạy rồi đẩy cần.' },
  jump: { desktop: 'Bấm Space để nhảy.', touch: 'Bấm nút Nhảy.' },
  greet: { desktop: 'Bấm E để vẫy tay chào.', touch: 'Bấm nút Chào để vẫy tay.' },
  ride: {
    desktop: 'Lại gần chiếc xe đạp ở cổng làng, bấm E để lên xe rồi đạp một đoạn.',
    touch: 'Lại gần chiếc xe đạp ở cổng làng, bấm Lên xe rồi đạp một đoạn.',
  },
  throw: { desktop: 'Bấm F để ném dép.', touch: 'Bấm nút Ném để ném dép.' },
  ring: {
    desktop: 'Đạp xe lại gần một chú chó rồi bấm E để bấm chuông.',
    touch: 'Đạp xe lại gần một chú chó rồi bấm nút Chuông.',
  },
  lure: {
    desktop: 'Đang bị Vàng đuổi thì bấm F ném dép cho nó ngửi.',
    touch: 'Đang bị Vàng đuổi thì bấm Ném cho nó ngửi dép.',
  },
  'cross-river': {
    desktop: 'Ra bến đò, bấm E đi đò. Đò rỉ nước thì bấm E liên tục để tát.',
    touch: 'Ra bến đò, bấm Đi đò. Đò rỉ nước thì bấm Tát nước liên tục.',
  },
  'catch-fish': {
    desktop: 'Ra đầu một cây cầu nhìn xuống nước, bấm E thả câu, phao chìm thì bấm E giật.',
    touch: 'Ra đầu một cây cầu nhìn xuống nước, bấm Thả câu, phao chìm thì bấm Giật cần.',
  },
  'fly-kite': {
    desktop:
      'Lấy diều ở giá diều, chạy lấy đà, rồi bấm E giật dây để giữ diều trên cao. Bấm F để thu diều.',
    touch:
      'Lấy diều ở giá diều, chạy lấy đà, rồi bấm Giật dây để giữ diều trên cao. Bấm Thu diều để cuốn dây về.',
  },
  'beat-drum': {
    desktop: 'Đứng trước trống trường, bấm E thật đều tay.',
    touch: 'Đứng trước trống trường, bấm Đánh trống thật đều tay.',
  },
  'plant-rice': {
    desktop:
      'Ở thửa ruộng căng dây sau xóm, bấm E cấy cho kín mạ, rồi lại chỗ chủ ruộng lãnh tiền công.',
    touch:
      'Ở thửa ruộng căng dây sau xóm, bấm Cấy lúa cho kín mạ, rồi lại chỗ chủ ruộng lãnh tiền công.',
  },
  'ride-buffalo': {
    desktop: 'Lại gần một con trâu lớn, bấm E leo lên rồi cho nó đi dạo.',
    touch: 'Lại gần một con trâu lớn, bấm Cưỡi trâu rồi cho nó đi dạo.',
  },
  'play-football': {
    desktop: 'Vào sân, bấm E để chơi. Chạy vào banh để dẫn, bấm E để sút.',
    touch: 'Vào sân, bấm Đá banh. Chạy vào banh để dẫn, bấm Sút để sút.',
  },
  'visit-pagoda': {
    desktop: 'Ở chùa Sen, bấm E để thắp hương ở lư, lạy Phật ba lạy và dâng mâm cúng dường.',
    touch: 'Ở chùa Sen, thắp hương ở lư, lạy Phật ba lạy và dâng mâm cúng dường.',
  },
  'bring-offering': {
    desktop:
      'Kiếm tiền, bấm E ghé sạp bánh trái cạnh bến đò để mua giỏ quà, rồi đặt lên bàn thờ nhà bác Sáu.',
    touch:
      'Kiếm tiền, bấm Xem quà ở sạp bánh trái cạnh bến đò để mua, rồi đặt lên bàn thờ nhà bác Sáu.',
  },
  'sell-fish': {
    desktop: 'Câu cá bỏ giỏ, đem ra sạp cá ở bến đò hay ngoài chợ rồi bấm E để bán.',
    touch: 'Câu cá bỏ giỏ, đem ra sạp cá ở bến đò hay ngoài chợ rồi bấm Bán cá.',
  },
  'pick-tea': {
    desktop: 'Bấm E đeo gùi ở trạm cân chè chân đồi, hái cho đầy gùi rồi đem về cân.',
    touch: 'Bấm Đeo gùi ở trạm cân chè chân đồi, hái cho đầy gùi rồi đem về cân.',
  },
  'deliver-parcel': {
    desktop: 'Bấm E nhận thùng hàng ở sạp Gửi hàng cạnh cổng làng, đem tới chỗ có dấu vàng.',
    touch: 'Bấm Nhận hàng ở sạp Gửi hàng cạnh cổng làng, đem tới chỗ có dấu vàng.',
  },
  swim: {
    desktop: 'Ra biển, lội tới chỗ nước sâu rồi bơi một vòng. Giữ Shift để bơi sải.',
    touch: 'Ra biển, lội tới chỗ nước sâu rồi bơi một vòng. Bấm Chạy để bơi sải.',
  },
  float: {
    desktop: 'Bấm E mượn phao ở giá phao trên bãi biển, rồi ra chỗ nước sâu nằm chơi.',
    touch: 'Bấm Mượn phao ở giá phao trên bãi biển, rồi ra chỗ nước sâu nằm chơi.',
  },
  'jump-in': {
    desktop: 'Chạy ra cuối cầu nhảy ở bãi biển rồi bấm Space nhảy ùm xuống nước.',
    touch: 'Chạy ra cuối cầu nhảy ở bãi biển rồi bấm Nhảy, ùm xuống nước.',
  },
  'join-feast': {
    desktop: 'Ngồi vào ghế trống ở mâm giỗ, bấm E để ăn cho đủ sáu món.',
    touch: 'Ngồi vào ghế trống ở mâm giỗ, bấm Gắp ăn cho đủ sáu món.',
  },
} as const satisfies Record<LessonId, { desktop: string; touch: string }>;

const OUTFITS = {
  football: 'Áo số 10',
  festival: 'Áo đỏ ngày hội',
  lotus: 'Nón lá sen',
  harvest: 'Lúa chín',
  moonlight: 'Đêm trăng',
  evening: 'Chiều cơm tối',
  'best-friend': 'Bạn thân của xóm',
} as const satisfies Record<OutfitId, string>;

const RECORDS = {
  vang: 'Thoát khỏi Vàng',
  muc: 'Theo kịp Mực',
  u: 'Thoát khỏi Ú',
  bong: 'Theo kịp Bông',
  lu: 'Đạp thoát khỏi Lu',
  dom: 'Đạp thoát khỏi Đốm',
  mit: 'Thoát khỏi Mít',
  'shortcut-run': 'Chạy đường tắt',
  'bell-ride': 'Thử chuông xe đạp',
  'village-loop': 'Đạp xe quanh làng',
} as const satisfies Record<ChallengeId, string>;

const SAVING = {
  ok: 'Tiến trình được lưu trên trình duyệt này, không gửi đi đâu.',
  recovered: 'Bản lưu bị hỏng một phần. Trò chơi đã giữ lại những gì còn đọc được.',
  unavailable: 'Trình duyệt không cho lưu. Tiến trình sẽ mất khi đóng trang.',
  newer: 'Bản lưu thuộc phiên bản mới hơn nên được giữ nguyên. Lần chơi này không được lưu.',
  elsewhere: 'Cửa sổ kia của bạn đang giữ bản lưu. Cửa sổ này chơi thoải mái nhưng không lưu.',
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
    /** Money that was earned, and with what. */
    pay: '+{amount}',
    payFor: {
      fish: 'Tiền bán cá',
      planting: 'Tiền công cấy lúa',
      tea: 'Tiền công hái chè',
      delivery: 'Tiền công giao hàng',
    },
  },
  journal: {
    open: 'Sổ tay',
    title: 'Sổ tay Xóm Quẹo',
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
    body: 'Điểm, tiền, nhiệm vụ, kỷ vật, kỷ lục và trang phục sẽ mất hẳn, không lấy lại được.',
    confirm: 'Xóa và chơi lại từ đầu',
    cancel: 'Giữ lại',
  },
} as const;
