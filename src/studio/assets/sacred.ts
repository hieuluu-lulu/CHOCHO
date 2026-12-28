import { addAltar, addCushion, addWoodenFish } from '../../game/world/kit/altar';
import { addDeckchair, addDriftwood, addSandcastle } from '../../game/world/kit/beachThings';
import {
  addChangingHuts,
  addLookout,
  addRingStand,
  addThatchedParasol,
} from '../../game/world/kit/bathing';
import { addBuddha } from '../../game/world/kit/buddha';
import { addClassroom } from '../../game/world/kit/classroom';
import { addCommunalHouse } from '../../game/world/kit/communalHouse';
import {
  addAltarTable,
  addFeastKitchen,
  addFeastTable,
  addFeastTent,
  addPalmGate,
  addSpeaker,
} from '../../game/world/kit/feast';
import { addFestivalFlag, addIncenseUrn, addStele } from '../../game/world/kit/festival';
import { addFlagpole } from '../../game/world/kit/flagpole';
import { addGuanyin } from '../../game/world/kit/guanyin';
import { addLighthouse } from '../../game/world/kit/lighthouse';
import { addMainHall } from '../../game/world/kit/mainHall';
import {
  addCakeMat,
  addCakePot,
  addCouplet,
  addNewYearBanner,
  addNewYearPole,
} from '../../game/world/kit/newYear';
import { addNewYearPlant } from '../../game/world/kit/newYearPlants';
import { addPagodaTower, addPavilion, addTripleGate } from '../../game/world/kit/pagoda';
import {
  addBonsai,
  addBuddhistFlag,
  addGreatBurner,
  addLotusJar,
  addStoneLantern,
} from '../../game/world/kit/pagodaYard';
import {
  addMillStand,
  addSaltHeap,
  addSaltShed,
  addSaltStore,
} from '../../game/world/kit/saltWorks';
import {
  addHopscotch,
  addNameGate,
  addSchoolDrum,
  addSchoolhouse,
} from '../../game/world/kit/schoolhouse';
import { addShrine } from '../../game/world/kit/shrine';
import { AT, built, propped, table, type StudioAsset } from './asset';

export const PAGODA: readonly StudioAsset[] = table('pagoda', [
  [
    'chinh-dien',
    'Chính điện chùa',
    'world/kit/mainHall.ts',
    built((w) => {
      addMainHall(w, AT);
    }),
  ],
  [
    'bao-thap',
    'Bảo tháp',
    'world/kit/pagoda.ts',
    built((w) => {
      addPagodaTower(w, AT);
    }),
  ],
  [
    'cong-tam-quan',
    'Cổng tam quan',
    'world/kit/pagoda.ts',
    built((w) => {
      addTripleGate(w, { name: 'CHÙA LÀNG' });
    }),
  ],
  [
    'luong-dinh',
    'Lương đình',
    'world/kit/pagoda.ts',
    built((w) => {
      addPavilion(w, AT);
    }),
  ],
  [
    'dinh-lang',
    'Đình làng',
    'world/kit/communalHouse.ts',
    built((w) => {
      addCommunalHouse(w, AT);
    }),
  ],
  [
    'mieu-nho',
    'Miếu nhỏ ngoài đồng',
    'world/kit/shrine.ts',
    built((w) => {
      addShrine(w, AT);
    }),
  ],
  [
    'tuong-phat',
    'Tượng Phật',
    'world/kit/buddha.ts',
    propped((p) => {
      addBuddha(p, { y: 0, z: 0 });
    }),
  ],
  [
    'tuong-quan-am',
    'Tượng Quan Âm',
    'world/kit/guanyin.ts',
    propped((p) => {
      addGuanyin(p, { y: 0, z: 0 });
    }),
  ],
  [
    'ban-tho-phat',
    'Bàn thờ Phật',
    'world/kit/altar.ts',
    built((w) => {
      addAltar(w);
    }),
  ],
  [
    'mo',
    'Mõ',
    'world/kit/altar.ts',
    propped((p) => {
      addWoodenFish(p, { x: 0, y: 0, z: 0 });
    }),
  ],
  [
    'bo-doan',
    'Bồ đoàn',
    'world/kit/altar.ts',
    propped((p) => {
      addCushion(p, { x: 0, z: 0 });
    }),
  ],
  [
    'lu-huong-lon',
    'Lư hương lớn',
    'world/kit/pagodaYard.ts',
    built((w) => {
      addGreatBurner(w, AT);
    }),
  ],
  [
    'den-da',
    'Đèn đá',
    'world/kit/pagodaYard.ts',
    built((w) => {
      addStoneLantern(w, AT);
    }),
  ],
  [
    'chum-sen',
    'Chum sen',
    'world/kit/pagodaYard.ts',
    built((w) => {
      addLotusJar(w, AT);
    }),
  ],
  [
    'bonsai',
    'Cây cảnh',
    'world/kit/pagodaYard.ts',
    built((w) => {
      addBonsai(w, AT);
    }),
  ],
  [
    'co-phat-giao',
    'Cờ Phật giáo',
    'world/kit/pagodaYard.ts',
    built((w) => {
      addBuddhistFlag(w, AT);
    }),
  ],
  [
    'bia-da',
    'Bia đá',
    'world/kit/festival.ts',
    built((w) => {
      addStele(w, AT);
    }),
  ],
  [
    'lu-huong-dinh',
    'Lư hương sân đình',
    'world/kit/festival.ts',
    built((w) => {
      addIncenseUrn(w, AT);
    }),
  ],
]);

