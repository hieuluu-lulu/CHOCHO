import { BUFFALO_RIDE_CONFIG, DRUM_CONFIG, KITE_CONFIG } from '../../data/pastimes';
import { CRAFTED_KINDS, FAIR_CONFIG } from '../../data/fair';
import { FOOTBALL_CONFIG } from '../../data/football';
import { DOG_PROFILES, YARD_DOGS } from '../../data/dogs';
import { HEIST_KIDS } from '../../data/heist';
import { RITES, type Rite } from '../../data/worship';
import { RIVER_BERTHS } from '../../game/world/countryside/riverBerths';
import {
  FAIR_NOTICE,
  NEIGHBORHOOD_BICYCLE,
  NOTICE_BOARD,
} from '../../game/world/neighborhood/neighborhoodPlay';
import { NEIGHBORHOOD_PASTIMES } from '../../game/world/neighborhood/neighborhoodPastimes';
import { createVillageLife } from '../../game/world/neighborhood/villageLife';
import { HAND_SIZE, HUT_COUNT } from '../../../shared/baiChoi';
import { HIDE_RULES } from '../../../shared/hideAndSeek';
import { MATCH_RULES } from '../../../shared/footballMatch';
import { RAID_RULES } from '../../../shared/gardenRaid';
import { HEIST_RULES } from '../../../shared/sandalHeist';
import { BOAT_SEATS, RACE_RULES } from '../../../shared/boatRace';
import { TUG_RULES } from '../../../shared/tugOfWar';
import { courseOf } from '../../../shared/bikeCourses';
import { BIKE_RULES } from '../../../shared/bikeRace';
import { NEIGHBORHOOD_ANIMALS } from '../../game/world/neighborhood/neighborhoodAnimals';
import { meters, type Fact, type Marker, type Point } from './marker';

const all = NEIGHBORHOOD_PASTIMES;

const fun = (id: string, name: string, { x, z }: Point, facts: readonly Fact[] = []): Marker => ({
  id: `game-${id}`,
  layer: 'games',
  name,
  x,
  z,
  facts,
});

/** Either a marker for something that an area may have or not, or none. */
const maybe = <T>(there: T | null, mark: (it: T) => Marker): readonly Marker[] =>
  there === null ? [] : [mark(there)];

const KITES = ['bên cồn', 'ở bãi chăn trâu', 'ở bãi biển'] as const;
const RITE_NAMES: Readonly<Record<Rite, string>> = {
  incense: 'Lư hương: thắp hương',
  prayer: 'Bồ đoàn: lạy Phật',
  offering: 'Bàn thờ: cúng dường',
};
const BERTH_NAMES: Readonly<Record<string, string>> = {
  village: 'Bến ghe bên làng',
  north: 'Bến trên của cồn',
  south: 'Bến dưới của cồn',
};
const herd = NEIGHBORHOOD_ANIMALS.find(({ kind }) => kind === 'buffalo');
/** A wharf has a berth at either end, and one marker. */
const wharves = RIVER_BERTHS.filter(
  ({ id }, index) =>
    id in BERTH_NAMES && RIVER_BERTHS.findIndex((berth) => berth.id === id) === index,
);
const { first: least, each: more } = HEIST_RULES.goal;
export const heistGoal = `${String(least)} đôi, thêm mỗi người thì thêm ${String(more)}`;
const { broom } = createVillageLife(() => false);

/** Where the bicycles stand that can be borrowed, and how many: a test holds this to the village. */
const BORROWED: readonly (readonly [id: string, name: string, at: Point, count: number])[] = [
  ['market', 'Xe mượn được giữa chợ', { x: 69.7, z: -1.9 }, 2],
  ['repair', 'Xe mượn được ở tiệm sửa xe', { x: 83.3, z: -3.3 }, 2],
  ['market-gate', 'Xe mượn được bên kia đường, trước chợ', { x: 53.4, z: 12.9 }, 3],
  ['ben', 'Xe mượn được ở Xóm Bến', { x: -72.6, z: 28.6 }, 1],
  ['duoi', 'Xe mượn được ở Xóm Dưới', { x: 28.7, z: 15.3 }, 1],
  ['chua', 'Xe mượn được ở Xóm Chùa', { x: 181.2, z: 19.9 }, 1],
  ['shop', 'Xe mượn được trước tiệm tạp hóa', { x: 12.75, z: -13.5 }, 3],
  ['yard', 'Xe mượn được ở sân giếng', { x: -9.2, z: -35.9 }, 1],
  ['hall', 'Xe mượn được trước nhà văn hóa', { x: 26.4, z: -8.8 }, 2],
  ['school', 'Xe mượn được trong sân trường', { x: 119.4, z: -11.4 }, 4],
  ['islet', 'Xe mượn được bên cồn', { x: -268.8, z: 14.1 }, 3],
  ['feast', 'Xe mượn được ở đám giỗ', { x: -238.6, z: -6.2 }, 4],
];

