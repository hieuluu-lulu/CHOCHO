import { BUFFALO_RIDE_CONFIG, DRUM_CONFIG, KITE_CONFIG } from '../../data/pastimes';
import { FOOTBALL_CONFIG } from '../../data/football';
import { RITES, type Rite } from '../../data/worship';
import { RIVER_BERTHS } from '../../game/world/countryside/riverBerths';
import { NEIGHBORHOOD_BICYCLE, NOTICE_BOARD } from '../../game/world/neighborhood/neighborhoodPlay';
import { NEIGHBORHOOD_PASTIMES } from '../../game/world/neighborhood/neighborhoodPastimes';
import { createVillageLife } from '../../game/world/neighborhood/villageLife';
import { HIDE_RULES } from '../../../shared/hideAndSeek';
import { RAID_RULES } from '../../../shared/gardenRaid';
import { TUG_RULES } from '../../../shared/tugOfWar';
import { NEIGHBORHOOD_ANIMALS } from '../../game/world/neighborhood/neighborhoodAnimals';
import type { Fact, Marker, Point } from './marker';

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
const { broom } = createVillageLife(() => false);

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
  fun('bicycle', 'Xe đạp', NEIGHBORHOOD_BICYCLE, [['Để ở', 'trước cổng làng']]),
  fun('board', 'Bảng tin của xóm', NOTICE_BOARD, [['Đọc', 'luật chơi với Vàng và Mực']]),
];
