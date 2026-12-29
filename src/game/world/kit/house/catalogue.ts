import type { Offset, WorldBuilder } from '../../WorldBuilder';
import { addCountryHouse } from '../countryHouse';
import { television } from './crowns';
import { frontBay } from './frontGable';
import { flatRoof } from './flatRoof';
import { besideBayFront, ironFront, shutteredFront, timberFront, wattleFront } from './fronts';
import { hippedRoof } from './hipRoof';
import { frameHouse, HOUSE_MODELS_BY_ID, type HouseModelId } from './models';
import type { HouseModule, HouseSite } from './site';
import { thatchedRoof } from './thatchedRoof';
import { gabledRoof, notchedRoof } from './tiledRoof';
import { upperFloor } from './upperFloor';
import {
  bambooPorch,
  carvedPorch,
  clayFloor,
  pillarPorch,
  roundPorch,
  squarePorch,
  timberPorch,
  verandaFloor,
} from './veranda';
import { earthWalls, paintedWalls, plasterWalls } from './walls';
import { leanToWing, thatchedWing, type HouseWing } from './wings';

/** A house of its kind, as it is shown to whoever reviews them. */
interface ShownModel {
  readonly id: HouseModelId;
  readonly name: string;
  readonly add: (world: WorldBuilder, origin: Offset) => void;
}

/** One part of a house by itself, at the origin. */
interface ShownModule {
  readonly id: string;
  readonly name: string;
  readonly kind: 'body' | 'roof' | 'porch' | 'front' | 'wing' | 'crown';
  readonly add: (world: WorldBuilder) => void;
}

const SIZE = { width: 7.6, depth: 4.6 } as const;
const WALLS: Readonly<Record<HouseModelId, string>> = {
  gian: '#EBCB7F',
  ruong: '#F7F1E3',
  'chu-l': '#F2D9A6',
  bang: '#B7D3DE',
  la: '#C59B6D',
  lau: '#F1CE77',
};

const model = (id: HouseModelId, name: string): ShownModel => ({
  id,
  name,
  add(world, origin) {
    addCountryHouse(world, { ...origin, ...SIZE, wall: WALLS[id], model: id });
  },
});

/** The six kinds of houses, as they stand about the country. */
export const HOUSE_MODELS: readonly ShownModel[] = [
  model('gian', 'Nhà ba gian mái ngói'),
  model('ruong', 'Nhà rường mái bốn'),
  model('chu-l', 'Nhà cấp bốn chữ L'),
  model('bang', 'Nhà mái bằng'),
  model('la', 'Nhà lá vách đất'),
  model('lau', 'Nhà lầu'),
];

/** The house that a part is made for: it gets its measures and colours from there. */
function siteFor(id: HouseModelId): HouseSite {
  return {
    frame: frameHouse(id, SIZE.width, SIZE.depth),
    look: { wall: WALLS[id], roof: '#FFFFFF', paint: HOUSE_MODELS_BY_ID[id].paint, washing: true },
    side: 1,
    open: false,
    solid: true,
    rear: [],
    gable: undefined,
  };
}

const part = (
  kind: ShownModule['kind'],
  id: string,
  name: string,
  house: HouseModelId,
  build: HouseModule,
): ShownModule => ({
  ...{ id, name, kind },
  add(world) {
    build(world, siteFor(house));
  },
});
const wing = (id: string, name: string, house: HouseModelId, build: HouseWing): ShownModule =>
  part('wing', id, name, house, (world, site) => {
    build(world, site, 1);
  });

/** Everything that the houses are put together from. */
export const HOUSE_MODULES: readonly ShownModule[] = [
  part('body', 'plaster-walls', 'Thân tường quét vôi', 'gian', plasterWalls),
  part('body', 'painted-walls', 'Thân tường có chân sơn', 'chu-l', paintedWalls),
  part('body', 'earth-walls', 'Thân vách đất', 'la', earthWalls),
  part('front', 'shuttered-front', 'Mặt tiền cửa lá sách', 'gian', shutteredFront),
  part('front', 'timber-front', 'Mặt tiền gỗ cửa bảng khoa', 'ruong', timberFront),
  part('front', 'iron-front', 'Mặt tiền hoa sắt', 'bang', ironFront),
  part('front', 'bay-front', 'Mặt tiền nhà chữ L', 'chu-l', besideBayFront),
  part('front', 'wattle-front', 'Mặt tiền liếp tre chống', 'la', wattleFront),
  part('porch', 'veranda-floor', 'Nền hiên gạch', 'gian', verandaFloor),
  part('porch', 'clay-floor', 'Nền hiên đất nện', 'la', clayFloor),
  part('porch', 'timber-porch', 'Hiên cột gỗ', 'gian', timberPorch),
  part('porch', 'carved-porch', 'Hiên cột lim, kẻ chạm', 'ruong', carvedPorch),
  part('porch', 'pillar-porch', 'Hiên trụ vuông nhà chữ L', 'chu-l', pillarPorch),
  part('porch', 'square-porch', 'Hiên trụ vuông đỡ mái bằng', 'bang', squarePorch),
  part('porch', 'round-porch', 'Hiên trụ tròn đỡ ban công', 'lau', roundPorch),
  part('porch', 'bamboo-porch', 'Hiên cột tre', 'la', bambooPorch),
  part('roof', 'gabled-roof', 'Mái ngói hai dốc', 'gian', gabledRoof),
  part('roof', 'hipped-roof', 'Mái ngói bốn dốc', 'ruong', hippedRoof),
  part('roof', 'notched-roof', 'Mái ngói chừa gian chìa', 'chu-l', notchedRoof),
  part('roof', 'thatched-roof', 'Mái lá', 'la', thatchedRoof),
  part('crown', 'front-bay', 'Gian chìa đầu hồi', 'chu-l', frontBay),
  part('crown', 'aerial', 'Ăng-ten trên nóc', 'chu-l', television),
  part('crown', 'flat-roof', 'Sân thượng: lan can, bồn nước, dây phơi', 'bang', flatRoof),
  part('crown', 'upper-floor', 'Tầng lầu, ban công', 'lau', upperFloor),
  wing('thatched-wing', 'Chái bếp mái lá', 'gian', thatchedWing),
  wing('lean-to-wing', 'Chái bếp gạch mái ngói', 'bang', leanToWing),
];
