import { COURSE_IDS, courseOf } from '../../../shared/bikeCourses';
import { ENCOUNTER_CONFIG } from '../../data/encounters';
import type { RunId } from '../../data/collectibles';
import { NEIGHBORHOOD_ENCOUNTERS } from '../../game/world/neighborhood/neighborhoodPlay';
import { TET_PLACES } from '../../game/world/neighborhood/buildTet';
import { stringsOf } from '../../ui/strings';
import { points, type Fact, type Marker, type Point } from './marker';

const { progress } = stringsOf('vi');

const course = (
  id: string,
  name: string,
  way: readonly Point[],
  facts: readonly Fact[],
): Marker => {
  const { x, z } = way[0] ?? { x: 0, z: 0 };
  return { id: `course-${id}`, layer: 'courses', name, x, z, way, facts };
};

const RUNS: Readonly<Record<RunId, string>> = {
  'shortcut-run': 'chạy bộ',
  'bell-ride': 'đạp xe, bấm chuông ở mỗi mốc',
  'village-loop': 'đạp xe một vòng quanh làng',
};

/** What is run or ridden against the clock. */
export const COURSES: readonly Marker[] = [
  ...(NEIGHBORHOOD_ENCOUNTERS.runs ?? []).map(({ id, start, markers, timeLimit }) =>
    course(
      id,
      progress.records[id],
      [start, ...markers],
      [
        ['Kiểu', RUNS[id]],
        ['Mốc', String(markers.length)],
        ['Giờ', `${String(timeLimit)} giây`],
        [
          'Thưởng',
          `${points(ENCOUNTER_CONFIG.runScore)}, dư giây nào thêm ${points(ENCOUNTER_CONFIG.runBonus)}`,
        ],
      ],
    ),
  ),
  ...(['muc', 'bong'] as const).flatMap((id) => {
    const round = NEIGHBORHOOD_ENCOUNTERS.pursuits[id];
    if (!round) return [];
    return [
      course(id, `${progress.records[id]}: đường nó chạy`, round.markers, [
        ['Mốc', String(round.markers.length)],
        ['Giờ', `${String(round.timeLimit)} giây`],
        ['Thưởng', points(ENCOUNTER_CONFIG.pursuitScore)],
      ]),
    ];
  }),
  ...COURSE_IDS.map((id) => {
    const { xs, zs, laps, length, gates } = courseOf(id);
    const { courses } = stringsOf('vi').play.games.bikes;
    // One point out of so many says enough about the way.
    const way = xs.map((x, index) => ({ x, z: zs[index] ?? 0 })).filter((_, at) => at % 8 === 0);
    return course(`bikes-${id}`, `Đua xe đạp: ${courses[id]}`, way, [
      ['Đường', `${String(Math.round(length))} m, ${String(laps)} vòng`],
      ['Cờ', `${String(gates.length)} chặng mỗi vòng`],
    ]);
  }),
];

const tet = (id: string, name: string, spot: Point, facts: readonly Fact[] = []): Marker => ({
  ...{ id: `tet-${id}`, layer: 'tet', name, facts },
  ...{ x: spot.x, z: spot.z },
});
const { pot, seats, sellers, parade } = TET_PLACES;

/** What is only there at Tết. */
export const TET: readonly Marker[] = [
  tet('pot', 'Nồi bánh chưng', pot, [['Ở', 'sân đình, có người canh lửa']]),
  ...seats
    .slice(0, 1)
    .map((seat) =>
      tet('mat', 'Chiếu gói bánh', seat, [['Chỗ trống', `${String(seats.length)} người`]]),
    ),
  ...sellers.map((seller, index) =>
    tet(`flowers-${String(index + 1)}`, `Người bán hoa Tết ${String(index + 1)}`, seller),
  ),
  {
    ...tet('lion', 'Đường múa lân', { x: parade.stops[0] ?? parade.west, z: parade.z }, [
      ['Dừng múa', `${String(parade.stops.length)} chỗ dọc đường đê`],
    ]),
    way: [
      { x: parade.west, z: parade.z },
      ...parade.stops.map((x) => ({ x, z: parade.z })),
      { x: parade.east, z: parade.z },
    ],
  },
];
