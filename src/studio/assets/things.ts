import {
  createFruitBasket,
  createLeafHat,
  createLowStool,
  createOrange,
  createTofuPole,
} from '../../game/entities/Chances/props';
import { CRAFTED_KINDS } from '../../data/fair';
import { CATCHES, type CatchId } from '../../data/pastimes';
import { KEEPSAKE_IDS } from '../../data/collectibles';
import { GIFTS, type Gift } from '../../data/feast';
import type { StoryThingKind } from '../../data/story';
import { CAKE_STEPS } from '../../data/tet';
import {
  createKeepsakeGeometry,
  createSandalGeometry,
} from '../../game/entities/Keepsakes/keepsakeModels';
import { createBroom } from '../../game/entities/Folk/broom';
import { createArch, createScoreboard } from '../../game/entities/Bikes/archModel';
import { createBale, createGateFlag } from '../../game/entities/Bikes/courseModel';
import { createSeedlings, createSickle } from '../../game/entities/Folk/handTools';
import { createSaltRake } from '../../game/entities/Folk/raking';
import { createWateringCan } from '../../game/entities/Folk/watering';
import { createCatchGeometry } from '../../game/entities/Pastimes/fishModels';
import { createFootballGeometry } from '../../game/entities/Pastimes/footballModel';
import { createKiteGeometry } from '../../game/entities/Pastimes/kiteModel';
import { oarParts } from '../../game/entities/Pastimes/oarGrip';
import {
  creelParts,
  envelopeParts,
  greensParts,
  noteParts,
  NOTES,
} from '../../game/entities/Pastimes/tradeGoods';
import { basketParts, leafParts, parcelParts } from '../../game/entities/Player/backLoads';
import {
  createBook,
  createMarbles,
  createRope,
  createSatchel,
  createShuttlecock,
} from '../../game/entities/School/schoolThings';
import { vestParts } from '../../game/entities/Player/Bib';
import { createParkedGeometry } from '../../game/entities/Bicycle/ParkedBicycles';
import { CLOTH_RED, createCloth } from '../../game/entities/Player/HandTools';
import { lanternShape } from '../../game/entities/Fair/LanternShapes';
import { createDarkLamp, createRiverLantern } from '../../game/entities/Story/lanternModels';
import { createStoryThing } from '../../game/entities/Story/storyModels';
import { cakeParts } from '../../game/entities/Tet/cakeParts';
import { earParts, headParts, jawParts, lidParts } from '../../game/entities/Tet/lionHead';
import { createHoe } from '../../game/entities/Villager/hoeing';
import { addBasketBoat } from '../../game/world/kit/basketBoat';
import { addBicycle } from '../../game/world/kit/bicycle';
import { addSailBoat } from '../../game/world/kit/marketBoat';
import { giftParts } from '../../game/world/kit/gifts';
import { addBoat } from '../../game/world/kit/riverside';
import { addSeaBoat } from '../../game/world/kit/seaBoat';
import { beachBallParts, swimRingParts } from '../../game/world/kit/bathing';
import { viFair } from '../../ui/strings/viFair';
import { viProgress } from '../../ui/strings/viProgress';
import { oldCamera } from '../stage/oldCamera';
import { AT, built, parted, shaped, table, type StudioAsset } from './asset';

/** What the chance meetings of the day bring along. */
const CHANCES = 'entities/Chances/props.ts';
const LANTERN_FILES: Readonly<Record<(typeof CRAFTED_KINDS)[number], string>> = {
  star: 'entities/Fair/starLantern.ts',
  carp: 'entities/Fair/carpLantern.ts',
  rabbit: 'entities/Fair/petLanterns.ts',
  dog: 'entities/Fair/petLanterns.ts',
};
/** A cloth hangs from a hand, which is this high above the ground. */
const CLOTH_HELD = 0.75;

/** The bicycle that one rides, and that stands about in the village to be borrowed. */
export const VILLAGE_RIDES: readonly StudioAsset[] = table(
  'rides',
  [
    [
      'xe-dap-muon',
      'Xe đạp để đi, mượn được',
      'entities/Bicycle/ParkedBicycles.ts',
      shaped(createParkedGeometry),
    ],
  ],
  true,
);

/** What is put up for đua xe đạp. */
export const BIKE_RACE_THINGS: readonly StudioAsset[] = table(
  'rides',
  [
    ['cong-dua-xe', 'Cổng chào vạch đua', 'entities/Bikes/archModel.ts', shaped(createArch)],
    ['bang-dua-xe', 'Bảng kỷ lục', 'entities/Bikes/archModel.ts', shaped(createScoreboard)],
    ['co-cong-dua', 'Cờ dẫn đường', 'entities/Bikes/courseModel.ts', shaped(createGateFlag)],
    ['cuon-rom', 'Cuộn rơm chặn khúc cua', 'entities/Bikes/courseModel.ts', shaped(createBale)],
  ],
  true,
);

