import { Group, Mesh, MeshToonMaterial } from 'three';
import { FURNISHINGS, FURNISHING_IDS, type FurnishingId } from '../../data/furnishings';
import { createFrame } from '../../game/entities/Farm/FarmView';
import { createFurnishingGeometry } from '../../game/entities/Home/furnishingModels';
import { matParts } from '../../game/entities/Home/homeModels';
import { NameBoard } from '../../game/entities/Home/NameBoard';
import { createBowlGeometry, createNestGeometry } from '../../game/entities/Puppy/nestModel';
import { addBambooBed } from '../../game/world/kit/bambooBed';
import { addBasketStack, addCanePile, addTrayRow } from '../../game/world/kit/basketWork';
import { addBrickStack, addHuskHeap } from '../../game/world/kit/brickYard';
import { addCountryGate } from '../../game/world/kit/countryGate';
import { addFishingPlace } from '../../game/world/kit/fishingPlace';
import { addBambooFence } from '../../game/world/kit/hedges';
import { addStudyDesk } from '../../game/world/kit/homeBedroom';
import { addKeepsakeShelf, addSideboard, addWardrobe } from '../../game/world/kit/homeFurniture';
import { addDishCupboard, addHearth } from '../../game/world/kit/homeKitchen';
import {
  addCeilingLamp,
  addHammock,
  addHomeAltar,
  addTeaTable,
} from '../../game/world/kit/homeRoom';
import { addMealTable } from '../../game/world/kit/mealTable';
import {
  addFlowerVase,
  addRadio,
  addSack,
  addToolBox,
  addWallCalendar,
} from '../../game/world/kit/neighbourThings';
import { addNoticeBoard } from '../../game/world/kit/noticeBoard';
import { addVanity, addWoodenBed } from '../../game/world/kit/parentsRoom';
import { addBambooGoal } from '../../game/world/kit/playground';
import {
  addBarrel,
  addCrate,
  addHedgePlanter,
  addStoneBench,
  addStool,
} from '../../game/world/kit/props';
import { addFishRack, addJetty } from '../../game/world/kit/riverside';
import { addSettee } from '../../game/world/kit/settee';
import { addUtilityPole } from '../../game/world/kit/utilities';
import { addLoudspeakers } from '../../game/world/kit/villageHall';
import { addLowWall, addWall } from '../../game/world/kit/walls';
import { addWell } from '../../game/world/kit/well';
import { PALETTE } from '../../data/palette';
import { AT, built, parted, shaped, table, type StudioAsset } from './asset';