export const FESTIVE: readonly StudioAsset[] = table('festive', [
  [
    'co-hoi',
    'Cờ hội',
    'world/kit/festival.ts',
    built((w) => {
      addFestivalFlag(w, AT);
    }),
  ],
  [
    'cay-neu',
    'Cây nêu',
    'world/kit/newYear.ts',
    built((w) => {
      addNewYearPole(w, AT);
    }),
  ],
  [
    'cay-mai',
    'Chậu mai',
    'world/kit/newYearPlants.ts',
    built((w) => {
      addNewYearPlant(w, { kind: 'apricot', seed: 2 });
    }),
  ],
  [
    'cay-dao',
    'Chậu đào',
    'world/kit/newYearPlants.ts',
    built((w) => {
      addNewYearPlant(w, { kind: 'peach', seed: 3 });
    }),
  ],
  [
    'cay-quat',
    'Chậu quất',
    'world/kit/newYearPlants.ts',
    built((w) => {
      addNewYearPlant(w, { kind: 'kumquat', seed: 4 });
    }),
  ],
  [
    'cuc-van-tho',
    'Chậu vạn thọ',
    'world/kit/newYearPlants.ts',
    built((w) => {
      addNewYearPlant(w, { kind: 'marigold', seed: 5 });
    }),
  ],
  [
    'noi-banh-chung',
    'Nồi bánh chưng',
    'world/kit/newYear.ts',
    built((w) => {
      addCakePot(w, AT);
    }),
  ],
  [
    'chieu-goi-banh',
    'Chiếu gói bánh',
    'world/kit/newYear.ts',
    built((w) => {
      addCakeMat(w, AT);
    }),
  ],
  [
    'cau-doi',
    'Câu đối đỏ',
    'world/kit/newYear.ts',
    built((w) => {
      addCouplet(w, { words: ['XUÂN', 'AN', 'KHANG'] });
    }),
  ],
  [
    'bang-chuc-tet',
    'Băng chúc Tết',
    'world/kit/newYear.ts',
    built((w) => {
      addNewYearBanner(w, { text: 'CHÚC MỪNG NĂM MỚI', width: 5, height: 2.6 });
    }),
  ],
  [
    'rap-dam-gio',
    'Rạp đám giỗ',
    'world/kit/feast.ts',
    built((w) => {
      addFeastTent(w, { width: 8, depth: 5, poles: [-4, 0, 4], colors: ['#3F8FC4', '#FBF3DF'] });
    }),
  ],
  [
    'ban-tiec',
    'Bàn tiệc',
    'world/kit/feast.ts',
    built((w) => {
      addFeastTable(w, { cloth: '#D8352A' });
    }),
  ],
  [
    'ban-tho-gio',
    'Bàn thờ ngày giỗ',
    'world/kit/feast.ts',
    built((w) => {
      addAltarTable(w, { width: 2, depth: 0.9, height: 0.8 });
    }),
  ],
  [
    'bep-dam-gio',
    'Bếp nấu đám giỗ',
    'world/kit/feast.ts',
    built((w) => {
      addFeastKitchen(w, AT);
    }),
  ],
  [
    'cong-la-dua',
    'Cổng lá dừa',
    'world/kit/feast.ts',
    built((w) => {
      addPalmGate(w, { width: 3.4, text: 'ĐÁM GIỖ' });
    }),
  ],
  [
    'loa-keo',
    'Loa kéo',
    'world/kit/feast.ts',
    built((w) => {
      addSpeaker(w, AT);
    }),
  ],
]);