/** What there is to play and to do, and where: by oneself, and with others. */
export const FUN: readonly Marker[] = [
  ...maybe(all.ferry, ({ village }) =>
    fun('ferry-village', 'Đò ông Lái, bên làng', village.board, [
      ['Đi', 'bến đò làng ↔ bến đò cồn; đò ở bờ kia thì gọi'],
    ]),
  ),
  ...maybe(all.ferry, ({ islet }) =>
    fun('ferry-islet', 'Đò ông Lái, bên cồn', islet.board, [['Đi', 'về bến đò làng']]),
  ),
  ...wharves.map(({ id, ashore }) =>
    fun(`wharf-${id}`, BERTH_NAMES[id] ?? id, ashore, [
      ['Đi', 'xin quá giang ghe hàng, cầm dầm chèo phụ'],
    ]),
  ),
  ...all.kites.map((spot, index) =>
    fun(`kite-${String(index + 1)}`, `Chỗ thả diều ${KITES[index] ?? ''}`, spot, [
      [
        'Giữ diều cao',
        `trên ${String(KITE_CONFIG.goal.height)} m trong ${String(KITE_CONFIG.goal.time)} giây`,
      ],
    ]),
  ),
  ...maybe(all.drum, ({ stand }) =>
    fun('drum', 'Trống trường', stand, [['Đánh đều', `${String(DRUM_CONFIG.beats)} tiếng`]]),
  ),
  ...(herd?.kind === 'buffalo'
    ? herd.members
        .filter(({ scale }) => scale >= BUFFALO_RIDE_CONFIG.leastScale)
        .slice(0, 1)
        .map((at) => fun('buffalo', 'Cưỡi trâu, chọc trâu', at, [['Trâu nghé', 'chưa cưỡi được']]))
    : []),
  ...maybe(all.football, (field) =>
    fun('football', 'Đá banh với tụi Tèo', { x: field.x, z: (field.north + field.south) / 2 }, [
      ['Ăn thua', `ai ghi ${String(FOOTBALL_CONFIG.goals)} bàn trước thì thắng`],
      ['Có bạn trong phòng', `đỏ đấu xanh, mỗi bên tối đa ${String(MATCH_RULES.side)} người`],
      ['Đứng coi', `${String(field.fans?.length ?? 0)} đứa nhỏ bên sân`],
    ]),
  ),
  ...maybe(all.board, (board) =>
    fun('mandarin', 'Ô ăn quan ở sân đình', board, [['Chơi với', 'Bin, hoặc bạn trong phòng']]),
  ),
  ...maybe(all.hiding, ({ meeting }) =>
    fun('hide', 'Trốn tìm giữa chợ', meeting, [
      ['Đi tìm trong', `${String(HIDE_RULES.seek.person)} giây`],
      ['Chơi với', 'Bin, Thơm, Tủn, Còi và bạn bè'],
    ]),
  ),
  ...maybe(all.raid, ({ meeting }) =>
    fun('raid', 'Hái trộm rau bà Tám', meeting, [
      ['Mỗi ván', `${String(RAID_RULES.raid)} giây, ôm tối đa ${String(RAID_RULES.arms)} thứ`],
      ['Chơi với', 'Sún, Mận, Cò và bạn bè'],
    ]),
  ),
  ...maybe(all.tug, ({ middle }) =>
    fun('tug', 'Kéo co sân đình', middle, [
      ['Mỗi bên', `${String(TUG_RULES.side)} người, thiếu thì tụi nhỏ vô`],
    ]),
  ),
  ...maybe(all.race, ({ meeting }) =>
    fun('race', 'Đua ghe bãi sông', meeting, [
      ['Mỗi ghe', `${String(BOAT_SEATS)} tay dầm, thiếu thì người trong xóm vô`],
      ['Đường đua', `${String(RACE_RULES.distance)} m, vòng quanh tiêu rồi về`],
    ]),
  ),
  ...maybe(all.bikes, ({ meeting }) =>
    fun('bikes', 'Vạch đua xe đạp', meeting, [
      ['Vòng đồng', `${String(Math.round(courseOf('fields').length))} m, một vòng`],
      ['Vòng làng', `${String(Math.round(courseOf('village').length))} m, một vòng`],
      ['Vòng đình', `${String(Math.round(courseOf('hall').length))} m, hai vòng`],
      ['Chơi với', `chú Bảy, Tí, Na, Bờm và bạn bè, tối đa ${String(BIKE_RULES.riders)} người`],
    ]),
  ),
  ...maybe(all.fair, ({ hieu }) =>
    fun('choi', 'Bài chòi ở bãi hội', hieu, [
      ['Có hội', 'cách một tối một lần, từ chập tối tới khuya'],
      ['Ngồi được', `${String(HUT_COUNT)} chòi, thiếu người thì bà con ngồi`],
      ['Ăn thua', `ai đủ ${String(HAND_SIZE)} cờ trước là tới`],
    ]),
  ),
  ...maybe(all.fair, ({ mat }) =>
    fun('lantern', 'Chiếu làm lồng đèn', mat.middle, [
      ['Có hội', 'cách một tối một lần, từ chập tối tới khuya'],
      ['Kiểu đèn', `${String(CRAFTED_KINDS.length)} kiểu, làm xong được xách đi`],
      ['Ngồi gần hơn', meters(FAIR_CONFIG.craft.reach)],
    ]),
  ),
  ...maybe(all.heist, ({ meeting }) =>
    fun('heist', 'Lấy lại dép ở nhà ông Cửu', meeting, [
      ['Mỗi ván', `${String(HEIST_RULES.heist)} giây, ôm tối đa ${String(HEIST_RULES.arms)} đôi`],
      ['Phải lấy được', heistGoal],
      ['Chơi với', `${HEIST_KIDS.map(({ name }) => name).join(', ')} và bạn bè`],
      ['Giữ dép', YARD_DOGS.map((id) => DOG_PROFILES[id].displayName).join(', ')],
    ]),
  ),
  ...maybe(all.bathing, ({ rings }) => fun('rings', 'Giá phao bơi', rings, [['Mượn', 'miễn phí']])),
  ...maybe(all.bathing, ({ jetty }) =>
    fun('jetty', 'Cầu nhảy xuống biển', jetty, [['Chạy tới cuối cầu', 'rồi nhảy']]),
  ),
  ...maybe(all.gifts.altar, (altar) =>
    fun('altar', 'Bàn thờ nhà bác Sáu', altar, [['Đặt lên đây', 'giỏ quà mua ở sạp bánh trái']]),
  ),
  ...all.feast
    .slice(0, 1)
    .map((stool) =>
      fun('feast', 'Mâm giỗ nhà bác Sáu', stool, [
        ['Ghế trống', `${String(all.feast.length)} ghế`],
      ]),
    ),
  ...RITES.flatMap((rite) =>
    all.worship
      .filter((place) => place.rite === rite)
      .slice(0, 1)
      .map((place) => fun(`rite-${rite}`, RITE_NAMES[rite], place)),
  ),
  ...maybe(broom, (at) =>
    fun('broom', 'Chổi quét lá đa', at, [['Quét về', 'đống lá của chú tiểu, giữa sân chùa']]),
  ),
  fun('bicycle', 'Xe đạp của mình', NEIGHBORHOOD_BICYCLE, [['Để ở', 'trước cổng làng']]),
  ...BORROWED.map(([id, name, at, count]) =>
    fun(`borrow-${id}`, name, at, [
      ['Số xe', String(count)],
      ['Hỏi mượn', 'người đứng gần đó; khuya hay mưa giông thì không có ai'],
    ]),
  ),
  fun('board', 'Bảng tin của xóm', NOTICE_BOARD, [['Đọc', 'luật chơi với Vàng và Mực']]),
  fun('fair-board', 'Bảng báo đêm hội', FAIR_NOTICE, [['Đọc', 'cách một ngày có một đêm hội']]),
];