export const YARD: readonly StudioAsset[] = table('yard', [
  [
    'gieng',
    'Giếng nước',
    'world/kit/well.ts',
    built((w) => {
      addWell(w, AT);
    }),
  ],
  [
    'cong-ngoi',
    'Cổng nhà lợp ngói',
    'world/kit/countryGate.ts',
    built((w) => {
      addCountryGate(w, { style: 'tile' });
    }),
  ],
  [
    'cong-tre',
    'Cổng nhà bằng tre',
    'world/kit/countryGate.ts',
    built((w) => {
      addCountryGate(w, { style: 'bamboo' });
    }),
  ],
  [
    'hang-rao-tre',
    'Hàng rào tre',
    'world/kit/hedges.ts',
    built((w) => {
      addBambooFence(w, { x: 0, z: 0, sizeX: 4, sizeZ: 0.2 });
    }),
  ],
  [
    'tuong-gach-thap',
    'Tường gạch thấp',
    'world/kit/walls.ts',
    built((w) => {
      addLowWall(w, { x: 0, z: 0, sizeX: 4, sizeZ: 0.3 });
    }),
  ],
  [
    'tuong-rao',
    'Tường rào',
    'world/kit/walls.ts',
    built((w) => {
      addWall(w, { x: 0, z: 0, sizeX: 4, sizeZ: 0.3, height: 1.8 });
    }),
  ],
  [
    'bang-tin',
    'Bảng tin xóm',
    'world/kit/noticeBoard.ts',
    built((w) => {
      addNoticeBoard(w, AT);
    }),
  ],
  [
    'cot-dien',
    'Cột điện có đèn',
    'world/kit/utilities.ts',
    built((w) => {
      addUtilityPole(w, { solid: true, lamp: 1 });
    }),
  ],
  [
    'loa-phuong',
    'Loa phường',
    'world/kit/villageHall.ts',
    built((w) => {
      addLoudspeakers(w, AT);
    }),
  ],
  [
    'ghe-da',
    'Ghế đá',
    'world/kit/props.ts',
    built((w) => {
      addStoneBench(w, AT);
    }),
  ],
  [
    'bon-cay',
    'Bồn cây',
    'world/kit/props.ts',
    built((w) => {
      addHedgePlanter(w, AT);
    }),
  ],
  [
    'phuy',
    'Thùng phuy',
    'world/kit/props.ts',
    built((w) => {
      addBarrel(w, AT);
    }),
  ],
  [
    'thung-go',
    'Thùng gỗ',
    'world/kit/props.ts',
    built((w) => {
      addCrate(w, { size: 0.6 });
    }),
  ],
  [
    'ghe-nhua',
    'Ghế nhựa',
    'world/kit/props.ts',
    built((w) => {
      addStool(w, { color: PALETTE.plasticRed });
    }),
  ],
  [
    'chong-gach',
    'Chồng gạch',
    'world/kit/brickYard.ts',
    built((w) => {
      addBrickStack(w, {});
    }),
  ],
  [
    'dong-trau',
    'Đống trấu',
    'world/kit/brickYard.ts',
    built((w) => {
      addHuskHeap(w, {});
    }),
  ],
  [
    'chong-thung',
    'Chồng thúng đan',
    'world/kit/basketWork.ts',
    built((w) => {
      addBasketStack(w, {});
    }),
  ],
  [
    'bo-nan',
    'Bó nan tre',
    'world/kit/basketWork.ts',
    built((w) => {
      addCanePile(w, {});
    }),
  ],
  [
    'hang-nong-nia',
    'Hàng nong nia',
    'world/kit/basketWork.ts',
    built((w) => {
      addTrayRow(w, {});
    }),
  ],
  [
    'cho-cau-ca',
    'Chỗ ngồi câu cá',
    'world/kit/fishingPlace.ts',
    built((w) => {
      addFishingPlace(w, { x: 0, z: 0, yaw: 0, seed: 2, shade: '#D8552F' });
    }),
  ],
  [
    'gian-phoi-ca',
    'Giàn phơi cá',
    'world/kit/riverside.ts',
    built((w) => {
      addFishRack(w, AT);
    }),
  ],
  [
    'cau-ao',
    'Cầu ao',
    'world/kit/riverside.ts',
    built((w) => {
      addJetty(w, { y: 0.6, length: 4 });
    }),
  ],
  [
    'khung-thanh',
    'Khung thành tre có lưới',
    'world/kit/playground.ts',
    built((w) => {
      addBambooGoal(w, AT);
    }),
  ],
  ['o-cun', 'Ổ của cún', 'entities/Puppy/nestModel.ts', shaped(createNestGeometry)],
  ['bat-cun', 'Bát cơm của cún', 'entities/Puppy/nestModel.ts', shaped(createBowlGeometry)],
]);

const FURNISHING_NAMES: Readonly<Record<FurnishingId, string>> = {
  calendar: 'Lịch treo tường',
  'family-photo': 'Ảnh cả nhà',
  painting: 'Tranh đồng quê',
  clock: 'Đồng hồ quả lắc',
  fan: 'Quạt con cóc',
  radio: 'Đài cát-xét',
  television: 'Tivi',
  'flower-mat': 'Chiếu hoa trải giường',
  'checked-blanket': 'Chăn kẻ ô',
  'peacock-blanket': 'Chăn con công',
  'sedge-mat': 'Chiếu cói trải sàn',
  'red-rug': 'Thảm đỏ',
  'brocade-rug': 'Thảm thổ cẩm',
  'wind-chime': 'Chuông gió',
  'star-lantern': 'Đèn ông sao treo nhà',
  'silk-lantern': 'Đèn lồng lụa',
};
const PRICES = new Map<FurnishingId, number>(FURNISHINGS.map(({ id, price }) => [id, price]));
const priced = (id: FurnishingId): string =>
  `${FURNISHING_NAMES[id]} (${(PRICES.get(id) ?? 0).toLocaleString('vi')}đ)`;

/** A board with letters on it, and whatever it hangs from. */
const lettered =
  (words: readonly [string, string], posted = false): StudioAsset['make'] =>
  ({ tones }) => {
    const place = { ...AT, y: 0.95, yaw: 0 };
    const board = new NameBoard([place], () => words);
    board.show(words[1]);
    const object = new Group();
    object.add(board.object);
    const paint = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
    const frame = posted ? new Mesh(createFrame(place, 0), paint) : null;
    if (frame) object.add(frame);
    return {
      object,
      dispose() {
        board.dispose();
        frame?.geometry.dispose();
        paint.dispose();
      },
    };
  };