export const RIDES: readonly StudioAsset[] = table('rides', [
  [
    'xe-dap',
    'Xe đạp dựng trong nhà',
    'world/kit/bicycle.ts',
    built((w) => {
      addBicycle(w, { color: '#3F7FA6' });
    }),
  ],
  [
    'ghe-go',
    'Ghe gỗ',
    'world/kit/riverside.ts',
    built((w) => {
      addBoat(w, {});
    }),
  ],
  [
    'ghe-buom',
    'Ghe buồm',
    'world/kit/marketBoat.ts',
    built((w) => {
      addSailBoat(w, AT);
    }),
  ],
  [
    'tau-ca',
    'Tàu cá',
    'world/kit/seaBoat.ts',
    built((w) => {
      addSeaBoat(w, { hull: '#2F6FA8', house: '#F1CE77' });
    }),
  ],
  [
    'thung-chai',
    'Thúng chai',
    'world/kit/basketBoat.ts',
    built((w) => {
      addBasketBoat(w, {});
    }),
  ],
  [
    'thung-chai-up',
    'Thúng chai úp',
    'world/kit/basketBoat.ts',
    built((w) => {
      addBasketBoat(w, { over: true });
    }),
  ],
  [
    'phao-boi',
    'Phao bơi',
    'world/kit/bathing.ts',
    parted(() => swimRingParts(['#E4572E', '#FFF6E0'])),
  ],
]);

export const TOOLS: readonly StudioAsset[] = [
  ...table(
    'tools',
    [
      ['cuoc', 'Cuốc', 'entities/Villager/hoeing.ts', parted(createHoe)],
      ['liem', 'Liềm', 'entities/Folk/handTools.ts', parted(createSickle)],
      ['bo-ma', 'Bó mạ', 'entities/Folk/handTools.ts', parted(createSeedlings)],
      ['binh-tuoi', 'Bình tưới', 'entities/Folk/watering.ts', parted(createWateringCan)],
      ['choi-tre', 'Chổi tre', 'entities/Folk/broom.ts', parted(createBroom)],
      [
        'khan-do',
        'Khăn đỏ chọc trâu',
        'entities/Player/HandTools.ts',
        parted(() => [{ geometry: createCloth().translate(0, CLOTH_HELD, 0), color: CLOTH_RED }]),
      ],
      ['may-anh', 'Máy ảnh thùng, chân gỗ', 'entities/Photo/tripodModel.ts', oldCamera],
    ],
    true,
  ),
  ...table(
    'items',
    [
      ['non-bay', 'Nón lá bay theo gió', CHANCES, parted(createLeafHat)],
      ['trai-cam', 'Trái cam lăn', CHANCES, parted(() => createOrange(0.09))],
      ['gio-trai-cay', 'Giỏ trái cây', CHANCES, parted(createFruitBasket)],
      ['ganh-tau-hu', 'Gánh tàu hủ', CHANCES, parted(createTofuPole)],
      ['ghe-dau', 'Ghế đẩu nhựa', CHANCES, parted(() => createLowStool(0.3))],
    ],
    true,
  ),
  ...table('tools', [
    ['cao-muoi', 'Cào muối', 'entities/Folk/raking.ts', parted(createSaltRake)],
    ['mai-cheo', 'Mái chèo', 'entities/Pastimes/oarGrip.ts', parted(oarParts)],
    [
      'gui-che',
      'Gùi hái chè',
      'entities/Player/backLoads.ts',
      parted(() => [...basketParts(false), ...leafParts()]),
    ],
    [
      'kien-hang',
      'Kiện hàng đi giao',
      'entities/Player/backLoads.ts',
      parted(() => parcelParts(false)),
    ],
    ['gio-ca', 'Giỏ cá', 'entities/Pastimes/tradeGoods.ts', parted(() => creelParts())],
  ]),
];

const STORY_NAMES: Readonly<Record<StoryThingKind, string>> = {
  page: 'Trang danh sách bị gió thổi',
  arrow: 'Mũi tên phấn',
  stash: 'Kho đồ của Mực',
  hat: 'Nón',
  ball: 'Trái banh cũ',
  photo: 'Tấm ảnh',
  corner: 'Góc ảnh rách',
  carving: 'Hình khắc trên cây',
  box: 'Hộp thiếc',
  key: 'Chìa khoá',
  lamp: 'Đèn chưa thắp',
};
const CATCH_NAMES: Readonly<Record<CatchId, string>> = {
  ro: 'Cá rô',
  chep: 'Cá chép',
  loc: 'Cá lóc',
  tre: 'Cá trê',
  tom: 'Tôm càng',
  sandal: 'Chiếc dép cũ câu được',
};
const GIFT_NAMES: Readonly<Record<Gift, string>> = {
  sweets: 'Quà bánh kẹo',
  fruit: 'Giỏ trái cây',
  flowers: 'Bó hoa',
};
const storyKinds = Object.keys(STORY_NAMES) as StoryThingKind[];

