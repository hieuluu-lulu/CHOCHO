import { addBambooBridge } from '../../game/world/kit/bambooBridge';
import { addBirdHut } from '../../game/world/kit/birdHut';
import { addBrickKiln } from '../../game/world/kit/brickKiln';
import { addCoconutStall } from '../../game/world/kit/coconutStall';
import { addCulvertMouth } from '../../game/world/kit/culvert';
import { addDivingJetty } from '../../game/world/kit/divingJetty';
import { addFieldHut } from '../../game/world/kit/fieldHut';
import { addHouse } from '../../game/world/kit/houses';
import { addKiosk } from '../../game/world/kit/kiosk';
import { addKiteStand } from '../../game/world/kit/kiteStand';
import { addMarketBoat } from '../../game/world/kit/marketBoat';
import { addCounter, addMarketHall } from '../../game/world/kit/marketHall';
import { addMarketStall, type StallGoods } from '../../game/world/kit/marketStall';
import { addBeachNet } from '../../game/world/kit/bathing';
import { addSignpost, addMarketArch } from '../../game/world/kit/signs';
import { addShed } from '../../game/world/kit/sheds';
import { addShophouse } from '../../game/world/kit/shophouse';
import { addStiltHouse } from '../../game/world/kit/stiltHouse';
import { addStoolTable, addStreetVendor, type VendorGoods } from '../../game/world/kit/streetLife';
import { addTeaStall } from '../../game/world/kit/teaStall';
import { addVillageHall, addVolleyballNet } from '../../game/world/kit/villageHall';
import { addWharf } from '../../game/world/kit/wharf';
import { SHOPS } from '../../game/world/islet/shops';
import { AT, built, table, type StudioAsset } from './asset';

export const BUILDINGS: readonly StudioAsset[] = table('buildings', [
  [
    'nha-van-hoa',
    'Nhà văn hoá xóm',
    'world/kit/villageHall.ts',
    built((w) => {
      addVillageHall(w, AT);
    }),
  ],
  [
    'nha-pho',
    'Nhà phố ngoài thị trấn',
    'world/kit/houses.ts',
    built((w) => {
      addHouse(w, { width: 5, depth: 6, floors: 2, wall: '#F1CE77', roof: 'gable' });
    }),
  ],
  [
    'nha-san',
    'Nhà sàn ven sông',
    'world/kit/stiltHouse.ts',
    built((w) => {
      addStiltHouse(w, { width: 5, wall: '#8FB9A8', roof: '#B9785B', seed: 3 });
    }),
  ],
  [
    'lo-gach',
    'Lò gạch',
    'world/kit/brickKiln.ts',
    built((w) => {
      addBrickKiln(w, AT);
    }),
  ],
  [
    'choi-ngoai-dong',
    'Chòi ngoài đồng',
    'world/kit/fieldHut.ts',
    built((w) => {
      addFieldHut(w, AT);
    }),
  ],
  [
    'choi-ngam-co',
    'Chòi ngắm cò',
    'world/kit/birdHut.ts',
    built((w) => {
      addBirdHut(w, { floor: 1.6 });
    }),
  ],
  [
    'chai-la',
    'Chái lợp lá',
    'world/kit/sheds.ts',
    built((w) => {
      addShed(w, {});
    }),
  ],
  [
    'cau-tre',
    'Cầu tre',
    'world/kit/bambooBridge.ts',
    built((w) => {
      addBambooBridge(w, { length: 8, width: 1.4, top: 1.2 });
    }),
  ],
  [
    'cong-nuoc',
    'Miệng cống qua đường',
    'world/kit/culvert.ts',
    built((w) => {
      addCulvertMouth(w, { y: 1, span: 3.2, top: 1, back: 0.6, pipes: 2, bore: 0.42, water: -0.4 });
    }),
  ],
  [
    'ben-ghe',
    'Bến ghe',
    'world/kit/wharf.ts',
    built((w) => {
      addWharf(w, { y: 0.8, reach: 5, length: 4, depth: 1.4, goods: ['fruit', 'greens'] });
    }),
  ],
  [
    'cau-nhay',
    'Cầu nhảy xuống nước',
    'world/kit/divingJetty.ts',
    built((w) => {
      addDivingJetty(w, { y: 1, length: 6, width: 1.6 });
    }),
  ],
]);

