import { FARM_ROOM, PLOT_CROPS, PLOT_IDS, type PlotId } from '../../data/farm';
import { BASKET_ROOM } from '../../data/garden';
import { BREEDS } from '../../data/livestock';
import { FURNISHING_SPOTS, type FurnishingSpot } from '../../data/furnishings';
import { HOME_PLANS } from '../../game/world/neighborhood/homePlans';
import { NEIGHBORHOOD_HOME } from '../../game/world/neighborhood/home';
import { inHouse, NEIGHBOUR_HOMES } from '../../game/world/neighborhood/neighbourHomes';
import type { NeighbourId } from '../../game/world/neighborhood/neighbourPlan';
import { OWN_PATCHES } from '../../game/world/neighborhood/ownFarm';
import type { Bounds } from '../../game/physics/CollisionWorld';
import { stringsOf } from '../../ui/strings';
import { dong, type Fact, type Marker, type Point } from './marker';

const { speakers } = stringsOf('vi').story;
const home = NEIGHBORHOOD_HOME;

/** "bác Tư" within a line; Tí and Na have nothing before their names. */
const withinName = (name: string): string =>
  name.includes(' ') ? name.charAt(0).toLowerCase() + name.slice(1) : name;

const own = (id: string, name: string, { x, z }: Point, facts: readonly Fact[] = []): Marker => ({
  id: `home-${id}`,
  layer: 'home',
  name,
  x,
  z,
  facts,
});

const middleOf = ({ minX, maxX, minZ, maxZ }: Bounds): Point => ({
  x: (minX + maxX) / 2,
  z: (minZ + maxZ) / 2,
});
const { chicken, duck, pig } = BREEDS;
const YARD_FACTS: readonly Fact[] = [
  ['Nuôi được', `${String(chicken.room)} gà, ${String(duck.room)} vịt, ${String(pig.room)} heo`],
  ['Có', 'chuồng heo, chuồng gà, ao và chòi vịt, vũng bùn, lu cám'],
  ['Cho ăn', 'mỗi ngày một lần; qua đêm thì lớn'],
];

const middle = (spots: readonly Point[]): Point => ({
  x: spots.reduce((sum, { x }) => sum + x, 0) / Math.max(spots.length, 1),
  z: spots.reduce((sum, { z }) => sum + z, 0) / Math.max(spots.length, 1),
});

const PLOT_NAMES: Readonly<Record<PlotId, string>> = {
  greens: 'Luống rau của mình',
  rice: 'Ruộng lúa của mình',
  tea: 'Hàng chè của mình',
};
const SPOT_NAMES: Readonly<Record<FurnishingSpot, string>> = {
  wall: 'treo tường',
  sideboard: 'nóc tủ',
  bed: 'giường',
  floor: 'nền nhà',
  ceiling: 'trần nhà',
};
/** The one by the gate, and those that are kept for friends. */
const [first, ...kept] = HOME_PLANS;
const stools = first?.meal.stools ?? [];

/** The player's own house and fields, and the houses of their friends. */
export const OWN: readonly Marker[] = [
  own('yard', 'Nhà mình', home.yard, [
    ['Ở đây', 'ngủ, thay đồ, trang trí nhà, trồng rau, nuôi chó con, ăn cơm'],
  ]),
  own('bed', 'Giường ngủ', home.bed, [['Ngủ', 'tối thì tới sáng, trưa thì tới chiều']]),
  own('wardrobe', 'Tủ áo', home.wardrobe, [['Thay', 'trang phục đã mở khóa']]),
  own('garden', 'Vườn rau trong sân', middle(home.garden.beds), [
    ['Có', `${String(home.garden.beds.length)} luống`],
    ['Rổ chứa', `${String(BASKET_ROOM)} bó`],
  ]),
  own('backyard', 'Sân sau nuôi gà, vịt, heo', middleOf(home.backyard.bounds), YARD_FACTS),
  own('puppies', 'Ổ chó con', home.puppy.nest, [['Nhận nuôi', 'một bé, đặt tên, dạy trò']]),
  own('furnish', 'Trang trí nhà', home.furnishings.floor, [
    ['Bày được ở', FURNISHING_SPOTS.map((spot) => SPOT_NAMES[spot]).join(', ')],
  ]),
  ...stools
    .slice(0, 1)
    .map((stool) =>
      own('meal', 'Bàn cơm nhà', stool, [
        ['Ngồi', 'người trong nhà thôi, ăn cùng ba mẹ; bạn qua chơi thì về nhà bạn ăn'],
      ]),
    ),
  ...kept.map(({ places }, index) =>
    own(`kept-${String(index + 1)}`, `Nhà để dành cho bạn, số ${String(index + 1)}`, places.yard, [
      ['Ai ở', `bạn vào phòng thứ ${String(index + 2)}, có ba mẹ và vườn rau riêng`],
      ['Chưa có ai', 'đóng cửa, treo bảng “Nhà để dành cho bạn”'],
    ]),
  ),
  ...kept.map(({ places }, index) =>
    own(
      `kept-yard-${String(index + 1)}`,
      `Sân sau của bạn, số ${String(index + 1)}`,
      middleOf(places.backyard.bounds),
      [
        ['Của ai', 'bạn ở nhà đó; qua cho ăn, tắm heo giùm được'],
        ['Không được', 'lượm trứng, bắt gà, dắt heo của bạn'],
      ],
    ),
  ),
  ...PLOT_IDS.map((plot) =>
    own(`plot-${plot}`, PLOT_NAMES[plot], middle(OWN_PATCHES[plot]), [
      ['Có', `${String(OWN_PATCHES[plot].length)} ô`],
      ['Lâu', `${String(PLOT_CROPS[plot].days)} ngày`],
      ['Bán', `${dong(PLOT_CROPS[plot].price)} một ô; giỏ chứa ${String(FARM_ROOM)}`],
    ]),
  ),
  ...NEIGHBOUR_HOMES.map(({ id }) =>
    own(`friend-${id}`, `Nhà ${withinName(speakers[id])}`, inHouse(id as NeighbourId, 0, 0), [
      ['Vào được', 'có; tối họ về ăn cơm rồi đi ngủ'],
    ]),
  ),
];