/** What the player's own name is written on. */
export const BOARDS: readonly StudioAsset[] = table(
  'yard',
  [
    [
      'bang-ten-nha',
      'Bảng tên trước cổng nhà',
      'entities/Home/NameBoard.ts',
      lettered(['Nhà của', 'Bé Na']),
    ],
    [
      'bang-luong-rau',
      'Bảng tên ở luống rau',
      'entities/Farm/FarmView.ts',
      lettered(['Luống rau của', 'Bé Na'], true),
    ],
  ],
  true,
);

export const HOME_THINGS: readonly StudioAsset[] = table('home', [
  [
    'mam-com',
    'Bàn ăn cả nhà',
    'world/kit/mealTable.ts',
    built((w) => {
      addMealTable(w, AT);
    }),
  ],
  [
    'bep-cui',
    'Bếp củi',
    'world/kit/homeKitchen.ts',
    built((w) => {
      addHearth(w, AT);
    }),
  ],
  [
    'chan-bat',
    'Chạn bát',
    'world/kit/homeKitchen.ts',
    built((w) => {
      addDishCupboard(w, AT);
    }),
  ],
  [
    'giuong-tre',
    'Giường tre',
    'world/kit/bambooBed.ts',
    built((w) => {
      addBambooBed(w, { made: true });
    }),
  ],
  [
    'giuong-go',
    'Giường gỗ của ba mẹ',
    'world/kit/parentsRoom.ts',
    built((w) => {
      addWoodenBed(w, AT);
    }),
  ],
  [
    'ban-trang-diem',
    'Bàn trang điểm',
    'world/kit/parentsRoom.ts',
    built((w) => {
      addVanity(w, AT);
    }),
  ],
  [
    'ban-hoc',
    'Bàn học',
    'world/kit/homeBedroom.ts',
    built((w) => {
      addStudyDesk(w, AT);
    }),
  ],
  [
    'tu-quan-ao',
    'Tủ quần áo',
    'world/kit/homeFurniture.ts',
    built((w) => {
      addWardrobe(w, AT);
    }),
  ],
  [
    'tu-ly',
    'Tủ ly',
    'world/kit/homeFurniture.ts',
    built((w) => {
      addSideboard(w, AT);
    }),
  ],
  [
    'ke-ky-vat',
    'Kệ kỷ vật',
    'world/kit/homeFurniture.ts',
    built((w) => {
      addKeepsakeShelf(w, AT);
    }),
  ],
  [
    'ban-tho',
    'Bàn thờ',
    'world/kit/homeRoom.ts',
    built((w) => {
      addHomeAltar(w, AT);
    }),
  ],
  [
    'ban-tra',
    'Bàn trà',
    'world/kit/homeRoom.ts',
    built((w) => {
      addTeaTable(w, AT);
    }),
  ],
  [
    'truong-ky',
    'Trường kỷ',
    'world/kit/settee.ts',
    built((w) => {
      addSettee(w, {});
    }),
  ],
  [
    'vong',
    'Võng',
    'world/kit/homeRoom.ts',
    built((w) => {
      addHammock(w, AT);
    }),
  ],
  [
    'den-tran',
    'Đèn trần',
    'world/kit/homeRoom.ts',
    built((w) => {
      addCeilingLamp(w, AT);
    }),
  ],
  [
    'radio-nha-ong-lai',
    'Đài của hàng xóm',
    'world/kit/neighbourThings.ts',
    built((w) => {
      addRadio(w, AT);
    }),
  ],
  [
    'lich-hang-xom',
    'Lịch nhà hàng xóm',
    'world/kit/neighbourThings.ts',
    built((w) => {
      addWallCalendar(w, AT);
    }),
  ],
  [
    'binh-hoa',
    'Bình hoa',
    'world/kit/neighbourThings.ts',
    built((w) => {
      addFlowerVase(w, { bloom: '#E0567A' });
    }),
  ],
  [
    'hop-do-nghe',
    'Hộp đồ nghề',
    'world/kit/neighbourThings.ts',
    built((w) => {
      addToolBox(w, AT);
    }),
  ],
  [
    'bao-gao',
    'Bao gạo',
    'world/kit/neighbourThings.ts',
    built((w) => {
      addSack(w, { load: '#F4EBD2' });
    }),
  ],
  ['chieu-ngu', 'Chiếu ngủ', 'entities/Home/homeModels.ts', parted(matParts)],
  ...FURNISHING_IDS.map(
    (id) =>
      [
        `trang-tri-${id}`,
        priced(id),
        'entities/Home/furnishingModels.ts',
        shaped(() => createFurnishingGeometry(id)),
      ] as const,
  ),
]);
