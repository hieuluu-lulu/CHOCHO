import { viStock } from './viStock';
import type { ChallengeId, KeepsakeId, PlaceId } from '../../data/collectibles';
import type { LessonId, MissionId } from '../../data/missions';
import type { OutfitId } from '../../data/outfits';
import type { SecretId } from '../../data/secrets';
import type { StoryThingFlag } from '../../data/story';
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
  pinwheel: { name: 'Chong chóng', hint: 'Vườn nhà Tí, bên cây rơm.' },
  'star-lantern': { name: 'Đèn ông sao', hint: 'Sân nhà ngói lớn nhìn ra ao sen.' },
  kite: { name: 'Diều giấy', hint: 'Cuối ngõ sau, phía đông, chỗ lộng gió.' },
  'dough-rooster': { name: 'Tò he gà trống', hint: 'Dọc ngõ phía tây.' },
  'paper-drum': { name: 'Trống bỏi', hint: 'Vườn sau ở góc đông nam.' },
  'bamboo-dragonfly': { name: 'Chuồn chuồn tre', hint: 'Cạnh ao sen, dưới rặng cau.' },
  'paper-mask': { name: 'Mặt nạ giấy bồi', hint: 'Sân đình, phía sau tấm bia đá.' },
  'tin-boat': { name: 'Tàu thủy sắt tây', hint: 'Ở chợ, phía sau sạp đồ chơi.' },
  'bamboo-flute': { name: 'Sáo trúc', hint: 'Góc phía đông của vườn cây sau chợ.' },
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
  market: 'Chợ Xóm Quẹo',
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
  'fair-ground': 'Bãi hội',
  'dog-yard': 'Nhà ông Cửu',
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
    hint: 'Ra cổng làng, qua đường đê: sân đình ở chếch bên phải.',
  },
  'story-hats': { title: 'Ba cái nón bay', hint: 'Nhặt ba cái nón trong sân đình.' },
  'story-ball': {
    title: 'Quả bóng lăn ra đường',
    hint: 'Ra khỏi cổng đình, rẽ trái, tìm dọc mé đường đê.',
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
  'story-photo': {
    title: 'Có gì sau tờ danh sách?',
    hint: 'Trời sáng thì gặp Na ở ngã tư, rồi ra xem bức tường cạnh quầy bác Tư.',
  },
  'story-photo-ask': { title: 'Bốn đứa trẻ trong ảnh', hint: 'Đưa tấm ảnh cho bác Tư xem.' },
  'story-market-tales': {
    title: 'Chuyện của người lớn',
    hint: 'Ra chợ nghe bà Sáu và chú Bảy kể chuyện hồi nhỏ.',
  },
  'story-corners': {
    title: 'Hai góc ảnh',
    hint: 'Tìm dưới chân trống trường và dưới chân cầu tre. Có bạn thì chia nhau ra tìm.',
  },
  'story-two-sides': {
    title: 'Ai làm mất chìa khóa?',
    hint: 'Nghe ông Lái ở bến đò kể trước, rồi về nghe bác Tư.',
  },
  'story-mend-photo': { title: 'Dán lại tấm ảnh', hint: 'Mang bốn góc ảnh về cho Na và Tí.' },
  'story-carvings': {
    title: 'Chùa, con cò và ngọn đèn biển',
    hint: 'Tìm chữ khắc ở chùa Sen, vườn cò và hải đăng. Có bạn thì mỗi người đi một nơi.',
  },
  'story-box': { title: 'Chiếc hộp bốn mươi năm', hint: 'Tìm dưới gốc cây đa giữa đồng.' },
  'story-box-told': { title: 'Khóa đồng', hint: 'Mang hộp ra cuối chợ cho chú Bảy xem khóa.' },
  'story-key': {
    title: 'Dấu răng trên nắp hộp',
    hint: 'Lần theo dấu chân Mực vào vườn rau, tìm trong đống đồ nó giấu.',
  },
  'story-make-up': {
    title: 'Một câu hỏi lại',
    hint: 'Đưa chìa khóa cho bác Tư xem, rồi ra bến đò kể cho ông Lái.',
  },
  'story-lanterns': { title: 'Mượn đèn lồng', hint: 'Xin cô Hạnh ở sân đình một chiếc đèn lồng.' },
  'story-lamps': {
    title: 'Thắp đèn đường đê',
    hint: 'Mang đèn đi qua bốn cột đèn, từ cổng làng ra bến đò.',
  },
  'story-festival': {
    title: 'Đêm hội bên sông',
    hint: 'Cả xóm đang đợi ở bến đò. Nói chuyện với bác Tư để mở hộp.',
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
  'hide-and-seek': {
    title: 'Trốn tìm giữa chợ',
    hint: 'Ra cổng chợ chơi trốn tìm với Bin, Thơm, Tủn và Còi.',
  },
  'new-year': {
    title: 'Ăn Tết Xóm Quẹo',
    hint: 'Khoanh tay chúc Tết người lớn, gói một cái bánh chưng ở sân đình, lì xì cho lân.',
  },
  'garden-raid': {
    title: 'Hái trộm rau bà Tám',
    hint: 'Ra đầu vườn rau cạnh đường đê, theo Sún, Mận và Cò lẻn vô vườn.',
  },
  'tug-of-war': {
    title: 'Kéo co sân đình',
    hint: 'Ra sân đình, rủ tụi nhỏ kéo co một hiệp.',
  },
  'boat-race': {
    title: 'Đua ghe bãi sông',
    hint: 'Ra bến bè tre ở bãi sông phía tây xóm, lên ghe đua một vòng quanh tiêu. Trời dông thì ghe nghỉ.',
  },
  'group-photo': {
    title: 'Tấm hình kỷ niệm',
    hint: 'Dựng máy ảnh chỗ nào có người, có bạn hay có cún, rồi chụp chung một tấm.',
  },
  'bike-race': {
    title: 'Đua xe đạp vòng làng',
    hint: 'Trên đường đê gần cổng làng: ghi tên ở bảng cạnh vạch xuất phát, rồi đua một chuyến tới đích.',
  },
  'bai-choi': {
    title: 'Bài chòi đêm hội',
    hint: 'Cách một ngày có một đêm hội ở bãi cạnh đình: lên chòi nghe hát, đoán ra thẻ của mình thì gõ mõ.',
  },
  'lay-lai-dep': {
    title: 'Lấy lại dép cho xóm',
    hint: 'Ra nhà ông Cửu giữa đồng sau xóm: một người dụ, một người canh, một người lẻn vô lấy lại dép.',
  },
  'nuoi-trong-san': viStock.mission,
  'lantern-parade': {
    title: 'Rước đèn quanh làng',
    hint: 'Đêm hội, ngồi chiếu làm một cái lồng đèn, rồi xách đèn đi rước với cả xóm.',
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
  'escape-u': {
    title: 'Náo loạn chợ Xóm Quẹo',
    hint: 'Ra chợ phía đông, để Ú đuổi rồi chạy thoát.',
  },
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
  'old-list': {
    title: 'Danh sách cũ mực nhòe',
    hint: 'Tìm ra năm nhiệm vụ ẩn. Câu đố nằm trong Sổ tay.',
  },
  'old-list-long': {
    title: 'Trò chơi của ngày xưa',
    hint: 'Tìm ra mười hai nhiệm vụ ẩn, một mình hay cùng bạn.',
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
    desktop: 'Vào sân, bấm E để chơi. Chạy vào banh để dẫn, bấm E để sút, F để chuyền.',
    touch: 'Vào sân, bấm Đá banh. Chạy vào banh để dẫn, bấm Sút để sút, Chuyền để chuyền.',
  },
  'hide-and-seek': {
    desktop: 'Ở cổng chợ, bấm E rủ tụi nhỏ chơi trốn tìm, rồi tìm ra đứa nào giả làm người đi chợ.',
    touch:
      'Ở cổng chợ, bấm Rủ trốn tìm để chơi với tụi nhỏ, rồi tìm ra đứa nào giả làm người đi chợ.',
  },
  'wish-new-year': {
    desktop: 'Lại gần một ông hay một bà, bấm E để khoanh tay chúc Tết. Có lì xì đó!',
    touch: 'Lại gần một ông hay một bà, bấm Chúc Tết để khoanh tay. Có lì xì đó!',
  },
  'wrap-cake': {
    desktop: 'Ở sân đình, bấm E ngồi xuống chiếu, rồi bấm E từng bước cho xong cái bánh.',
    touch: 'Ở sân đình, bấm Gói bánh để ngồi xuống chiếu, rồi bấm Gói tiếp cho xong cái bánh.',
  },
  'treat-lion': {
    desktop: 'Theo tiếng trống ngoài đường lớn. Lúc lân đang múa, lại gần bấm E để lì xì.',
    touch: 'Theo tiếng trống ngoài đường lớn. Lúc lân đang múa, lại gần bấm Lì xì lân.',
  },
  'raid-garden': {
    desktop:
      'Ở đầu vườn rau, bấm E để theo tụi nhỏ. Đợi bà Tám ngủ gật thì rón rén vô, bấm E nhổ rau rồi ôm ra rổ.',
    touch:
      'Ở đầu vườn rau, bấm Rủ hái trộm. Đợi bà Tám ngủ gật thì rón rén vô, bấm Nhổ rồi ôm rau ra rổ.',
  },
  'tug-of-war': {
    desktop: 'Ở sân đình, bấm E để kéo co, rồi bấm E đúng nhịp hò dô ta.',
    touch: 'Ở sân đình, bấm Rủ kéo co, rồi bấm Kéo! đúng nhịp hò dô ta.',
  },
  'boat-race': {
    desktop: 'Ở bến bè tre bãi sông, bấm E để rủ đua ghe, rồi bấm E đúng tiếng trống để chèo.',
    touch: 'Ở bến bè tre bãi sông, bấm Rủ đua ghe, rồi bấm Chèo! đúng tiếng trống.',
  },
  'group-photo': {
    desktop: 'Đứng gần ai đó, bấm P dựng máy ảnh, đứng vô khung rồi bấm E hẹn giờ.',
    touch: 'Đứng gần ai đó, bấm nút Máy ảnh, đứng vô khung rồi bấm Hẹn giờ.',
  },
  'race-bikes': {
    desktop:
      'Ở vạch xuất phát trên đường đê, bấm E để ghi tên, bấm E khi cờ phất. Giữ Shift để nước rút.',
    touch:
      'Ở vạch xuất phát trên đường đê, bấm Đua xe, bấm Đạp! khi cờ phất. Bấm Chạy nhanh để nước rút.',
  },
  'play-choi': {
    desktop: 'Đêm hội, tới chân chòi bấm E để lên. Trúng thẻ của mình thì bấm E gõ mõ.',
    touch: 'Đêm hội, tới chân chòi bấm Bài chòi để lên. Trúng thẻ của mình thì bấm Gõ mõ!',
  },
  'sandal-heist': {
    desktop:
      'Trước cổng nhà ông Cửu bấm E để rủ chơi. Ở cổng bấm E huơ cá, trên đống gạch bấm E huýt sáo, trong vườn bấm E lấy dép.',
    touch:
      'Trước cổng nhà ông Cửu bấm Lấy lại dép. Ở cổng bấm Huơ cá, trên đống gạch bấm Huýt sáo, trong vườn bấm Lấy dép.',
  },
  'raise-animals': viStock.lesson,
  'carry-lantern': {
    desktop: 'Đêm hội, ra chiếu bấm E làm lồng đèn, rồi xách đèn đi theo đoàn rước.',
    touch: 'Đêm hội, ra chiếu bấm Làm đèn, rồi xách đèn đi theo đoàn rước.',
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
  'lantern-night': 'Đêm hoa đăng',
  'old-days': 'Áo bà ba ngày xưa',
  'new-year': 'Áo đỏ mùng Một',
} as const satisfies Record<OutfitId, string>;

interface SecretText {
  /** Told once it has been found out. */
  readonly name: string;
  readonly riddle: string;
}

const SECRETS = {
  'egret-hush': {
    name: 'Im như cây cột',
    riddle: 'Vào chòi ngắm chim mà đứng im như cây cột, lũ cò trắng sẽ quên là có người.',
  },
  'lighthouse-wave': {
    name: 'Chào ngọn hải đăng',
    riddle: 'Ngọn đèn to nhất làng đứng một mình ngoài biển. Có ai chào nó một tiếng chưa?',
  },
  'tea-rush': {
    name: 'Gió đồi chè',
    riddle: 'Lên đồi chè thì thở, xuống đồi chè thì gió. Đạp xe mà đừng tiếc dốc!',
  },
  'bare-sand': {
    name: 'Chân trần trên cát',
    riddle: 'Cát biển chỉ kể chuyện cho bàn chân trần. Hai chiếc dép ném đi đâu thì tùy.',
  },
  'greet-all': {
    name: 'Một vòng chào xóm',
    riddle: 'Tám người quen trong làng, kể cả mẹ. Chào đủ cả tám trong một lần dạo chơi.',
  },
  'bridge-bell': {
    name: 'Kính coong cầu tre',
    riddle: 'Giữa cầu tre mà bấm chuông xe thì cá dưới kênh cũng thức giấc.',
  },
  'five-hops': {
    name: 'Lò cò sân đình',
    riddle: 'Sân đình lát gạch phẳng phiu. Nhảy liền năm cái xem gạch có đếm theo không.',
  },
  'far-swim': {
    name: 'Bờ chỉ còn một vệt',
    riddle: 'Từ dãy ghế trên bãi biển, bơi thẳng ra tới khi bờ chỉ còn một vệt mỏng.',
  },
  'tea-basket': {
    name: 'Gùi chè qua cầu ván',
    riddle: 'Ngày xưa chè về làng bằng đôi vai, đi qua cây cầu ván bắc ngang con kênh.',
  },
  'shrine-flowers': {
    name: 'Hoa cho miếu giữa đồng',
    riddle: 'Cái miếu nhỏ dưới gốc đa giữa đồng lâu rồi chưa thấy ai mang hoa tới.',
  },
  'salt-mirror': {
    name: 'Soi gương ruộng muối',
    riddle: 'Ruộng muối là tấm gương to nhất làng. Đứng yên một lúc mà ngắm mây.',
  },
  'long-ride': {
    name: 'Bánh xe không nghỉ',
    riddle: 'Đạp một mạch chín mươi giây, đừng cho bánh xe kịp nghỉ.',
  },
  'home-wave': {
    name: 'Vẫy về phía nhà',
    riddle: 'Đứng ở bến bên cồn mà vẫy tay về làng. Biết đâu có người vẫy lại.',
  },
  'wave-back': {
    name: 'Chào đi chào lại',
    riddle: 'Một tiếng chào đi, một tiếng chào lại, hai người đứng ngay cạnh nhau.',
  },
  'two-on-bridge': {
    name: 'Hai người một cầu tre',
    riddle: 'Một chiếc xe, hai người, một cây cầu tre lắc lẻo.',
  },
  'float-together': {
    name: 'Hai chiếc phao',
    riddle: 'Hai chiếc phao trôi cạnh nhau thì biển bớt rộng.',
  },
  'same-boat': {
    name: 'Cùng hội cùng thuyền',
    riddle: 'Đi chung một chiếc ghe trên sông, chèo mới thấy vui.',
  },
  'photo-again': {
    name: 'Chụp lại tấm ảnh cũ',
    riddle: 'Dưới gốc đa giữa đồng, đứng im cạnh nhau như bốn đứa trẻ trong ảnh.',
  },
  'bell-choir': {
    name: 'Dàn đồng ca chuông xe',
    riddle: 'Hai cái chuông xe đạp reo cùng lúc thì thành một bài hát.',
  },
  'side-by-side': {
    name: 'Sóng đôi đường đê',
    riddle: 'Hai chiếc xe đạp chạy sát bên nhau, không ai để ai lại phía sau.',
  },
} as const satisfies Record<SecretId, SecretText>;

/** What a friend has found, for whoever was looking for it as well. */
const STORY_FINDS = {
  'page-found': 'trang giấy bay mất',
  'shortcut-yard': 'mũi tên phấn',
  'shortcut-house': 'mũi tên phấn',
  'den-found': 'kho báu của Mực',
  'hat-steps': 'một cái nón',
  'hat-urn': 'một cái nón',
  'hat-tree': 'một cái nón',
  'ball-found': 'quả bóng',
  'last-page-found': 'trang cuối cùng',
  'photo-seen': 'tấm ảnh cũ',
  'corner-school': 'góc ảnh ở trống trường',
  'corner-bridge': 'góc ảnh ở cầu tre',
  'carving-pagoda': 'chữ khắc ở chùa: “DƯỚI”',
  'carving-egrets': 'chữ khắc ở vườn cò: “GỐC ĐA”',
  'carving-lighthouse': 'chữ khắc ở hải đăng: “GIỮA ĐỒNG”',
  'box-found': 'chiếc hộp cũ',
  'key-found': 'chìa khóa đồng',
  'lamp-gate': 'cột đèn cổng làng',
  'lamp-garden': 'cột đèn vườn rau',
  'lamp-meadow': 'cột đèn bãi sông',
  'lamp-landing': 'cột đèn bến đò',
} as const satisfies Record<StoryThingFlag, string>;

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
  secrets: SECRETS,
  storyFinds: STORY_FINDS,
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
    secret: 'Nhiệm vụ ẩn: {name}',
    secretDetail: 'Đã tìm ra {found}/{total}',
    /** A friend has found something of the story. */
    shared: '{name} tìm ra rồi!',
    sharedDetail: 'Tính cho cả nhóm: {thing}',
    save: 'Lưu ý về bản lưu',
    /** Money that was earned, and with what. */
    pay: '+{amount}',
    payFor: {
      fish: 'Tiền bán cá',
      planting: 'Tiền công cấy lúa',
      tea: 'Tiền công hái chè',
      delivery: 'Tiền công giao hàng',
      garden: 'Tiền bán rau, trứng',
      stock: 'O Lành nhận nuôi tiếp',
      lixi: 'Lì xì lấy hên',
    },
    /** Another part of the day begins. */
    day: {
      morning: { title: 'Ò ó o o! Sáng rồi', detail: 'Ngày thứ {day} ở Xóm Quẹo' },
      dusk: { title: 'Chiều xuống rồi', detail: 'Đèn trong làng sắp lên' },
      fireworks: { title: 'Pháo hoa đêm Tết!', detail: 'Bắn ngoài đồng phía nam, ra đê mà coi' },
      dinner: { title: 'Loa xóm báo giờ cơm', detail: 'Khói bếp lên khắp xóm rồi kìa' },
      fair: { title: 'Loa xóm: tối nay có hội!', detail: 'Bài chòi, lồng đèn ở bãi cạnh đình' },
      night: { title: 'Khuya rồi, cả xóm đi ngủ', detail: 'Có việc gấp thì vào tận nhà mà gọi' },
    },
  },
  /** The mission goes on after a night's sleep. */
  waits: { title: 'Hết một ngày rồi', hint: 'Về nhà ngủ một giấc, sáng mai tính tiếp.' },
  journal: {
    open: 'Sổ tay',
    title: 'Sổ tay Xóm Quẹo',
    back: 'Quay lại',
    score: 'Tổng điểm: {score}',
    missions: 'Nhiệm vụ',
    keepsakes: 'Kỷ vật ({found}/{total})',
    places: 'Địa điểm ({found}/{total})',
    secrets: 'Nhiệm vụ ẩn ({found}/{total})',
    secretsIntro: 'Danh sách cũ mực nhòe hết rồi, chỉ còn đọc được câu đố. Làm đúng là hiện ra.',
    unknownSecret: '???',
    together: 'Cùng bạn',
    records: 'Kỷ lục',
    outfits: 'Trang phục',
    puppy: 'Thú cưng',
    renamePuppy: 'Đổi tên',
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