export const SCHOOL: readonly StudioAsset[] = table('school', [
  [
    'truong-lang',
    'Trường làng',
    'world/kit/schoolhouse.ts',
    built((w) => {
      addSchoolhouse(w, { rooms: 3 });
    }),
  ],
  [
    'trong-lop',
    'Trong lớp học',
    'world/kit/classroom.ts',
    built((w) => {
      addClassroom(w, AT);
    }),
  ],
  [
    'cong-truong',
    'Cổng trường',
    'world/kit/schoolhouse.ts',
    built((w) => {
      addNameGate(w, { width: 4, text: 'TRƯỜNG LÀNG', board: '#2F6FA8' });
    }),
  ],
  [
    'trong-truong',
    'Trống trường',
    'world/kit/schoolhouse.ts',
    built((w) => {
      addSchoolDrum(w, AT);
    }),
  ],
  [
    'o-lo-co',
    'Ô lò cò',
    'world/kit/schoolhouse.ts',
    built((w) => {
      addHopscotch(w, AT);
    }),
  ],
  [
    'cot-co',
    'Cột cờ',
    'world/kit/flagpole.ts',
    built((w) => {
      addFlagpole(w, {});
    }),
  ],
]);

export const SEA: readonly StudioAsset[] = table('sea', [
  [
    'hai-dang',
    'Hải đăng',
    'world/kit/lighthouse.ts',
    built((w) => {
      addLighthouse(w, AT);
    }),
  ],
  [
    'choi-cuu-ho',
    'Chòi cứu hộ',
    'world/kit/bathing.ts',
    built((w) => {
      addLookout(w, AT);
    }),
  ],
  [
    'nha-thay-do',
    'Nhà thay đồ',
    'world/kit/bathing.ts',
    built((w) => {
      addChangingHuts(w, AT);
    }),
  ],
  [
    'du-la',
    'Dù lợp lá',
    'world/kit/bathing.ts',
    built((w) => {
      addThatchedParasol(w, AT);
    }),
  ],
  [
    'gia-treo-phao',
    'Giá treo phao',
    'world/kit/bathing.ts',
    built((w) => {
      addRingStand(w, AT);
    }),
  ],
  [
    'ghe-nam',
    'Ghế nằm',
    'world/kit/beachThings.ts',
    built((w) => {
      addDeckchair(w, { color: '#3F8FC4' });
    }),
  ],
  [
    'lau-dai-cat',
    'Lâu đài cát',
    'world/kit/beachThings.ts',
    built((w) => {
      addSandcastle(w, AT);
    }),
  ],
  [
    'go-troi',
    'Gỗ trôi',
    'world/kit/beachThings.ts',
    built((w) => {
      addDriftwood(w, AT);
    }),
  ],
  [
    'kho-muoi',
    'Kho muối',
    'world/kit/saltWorks.ts',
    built((w) => {
      addSaltStore(w, AT);
    }),
  ],
  [
    'lan-muoi',
    'Lán muối',
    'world/kit/saltWorks.ts',
    built((w) => {
      addSaltShed(w, AT);
    }),
  ],
  [
    'dong-muoi',
    'Đống muối',
    'world/kit/saltWorks.ts',
    built((w) => {
      addSaltHeap(w, {});
    }),
  ],
  [
    'chan-coi-xay-gio',
    'Chân quạt gió',
    'world/kit/saltWorks.ts',
    built((w) => {
      addMillStand(w, AT);
    }),
  ],
]);