export const ITEMS: readonly StudioAsset[] = table('items', [
  ['dep', 'Chiếc dép để ném', 'entities/Keepsakes/keepsakeModels.ts', shaped(createSandalGeometry)],
  ...KEEPSAKE_IDS.map(
    (id) =>
      [
        `ky-vat-${id}`,
        `Kỷ vật: ${viProgress.keepsakes[id].name}`,
        'entities/Keepsakes/keepsakeModels.ts',
        shaped(() => createKeepsakeGeometry(id)),
      ] as const,
  ),
  ...storyKinds.map(
    (kind) =>
      [
        `truyen-${kind}`,
        `Cốt truyện: ${STORY_NAMES[kind]}`,
        'entities/Story/storyModels.ts',
        shaped(() => createStoryThing(kind)),
      ] as const,
  ),
  ...CATCHES.map(
    ({ id }) =>
      [
        `ca-cau-${id}`,
        CATCH_NAMES[id],
        'entities/Pastimes/fishModels.ts',
        shaped(() => createCatchGeometry(id)),
      ] as const,
  ),
  ...GIFTS.map(
    (gift) =>
      [
        `qua-${gift}`,
        GIFT_NAMES[gift],
        'world/kit/gifts.ts',
        parted(() => giftParts(gift)),
      ] as const,
  ),
  ...NOTES.map(
    (note, index) =>
      [
        `tien-${String(index + 1)}`,
        `Tờ tiền thứ ${String(index + 1)}`,
        'entities/Pastimes/tradeGoods.ts',
        parted(() => noteParts(note)),
      ] as const,
  ),
  ['bo-rau', 'Bó rau đem bán', 'entities/Pastimes/tradeGoods.ts', parted(greensParts)],
  ['trai-banh', 'Trái banh', 'entities/Pastimes/footballModel.ts', shaped(createFootballGeometry)],
  ['ao-doi-do', 'Áo đội đỏ', 'entities/Player/Bib.ts', parted(() => vestParts(0))],
  ['ao-doi-xanh', 'Áo đội xanh', 'entities/Player/Bib.ts', parted(() => vestParts(1))],
  ['banh-bai-bien', 'Banh bãi biển', 'world/kit/bathing.ts', parted(beachBallParts)],
  [
    'dieu',
    'Con diều',
    'entities/Pastimes/kiteModel.ts',
    shaped(() => createKiteGeometry('#D8352A', '#E9B949', 1.4)),
  ],
  [
    'den-long-chua-thap',
    'Đèn lồng chưa thắp',
    'entities/Story/lanternModels.ts',
    shaped(createDarkLamp),
  ],
  ['hoa-dang', 'Hoa đăng thả sông', 'entities/Story/lanternModels.ts', shaped(createRiverLantern)],
  ...CRAFTED_KINDS.map(
    (kind) =>
      [
        `long-den-${kind}`,
        `Lồng đèn: ${viFair.lanterns[kind]}`,
        LANTERN_FILES[kind],
        shaped(() => lanternShape(kind).shape),
      ] as const,
  ),
]);

const CAKE_NAMES = [
  'trải lá dong',
  'đổ nếp',
  'thêm đậu xanh',
  'thêm thịt',
  'phủ nếp',
  'gói lá',
  'buộc lạt',
];

export const TET_THINGS: readonly StudioAsset[] = table('festive', [
  [
    'dau-lan',
    'Đầu lân',
    'entities/Tet/lionHead.ts',
    parted(() => [...headParts(), ...jawParts(), ...lidParts(), ...earParts()]),
  ],
  ['bao-li-xi', 'Bao lì xì', 'entities/Pastimes/tradeGoods.ts', parted(envelopeParts)],
  ...CAKE_STEPS.map(
    (step, index) =>
      [
        `banh-chung-${step}`,
        `Gói bánh chưng: ${CAKE_NAMES[index] ?? step}`,
        'entities/Tet/cakeParts.ts',
        parted(() => CAKE_STEPS.slice(index >= 5 ? index : 0, index + 1).flatMap(cakeParts)),
      ] as const,
  ),
]);

export const SCHOOL_THINGS: readonly StudioAsset[] = table('school', [
  ['cap-sach', 'Cặp sách', 'entities/School/schoolThings.ts', shaped(createSatchel, '#D9483B')],
  ['quyen-sach', 'Quyển sách', 'entities/School/schoolThings.ts', shaped(createBook, '#3E7CB1')],
  ['day-nhay', 'Dây nhảy', 'entities/School/schoolThings.ts', shaped(createRope)],
  ['qua-cau', 'Quả cầu', 'entities/School/schoolThings.ts', shaped(createShuttlecock)],
  ['bi-ve', 'Mấy viên bi', 'entities/School/schoolThings.ts', shaped(createMarbles)],
]);