const STALLS: readonly (readonly [goods: StallGoods, name: string, awning: string])[] = [
  ['fruit', 'trái cây', '#D8552F'],
  ['greens', 'rau', '#4F9A5B'],
  ['pots', 'nồi niêu', '#3F8FC4'],
  ['cloth', 'vải', '#B5485A'],
  ['toys', 'đồ chơi', '#E0A23C'],
  ['fish', 'cá', '#3C7F9A'],
  ['repairs', 'sửa xe', '#6B6F7A'],
  ['gifts', 'quà', '#C0498A'],
  ['parcels', 'nhận gửi hàng', '#8A6A3C'],
  ['tea', 'chè', '#4D7F3A'],
];
const VENDORS: readonly (readonly [goods: VendorGoods, name: string])[] = [
  ['greens', 'rau'],
  ['fruit', 'trái cây'],
  ['fish', 'cá'],
  ['flowers', 'hoa'],
  ['eggs', 'trứng'],
  ['bread', 'bánh mì'],
];

/** One of each sign: the shops along the street differ in their goods, colours and storeys. */
const shops = new Map(SHOPS.map((shop) => [shop.name, shop]));

export const MARKET: readonly StudioAsset[] = table('market', [
  ...STALLS.map(
    ([goods, name, awning]) =>
      [
        `sap-${goods}`,
        `Sạp ${name}`,
        'world/kit/marketStall.ts',
        built((w) => {
          addMarketStall(w, { goods, awning });
        }),
      ] as const,
  ),
  ...VENDORS.map(
    ([goods, name]) =>
      [
        `ganh-${goods}`,
        `Hàng rong: ${name}`,
        'world/kit/streetLife.ts',
        built((w) => {
          addStreetVendor(w, { goods, color: '#D8552F' });
        }),
      ] as const,
  ),
  ...VENDORS.map(
    ([goods, name]) =>
      [
        `quay-${goods}`,
        `Quầy trong nhà lồng: ${name}`,
        'world/kit/marketHall.ts',
        built((w) => {
          addCounter(w, { goods });
        }),
      ] as const,
  ),
  ...[...shops.values()].map(
    (shop, index) =>
      [
        `tiem-${String(index + 1)}`,
        `Tiệm ${shop.name.toLocaleLowerCase('vi')}`,
        'world/islet/shops.ts',
        built((w) => {
          addShophouse(w, { ...shop, ...AT, yaw: 0 });
        }),
      ] as const,
  ),
  [
    'nha-long-cho',
    'Nhà lồng chợ',
    'world/kit/marketHall.ts',
    built((w) => {
      addMarketHall(w, { name: 'CHỢ CỒN' });
    }),
  ],
  [
    'cong-cho',
    'Cổng chợ',
    'world/kit/signs.ts',
    built((w) => {
      addMarketArch(w, { width: 5, text: 'CHỢ XÓM QUẸO' });
    }),
  ],
  [
    'ky-ot',
    'Ki-ốt tạp hoá',
    'world/kit/kiosk.ts',
    built((w) => {
      addKiosk(w, AT);
    }),
  ],
  [
    'quan-tra-da',
    'Quán trà đá',
    'world/kit/teaStall.ts',
    built((w) => {
      addTeaStall(w, AT);
    }),
  ],
  [
    'quan-dua',
    'Quán nước dừa',
    'world/kit/coconutStall.ts',
    built((w) => {
      addCoconutStall(w, AT);
    }),
  ],
  [
    'cho-thue-dieu',
    'Chỗ mượn diều',
    'world/kit/kiteStand.ts',
    built((w) => {
      addKiteStand(w, AT);
    }),
  ],
  [
    'ban-ghe-nhua',
    'Bàn ghế nhựa',
    'world/kit/streetLife.ts',
    built((w) => {
      addStoolTable(w, { color: '#D8352A' });
    }),
  ],
  [
    'bien-chi-duong',
    'Biển chỉ đường',
    'world/kit/signs.ts',
    built((w) => {
      addSignpost(w, {
        arms: [
          { text: 'ĐÌNH LÀNG', towards: 'left' },
          { text: 'BẾN ĐÒ', towards: 'right' },
        ],
      });
    }),
  ],
  [
    'xuong-hang',
    'Xuồng bán hàng',
    'world/kit/marketBoat.ts',
    built((w) => {
      addMarketBoat(w, { goods: 'fruit' });
    }),
  ],
  [
    'luoi-bong-chuyen',
    'Lưới bóng chuyền ở sân đình',
    'world/kit/villageHall.ts',
    built((w) => {
      addVolleyballNet(w, AT);
    }),
  ],
  [
    'luoi-bai-bien',
    'Lưới bóng chuyền bãi biển',
    'world/kit/bathing.ts',
    built((w) => {
      addBeachNet(w, {});
    }),
  ],
]);
